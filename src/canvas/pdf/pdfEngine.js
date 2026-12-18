import { GlobalWorkerOptions, TextLayer, getDocument } from 'pdfjs-dist'
import { formatPdfError, validatePdfPageCount } from './pdfValidation.js'

if (typeof Promise.try !== 'function') {
  Promise.try = function promiseTry(fn, ...args) {
    return new Promise((resolve) => resolve(fn(...args)))
  }
}

if (typeof Uint8Array.prototype.toHex !== 'function') {
  Object.defineProperty(Uint8Array.prototype, 'toHex', {
    value() {
      let out = ''
      for (let i = 0; i < this.length; i += 1) {
        out += this[i].toString(16).padStart(2, '0')
      }
      return out
    },
    configurable: true,
    writable: true,
  })
}

if (typeof window !== 'undefined' && GlobalWorkerOptions) {
  GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString()
}

/**
 * Reads a Blob or Uint8Array into a fresh Uint8Array for PDF.js.
 */
async function toUint8Array(source) {
  if (source instanceof Uint8Array) {
    return source
  }
  if (source && typeof source.arrayBuffer === 'function') {
    const buffer = await source.arrayBuffer()
    return new Uint8Array(buffer)
  }
  throw new Error('Unsupported PDF data source.')
}

/**
 * Loads a PDF document with PDF.js, validates page count, and extracts per-page dimensions/rotation.
 */
export async function loadPdfDocument(source) {
  const bytes = await toUint8Array(source)
  const loadingTask = getDocument({ data: bytes })

  let pdfDoc
  try {
    pdfDoc = await loadingTask.promise
  } catch (error) {
    throw new Error(formatPdfError(error))
  }

  const countCheck = validatePdfPageCount(pdfDoc.numPages)
  if (!countCheck.valid) {
    await (pdfDoc.destroy?.() ?? loadingTask.destroy?.())
    throw new Error(countCheck.error)
  }

  let metadata = null
  try {
    const meta = await pdfDoc.getMetadata()
    metadata = meta?.info ? { ...meta.info } : null
  } catch {
    metadata = null
  }

  const pageMetas = []
  for (let i = 1; i <= pdfDoc.numPages; i += 1) {
    const page = await pdfDoc.getPage(i)
    const viewport = page.getViewport({ scale: 1 })
    pageMetas.push({
      pageIndex: i - 1,
      width: viewport.width,
      height: viewport.height,
      rotation: page.rotate ?? 0,
    })
    page.cleanup?.()
  }

  return {
    pdfDoc,
    numPages: pdfDoc.numPages,
    metadata,
    pageMetas,
  }
}

/**
 * Extracts text items and detects whether a PDF page contains selectable text
 * (returns hasSelectableText: false for scanned/image-only pages).
 */
export async function extractPageTextData(pdfPage) {
  if (!pdfPage) {
    return { items: [], hasSelectableText: false, fullText: '' }
  }
  const textContent = await pdfPage.getTextContent()
  const items = Array.isArray(textContent?.items) ? textContent.items : []
  const hasSelectableText = items.some(
    (item) => typeof item?.str === 'string' && item.str.trim().length > 0,
  )
  const fullText = items.map((item) => item?.str ?? '').join(' ')
  return {
    textContent,
    items,
    hasSelectableText,
    fullText,
  }
}

/**
 * Searches all pages of a loaded PDF.js document for a query string.
 */
export async function searchPdfDocument(pdfDoc, rawQuery) {
  const query = typeof rawQuery === 'string' ? rawQuery.trim().toLowerCase() : ''
  if (!pdfDoc || !query) {
    return { query: '', matches: [], totalMatches: 0 }
  }

  const matches = []
  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
    const page = await pdfDoc.getPage(pageNum)
    const viewport = page.getViewport({ scale: 1 })
    const textContent = await page.getTextContent()
    const items = Array.isArray(textContent?.items) ? textContent.items : []

    for (let itemIdx = 0; itemIdx < items.length; itemIdx += 1) {
      const item = items[itemIdx]
      const str = typeof item?.str === 'string' ? item.str : ''
      if (!str) continue

      const lower = str.toLowerCase()
      let searchFrom = 0
      while (searchFrom < lower.length) {
        const hitIdx = lower.indexOf(query, searchFrom)
        if (hitIdx === -1) break

        // PDF transform [a, b, c, d, tx, ty] -> convert to top-left viewport coordinates
        const tx = item.transform?.[4] ?? 0
        const ty = item.transform?.[5] ?? 0
        const itemH = Math.max(10, Math.abs(item.height || item.transform?.[3] || 12))
        const itemW = Math.max(8, item.width || str.length * (itemH * 0.5))
        const [vx, vy] = viewport.convertToViewportPoint(tx, ty)

        matches.push({
          pageIndex: pageNum - 1,
          itemIndex: itemIdx,
          str,
          matchIndex: hitIdx,
          bbox: {
            left: vx,
            top: vy - itemH,
            width: itemW,
            height: itemH * 1.2,
          },
        })
        searchFrom = hitIdx + query.length
      }
    }
  }

  return {
    query: rawQuery.trim(),
    matches,
    totalMatches: matches.length,
  }
}

/**
 * Renders a PDF.js page into a canvas element with DPR scaling and cancellation support.
 */
export async function renderPdfPageToCanvas(
  pdfPage,
  canvasEl,
  { scale = 1, dpr = 1 } = {},
) {
  if (!pdfPage || !canvasEl) {
    return null
  }
  const viewport = pdfPage.getViewport({ scale })
  const pixelScale = Math.max(1, Number(dpr) || 1)

  canvasEl.width = Math.max(1, Math.floor(viewport.width * pixelScale))
  canvasEl.height = Math.max(1, Math.floor(viewport.height * pixelScale))
  canvasEl.style.width = `${Math.floor(viewport.width)}px`
  canvasEl.style.height = `${Math.floor(viewport.height)}px`

  const ctx = canvasEl.getContext('2d')
  if (!ctx) {
    return null
  }

  ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0)
  ctx.clearRect(0, 0, viewport.width, viewport.height)

  const renderTask = pdfPage.render({
    canvasContext: ctx,
    viewport,
  })

  return {
    renderTask,
    viewport,
    promise: renderTask.promise,
  }
}

/**
 * Renders the selectable PDF.js TextLayer into a container element.
 */
export async function renderPdfTextLayer(pdfPage, containerEl, textContent, scale = 1) {
  if (!pdfPage || !containerEl || !textContent) {
    return null
  }
  containerEl.innerHTML = ''
  const viewport = pdfPage.getViewport({ scale })
  containerEl.style.setProperty('--scale-factor', String(scale))
  containerEl.style.width = `${viewport.width}px`
  containerEl.style.height = `${viewport.height}px`

  const textLayer = new TextLayer({
    textContentSource: textContent,
    container: containerEl,
    viewport,
  })
  await textLayer.render()
  return textLayer
}

/**
 * Computes responsive PDF zoom for Fit Page or Fit Width modes.
 */
export function computePdfFitZoom({
  pageWidth = 595.28,
  pageHeight = 841.89,
  workspaceWidth = 0,
  workspaceHeight = 0,
  fitMode = 'fit-page',
  padding = 48,
} = {}) {
  const pw = Math.max(1, Number(pageWidth) || 595.28)
  const ph = Math.max(1, Number(pageHeight) || 841.89)
  const ww = Number(workspaceWidth)
  const wh = Number(workspaceHeight)

  if (!Number.isFinite(ww) || !Number.isFinite(wh) || ww <= 0 || wh <= 0) {
    return 1.15
  }

  const availW = Math.max(120, ww - padding)
  const availH = Math.max(120, wh - padding)

  const rawZoom =
    fitMode === 'fit-width'
      ? availW / pw
      : Math.min(availW / pw, availH / ph)

  return Math.max(0.35, Math.min(3.0, Number(rawZoom.toFixed(3))))
}

/**
 * Renders a lightweight low-resolution thumbnail data URL for a PDF page.
 */
export async function renderPdfThumbnail(pdfPage, maxWidth = 96) {
  if (!pdfPage || typeof document === 'undefined') {
    return null
  }
  const baseViewport = pdfPage.getViewport({ scale: 1 })
  const scale = Math.max(0.08, Math.min(0.5, maxWidth / Math.max(1, baseViewport.width)))
  const viewport = pdfPage.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return null
  }

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const task = pdfPage.render({ canvasContext: ctx, viewport })
  await task.promise
  const url = canvas.toDataURL('image/png')
  canvas.width = 0
  canvas.height = 0
  return url
}
