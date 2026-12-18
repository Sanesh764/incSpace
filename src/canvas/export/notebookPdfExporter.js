import {
  DEFAULT_EXPORT_SCALE,
  renderPageToPng,
  triggerFileDownload,
} from './pageRenderer.js'
import {
  buildPdfDocumentFromRenderedPages,
  collectLatestNotebookPages,
  sanitizePdfFilename,
} from './pdfExportHelper.js'

/**
 * Exports all pages of a Notebook into a single A4 PDF and downloads it.
 * Does not modify IndexedDB or the board's Saved/Unsaved state.
 */
export async function exportNotebookAsPdf({
  boardName,
  pages,
  activePageId,
  liveCanvasSnapshot,
  scale = DEFAULT_EXPORT_SCALE,
  onProgress,
}) {
  const orderedPages = collectLatestNotebookPages(
    pages,
    activePageId,
    liveCanvasSnapshot,
  )

  if (orderedPages.length === 0) {
    throw new Error('Cannot export PDF: notebook has no pages.')
  }

  const renderedPages = []
  for (let i = 0; i < orderedPages.length; i += 1) {
    onProgress?.({ current: i + 1, total: orderedPages.length })
    const rendered = await renderPageToPng(orderedPages[i], scale)
    renderedPages.push(rendered)
  }

  const pdfBytes = await buildPdfDocumentFromRenderedPages(renderedPages)
  const filename = sanitizePdfFilename(boardName)
  triggerFileDownload(pdfBytes, 'application/pdf', filename)

  return {
    filename,
    pageCount: orderedPages.length,
  }
}
