import { CUSTOM_SERIALIZATION_PROPS } from '../engine/canvasSnapshot.js'

export const PASTE_OFFSET_PX = 20

/**
 * Deep-clones plain serializable clipboard data.
 */
export function cloneClipboardData(data) {
  if (!data) {
    return null
  }
  return JSON.parse(JSON.stringify(data))
}

/**
 * Serializes the active Fabric object (or ActiveSelection) into plain JSON
 * preserving custom InkSpace properties and Erase2D ClippingGroup data.
 */
export function serializeSelectionForClipboard(activeObject) {
  if (!activeObject) {
    return null
  }

  const isMulti =
    activeObject.type === 'activeselection' &&
    typeof activeObject.getObjects === 'function'

  if (isMulti) {
    const children = activeObject.getObjects()
    if (!children || children.length === 0) {
      return null
    }
    const groupLeft = activeObject.left ?? 0
    const groupTop = activeObject.top ?? 0
    const objects = children.map((child) => {
      const json = child.toObject(CUSTOM_SERIALIZATION_PROPS)
      // Convert group-relative coords back to scene coords
      json.left = (json.left ?? 0) + groupLeft
      json.top = (json.top ?? 0) + groupTop
      return cloneClipboardData(json)
    })
    return {
      objects,
      pasteCount: 0,
    }
  }

  const json = activeObject.toObject(CUSTOM_SERIALIZATION_PROPS)
  return {
    objects: [cloneClipboardData(json)],
    pasteCount: 0,
  }
}

/**
 * Computes the target left/top coordinates for a pasted or duplicated object,
 * clamping to A4 bounds in Notebook Mode and scaling offset by zoom in Infinite Canvas Mode.
 */
export function computePastePosition(
  bounds,
  pasteIndex,
  {
    mode = 'notebook',
    canvasWidth = 640,
    canvasHeight = 905,
    zoom = 1,
  } = {},
) {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1
  const step = mode === 'canvas' ? PASTE_OFFSET_PX / safeZoom : PASTE_OFFSET_PX
  const offset = step * Math.max(1, pasteIndex)

  const rawLeft = (Number(bounds?.left) || 0) + offset
  const rawTop = (Number(bounds?.top) || 0) + offset

  if (mode === 'canvas') {
    return { left: rawLeft, top: rawTop }
  }

  const objW = Math.max(0, Number(bounds?.width) || 0)
  const objH = Math.max(0, Number(bounds?.height) || 0)
  const maxLeft = Math.max(8, canvasWidth - Math.min(objW, canvasWidth - 16))
  const maxTop = Math.max(8, canvasHeight - Math.min(objH, canvasHeight - 16))

  return {
    left: Math.min(Math.max(8, rawLeft), maxLeft),
    top: Math.min(Math.max(8, rawTop), maxTop),
  }
}
