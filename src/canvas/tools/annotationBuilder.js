import { Rect, Textbox } from 'fabric'
import { hexToRgba } from '../../utils/color.js'
import { computeBoxGeometry } from './shapeBuilder.js'

export const ANNOTATION_TOOLS = new Set(['text', 'sticky', 'block'])

export const FONT_FAMILIES = [
  'Arial',
  'Georgia',
  'Verdana',
  'Courier New',
  'Trebuchet MS',
  'monospace',
]

export const DEFAULT_TEXT_SETTINGS = {
  textColor: '#171717',
  fontSize: 20,
  fontFamily: 'Arial',
  fontWeight: 'normal',
  fontStyle: 'normal',
  underline: false,
  textAlign: 'left',
}

export const STICKY_NOTE_PRESETS = [
  { name: 'Soft Yellow', value: '#FFF1B8' },
  { name: 'Mint', value: '#DDF4E4' },
  { name: 'Lavender', value: '#EDE5FF' },
  { name: 'Peach', value: '#FFE2D1' },
  { name: 'Soft Blue', value: '#DCEEFF' },
  { name: 'Soft Pink', value: '#FCE1ED' },
]

export const DEFAULT_STICKY_SETTINGS = {
  backgroundColor: '#FFF1B8',
  textColor: '#171717',
  fontSize: 16,
  fontFamily: 'Arial',
  fontWeight: 'normal',
  fontStyle: 'normal',
  underline: false,
  textAlign: 'left',
}

export const BLOCK_COLOR_PRESETS = [
  { name: 'Soft Blue', value: '#DCEEFF' },
  { name: 'Soft Yellow', value: '#FFF1B8' },
  { name: 'Mint', value: '#DDF4E4' },
  { name: 'Lavender', value: '#EDE5FF' },
  { name: 'Peach', value: '#FFE2D1' },
  { name: 'Soft Pink', value: '#FCE1ED' },
  { name: 'Soft Gray', value: '#E5E7EB' },
]

export const DEFAULT_BLOCK_SETTINGS = {
  fillEnabled: true,
  fillColor: '#DCEEFF',
  fillOpacity: 100,
  borderColor: '#94A3B8',
  borderWidth: 0,
}

export const MIN_BLOCK_SIZE = 8

export function isTextPlacementTool(toolId) {
  return toolId === 'text' || toolId === 'sticky'
}

export function isBlockTool(toolId) {
  return toolId === 'block'
}

export function isBlockLargeEnough(start, end) {
  if (!start || !end) {
    return false
  }
  const dx = Math.abs(end.x - start.x)
  const dy = Math.abs(end.y - start.y)
  return dx >= MIN_BLOCK_SIZE && dy >= MIN_BLOCK_SIZE
}

export function isEmptyTextObject(obj) {
  if (!obj) {
    return false
  }
  const isTextKind =
    obj.inkspaceType === 'text' ||
    obj.inkspaceType === 'sticky-note' ||
    obj.inkspaceType === 'pasted-text'
  return isTextKind && (!obj.text || obj.text.trim().length === 0)
}

/**
 * Creates an editable Fabric Textbox for the Text tool.
 */
export function createTextObject(point, settings = DEFAULT_TEXT_SETTINGS) {
  return new Textbox('', {
    left: point.x,
    top: point.y,
    width: 220,
    fontSize: Number(settings.fontSize) || 20,
    fontFamily: settings.fontFamily || 'Arial',
    fill: settings.textColor || '#171717',
    fontWeight: settings.fontWeight || 'normal',
    fontStyle: settings.fontStyle || 'normal',
    underline: Boolean(settings.underline),
    textAlign: settings.textAlign || 'left',
    editable: true,
    selectable: true,
    evented: true,
    erasable: false,
    inkspaceType: 'text',
  })
}

/**
 * Creates an editable multiline Sticky Note using Fabric Textbox with background and padding.
 */
export function createStickyNoteObject(
  point,
  settings = DEFAULT_STICKY_SETTINGS,
) {
  return new Textbox('', {
    left: point.x,
    top: point.y,
    width: 220,
    padding: 14,
    backgroundColor: settings.backgroundColor || '#FFF1B8',
    fill: settings.textColor || '#171717',
    fontSize: Number(settings.fontSize) || 16,
    fontFamily: settings.fontFamily || 'Arial',
    fontWeight: settings.fontWeight || 'normal',
    fontStyle: settings.fontStyle || 'normal',
    underline: Boolean(settings.underline),
    textAlign: settings.textAlign || 'left',
    editable: true,
    selectable: true,
    evented: true,
    erasable: false,
    inkspaceType: 'sticky-note',
  })
}

/**
 * Creates a Colored Block (Fabric Rect) from drag coordinates.
 */
export function createBlockObject(
  start,
  end,
  settings = DEFAULT_BLOCK_SETTINGS,
  options = {},
) {
  const box = computeBoxGeometry(start, end)
  const fill = settings.fillEnabled
    ? hexToRgba(settings.fillColor, settings.fillOpacity)
    : 'transparent'
  const borderWidth = Math.max(0, Number(settings.borderWidth) || 0)
  const stroke =
    borderWidth > 0 ? settings.borderColor || '#94A3B8' : 'transparent'

  return new Rect({
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    fill,
    stroke,
    strokeWidth: borderWidth,
    strokeUniform: true,
    selectable: false,
    evented: false,
    objectCaching: !options.isPreview,
    erasable: false,
    inkspaceType: 'colored-block',
  })
}

/**
 * Updates appearance properties on a selected Text, Sticky Note, or Colored Block.
 */
export function applyAnnotationAppearanceUpdate(obj, settings) {
  if (!obj || !settings) {
    return false
  }

  if (
    obj.inkspaceType === 'text' ||
    obj.inkspaceType === 'sticky-note' ||
    obj.inkspaceType === 'pasted-text'
  ) {
    const patch = {
      fill: settings.textColor ?? obj.fill,
      fontSize: Number(settings.fontSize) || obj.fontSize,
      fontFamily: settings.fontFamily ?? obj.fontFamily,
      fontWeight: settings.fontWeight ?? obj.fontWeight,
      fontStyle: settings.fontStyle ?? obj.fontStyle,
      underline:
        settings.underline !== undefined ? Boolean(settings.underline) : obj.underline,
      textAlign: settings.textAlign ?? obj.textAlign,
    }
    if (obj.inkspaceType === 'sticky-note' && settings.backgroundColor) {
      patch.backgroundColor = settings.backgroundColor
    }
    obj.set(patch)
    obj.setCoords?.()
    return true
  }

  if (obj.inkspaceType === 'colored-block') {
    const fill = settings.fillEnabled
      ? hexToRgba(settings.fillColor, settings.fillOpacity)
      : 'transparent'
    const borderWidth = Math.max(0, Number(settings.borderWidth) || 0)
    const stroke =
      borderWidth > 0 ? settings.borderColor || '#94A3B8' : 'transparent'
    obj.set({
      fill,
      stroke,
      strokeWidth: borderWidth,
    })
    return true
  }

  return false
}
