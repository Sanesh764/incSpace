import { Ellipse, Polygon } from 'fabric'
import { hexToRgba } from '../../utils/color.js'
import { markObjectErasable } from './eraserAdapter.js'
import { createShapeObject } from './shapeBuilder.js'

export const SHAPE_ASSIST_HOLD_MS = 400
export const SHAPE_ASSIST_CONFIDENCE_THRESHOLD = 0.72

export function dedupePoints(points = [], minDist = 2) {
  if (!Array.isArray(points) || points.length === 0) return []
  const result = [points[0]]
  for (let i = 1; i < points.length; i += 1) {
    const prev = result[result.length - 1]
    const curr = points[i]
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) >= minDist) {
      result.push(curr)
    }
  }
  return result
}

function perpendicularDistance(pt, lineStart, lineEnd) {
  const dx = lineEnd.x - lineStart.x
  const dy = lineEnd.y - lineStart.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) {
    return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y)
  }
  return Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / len
}

export function douglasPeucker(points, epsilon) {
  if (!Array.isArray(points) || points.length <= 2) return points ?? []
  let maxDist = 0
  let index = 0
  const start = points[0]
  const end = points[points.length - 1]

  for (let i = 1; i < points.length - 1; i += 1) {
    const d = perpendicularDistance(points[i], start, end)
    if (d > maxDist) {
      maxDist = d
      index = i
    }
  }

  if (maxDist > epsilon) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilon)
    const right = douglasPeucker(points.slice(index), epsilon)
    return [...left.slice(0, -1), ...right]
  }
  return [start, end]
}

function computeBoundingBox(points) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return {
    left: minX,
    top: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  }
}

function computePathLength(points) {
  let len = 0
  for (let i = 1; i < points.length; i += 1) {
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }
  return len
}

function polygonArea(pts) {
  if (!pts || pts.length < 3) return 0
  let sum = 0
  for (let i = 0; i < pts.length; i += 1) {
    const p1 = pts[i]
    const p2 = pts[(i + 1) % pts.length]
    sum += p1.x * p2.y - p2.x * p1.y
  }
  return Math.abs(sum) / 2
}

/**
 * Deterministic geometric recognizer for hand-drawn lines, arrows, rectangles, squares,
 * circles, ellipses, triangles, and diamonds. Returns null when confidence is low.
 */
export function recognizeDrawnShape(rawPoints, { minLength = 20 } = {}) {
  const points = dedupePoints(rawPoints, 1.5)
  if (points.length < 3) return null

  const pathLen = computePathLength(points)
  if (pathLen < minLength) return null

  const bbox = computeBoundingBox(points)
  const diag = Math.hypot(bbox.width, bbox.height)
  if (diag < minLength) return null

  const start = points[0]
  const end = points[points.length - 1]
  const endpointDist = Math.hypot(end.x - start.x, end.y - start.y)

  // 1. Straight line check (open path with low max & RMS perpendicular deviation)
  if (endpointDist >= minLength && endpointDist >= diag * 0.72) {
    let maxDev = 0
    let sumSq = 0
    for (const p of points) {
      const d = perpendicularDistance(p, start, end)
      if (d > maxDev) maxDev = d
      sumSq += d * d
    }
    const rmsDev = Math.sqrt(sumSq / points.length)
    const devRatio = maxDev / endpointDist
    const rmsRatio = rmsDev / endpointDist
    if (devRatio <= 0.14 && rmsRatio <= 0.08) {
      const penalty = Math.max(devRatio * 1.8, rmsRatio * 2.5)
      const confidence = Math.max(0, Math.min(1, 1 - penalty))
      if (confidence >= SHAPE_ASSIST_CONFIDENCE_THRESHOLD) {
        return {
          type: 'line',
          start: { x: start.x, y: start.y },
          end: { x: end.x, y: end.y },
          confidence,
        }
      }
    }
  }

  // 2. Continuous-stroke Arrow check (straight shaft up to tip + short V-head at end)
  const minTipIdx = Math.floor(points.length * 0.4)
  const maxTipIdx = points.length - 3
  if (maxTipIdx > minTipIdx) {
    let tipIdx = minTipIdx
    let maxDistFromStart = -1
    for (let i = minTipIdx; i <= maxTipIdx; i += 1) {
      const d = Math.hypot(points[i].x - start.x, points[i].y - start.y)
      if (d > maxDistFromStart) {
        maxDistFromStart = d
        tipIdx = i
      }
    }
    const shaftEnd = points[tipIdx]
    const shaftLen = maxDistFromStart
    if (shaftLen >= minLength * 0.85) {
      let maxShaftDev = 0
      for (let i = 0; i <= tipIdx; i += 1) {
        const d = perpendicularDistance(points[i], start, shaftEnd)
        if (d > maxShaftDev) maxShaftDev = d
      }
      const headLen = computePathLength(points.slice(tipIdx))
      const tipDist = Math.hypot(end.x - shaftEnd.x, end.y - shaftEnd.y)
      if (
        maxShaftDev / shaftLen <= 0.1 &&
        headLen >= 10 &&
        headLen <= shaftLen * 0.75 &&
        tipDist <= headLen * 0.85
      ) {
        return {
          type: 'arrow',
          start: { x: start.x, y: start.y },
          end: { x: shaftEnd.x, y: shaftEnd.y },
          confidence: 0.85,
        }
      }
    }
  }

  // 3. Closed shapes (circle, ellipse, triangle, diamond, square, rectangle)
  const isClosed = endpointDist <= Math.max(28, diag * 0.3)
  if (!isClosed || bbox.width < 16 || bbox.height < 16) {
    return null
  }

  // Circle / Ellipse via normalized radial variance
  const cx = bbox.left + bbox.width / 2
  const cy = bbox.top + bbox.height / 2
  const rx = bbox.width / 2
  const ry = bbox.height / 2
  const normRadii = points.map((p) =>
    Math.hypot((p.x - cx) / rx, (p.y - cy) / ry),
  )
  const meanR = normRadii.reduce((s, r) => s + r, 0) / normRadii.length
  const varianceR =
    normRadii.reduce((s, r) => s + (r - meanR) ** 2, 0) / normRadii.length
  const radialCv = Math.sqrt(varianceR) / Math.max(0.01, meanR)

  const aspectRatio = Math.min(bbox.width, bbox.height) / Math.max(bbox.width, bbox.height)

  if (radialCv <= 0.11) {
    const confidence = Math.max(0, Math.min(1, 1 - radialCv * 1.4))
    if (confidence >= SHAPE_ASSIST_CONFIDENCE_THRESHOLD) {
      if (aspectRatio >= 0.82) {
        const radius = (rx + ry) / 2
        return {
          type: 'circle',
          cx,
          cy,
          radius,
          left: cx - radius,
          top: cy - radius,
          confidence,
        }
      }
      return {
        type: 'ellipse',
        cx,
        cy,
        rx,
        ry,
        left: bbox.left,
        top: bbox.top,
        width: bbox.width,
        height: bbox.height,
        confidence,
      }
    }
  }

  // Polygon simplification for Triangle / Diamond / Rectangle / Square
  const simplified = douglasPeucker(points, Math.max(6, diag * 0.07))
  const vertices =
    simplified.length > 3 &&
    Math.hypot(
      simplified[0].x - simplified[simplified.length - 1].x,
      simplified[0].y - simplified[simplified.length - 1].y,
    ) <= Math.max(28, diag * 0.3)
      ? simplified.slice(0, -1)
      : simplified

  const area = polygonArea(vertices)
  const bboxArea = bbox.width * bbox.height
  const fillRatio = area / Math.max(1, bboxArea)

  if (vertices.length === 3 && fillRatio >= 0.3 && fillRatio <= 0.72) {
    return {
      type: 'triangle',
      left: bbox.left,
      top: bbox.top,
      width: bbox.width,
      height: bbox.height,
      confidence: 0.86,
    }
  }

  if (vertices.length === 4) {
    // Diamond check: vertices sit near the 4 midpoints of the bounding box
    const midpoints = [
      { x: cx, y: bbox.top },
      { x: bbox.left + bbox.width, y: cy },
      { x: cx, y: bbox.top + bbox.height },
      { x: bbox.left, y: cy },
    ]
    const avgMidDist =
      vertices.reduce((sum, v) => {
        const nearest = Math.min(
          ...midpoints.map((m) => Math.hypot(v.x - m.x, v.y - m.y)),
        )
        return sum + nearest
      }, 0) / 4

    if (fillRatio >= 0.36 && fillRatio <= 0.68 && avgMidDist <= diag * 0.16) {
      return {
        type: 'diamond',
        left: bbox.left,
        top: bbox.top,
        width: bbox.width,
        height: bbox.height,
        confidence: 0.84,
      }
    }

    if (fillRatio >= 0.7) {
      return {
        type: aspectRatio >= 0.84 ? 'square' : 'rectangle',
        left: bbox.left,
        top: bbox.top,
        width: bbox.width,
        height: bbox.height,
        confidence: 0.88,
      }
    }
  }

  return null
}

/**
 * Converts a recognized shape descriptor into a clean, editable Fabric.js vector object.
 */
export function buildRecognizedFabricObject(
  recognized,
  { strokeColor = '#171717', strokeWidth = 3, strokeOpacity = 100 } = {},
) {
  if (!recognized) return null
  const settings = {
    strokeColor,
    strokeWidth,
    strokeOpacity,
    fillEnabled: false,
    fillColor: strokeColor,
    fillOpacity: 20,
  }
  const stroke = hexToRgba(strokeColor, strokeOpacity)

  let result = null
  switch (recognized.type) {
    case 'line':
      result = createShapeObject('line', recognized.start, recognized.end, settings)
      break
    case 'arrow':
      result = createShapeObject('arrow', recognized.start, recognized.end, settings)
      break
    case 'rectangle':
      result = createShapeObject(
        'rectangle',
        { x: recognized.left, y: recognized.top },
        { x: recognized.left + recognized.width, y: recognized.top + recognized.height },
        settings,
      )
      break
    case 'square': {
      const size = (recognized.width + recognized.height) / 2
      result = createShapeObject(
        'rectangle',
        { x: recognized.left, y: recognized.top },
        { x: recognized.left + size, y: recognized.top + size },
        settings,
      )
      break
    }
    case 'triangle':
      result = createShapeObject(
        'triangle',
        { x: recognized.left, y: recognized.top },
        { x: recognized.left + recognized.width, y: recognized.top + recognized.height },
        settings,
      )
      break
    case 'circle':
      result = createShapeObject(
        'circle',
        { x: recognized.left, y: recognized.top },
        { x: recognized.left + recognized.radius * 2, y: recognized.top + recognized.radius * 2 },
        settings,
      )
      break
    case 'ellipse': {
      const obj = new Ellipse({
        left: recognized.left,
        top: recognized.top,
        rx: recognized.rx,
        ry: recognized.ry,
        originX: 'left',
        originY: 'top',
        fill: 'transparent',
        stroke,
        strokeWidth,
        selectable: false,
        evented: false,
        inkspaceType: 'ellipse',
      })
      markObjectErasable(obj)
      result = obj
      break
    }
    case 'diamond': {
      const w = recognized.width
      const h = recognized.height
      const obj = new Polygon(
        [
          { x: w / 2, y: 0 },
          { x: w, y: h / 2 },
          { x: w / 2, y: h },
          { x: 0, y: h / 2 },
        ],
        {
          left: recognized.left,
          top: recognized.top,
          originX: 'left',
          originY: 'top',
          fill: 'transparent',
          stroke,
          strokeWidth,
          selectable: false,
          evented: false,
          inkspaceType: 'diamond',
        },
      )
      markObjectErasable(obj)
      result = obj
      break
    }
    default:
      return null
  }
  if (result && !result.inkspaceType) {
    result.set('inkspaceType', recognized.type)
  }
  return result
}

export const SHAPE_ASSIST_HOLD_TOLERANCE_PX = 8
export const SHAPE_ASSIST_UNLOCK_TOLERANCE_PX = 16

/**
 * Coordinates the Smart Shape Assist draw-and-hold gesture lifecycle independently
 * of React closures, handling endpoint pause detection, zoom-normalized tolerances,
 * preview callbacks, cancellation cleanup, and final path replacement.
 */
export function createShapeAssistController({
  holdMs = SHAPE_ASSIST_HOLD_MS,
  setTimer = (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimer = (id) => globalThis.clearTimeout(id),
  onPreview = null,
  onClearPreview = null,
} = {}) {
  let enabled = false
  let isActive = false
  let points = []
  let holdAnchor = null
  let recognized = null
  let timerId = null

  const stopTimer = () => {
    if (timerId !== null) {
      clearTimer(timerId)
      timerId = null
    }
  }

  const scheduleHold = () => {
    stopTimer()
    if (!enabled || !isActive) return
    timerId = setTimer(() => {
      timerId = null
      if (!enabled || !isActive) return
      const result = recognizeDrawnShape(points)
      recognized = result
      if (result) {
        onPreview?.(result)
      }
    }, holdMs)
  }

  const cancel = () => {
    stopTimer()
    isActive = false
    points = []
    holdAnchor = null
    const hadRecognized = Boolean(recognized)
    recognized = null
    if (hadRecognized) {
      onClearPreview?.()
    }
  }

  const setEnabled = (nextEnabled) => {
    const resolved = Boolean(nextEnabled)
    if (enabled === resolved) return
    enabled = resolved
    if (!enabled) {
      cancel()
    }
  }

  const onPointerDown = (pt) => {
    if (!enabled || !pt) return
    stopTimer()
    isActive = true
    points = [{ x: pt.x, y: pt.y }]
    holdAnchor = { x: pt.x, y: pt.y }
    recognized = null
    scheduleHold()
  }

  const onPointerMove = (pt, zoom = 1) => {
    if (!enabled || !isActive || !pt) return
    const safeZoom = Math.max(0.1, Number(zoom) || 1)
    const last = points[points.length - 1]
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
      points.push({ x: pt.x, y: pt.y })
    }

    if (!holdAnchor) {
      holdAnchor = { x: pt.x, y: pt.y }
      scheduleHold()
      return
    }

    const screenDist =
      Math.hypot(pt.x - holdAnchor.x, pt.y - holdAnchor.y) * safeZoom

    if (recognized) {
      if (screenDist > SHAPE_ASSIST_UNLOCK_TOLERANCE_PX) {
        recognized = null
        holdAnchor = { x: pt.x, y: pt.y }
        onClearPreview?.()
        scheduleHold()
      } else {
        onPreview?.(recognized)
      }
      return
    }

    if (screenDist > SHAPE_ASSIST_HOLD_TOLERANCE_PX) {
      holdAnchor = { x: pt.x, y: pt.y }
      scheduleHold()
    }
  }

  const onPointerUp = () => {
    stopTimer()
    isActive = false
  }

  const consumeForPathCreated = (pathObj, brushSettings = {}) => {
    stopTimer()
    isActive = false
    const matched = recognized
    points = []
    holdAnchor = null
    recognized = null

    if (!enabled || !matched || !pathObj) {
      return null
    }

    const vectorObj = buildRecognizedFabricObject(matched, {
      strokeColor: brushSettings?.color ?? '#171717',
      strokeWidth: brushSettings?.thickness ?? 3,
      strokeOpacity: brushSettings?.opacity ?? 100,
    })

    if (!vectorObj) return null
    return { recognized: matched, vectorObj }
  }

  return {
    setEnabled,
    isEnabled: () => enabled,
    getState: () => ({
      enabled,
      isActive,
      pointCount: points.length,
      recognized,
      hasPendingTimer: timerId !== null,
    }),
    onPointerDown,
    onPointerMove,
    onPointerUp,
    cancel,
    consumeForPathCreated,
  }
}
