export const WORKSPACE_EXPAND_THRESHOLD = 160
export const WORKSPACE_EXPAND_CHUNK = 800
export const DEFAULT_WORKSPACE_WIDTH = 1280
export const DEFAULT_WORKSPACE_HEIGHT = 720
export const EDGE_SCROLL_MARGIN_PX = 48
export const EDGE_SCROLL_MAX_SPEED_PX = 14

function toFiniteNumber(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

/**
 * Computes initial logical workspace bounds in world coordinates from the
 * current visible canvas dimensions and Fabric viewportTransform.
 */
export function createInitialWorkspaceBounds({
  width = DEFAULT_WORKSPACE_WIDTH,
  height = DEFAULT_WORKSPACE_HEIGHT,
  viewportTransform = [1, 0, 0, 1, 0, 0],
} = {}) {
  const safeWidth = Math.max(1, toFiniteNumber(width, DEFAULT_WORKSPACE_WIDTH))
  const safeHeight = Math.max(1, toFiniteNumber(height, DEFAULT_WORKSPACE_HEIGHT))
  const vpt = Array.isArray(viewportTransform)
    ? viewportTransform
    : [1, 0, 0, 1, 0, 0]
  const zoomX = Math.max(0.1, toFiniteNumber(vpt[0], 1))
  const zoomY = Math.max(0.1, toFiniteNumber(vpt[3], 1))
  const tx = toFiniteNumber(vpt[4], 0)
  const ty = toFiniteNumber(vpt[5], 0)

  const minX = (0 - tx) / zoomX
  const minY = (0 - ty) / zoomY
  const maxX = (safeWidth - tx) / zoomX
  const maxY = (safeHeight - ty) / zoomY

  return {
    minX: Math.min(minX, maxX),
    minY: Math.min(minY, maxY),
    maxX: Math.max(minX, maxX),
    maxY: Math.max(minY, maxY),
  }
}

/**
 * Expands logical workspace bounds in O(1) when a world-space point approaches
 * or crosses any of the four boundaries. Supports negative coordinates,
 * diagonal corners, and large single-step pointer jumps.
 */
export function expandBoundsForPoint(
  bounds,
  point,
  {
    threshold = WORKSPACE_EXPAND_THRESHOLD,
    chunk = WORKSPACE_EXPAND_CHUNK,
  } = {},
) {
  if (!bounds || !point) {
    return { bounds, expanded: false, directions: [] }
  }

  const x = toFiniteNumber(point.x, NaN)
  const y = toFiniteNumber(point.y, NaN)
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return { bounds, expanded: false, directions: [] }
  }

  const safeThreshold = Math.max(0, toFiniteNumber(threshold, WORKSPACE_EXPAND_THRESHOLD))
  const safeChunk = Math.max(1, toFiniteNumber(chunk, WORKSPACE_EXPAND_CHUNK))

  let { minX, minY, maxX, maxY } = bounds
  const directions = []

  if (x - minX <= safeThreshold) {
    const deficit = safeThreshold - (x - minX)
    const steps = Math.max(1, Math.ceil((deficit + 1) / safeChunk))
    minX -= steps * safeChunk
    directions.push('left')
  }

  if (maxX - x <= safeThreshold) {
    const deficit = safeThreshold - (maxX - x)
    const steps = Math.max(1, Math.ceil((deficit + 1) / safeChunk))
    maxX += steps * safeChunk
    directions.push('right')
  }

  if (y - minY <= safeThreshold) {
    const deficit = safeThreshold - (y - minY)
    const steps = Math.max(1, Math.ceil((deficit + 1) / safeChunk))
    minY -= steps * safeChunk
    directions.push('top')
  }

  if (maxY - y <= safeThreshold) {
    const deficit = safeThreshold - (maxY - y)
    const steps = Math.max(1, Math.ceil((deficit + 1) / safeChunk))
    maxY += steps * safeChunk
    directions.push('bottom')
  }

  if (directions.length === 0) {
    return { bounds, expanded: false, directions: [] }
  }

  return {
    bounds: { minX, minY, maxX, maxY },
    expanded: true,
    directions,
  }
}

/**
 * Expands logical workspace bounds to accommodate an object's world-space
 * bounding rectangle ({ left, top, width, height }).
 */
export function expandBoundsForRect(
  bounds,
  rect,
  {
    threshold = WORKSPACE_EXPAND_THRESHOLD,
    chunk = WORKSPACE_EXPAND_CHUNK,
  } = {},
) {
  if (!bounds || !rect) {
    return { bounds, expanded: false, directions: [] }
  }

  const left = toFiniteNumber(rect.left, NaN)
  const top = toFiniteNumber(rect.top, NaN)
  const width = Math.max(0, toFiniteNumber(rect.width, 0))
  const height = Math.max(0, toFiniteNumber(rect.height, 0))
  if (!Number.isFinite(left) || !Number.isFinite(top)) {
    return { bounds, expanded: false, directions: [] }
  }

  const first = expandBoundsForPoint(
    bounds,
    { x: left, y: top },
    { threshold, chunk },
  )
  const second = expandBoundsForPoint(
    first.bounds,
    { x: left + width, y: top + height },
    { threshold, chunk },
  )

  if (!first.expanded && !second.expanded) {
    return { bounds, expanded: false, directions: [] }
  }

  const directions = Array.from(
    new Set([...first.directions, ...second.directions]),
  )
  return {
    bounds: second.bounds,
    expanded: true,
    directions,
  }
}

/**
 * Computes logical workspace bounds enclosing a set of saved object rects
 * without mutating any object coordinates or viewportTransform.
 */
export function computeBoundsFromObjects(
  boundsList,
  baseBounds,
  options = {},
) {
  let current = baseBounds || createInitialWorkspaceBounds()
  if (!Array.isArray(boundsList) || boundsList.length === 0) {
    return current
  }
  for (const rect of boundsList) {
    const res = expandBoundsForRect(current, rect, options)
    if (res.expanded) {
      current = res.bounds
    }
  }
  return current
}

/**
 * Computes smooth viewport pan deltas (dx, dy in CSS pixels) when an active
 * drawing pointer approaches any edge of the visible canvas viewport.
 */
export function computeEdgeScrollDelta(
  viewportPoint,
  viewportSize,
  {
    marginPx = EDGE_SCROLL_MARGIN_PX,
    maxSpeedPx = EDGE_SCROLL_MAX_SPEED_PX,
  } = {},
) {
  if (!viewportPoint || !viewportSize) {
    return { dx: 0, dy: 0, active: false }
  }
  const x = toFiniteNumber(viewportPoint.x, NaN)
  const y = toFiniteNumber(viewportPoint.y, NaN)
  const width = toFiniteNumber(viewportSize.width, 0)
  const height = toFiniteNumber(viewportSize.height, 0)
  if (!Number.isFinite(x) || !Number.isFinite(y) || width <= 0 || height <= 0) {
    return { dx: 0, dy: 0, active: false }
  }

  const margin = Math.max(8, toFiniteNumber(marginPx, EDGE_SCROLL_MARGIN_PX))
  const maxSpeed = Math.max(1, toFiniteNumber(maxSpeedPx, EDGE_SCROLL_MAX_SPEED_PX))
  let dx = 0
  let dy = 0

  if (x >= width - margin) {
    const ratio = Math.min(1, Math.max(0, (x - (width - margin)) / margin))
    dx = -(1 + ratio * (maxSpeed - 1))
  } else if (x <= margin) {
    const ratio = Math.min(1, Math.max(0, (margin - x) / margin))
    dx = 1 + ratio * (maxSpeed - 1)
  }

  if (y >= height - margin) {
    const ratio = Math.min(1, Math.max(0, (y - (height - margin)) / margin))
    dy = -(1 + ratio * (maxSpeed - 1))
  } else if (y <= margin) {
    const ratio = Math.min(1, Math.max(0, (margin - y) / margin))
    dy = 1 + ratio * (maxSpeed - 1)
  }

  // Clamp diagonal corner velocity so corner panning never accelerates past maxSpeed
  const mag = Math.hypot(dx, dy)
  if (mag > maxSpeed) {
    const scale = maxSpeed / mag
    dx *= scale
    dy *= scale
  }

  dx = dx === 0 ? 0 : Math.round(dx)
  dy = dy === 0 ? 0 : Math.round(dy)

  return {
    dx,
    dy,
    active: dx !== 0 || dy !== 0,
  }
}
