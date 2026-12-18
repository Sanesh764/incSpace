import '@erase2d/fabric'
import { StaticCanvas } from 'fabric'
import { PDFDocument } from 'pdf-lib'
import { renderPdfPageToCanvas } from '../pdf/pdfEngine.js'
import { MAX_EXPORT_DIMENSION_PX, triggerFileDownload } from './pageRenderer.js'
import { collectLatestNotebookPages, sanitizePdfFilename } from './pdfExportHelper.js'

/**
 * Draws Mode C edit operations (redactions, text replacements, inserted text) onto a 2D canvas context.
 */
export function drawPdfEditOperations(ctx, editOperations = [], scale = 1) {
  if (!ctx || !Array.isArray(editOperations) || editOperations.length === 0) {
    return
  }

  for (const op of editOperations) {
    if (!op) continue

    if (op.type === 'redact') {
      const x = (Number(op.left) || 0) * scale
      const y = (Number(op.top) || 0) * scale
      const w = Math.max(1, Number(op.width) || 40) * scale
      const h = Math.max(1, Number(op.height) || 20) * scale
      ctx.save()
      ctx.fillStyle = op.fillColor || '#FFFFFF'
      ctx.fillRect(x, y, w, h)
      if (op.replacementText) {
        const fontSize = (Number(op.fontSize) || 14) * scale
        ctx.fillStyle = op.textColor || '#171717'
        ctx.font = `${fontSize}px sans-serif`
        ctx.textBaseline = 'top'
        ctx.fillText(op.replacementText, x + 2 * scale, y + 2 * scale)
      }
      ctx.restore()
    } else if (op.type === 'replace-text') {
      const x = (Number(op.left) || 0) * scale
      const y = (Number(op.top) || 0) * scale
      const w = Math.max(1, Number(op.width) || 80) * scale
      const h = Math.max(1, Number(op.height) || 20) * scale
      const fontSize = (Number(op.fontSize) || 14) * scale
      ctx.save()
      ctx.fillStyle = op.backgroundColor || '#FFFFFF'
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = op.color || '#171717'
      ctx.font = `${fontSize}px sans-serif`
      ctx.textBaseline = 'top'
      const lines = String(op.newText ?? '').split('\n')
      lines.forEach((line, idx) => {
        ctx.fillText(line, x, y + idx * fontSize * 1.25)
      })
      ctx.restore()
    } else if (op.type === 'insert-text') {
      const x = (Number(op.left) || 0) * scale
      const y = (Number(op.top) || 0) * scale
      const fontSize = (Number(op.fontSize) || 16) * scale
      ctx.save()
      ctx.fillStyle = op.color || '#171717'
      ctx.font = `${fontSize}px sans-serif`
      ctx.textBaseline = 'top'
      ctx.textAlign = op.textAlign || 'left'
      const lines = String(op.text ?? '').split('\n')
      lines.forEach((line, idx) => {
        ctx.fillText(line, x, y + idx * fontSize * 1.3)
      })
      ctx.restore()
    }
  }
}

function canvasToPngBytes(canvasEl) {
  return new Promise((resolve, reject) => {
    canvasEl.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Failed to encode canvas layer as PNG.'))
        return
      }
      const buffer = await blob.arrayBuffer()
      resolve(new Uint8Array(buffer))
    }, 'image/png')
  })
}

async function renderFabricAnnotationsToCanvas(page, scale) {
  const w = Math.max(1, Number(page.width) || 595.28)
  const h = Math.max(1, Number(page.height) || 841.89)
  const fabricEl = document.createElement('canvas')
  const tempCanvas = new StaticCanvas(fabricEl, {
    width: w,
    height: h,
    renderOnAddRemove: false,
    backgroundColor: 'transparent',
  })

  try {
    const hasObjects =
      page.canvasData &&
      Array.isArray(page.canvasData.objects) &&
      page.canvasData.objects.length > 0

    if (hasObjects) {
      await tempCanvas.loadFromJSON(page.canvasData)
      tempCanvas.backgroundColor = 'transparent'
      tempCanvas.renderAll()
    }

    const bitmap = tempCanvas.toCanvasElement(scale)
    return bitmap
  } finally {
    await tempCanvas.dispose()
    fabricEl.width = 0
    fabricEl.height = 0
  }
}

/**
 * Exports all pages of a PDF Workspace board.
 * Unaffected pages preserve their original PDF vector content with annotations overlaid;
 * pages with redactions or text replacements are flattened so removed text is never recoverable.
 */
export async function exportPdfWorkspace({
  boardName,
  pdfBlob,
  pdfDoc,
  pages,
  activePageId,
  liveCanvasSnapshot,
  scale = 2,
  onProgress,
}) {
  if (!pdfBlob) {
    throw new Error('Cannot export PDF: original PDF file is missing.')
  }

  const orderedPages = collectLatestNotebookPages(
    pages,
    activePageId,
    liveCanvasSnapshot,
  )
  if (orderedPages.length === 0) {
    throw new Error('Cannot export PDF: no pages found.')
  }

  const srcBytes = new Uint8Array(await pdfBlob.arrayBuffer())
  const srcPdf = await PDFDocument.load(srcBytes)
  const outPdf = await PDFDocument.create()
  let flattenedPagesCount = 0

  for (let i = 0; i < orderedPages.length; i += 1) {
    const page = orderedPages[i]
    onProgress?.({ current: i + 1, total: orderedPages.length })

    const editOps = Array.isArray(page.editOperations) ? page.editOperations : []
    const requiresFlattening = editOps.some(
      (op) => op?.type === 'redact' || op?.type === 'replace-text',
    )
    const hasAnnotations =
      page.canvasData &&
      Array.isArray(page.canvasData.objects) &&
      page.canvasData.objects.length > 0
    const hasInsertText = editOps.some((op) => op?.type === 'insert-text')

    const pageIndex = typeof page.pageIndex === 'number' ? page.pageIndex : i

    if (!requiresFlattening) {
      // Preserve original vector PDF page intact
      const [copiedPage] = await outPdf.copyPages(srcPdf, [pageIndex])
      outPdf.addPage(copiedPage)

      if (hasAnnotations || hasInsertText) {
        const w = copiedPage.getWidth()
        const h = copiedPage.getHeight()
        const safeScale = Math.min(scale, MAX_EXPORT_DIMENSION_PX / Math.max(1, w, h))
        const overlayEl = document.createElement('canvas')
        overlayEl.width = Math.max(1, Math.round(w * safeScale))
        overlayEl.height = Math.max(1, Math.round(h * safeScale))
        let overlayPng
        try {
          const ctx = overlayEl.getContext('2d')
          if (hasInsertText) {
            drawPdfEditOperations(ctx, editOps, safeScale)
          }
          if (hasAnnotations) {
            const annBitmap = await renderFabricAnnotationsToCanvas(page, safeScale)
            try {
              ctx.drawImage(annBitmap, 0, 0, overlayEl.width, overlayEl.height)
            } finally {
              annBitmap.width = 0
              annBitmap.height = 0
            }
          }
          overlayPng = await canvasToPngBytes(overlayEl)
        } finally {
          overlayEl.width = 0
          overlayEl.height = 0
        }

        const embedded = await outPdf.embedPng(overlayPng)
        copiedPage.drawImage(embedded, { x: 0, y: 0, width: w, height: h })
      }
    } else {
      // Flatten affected page so redacted/replaced text is completely removed from PDF stream
      flattenedPagesCount += 1
      const w = Number(page.width) || 595.28
      const h = Number(page.height) || 841.89
      const safeScale = Math.min(scale, MAX_EXPORT_DIMENSION_PX / Math.max(1, w, h))

      const flatEl = document.createElement('canvas')
      flatEl.width = Math.max(1, Math.round(w * safeScale))
      flatEl.height = Math.max(1, Math.round(h * safeScale))
      let flatPng
      try {
        if (pdfDoc) {
          const pdfJsPage = await pdfDoc.getPage(pageIndex + 1)
          const rendered = await renderPdfPageToCanvas(pdfJsPage, flatEl, {
            scale: safeScale,
            dpr: 1,
          })
          await rendered?.promise
          pdfJsPage.cleanup?.()
        } else {
          const ctx = flatEl.getContext('2d')
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, flatEl.width, flatEl.height)
        }

        const ctx = flatEl.getContext('2d')
        drawPdfEditOperations(ctx, editOps, safeScale)

        if (hasAnnotations) {
          const annBitmap = await renderFabricAnnotationsToCanvas(page, safeScale)
          try {
            ctx.drawImage(annBitmap, 0, 0, flatEl.width, flatEl.height)
          } finally {
            annBitmap.width = 0
            annBitmap.height = 0
          }
        }

        flatPng = await canvasToPngBytes(flatEl)
      } finally {
        flatEl.width = 0
        flatEl.height = 0
      }

      const newPdfPage = outPdf.addPage([w, h])
      const embedded = await outPdf.embedPng(flatPng)
      newPdfPage.drawImage(embedded, { x: 0, y: 0, width: w, height: h })
    }
  }

  const outBytes = await outPdf.save()
  const filename = sanitizePdfFilename(boardName)
  triggerFileDownload(outBytes, 'application/pdf', filename)

  return {
    filename,
    pageCount: orderedPages.length,
    flattenedPagesCount,
  }
}

/**
 * Exports the currently active PDF Workspace page (PDF + edits + annotations) as a PNG.
 */
export async function exportPdfPageAsPng({
  boardName,
  page,
  pdfDoc,
  liveCanvasSnapshot,
  scale = 2,
  onProgress,
}) {
  if (!page || !pdfDoc) {
    throw new Error('Cannot export PNG: PDF page is unavailable.')
  }

  onProgress?.({ current: 1, total: 1 })
  const latestPage = {
    ...page,
    canvasData: liveCanvasSnapshot ?? page.canvasData ?? null,
  }

  const w = Number(latestPage.width) || 595.28
  const h = Number(latestPage.height) || 841.89
  const exportEl = document.createElement('canvas')
  exportEl.width = Math.max(1, Math.round(w * scale))
  exportEl.height = Math.max(1, Math.round(h * scale))

  try {
    const pdfJsPage = await pdfDoc.getPage((latestPage.pageIndex ?? 0) + 1)
    const rendered = await renderPdfPageToCanvas(pdfJsPage, exportEl, {
      scale,
      dpr: 1,
    })
    await rendered?.promise

    const ctx = exportEl.getContext('2d')
    drawPdfEditOperations(ctx, latestPage.editOperations, scale)

    const hasObjects =
      latestPage.canvasData &&
      Array.isArray(latestPage.canvasData.objects) &&
      latestPage.canvasData.objects.length > 0

    if (hasObjects) {
      const annBitmap = await renderFabricAnnotationsToCanvas(latestPage, scale)
      ctx.drawImage(annBitmap, 0, 0, exportEl.width, exportEl.height)
      annBitmap.width = 0
      annBitmap.height = 0
    }

    const pngBytes = await canvasToPngBytes(exportEl)
    const safeBoard = (boardName || 'PDF').replace(/[<>:"/\\|?*]/g, '_').trim()
    const filename = `InkSpace_${safeBoard}_Page_${(latestPage.pageIndex ?? 0) + 1}.png`
    triggerFileDownload(pngBytes, 'image/png', filename)

    return { filename, width: exportEl.width, height: exportEl.height }
  } finally {
    exportEl.width = 0
    exportEl.height = 0
  }
}
