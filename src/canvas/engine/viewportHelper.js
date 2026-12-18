export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 4.0
export const DEFAULT_ZOOM = 1.0
export const ZOOM_STEP_FACTOR = 1.2

/**
 * Clamps a zoom factor to [0.1, 4.0].
 */
export function clampZoom(zoom) {
  const numeric = Number(zoom)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return DEFAULT_ZOOM
  }
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, numeric))
}

/**
 * Computes the next zoom level for Zoom In / Zoom Out button clicks.
 */
export function computeSteppedZoom(currentZoom, direction) {
  const safe = clampZoom(currentZoom)
  const next =
    direction === 'in' ? safe * ZOOM_STEP_FACTOR : safe / ZOOM_STEP_FACTOR
  return clampZoom(next)
}

/**
 * Computes the next zoom level for mouse wheel deltaY.
 */
export function computeWheelZoom(currentZoom, deltaY) {
  const safe = clampZoom(currentZoom)
  const factor = Math.exp(-deltaY * 0.0015)
  return clampZoom(safe * factor)
}

/**
 * Formats a zoom factor as an integer percentage (e.g. 1.0 -> 100).
 */
export function formatZoomPercent(zoom) {
  return Math.round(clampZoom(zoom) * 100)
}

/**
 * Applies an unbounded relative pan (dx, dy in viewport pixels) to a Fabric viewportTransform.
 */
export function applyRelativePan(viewportTransform, dx, dy) {
  const vpt = Array.isArray(viewportTransform)
    ? [...viewportTransform]
    : [1, 0, 0, 1, 0, 0]
  vpt[4] = (Number(vpt[4]) || 0) + (Number(dx) || 0)
  vpt[5] = (Number(vpt[5]) || 0) + (Number(dy) || 0)
  return vpt
}

/**
 * Converts a viewport point (px) into logical scene coordinates using viewportTransform.
 */
export function viewportToScenePoint(point, viewportTransform) {
  const vpt = Array.isArray(viewportTransform)
    ? viewportTransform
    : [1, 0, 0, 1, 0, 0]
  const zoomX = vpt[0] || 1
  const zoomY = vpt[3] || 1
  const tx = vpt[4] || 0
  const ty = vpt[5] || 0
  return {
    x: ((Number(point?.x) || 0) - tx) / zoomX,
    y: ((Number(point?.y) || 0) - ty) / zoomY,
  }
}

/**
 * Normalizes a potentially huge background translation offset into [0, spacing)
 * so CSS repeating backgrounds stay crisp and continuous at any pan distance.
 */
export function normalizePatternOffset(offset, spacing) {
  if (!Number.isFinite(spacing) || spacing <= 0) {
    return 0
  }
  const mod = offset % spacing
  return mod < 0 ? mod + spacing : mod
}

/**
 * Computes a Fabric viewportTransform [zoom, 0, 0, zoom, tx, ty] that fits
 * all object bounding boxes into the viewport with padding, or resets to 100%
 * at origin when the canvas is empty.
 */
export function computeFitViewportTransform(
  boundsList,
  viewportWidth,
  viewportHeight,
  padding = 48,
) {
  if (
    !Array.isArray(boundsList) ||
    boundsList.length === 0 ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return {
      zoom: DEFAULT_ZOOM,
      viewportTransform: [1, 0, 0, 1, 0, 0],
    }
  }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const box of boundsList) {
    if (!box) {
      continue
    }
    const left = Number(box.left) || 0
    const top = Number(box.top) || 0
    const width = Math.max(0, Number(box.width) || 0)
    const height = Math.max(0, Number(box.height) || 0)

    if (left < minX) minX = left
    if (top < minY) minY = top
    if (left + width > maxX) maxX = left + width
    if (top + height > maxY) maxY = top + height
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return {
      zoom: DEFAULT_ZOOM,
      viewportTransform: [1, 0, 0, 1, 0, 0],
    }
  }

  const contentWidth = Math.max(1, maxX - minX)
  const contentHeight = Math.max(1, maxY - minY)
  const availableWidth = Math.max(20, viewportWidth - padding * 2)
  const availableHeight = Math.max(20, viewportHeight - padding * 2)

  const zoom = clampZoom(
    Math.min(availableWidth / contentWidth, availableHeight / contentHeight),
  )

  const contentCenterX = minX + contentWidth / 2
  const contentCenterY = minY + contentHeight / 2
  const translateX = viewportWidth / 2 - contentCenterX * zoom
  const translateY = viewportHeight / 2 - contentCenterY * zoom

  return {
    zoom,
    viewportTransform: [zoom, 0, 0, zoom, translateX, translateY],
  }
}
