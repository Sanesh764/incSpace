export const CUSTOM_SERIALIZATION_PROPS = [
  'inkspaceType',
  'erasable',
  'editable',
]

/**
 * Captures a serializable JSON snapshot of the Fabric canvas,
 * committing any active text edit and preserving custom InkSpace properties.
 */
export function serializeCanvasState(canvas) {
  if (!canvas) {
    return null
  }

  const active = canvas.getActiveObject?.()
  if (active?.isEditing && typeof active.exitEditing === 'function') {
    active.exitEditing()
    canvas.requestRenderAll?.()
  }

  canvas.discardActiveObject?.()
  return canvas.toObject(CUSTOM_SERIALIZATION_PROPS)
}

/**
 * Restores a Fabric canvas from a serialized JSON snapshot without reinitializing
 * the Fabric Canvas instance.
 */
export async function restoreCanvasState(canvas, canvasData, onAfterRestore) {
  if (!canvas) {
    return
  }

  const hasObjects =
    canvasData &&
    Array.isArray(canvasData.objects) &&
    canvasData.objects.length > 0

  if (!hasObjects) {
    canvas.clear()
    canvas.backgroundColor = 'transparent'
    onAfterRestore?.()
    canvas.requestRenderAll()
    return
  }

  await canvas.loadFromJSON(canvasData)
  canvas.backgroundColor = 'transparent'
  onAfterRestore?.()
  canvas.requestRenderAll()
}
