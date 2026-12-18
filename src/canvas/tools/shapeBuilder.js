import { Circle, Group, Line, Rect, Triangle } from 'fabric'
import { hexToRgba } from '../../utils/color.js'
import { markObjectErasable } from './eraserAdapter.js'

export const SHAPE_TOOLS = new Set([
  'rectangle',
  'circle',
  'triangle',
  'line',
  'arrow',
])

export const SHAPE_TOOL_LABELS = {
  rectangle: 'Rectangle',
  circle: 'Circle',
  triangle: 'Triangle',
  line: 'Line',
  arrow: 'Arrow',
}

export const DEFAULT_SHAPE_SETTINGS = {
  strokeColor: '#171717',
  strokeWidth: 2,
  strokeOpacity: 100,
  fillEnabled: false,
  fillColor: '#4F63D2',
  fillOpacity: 25,
}

export const MIN_SHAPE_SIZE = 4

export function isShapeTool(toolId) {
  return Boolean(toolId && SHAPE_TOOLS.has(toolId))
}

/**
 * Clamps a pointer coordinate within [0, width] x [0, height] canvas bounds.
 */
export function clampPointToCanvas(point, width, height) {
  const x = Math.min(Math.max(0, Number(point?.x) || 0), Math.max(0, width))
  const y = Math.min(Math.max(0, Number(point?.y) || 0), Math.max(0, height))
  return { x, y }
}

/**
 * Computes normalized bounding box geometry for two drag points.
 */
export function computeBoxGeometry(start, end) {
  return {
    left: Math.min(start.x, end.x),
    top: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
}

/**
 * Computes equal-width/height circle geometry anchored at the drag start point.
 */
export function computeCircleGeometry(start, end) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const diameter = Math.max(Math.abs(dx), Math.abs(dy))
  const left = dx >= 0 ? start.x : start.x - diameter
  const top = dy >= 0 ? start.y : start.y - diameter
  return {
    left,
    top,
    radius: diameter / 2,
    diameter,
  }
}

/**
 * Computes Fabric Triangle rotation angle (degrees) pointing from start to end.
 */
export function computeArrowAngle(start, end) {
  return (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI + 90
}

/**
 * Returns true if the dragged shape meets the minimum non-trivial size threshold.
 */
export function isShapeLargeEnough(toolId, start, end) {
  if (!start || !end) {
    return false
  }
  const dx = Math.abs(end.x - start.x)
  const dy = Math.abs(end.y - start.y)

  if (toolId === 'line' || toolId === 'arrow') {
    return Math.hypot(dx, dy) >= MIN_SHAPE_SIZE
  }

  if (toolId === 'circle') {
    return Math.max(dx, dy) >= MIN_SHAPE_SIZE
  }

  return dx >= 2 && dy >= 2 && Math.max(dx, dy) >= MIN_SHAPE_SIZE
}

/**
 * Creates a Fabric.js shape object (or preview) from drag coordinates and style settings.
 */
export function createShapeObject(
  toolId,
  start,
  end,
  settings = DEFAULT_SHAPE_SETTINGS,
  options = {},
) {
  const { isPreview = false } = options
  const stroke = hexToRgba(settings.strokeColor, settings.strokeOpacity)
  const strokeWidth = Math.max(1, Number(settings.strokeWidth) || 2)
  const fill = settings.fillEnabled
    ? hexToRgba(settings.fillColor, settings.fillOpacity)
    : 'transparent'

  const baseProps = {
    selectable: false,
    evented: false,
    strokeUniform: true,
    objectCaching: !isPreview,
  }

  let shape = null

  if (toolId === 'rectangle') {
    const box = computeBoxGeometry(start, end)
    shape = new Rect({
      ...baseProps,
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      fill,
      stroke,
      strokeWidth,
    })
  } else if (toolId === 'circle') {
    const circle = computeCircleGeometry(start, end)
    shape = new Circle({
      ...baseProps,
      left: circle.left,
      top: circle.top,
      radius: circle.radius,
      fill,
      stroke,
      strokeWidth,
    })
  } else if (toolId === 'triangle') {
    const box = computeBoxGeometry(start, end)
    shape = new Triangle({
      ...baseProps,
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      fill,
      stroke,
      strokeWidth,
    })
  } else if (toolId === 'line') {
    shape = new Line([start.x, start.y, end.x, end.y], {
      ...baseProps,
      stroke,
      strokeWidth,
      strokeLineCap: 'round',
    })
  } else if (toolId === 'arrow') {
    const headSize = Math.max(10, strokeWidth * 3.5)
    const angleRad = Math.atan2(end.y - start.y, end.x - start.x)
    const shaftLength = Math.hypot(end.x - start.x, end.y - start.y)
    const trim = Math.min(headSize * 0.55, shaftLength * 0.45)
    const lineEndX = end.x - Math.cos(angleRad) * trim
    const lineEndY = end.y - Math.sin(angleRad) * trim

    const shaft = new Line([start.x, start.y, lineEndX, lineEndY], {
      stroke,
      strokeWidth,
      strokeLineCap: 'round',
      strokeUniform: true,
    })

    const head = new Triangle({
      left: end.x - Math.cos(angleRad) * (headSize * 0.4),
      top: end.y - Math.sin(angleRad) * (headSize * 0.4),
      width: headSize,
      height: headSize,
      angle: computeArrowAngle(start, end),
      fill: stroke,
      stroke,
      strokeWidth: 0,
      originX: 'center',
      originY: 'center',
      strokeUniform: true,
    })

    markObjectErasable(shaft)
    markObjectErasable(head)

    shape = new Group([shaft, head], {
      ...baseProps,
      inkspaceType: 'arrow',
    })
    shape.set('erasable', 'deep')
  }

  if (shape && toolId !== 'arrow') {
    markObjectErasable(shape)
  }

  return shape
}

/**
 * Updates appearance properties on a selected Fabric shape or Arrow group.
 */
export function applyShapeAppearanceUpdate(obj, settings) {
  if (!obj || !settings) {
    return
  }

  const stroke = hexToRgba(settings.strokeColor, settings.strokeOpacity)
  const strokeWidth = Math.max(1, Number(settings.strokeWidth) || 2)
  const fill = settings.fillEnabled
    ? hexToRgba(settings.fillColor, settings.fillOpacity)
    : 'transparent'

  if (obj.inkspaceType === 'arrow' && typeof obj.getObjects === 'function') {
    const [shaft, head] = obj.getObjects()
    if (shaft) {
      shaft.set({ stroke, strokeWidth })
    }
    if (head) {
      const headSize = Math.max(10, strokeWidth * 3.5)
      head.set({
        fill: stroke,
        stroke,
        width: headSize,
        height: headSize,
      })
    }
    obj.set('dirty', true)
    return
  }

  const isLine = obj.type === 'line' || obj.type === 'path'
  obj.set({
    stroke,
    strokeWidth,
    ...(isLine ? {} : { fill }),
  })
}
