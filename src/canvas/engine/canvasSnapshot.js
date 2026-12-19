import { ActiveSelection } from 'fabric'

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

/**
 * Captures a serializable JSON snapshot of the Fabric canvas,
 * committing any active text edit and preserving custom InkSpace properties.
 */
export function serializeCanvasState(
  canvas,
  { preserveSelection = false } = {},
) {
  if (!canvas) {
    return null
  }

  const active = canvas.getActiveObject?.()
  if (active?.isEditing && typeof active.exitEditing === 'function') {
    active.exitEditing()
    canvas.requestRenderAll?.()
  }

  const isMultiSelection =
    active?.type === 'activeselection' || active instanceof ActiveSelection
  const selectedMembers =
    preserveSelection && isMultiSelection && typeof active.getObjects === 'function'
      ? active.getObjects().slice()
      : null

  if (!preserveSelection || isMultiSelection) {
    canvas.discardActiveObject?.()
  }

  const serialized = canvas.toObject(CUSTOM_SERIALIZATION_PROPS)

  if (selectedMembers && selectedMembers.length > 1) {
    const restoredSelection = new ActiveSelection(selectedMembers, { canvas })
    canvas.setActiveObject?.(restoredSelection)
  }

  return serialized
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
