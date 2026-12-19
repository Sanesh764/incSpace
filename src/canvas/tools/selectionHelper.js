import { parseColorToHexAndOpacity } from '../../utils/color.js'

const FILLABLE_TYPES = new Set(['rect', 'circle', 'triangle'])

/**
 * Extracts a serializable summary of a selected Fabric object for UI display and editing.
 */
export function getSelectedObjectSummary(obj) {
  if (!obj) {
    return null
  }

  const width =
    typeof obj.getScaledWidth === 'function'
      ? obj.getScaledWidth()
      : (obj.width ?? 0)
  const height =
    typeof obj.getScaledHeight === 'function'
      ? obj.getScaledHeight()
      : (obj.height ?? 0)

  const customType = obj.inkspaceType
  const rawType = customType ?? obj.type ?? 'object'

  if (rawType === 'activeselection' || obj.type === 'activeselection') {
    const members =
      typeof obj.getObjects === 'function' ? obj.getObjects() : []
    const diagramIds = new Set(
      members.map((m) => m?.diagramId).filter(Boolean),
    )
    return {
      type: 'activeselection',
      isMultiSelection: true,
      count: members.length,
      canGroup: members.length >= 2,
      left: Math.round(obj.left ?? 0),
      top: Math.round(obj.top ?? 0),
      width: Math.round(width),
      height: Math.round(height),
      angle: Math.round(obj.angle ?? 0),
      opacity: Math.round((obj.opacity ?? 1) * 100),
      diagramId: diagramIds.size === 1 ? [...diagramIds][0] : null,
      isTextLike: false,
    }
  }

  if (customType === 'user-group') {
    return {
      type: 'user-group',
      canUngroup: true,
      count: typeof obj.getObjects === 'function' ? obj.getObjects().length : 0,
      left: Math.round(obj.left ?? 0),
      top: Math.round(obj.top ?? 0),
      width: Math.round(width),
      height: Math.round(height),
      angle: Math.round(obj.angle ?? 0),
      opacity: Math.round((obj.opacity ?? 1) * 100),
      isTextLike: false,
    }
  }

  if (customType === 'code-block') {
    return {
      type: 'code-block',
      left: Math.round(obj.left ?? 0),
      top: Math.round(obj.top ?? 0),
      width: Math.round(width),
      height: Math.round(height),
      angle: Math.round(obj.angle ?? 0),
      isTextLike: false,
      code: obj.code ?? '',
      language: obj.language ?? 'cpp',
      fontSize: obj.fontSize ?? 14,
      lineHeight: obj.lineHeight ?? 1.45,
      padding: obj.padding ?? 16,
      wordWrap: Boolean(obj.wordWrap),
      codeTheme: obj.codeTheme ?? 'dark',
    }
  }

  if (customType === 'library-shape' || customType === 'uml-class') {
    return {
      type: customType,
      left: Math.round(obj.left ?? 0),
      top: Math.round(obj.top ?? 0),
      width: Math.round(width),
      height: Math.round(height),
      angle: Math.round(obj.angle ?? 0),
      opacity: Math.round((obj.opacity ?? 1) * 100),
      isTextLike: false,
      shapeId: obj.shapeId ?? null,
      shapeCategory: obj.shapeCategory ?? 'basic',
      shapeKind: obj.shapeKind ?? '',
      shapeLabel: obj.shapeLabel ?? '',
      umlClassName: obj.umlClassName ?? '',
      umlAttributes: obj.umlAttributes ?? '',
      umlMethods: obj.umlMethods ?? '',
    }
  }

  if (customType === 'smart-connector') {
    return {
      type: 'smart-connector',
      left: Math.round(obj.left ?? 0),
      top: Math.round(obj.top ?? 0),
      width: Math.round(width),
      height: Math.round(height),
      angle: Math.round(obj.angle ?? 0),
      isTextLike: false,
      connectorId: obj.connectorId ?? null,
      fromShapeId: obj.fromShapeId ?? null,
      toShapeId: obj.toShapeId ?? null,
      connectorStyle: obj.connectorStyle ?? 'straight',
      arrowStart: obj.arrowStart ?? 'none',
      arrowEnd: obj.arrowEnd ?? 'arrow',
      dashed: Boolean(obj.dashed),
      connectorLabel: obj.connectorLabel ?? '',
    }
  }

  if (customType === 'dsa-node' || customType === 'dsa-edge') {
    return {
      type: customType,
      left: Math.round(obj.left ?? 0),
      top: Math.round(obj.top ?? 0),
      width: Math.round(width),
      height: Math.round(height),
      angle: Math.round(obj.angle ?? 0),
      isTextLike: false,
      diagramId: obj.diagramId ?? null,
      diagramKind: obj.diagramKind ?? 'graph',
      nodeId: obj.nodeId ?? null,
      nodeLabel: obj.nodeLabel ?? '',
      edgeId: obj.edgeId ?? null,
      directed: Boolean(obj.directed),
      weight: obj.weight ?? '',
      showWeight: obj.showWeight !== false,
      listMode: obj.listMode ?? 'singly',
      nodeFill: obj.nodeFill ?? '#1E2430',
      nodeStroke: obj.nodeStroke ?? '#71D6A3',
      textColor: obj.textColor ?? '#F5F5F5',
      textSize: obj.textSize ?? 15,
      nodeSize: obj.nodeSize ?? 48,
      edgeColor: obj.edgeColor ?? '#94A3B8',
      edgeThickness: obj.edgeThickness ?? 2,
    }
  }

  if (
    customType === 'text' ||
    customType === 'sticky-note' ||
    customType === 'pasted-text'
  ) {
    const parsedText = parseColorToHexAndOpacity(obj.fill, '#171717')
    const parsedBg = parseColorToHexAndOpacity(obj.backgroundColor, '#FFF1B8')

    return {
      type: rawType,
      left: Math.round(obj.left ?? 0),
      top: Math.round(obj.top ?? 0),
      width: Math.round(width),
      height: Math.round(height),
      angle: Math.round(obj.angle ?? 0),
      isTextLike: true,
      textColor: parsedText.hex,
      fontSize: obj.fontSize ?? 20,
      fontFamily: obj.fontFamily ?? 'Arial',
      fontWeight: obj.fontWeight ?? 'normal',
      fontStyle: obj.fontStyle ?? 'normal',
      underline: Boolean(obj.underline),
      textAlign: obj.textAlign ?? 'left',
      backgroundColor: parsedBg.hex,
      strokeWidth: null,
      supportsFill: false,
    }
  }

  let rawStroke = typeof obj.stroke === 'string' ? obj.stroke : null
  let rawStrokeWidth =
    typeof obj.strokeWidth === 'number' ? obj.strokeWidth : null

  if (customType === 'arrow' && typeof obj.getObjects === 'function') {
    const [shaft] = obj.getObjects()
    if (shaft) {
      rawStroke = typeof shaft.stroke === 'string' ? shaft.stroke : rawStroke
      rawStrokeWidth =
        typeof shaft.strokeWidth === 'number' ? shaft.strokeWidth : rawStrokeWidth
    }
  }

  const parsedStroke = parseColorToHexAndOpacity(rawStroke)
  const supportsFill = FILLABLE_TYPES.has(obj.type)
  const parsedFill = supportsFill
    ? parseColorToHexAndOpacity(obj.fill, '#4F63D2')
    : { hex: '#4F63D2', opacity: 25, isTransparent: true }

  return {
    type: rawType,
    left: Math.round(obj.left ?? 0),
    top: Math.round(obj.top ?? 0),
    width: Math.round(width),
    height: Math.round(height),
    angle: Math.round(obj.angle ?? 0),
    isTextLike: false,
    stroke: rawStroke,
    strokeColor: parsedStroke.hex,
    strokeOpacity: parsedStroke.opacity,
    strokeWidth: rawStrokeWidth,
    supportsFill,
    fillEnabled: supportsFill && !parsedFill.isTransparent,
    fillColor: parsedFill.hex,
    fillOpacity: parsedFill.isTransparent ? 25 : parsedFill.opacity,
  }
}

/**
 * Returns true if a keyboard event originated inside an editable input field.
 */
export function isEditableEventTarget(target) {
  if (!target || typeof target !== 'object') {
    return false
  }
  if (target.dataset?.fabric === 'textarea') {
    return true
  }
  const tagName =
    typeof target.tagName === 'string' ? target.tagName.toUpperCase() : ''
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    Boolean(target.isContentEditable)
  )
}

/**
 * Returns true when native DOM or Fabric IText/Textbox editing must handle
 * keyboard/clipboard events instead of canvas-object shortcuts.
 */
export function shouldBypassCanvasClipboard(event, canvas) {
  if (isEditableEventTarget(event?.target)) {
    return true
  }
  if (
    event?.type === 'copy' &&
    typeof window !== 'undefined' &&
    typeof window.getSelection === 'function' &&
    window.getSelection()?.toString().length > 0
  ) {
    return true
  }
  const active = canvas?.getActiveObject?.()
  return Boolean(active?.isEditing)
}
