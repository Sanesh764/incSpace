import { PDFDocument } from 'pdf-lib'

export const A4_PORTRAIT_POINTS = { width: 595.28, height: 841.89 }
export const A4_LANDSCAPE_POINTS = { width: 841.89, height: 595.28 }

export const LOGICAL_PORTRAIT_PX = { width: 640, height: 905 }
export const LOGICAL_LANDSCAPE_PX = { width: 880, height: 622 }

/**
 * Returns exact A4 dimensions in PDF points for portrait or landscape orientation.
 */
export function getA4PdfDimensions(orientation) {
  return orientation === 'landscape'
    ? { ...A4_LANDSCAPE_POINTS }
    : { ...A4_PORTRAIT_POINTS }
}

/**
 * Returns standard logical canvas pixel dimensions matching NotebookWorkspace A4 proportions.
 */
export function getLogicalPageDimensions(orientation) {
  return orientation === 'landscape'
    ? { ...LOGICAL_LANDSCAPE_PX }
    : { ...LOGICAL_PORTRAIT_PX }
}

/**
 * Sanitizes a board title into a safe downloadable .pdf filename.
 */
export function sanitizePdfFilename(boardName) {
  const raw = typeof boardName === 'string' ? boardName.trim() : ''
  const withoutExt = raw.replace(/\.pdf$/i, '')
  const withoutControl = Array.from(withoutExt)
    .map((ch) => (ch.charCodeAt(0) < 32 ? '-' : ch))
    .join('')
  const cleaned = withoutControl
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/-+/g, '-')
    .trim()

  const base = cleaned || 'InkSpace-Notebook'
  return `${base}.pdf`
}

/**
 * Returns notebook pages sorted by order, substituting the latest live snapshot
 * for the currently active page without mutating state or writing to IndexedDB.
 */
export function collectLatestNotebookPages(
  pages,
  activePageId,
  liveCanvasSnapshot,
) {
  if (!Array.isArray(pages) || pages.length === 0) {
    return []
  }

  return [...pages]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((page) =>
      page.id === activePageId
        ? { ...page, canvasData: liveCanvasSnapshot ?? page.canvasData }
        : page,
    )
}

/**
 * Combines sequentially rendered PNG page buffers into a single multi-page A4 PDF.
 */
export async function buildPdfDocumentFromRenderedPages(renderedPages) {
  if (!Array.isArray(renderedPages) || renderedPages.length === 0) {
    throw new Error('Cannot export PDF: notebook contains no pages.')
  }

  const pdfDoc = await PDFDocument.create()

  for (const item of renderedPages) {
    if (!item?.pngBytes || item.pngBytes.length === 0) {
      throw new Error(
        `Cannot export PDF: missing rendered image for "${item?.name ?? 'page'}".`,
      )
    }

    const { width, height } = getA4PdfDimensions(item.orientation)
    const pdfPage = pdfDoc.addPage([width, height])
    const embeddedImage = await pdfDoc.embedPng(item.pngBytes)

    pdfPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width,
      height,
    })
  }

  return pdfDoc.save()
}
