import { EraserBrush } from '@erase2d/fabric'

export const MIN_ERASER_WIDTH = 5
export const DEFAULT_ERASER_WIDTH = 25
export const MAX_ERASER_WIDTH = 80

/**
 * Clamps eraser width to the supported [5, 80] px range.
 */
export function clampEraserWidth(width) {
  const numeric = Number(width)
  if (!Number.isFinite(numeric)) {
    return DEFAULT_ERASER_WIDTH
  }
  return Math.min(MAX_ERASER_WIDTH, Math.max(MIN_ERASER_WIDTH, Math.round(numeric)))
}

/**
 * Marks a Fabric object as erasable by @erase2d/fabric.
 */
export function markObjectErasable(obj) {
  if (!obj) {
    return
  }
  if (
    obj.inkspaceType === 'image' ||
    obj.type === 'image' ||
    obj.erasable === false
  ) {
    return
  }
  if (typeof obj.set === 'function') {
    obj.set('erasable', true)
  } else {
    obj.erasable = true
  }
}

/**
 * Ensures all existing objects on a Fabric canvas are marked erasable.
 */
export function markCanvasObjectsErasable(canvas) {
  if (!canvas || typeof canvas.getObjects !== 'function') {
    return
  }
  for (const obj of canvas.getObjects()) {
    markObjectErasable(obj)
  }
}

/**
 * Creates a circular SVG cursor matching the eraser width (clamped to browser cursor limits).
 */
export function createEraserCursor(width = DEFAULT_ERASER_WIDTH) {
  const size = Math.min(32, Math.max(12, Math.round(width)))
  const half = size / 2
  const radius = half - 1.5
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${half}" cy="${half}" r="${radius}" fill="rgba(255,255,255,0.65)" stroke="#171717" stroke-width="1.5"/></svg>`
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${Math.round(half)} ${Math.round(half)}, crosshair`
}

/**
 * Creates and configures an @erase2d/fabric EraserBrush for the given canvas.
 */
export function createEraserBrush(canvas, width = DEFAULT_ERASER_WIDTH) {
  const brush = new EraserBrush(canvas)
  brush.width = clampEraserWidth(width)
  return brush
}
