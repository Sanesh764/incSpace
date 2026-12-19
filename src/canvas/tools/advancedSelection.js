import { ActiveSelection, Group } from 'fabric'

export const DEFAULT_SNAPPING_SETTINGS = {
  snapToGrid: false,
  smartGuides: true,
  gridSize: 20,
  tolerance: 8,
}

const ATOMIC_GROUP_TYPES = new Set([
  'code-block',
  'arrow',
  'dsa-node',
  'dsa-edge',
  'library-shape',
  'uml-class',
  'smart-connector',
])

/**
 * Ray-casting point-in-polygon check for freeform lasso selection.
 */
export function isPointInPolygon(point, polygon) {
  if (!point || !Array.isArray(polygon) || polygon.length < 3) {
    return false
  }
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x
    const yi = polygon[i].y
    const xj = polygon[j].x
    const yj = polygon[j].y
    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

/**
 * Selects all canvas objects whose center or bounding corners lie inside the lasso polygon.
 */
export function selectObjectsInLasso(canvas, lassoPoints) {
  if (!canvas || !Array.isArray(lassoPoints) || lassoPoints.length < 3) {
    return []
  }

  const candidates = canvas.getObjects().filter((obj) => {
    if (!obj || obj.visible === false || obj.inkspacePreview) {
      return false
    }
    const center =
      typeof obj.getCenterPoint === 'function'
        ? obj.getCenterPoint()
        : { x: obj.left ?? 0, y: obj.top ?? 0 }
    if (isPointInPolygon(center, lassoPoints)) {
      return true
    }
    const rect =
      typeof obj.getBoundingRect === 'function'
        ? obj.getBoundingRect()
        : {
            left: obj.left ?? 0,
            top: obj.top ?? 0,
            width: obj.width ?? 0,
            height: obj.height ?? 0,
          }
    const corners = [
      { x: rect.left, y: rect.top },
      { x: rect.left + rect.width, y: rect.top },
      { x: rect.left + rect.width, y: rect.top + rect.height },
      { x: rect.left, y: rect.top + rect.height },
    ]
    return corners.some((c) => isPointInPolygon(c, lassoPoints))
  })

  for (const obj of candidates) {
    obj.set({ selectable: true, evented: true })
  }

  if (candidates.length === 0) {
    canvas.discardActiveObject?.()
    canvas.requestRenderAll?.()
    return []
  }
  if (candidates.length === 1) {
    canvas.setActiveObject?.(candidates[0])
    canvas.requestRenderAll?.()
    return candidates
  }

  const selection = new ActiveSelection(candidates, { canvas })
  canvas.setActiveObject?.(selection)
  canvas.requestRenderAll?.()
  return candidates
}

/**
 * Selects all interactive objects on the canvas using ActiveSelection.
 */
export function selectAllObjects(canvas) {
  if (!canvas) return []
  const objs = canvas
    .getObjects()
    .filter((o) => o && o.visible !== false && !o.inkspacePreview)
  for (const o of objs) {
    o.set({ selectable: true, evented: true })
  }
  if (objs.length === 0) return []
  if (objs.length === 1) {
    canvas.setActiveObject?.(objs[0])
  } else {
    canvas.setActiveObject?.(new ActiveSelection(objs, { canvas }))
  }
  canvas.requestRenderAll?.()
  return objs
}

/**
 * Selects every node and edge belonging to a single DSA diagramId so the entire
 * Graph, Binary Tree, or Linked List can be moved together.
 */
export function selectEntireDsaDiagram(canvas, diagramId) {
  if (!canvas || !diagramId) return []
  const members = canvas
    .getObjects()
    .filter((o) => o && o.diagramId === diagramId)
  if (members.length === 0) return []

  for (const m of members) {
    m.set({ selectable: true, evented: true })
  }

  if (members.length === 1) {
    canvas.setActiveObject?.(members[0])
  } else {
    canvas.setActiveObject?.(new ActiveSelection(members, { canvas }))
  }
  canvas.requestRenderAll?.()
  return members
}

/**
 * Groups an ActiveSelection of 2+ objects into a permanent user Group.
 */
export function groupSelectedObjects(canvas) {
  if (!canvas) return null
  const active = canvas.getActiveObject?.()
  if (
    !active ||
    (active.type !== 'activeselection' && !(active instanceof ActiveSelection))
  ) {
    return null
  }
  const members = active.getObjects().slice()
  if (members.length < 2) {
    return null
  }

  canvas.discardActiveObject?.()
  for (const m of members) {
    canvas.remove(m)
  }

  const group = new Group(members, {
    selectable: true,
    evented: true,
    erasable: false,
    inkspaceType: 'user-group',
  })
  canvas.add(group)
  group.setCoords?.()
  canvas.setActiveObject?.(group)
  canvas.requestRenderAll?.()
  return group
}

/**
 * Ungroups a user-created Group back into independent objects, never breaking
 * internal Code Block, Arrow, or DSA structures.
 */
export function ungroupSelectedObject(canvas) {
  if (!canvas) return []
  const active = canvas.getActiveObject?.()
  if (!active || active.type !== 'group') {
    return []
  }
  if (ATOMIC_GROUP_TYPES.has(active.inkspaceType)) {
    return []
  }
  if (active.inkspaceType && active.inkspaceType !== 'user-group') {
    return []
  }

  const children =
    typeof active.removeAll === 'function'
      ? active.removeAll()
      : active.getObjects().slice()

  canvas.remove(active)
  for (const child of children) {
    child.set({ selectable: true, evented: true })
    canvas.add(child)
    child.setCoords?.()
  }

  if (children.length === 1) {
    canvas.setActiveObject?.(children[0])
  } else if (children.length > 1) {
    canvas.setActiveObject?.(new ActiveSelection(children, { canvas }))
  }
  canvas.requestRenderAll?.()
  return children
}

function getObjBounds(obj) {
  if (typeof obj.getBoundingRect === 'function') {
    return obj.getBoundingRect()
  }
  const w = (obj.width ?? 0) * (obj.scaleX ?? 1)
  const h = (obj.height ?? 0) * (obj.scaleY ?? 1)
  return {
    left: obj.left ?? 0,
    top: obj.top ?? 0,
    width: w,
    height: h,
  }
}

/**
 * Aligns or distributes currently selected objects (2+ in ActiveSelection)
 * relative to the selection bounds.
 */
export function alignSelectedObjects(canvas, alignment) {
  if (!canvas || !alignment) return false
  const active = canvas.getActiveObject?.()
  if (
    !active ||
    (active.type !== 'activeselection' && !(active instanceof ActiveSelection))
  ) {
    return false
  }

  const members = active.getObjects().slice()
  if (members.length < 2) {
    return false
  }

  canvas.discardActiveObject?.()

  const entries = members.map((obj) => ({
    obj,
    bounds: getObjBounds(obj),
  }))

  const minX = Math.min(...entries.map((e) => e.bounds.left))
  const minY = Math.min(...entries.map((e) => e.bounds.top))
  const maxX = Math.max(...entries.map((e) => e.bounds.left + e.bounds.width))
  const maxY = Math.max(...entries.map((e) => e.bounds.top + e.bounds.height))
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2

  if (alignment === 'left') {
    for (const { obj, bounds } of entries) {
      obj.set('left', (obj.left ?? 0) + (minX - bounds.left))
    }
  } else if (alignment === 'center') {
    for (const { obj, bounds } of entries) {
      const objCenter = bounds.left + bounds.width / 2
      obj.set('left', (obj.left ?? 0) + (centerX - objCenter))
    }
  } else if (alignment === 'right') {
    for (const { obj, bounds } of entries) {
      obj.set('left', (obj.left ?? 0) + (maxX - (bounds.left + bounds.width)))
    }
  } else if (alignment === 'top') {
    for (const { obj, bounds } of entries) {
      obj.set('top', (obj.top ?? 0) + (minY - bounds.top))
    }
  } else if (alignment === 'middle') {
    for (const { obj, bounds } of entries) {
      const objCenter = bounds.top + bounds.height / 2
      obj.set('top', (obj.top ?? 0) + (centerY - objCenter))
    }
  } else if (alignment === 'bottom') {
    for (const { obj, bounds } of entries) {
      obj.set('top', (obj.top ?? 0) + (maxY - (bounds.top + bounds.height)))
    }
  } else if (alignment === 'distribute-h' && entries.length >= 3) {
    const sorted = [...entries].sort((a, b) => a.bounds.left - b.bounds.left)
    const totalW = sorted.reduce((sum, e) => sum + e.bounds.width, 0)
    const gap = Math.max(0, (maxX - minX - totalW) / (sorted.length - 1))
    let cursor = minX
    for (const { obj, bounds } of sorted) {
      obj.set('left', (obj.left ?? 0) + (cursor - bounds.left))
      cursor += bounds.width + gap
    }
  } else if (alignment === 'distribute-v' && entries.length >= 3) {
    const sorted = [...entries].sort((a, b) => a.bounds.top - b.bounds.top)
    const totalH = sorted.reduce((sum, e) => sum + e.bounds.height, 0)
    const gap = Math.max(0, (maxY - minY - totalH) / (sorted.length - 1))
    let cursor = minY
    for (const { obj, bounds } of sorted) {
      obj.set('top', (obj.top ?? 0) + (cursor - bounds.top))
      cursor += bounds.height + gap
    }
  }

  for (const { obj } of entries) {
    obj.setCoords?.()
  }

  canvas.setActiveObject?.(new ActiveSelection(members, { canvas }))
  canvas.requestRenderAll?.()
  return true
}

/**
 * Computes grid-snapped and smart-guide-snapped deltas for a moving object bounds.
 */
export function computeSnappedDelta({
  targetBounds,
  otherBoundsList = [],
  settings = DEFAULT_SNAPPING_SETTINGS,
  zoom = 1,
  bypassSnap = false,
} = {}) {
  if (!targetBounds || bypassSnap) {
    return { dx: 0, dy: 0, guides: [] }
  }

  const tol = (Number(settings.tolerance) || 8) / Math.max(0.1, zoom)
  const grid = Math.max(4, Number(settings.gridSize) || 20)
  let dx = 0
  let dy = 0
  const guides = []

  const tLeft = targetBounds.left
  const tRight = targetBounds.left + targetBounds.width
  const tCenterX = targetBounds.left + targetBounds.width / 2
  const tTop = targetBounds.top
  const tBottom = targetBounds.top + targetBounds.height
  const tCenterY = targetBounds.top + targetBounds.height / 2

  let snappedX = false
  let snappedY = false

  if (settings.smartGuides && otherBoundsList.length > 0) {
    let bestDistX = tol + 1
    let bestDistY = tol + 1
    let guideX = null
    let guideY = null

    for (const ob of otherBoundsList) {
      const oLeft = ob.left
      const oRight = ob.left + ob.width
      const oCenterX = ob.left + ob.width / 2
      const oTop = ob.top
      const oBottom = ob.top + ob.height
      const oCenterY = ob.top + ob.height / 2

      const xPairs = [
        [tLeft, oLeft],
        [tLeft, oRight],
        [tRight, oRight],
        [tRight, oLeft],
        [tCenterX, oCenterX],
      ]
      for (const [a, b] of xPairs) {
        const d = Math.abs(a - b)
        if (d < bestDistX) {
          bestDistX = d
          dx = b - a
          guideX = b
          snappedX = true
        }
      }

      const yPairs = [
        [tTop, oTop],
        [tTop, oBottom],
        [tBottom, oBottom],
        [tBottom, oTop],
        [tCenterY, oCenterY],
      ]
      for (const [a, b] of yPairs) {
        const d = Math.abs(a - b)
        if (d < bestDistY) {
          bestDistY = d
          dy = b - a
          guideY = b
          snappedY = true
        }
      }
    }

    if (snappedX && guideX !== null) {
      guides.push({ axis: 'x', pos: guideX })
    }
    if (snappedY && guideY !== null) {
      guides.push({ axis: 'y', pos: guideY })
    }
  }

  if (settings.snapToGrid) {
    if (!snappedX) {
      const snappedLeft = Math.round(tLeft / grid) * grid
      if (Math.abs(snappedLeft - tLeft) <= tol) {
        dx = snappedLeft - tLeft
      }
    }
    if (!snappedY) {
      const snappedTop = Math.round(tTop / grid) * grid
      if (Math.abs(snappedTop - tTop) <= tol) {
        dy = snappedTop - tTop
      }
    }
  }

  return { dx, dy, guides }
}
