import {
  DEFAULT_EXPORT_SCALE,
  renderPageToPng,
  triggerFileDownload,
} from './pageRenderer.js'

function sanitizeSegment(value, fallback) {
  const raw = typeof value === 'string' ? value.trim() : ''
  const withoutControl = Array.from(raw)
    .map((ch) => (ch.charCodeAt(0) < 32 ? '_' : ch))
    .join('')
  const cleaned = withoutControl
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
  return cleaned || fallback
}

/**
 * Builds a sanitized PNG filename in the form InkSpace_BoardName_Page_1.png.
 */
export function buildNotebookPngFilename(boardName, pageName) {
  const safeBoard = sanitizeSegment(boardName, 'Notebook')
  const safePage = sanitizeSegment(pageName, 'Page_1')
  return `InkSpace_${safeBoard}_${safePage}.png`
}

/**
 * Exports the currently active notebook page (including unsaved live edits) as a PNG.
 * Does not modify IndexedDB or the board's Saved/Unsaved state.
 */
export async function exportNotebookPageAsPng({
  boardName,
  page,
  liveCanvasSnapshot,
  scale = DEFAULT_EXPORT_SCALE,
  onProgress,
}) {
  if (!page) {
    throw new Error('Cannot export PNG: no active page found.')
  }

  onProgress?.({ current: 1, total: 1 })

  const pageWithLatest = {
    ...page,
    canvasData: liveCanvasSnapshot ?? page.canvasData ?? null,
  }

  const rendered = await renderPageToPng(pageWithLatest, scale)
  const filename = buildNotebookPngFilename(boardName, page.name)
  triggerFileDownload(rendered.pngBytes, 'image/png', filename)

  return {
    filename,
    width: rendered.width,
    height: rendered.height,
  }
}
