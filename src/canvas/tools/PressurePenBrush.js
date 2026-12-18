import { Path, PencilBrush, Point } from 'fabric'
import {
  DEFAULT_STYLUS_SETTINGS,
  extractCoalescedPointerEvents,
  extractStylusTelemetry,
  mapPressureToWidth,
  normalizeStylusSettings,
  smoothPointerPoints,
} from './stylusHelper.js'

/**
 * Generates a closed SVG outline path string from { x, y, width } stroke samples
 * with rounded end-caps, compatible with standard Fabric Path serialization & Erase2D.
 */
export function buildVariableWidthOutlineSvg(samples) {
  if (!Array.isArray(samples) || samples.length === 0) {
    return null
  }
  if (samples.length === 1) {
    const { x, y, width } = samples[0]
    const r = Math.max(0.5, width / 2)
    return `M ${x - r} ${y} A ${r} ${r} 0 1 0 ${x + r} ${y} A ${r} ${r} 0 1 0 ${x - r} ${y} Z`
  }

  const leftSide = []
  const rightSide = []

  for (let i = 0; i < samples.length; i += 1) {
    const curr = samples[i]
    const prev = samples[Math.max(0, i - 1)]
    const next = samples[Math.min(samples.length - 1, i + 1)]
    let dx = next.x - prev.x
    let dy = next.y - prev.y
    const len = Math.hypot(dx, dy)
    if (len < 1e-4) {
      dx = 1
      dy = 0
    } else {
      dx /= len
      dy /= len
    }
    const nx = -dy
    const ny = dx
    const r = Math.max(0.35, curr.width / 2)
    leftSide.push({ x: curr.x + nx * r, y: curr.y + ny * r })
    rightSide.push({ x: curr.x - nx * r, y: curr.y - ny * r })
  }

  const commands = [`M ${leftSide[0].x.toFixed(2)} ${leftSide[0].y.toFixed(2)}`]
  for (let i = 1; i < leftSide.length; i += 1) {
    const p = leftSide[i - 1]
    const c = leftSide[i]
    const mx = ((p.x + c.x) / 2).toFixed(2)
    const my = ((p.y + c.y) / 2).toFixed(2)
    commands.push(`Q ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${mx} ${my}`)
  }
  const lastL = leftSide[leftSide.length - 1]
  commands.push(`L ${lastL.x.toFixed(2)} ${lastL.y.toFixed(2)}`)

  const endSample = samples[samples.length - 1]
  const endR = Math.max(0.35, endSample.width / 2)
  const lastR = rightSide[rightSide.length - 1]
  commands.push(
    `A ${endR.toFixed(2)} ${endR.toFixed(2)} 0 0 1 ${lastR.x.toFixed(2)} ${lastR.y.toFixed(2)}`,
  )

  for (let i = rightSide.length - 2; i >= 0; i -= 1) {
    const p = rightSide[i + 1]
    const c = rightSide[i]
    const mx = ((p.x + c.x) / 2).toFixed(2)
    const my = ((p.y + c.y) / 2).toFixed(2)
    commands.push(`Q ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${mx} ${my}`)
  }
  commands.push(`L ${rightSide[0].x.toFixed(2)} ${rightSide[0].y.toFixed(2)}`)

  const startR = Math.max(0.35, samples[0].width / 2)
  commands.push(
    `A ${startR.toFixed(2)} ${startR.toFixed(2)} 0 0 1 ${leftSide[0].x.toFixed(2)} ${leftSide[0].y.toFixed(2)} Z`,
  )

  return commands.join(' ')
}

/**
 * Pressure-sensitive, coalesced-event-aware Fabric PencilBrush subclass.
 * Falls back transparently to fixed-width PencilBrush for mouse or constant-pressure hardware.
 */
export class PressurePenBrush extends PencilBrush {
  constructor(canvas, stylusSettings = DEFAULT_STYLUS_SETTINGS) {
    super(canvas)
    this.stylusSettings = normalizeStylusSettings(stylusSettings)
    this._pressurePoints = []
    this._activePointerType = 'mouse'
    this._hasVariablePressure = false
    this._firstObservedPressure = null
  }

  setStylusSettings(nextSettings) {
    this.stylusSettings = normalizeStylusSettings(nextSettings)
    this.decimate = Math.max(0.4, this.stylusSettings.smoothing * 2.2)
  }

  _computeSampleWidth(telemetry) {
    if (!telemetry.isPen || !this.stylusSettings.pressureEnabled) {
      return this.width
    }
    return mapPressureToWidth(
      telemetry.pressure,
      this.stylusSettings,
      this.width,
      telemetry,
    )
  }

  _trackPressureSample(telemetry, sceneX, sceneY) {
    const width = this._computeSampleWidth(telemetry)
    if (telemetry.isPen && telemetry.hasPressure) {
      if (this._firstObservedPressure === null) {
        this._firstObservedPressure = telemetry.pressure
      } else if (
        Math.abs(telemetry.pressure - this._firstObservedPressure) > 0.02
      ) {
        this._hasVariablePressure = true
      }
    }
    this._pressurePoints.push({ x: sceneX, y: sceneY, width })
  }

  _isVariablePressureStroke() {
    return (
      this._activePointerType === 'pen' &&
      this.stylusSettings.pressureEnabled &&
      this._hasVariablePressure &&
      this._pressurePoints.length >= 2
    )
  }

  _renderVariablePressurePreview() {
    const ctx = this.canvas?.contextTop
    if (!ctx || this._pressurePoints.length < 2) {
      return
    }
    this.canvas.clearContext(ctx)
    this._saveAndTransform(ctx)
    ctx.fillStyle = this.color
    ctx.strokeStyle = this.color
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const pts = this._pressurePoints
    for (let i = 1; i < pts.length; i += 1) {
      const p0 = pts[i - 1]
      const p1 = pts[i]
      ctx.beginPath()
      ctx.lineWidth = (p0.width + p1.width) / 2
      ctx.moveTo(p0.x, p0.y)
      ctx.lineTo(p1.x, p1.y)
      ctx.stroke()
    }
    ctx.restore()
  }

  onMouseDown(pointer, options) {
    if (!this.canvas._isMainEvent(options.e)) {
      return
    }
    const telemetry = extractStylusTelemetry(options.e)
    this._activePointerType = telemetry.pointerType
    this._pressurePoints = []
    this._hasVariablePressure = false
    this._firstObservedPressure = null
    this._trackPressureSample(telemetry, pointer.x, pointer.y)

    super.onMouseDown(pointer, options)
  }

  onMouseMove(pointer, options) {
    if (!this.canvas._isMainEvent(options.e)) {
      return
    }
    const coalesced = extractCoalescedPointerEvents(options.e)

    if (coalesced.length > 1) {
      for (let i = 0; i < coalesced.length; i += 1) {
        const sample = coalesced[i]
        const scenePt = this.canvas.getScenePoint(sample)
        const telemetry = extractStylusTelemetry(sample)
        this._trackPressureSample(telemetry, scenePt.x, scenePt.y)
        this._addPoint(new Point(scenePt.x, scenePt.y))
      }
      if (this._isVariablePressureStroke()) {
        this._renderVariablePressurePreview()
        return
      }
      this.canvas.clearContext(this.canvas.contextTop)
      this._render()
      return
    }

    const telemetry = extractStylusTelemetry(options.e)
    this._trackPressureSample(telemetry, pointer.x, pointer.y)

    if (this._isVariablePressureStroke()) {
      this._addPoint(pointer)
      this._renderVariablePressurePreview()
      return
    }

    super.onMouseMove(pointer, options)
  }

  onMouseUp(options) {
    if (!this.canvas._isMainEvent(options.e)) {
      return false
    }

    if (this._isVariablePressureStroke()) {
      const smoothed = smoothPointerPoints(
        this._pressurePoints,
        this.stylusSettings.smoothing,
      )
      const svgOutline = buildVariableWidthOutlineSvg(smoothed)
      this.canvas.clearContext(this.canvas.contextTop)

      if (svgOutline) {
        const path = new Path(svgOutline, {
          fill: this.color,
          stroke: null,
          strokeWidth: 0,
          erasable: true,
          selectable: false,
          evented: false,
          inkspaceType: 'pen-stroke',
        })
        this.canvas.fire('before:path:created', { path })
        this.canvas.add(path)
        path.setCoords()
        this.canvas.requestRenderAll()
        this.canvas.fire('path:created', { path })
      }

      this._pressurePoints = []
      this._hasVariablePressure = false
      this._firstObservedPressure = null
      this._reset()
      return false
    }

    this._pressurePoints = []
    this._hasVariablePressure = false
    this._firstObservedPressure = null
    return super.onMouseUp(options)
  }
}
