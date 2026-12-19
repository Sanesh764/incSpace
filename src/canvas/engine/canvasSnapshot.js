export const CUSTOM_SERIALIZATION_PROPS = [
  'inkspaceType',
  'erasable',
  'editable',
  // Code Block metadata
  'code',
  'language',
  'fontSize',
  'lineHeight',
  'padding',
  'wordWrap',
  'codeTheme',
  // DSA Diagram metadata
  'diagramId',
  'diagramKind',
  'nodeId',
  'edgeId',
  'fromNodeId',
  'toNodeId',
  'directed',
  'weight',
  'showWeight',
  'edgeRole',
  'treeParentId',
  'treeSide',
  'listNextId',
  'listPrevId',
  'listMode',
  'nodeLabel',
  'nodeFill',
  'nodeStroke',
  'nodeStrokeWidth',
  'textColor',
  'textSize',
  'nodeSize',
  'edgeColor',
  'edgeThickness',
  // Shape Library & Smart Connector metadata
  'shapeId',
  'shapeCategory',
  'shapeKind',
  'shapeLabel',
  'umlClassName',
  'umlAttributes',
  'umlMethods',
  'connectorId',
  'fromShapeId',
  'toShapeId',
  'fromAnchor',
  'toAnchor',
  'connectorStyle',
  'arrowStart',
  'arrowEnd',
  'connectorLabel',
  'dashed',
]

const activeSerializations = new WeakSet()

/**
 * Captures a serializable JSON snapshot of the Fabric canvas without mutating
 * selection state, firing deselection events, or re-entering recursively.
 */
export function serializeCanvasState(canvas) {
  if (!canvas || activeSerializations.has(canvas)) {
    return null
  }

  activeSerializations.add(canvas)
  try {
    const active = canvas.getActiveObject?.()
    if (active?.isEditing && typeof active.exitEditing === 'function') {
      active.exitEditing()
      canvas.requestRenderAll?.()
    }

    const serialized = canvas.toObject(CUSTOM_SERIALIZATION_PROPS)
    if (serialized && Array.isArray(serialized.objects)) {
      serialized.objects = serialized.objects.filter(
        (obj) => String(obj?.type || '').toLowerCase() !== 'activeselection',
      )
    }
    return serialized
  } finally {
    activeSerializations.delete(canvas)
  }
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
