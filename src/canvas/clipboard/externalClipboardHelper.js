import { Textbox } from 'fabric'
import { isDarkCanvasColor } from '../../utils/canvasTheme.js'
import { PASTE_OFFSET_PX } from './clipboardHelpers.js'

export const INKSPACE_CLIPBOARD_MIME = 'application/x-inkspace-objects+json'
export const MAX_PASTED_TEXT_LENGTH = 50000
export const DEFAULT_PASTED_TEXT_WIDTH = 360

/**
 * Normalizes line endings (CRLF/CR -> LF) and expands tabs to 4 spaces
 * while preserving leading/trailing spaces, blank lines, and Unicode.
 */
export function normalizePastedText(rawText) {
  if (typeof rawText !== 'string') {
    return ''
  }
  return rawText.replace(/\r\n|\r/g, '\n').replace(/\t/g, '    ')
}

/**
 * Safely extracts plain text from a browser DataTransfer / ClipboardEvent.clipboardData.
 */
export function extractExternalClipboardText(clipboardData) {
  if (!clipboardData || typeof clipboardData.getData !== 'function') {
    return {
      text: '',
      isEmpty: true,
      wasTruncated: false,
      originalLength: 0,
    }
  }

  let raw = ''
  try {
    raw = clipboardData.getData('text/plain')
  } catch (error) {
    return {
      text: '',
      isEmpty: true,
      wasTruncated: false,
      originalLength: 0,
      error: error instanceof Error ? error.message : 'Clipboard read failed',
    }
  }

  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return {
      text: '',
      isEmpty: true,
      wasTruncated: false,
      originalLength: 0,
    }
  }

  const normalized = normalizePastedText(raw)
  const originalLength = normalized.length
  const wasTruncated = originalLength > MAX_PASTED_TEXT_LENGTH
  const text = wasTruncated
    ? normalized.slice(0, MAX_PASTED_TEXT_LENGTH)
    : normalized

  return {
    text,
    isEmpty: false,
    wasTruncated,
    originalLength,
  }
}

/**
 * Safely extracts and validates internal InkSpace serialized clipboard JSON.
 */
export function extractInternalClipboardPayload(clipboardData) {
  if (!clipboardData || typeof clipboardData.getData !== 'function') {
    return null
  }

  try {
    const raw = clipboardData.getData(INKSPACE_CLIPBOARD_MIME)
    if (!raw || typeof raw !== 'string') {
      return null
    }
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.objects) || parsed.objects.length === 0) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

/**
 * Returns adaptive code-friendly styling for external pasted text blocks.
 */
export function getPastedTextStyle(canvasBgColor = '#FFFFFF') {
  const isDark = isDarkCanvasColor(canvasBgColor)
  return {
    fill: isDark ? '#F1F5F9' : '#171717',
    backgroundColor: isDark ? '#1E293B' : '#F3F4F6',
    fontFamily: 'monospace',
    fontSize: 16,
    lineHeight: 1.35,
    padding: 12,
    fontWeight: 'normal',
    fontStyle: 'normal',
    underline: false,
    textAlign: 'left',
  }
}

/**
 * Computes the scene coordinates for an external pasted text block,
 * preferring the most recent valid pointer position or the visible center.
 */
export function computeExternalPastePosition({
  mode = 'notebook',
  canvasWidth = 640,
  canvasHeight = 905,
  zoom = 1,
  viewportTransform = [1, 0, 0, 1, 0, 0],
  pointerScenePoint = null,
  boxWidth = DEFAULT_PASTED_TEXT_WIDTH,
  boxHeight = 120,
  pasteIndex = 1,
} = {}) {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1
  const safeW = Math.max(1, Number(canvasWidth) || 640)
  const safeH = Math.max(1, Number(canvasHeight) || 905)
  const vpt = Array.isArray(viewportTransform)
    ? viewportTransform
    : [safeZoom, 0, 0, safeZoom, 0, 0]

  let anchorX
  let anchorY

  const hasPointer =
    pointerScenePoint &&
    Number.isFinite(pointerScenePoint.x) &&
    Number.isFinite(pointerScenePoint.y)

  if (mode === 'canvas') {
    if (hasPointer) {
      anchorX = pointerScenePoint.x
      anchorY = pointerScenePoint.y
    } else {
      const tx = Number.isFinite(vpt[4]) ? vpt[4] : 0
      const ty = Number.isFinite(vpt[5]) ? vpt[5] : 0
      anchorX = (-tx + safeW / 2) / safeZoom - boxWidth / 2
      anchorY = (-ty + safeH / 2) / safeZoom - boxHeight / 2
    }

    const step = PASTE_OFFSET_PX / safeZoom
    const offset = step * Math.max(0, pasteIndex - 1)
    return {
      left: anchorX + offset,
      top: anchorY + offset,
    }
  }

  const pointerInNotebook =
    hasPointer &&
    pointerScenePoint.x >= 0 &&
    pointerScenePoint.x <= safeW &&
    pointerScenePoint.y >= 0 &&
    pointerScenePoint.y <= safeH

  if (pointerInNotebook) {
    anchorX = pointerScenePoint.x
    anchorY = pointerScenePoint.y
  } else {
    anchorX = (safeW - boxWidth) / 2
    anchorY = (safeH - boxHeight) / 3
  }

  const offset = PASTE_OFFSET_PX * Math.max(0, pasteIndex - 1)
  const maxLeft = Math.max(12, safeW - Math.min(boxWidth, safeW - 24) - 12)
  const maxTop = Math.max(12, safeH - Math.min(boxHeight, safeH - 24) - 12)

  return {
    left: Math.min(Math.max(12, anchorX + offset), maxLeft),
    top: Math.min(Math.max(12, anchorY + offset), maxTop),
  }
}

/**
 * Creates an editable Fabric Textbox for external pasted text with code-friendly styling.
 */
export function createPastedTextObject(
  text,
  position = { left: 40, top: 40 },
  { canvasBgColor = '#FFFFFF', width = DEFAULT_PASTED_TEXT_WIDTH } = {},
) {
  const style = getPastedTextStyle(canvasBgColor)

  return new Textbox(text, {
    left: Number.isFinite(position?.left) ? position.left : 40,
    top: Number.isFinite(position?.top) ? position.top : 40,
    width: Math.max(160, Number(width) || DEFAULT_PASTED_TEXT_WIDTH),
    fill: style.fill,
    backgroundColor: style.backgroundColor,
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    lineHeight: style.lineHeight,
    padding: style.padding,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    underline: style.underline,
    textAlign: style.textAlign,
    editable: true,
    selectable: true,
    evented: true,
    erasable: false,
    inkspaceType: 'pasted-text',
  })
}
