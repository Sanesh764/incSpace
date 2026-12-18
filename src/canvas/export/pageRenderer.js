import '@erase2d/fabric'
import { StaticCanvas } from 'fabric'
import { getCanvasPatternColors } from '../../utils/canvasTheme.js'
import { getPageLogicalDimensionsFromPage } from './pdfExportHelper.js'

export const DEFAULT_EXPORT_SCALE = 2
export const MAX_EXPORT_DIMENSION_PX = 4096

/**
 * Computes safe output pixel dimensions for a page at the requested scale,
 * capping scale so neither dimension exceeds MAX_EXPORT_DIMENSION_PX.
 */
export function computeSafeExportDimensions(
  orientationOrPage,
  requestedScale = DEFAULT_EXPORT_SCALE,
) {
  const pageInput =
    typeof orientationOrPage === 'object' && orientationOrPage !== null
      ? orientationOrPage
      : { orientation: orientationOrPage }
  const { width: logicalWidth, height: logicalHeight } =
    getPageLogicalDimensionsFromPage(pageInput)
  const numericScale = Number(requestedScale)
  const baseScale =
    Number.isFinite(numericScale) && numericScale > 0
      ? numericScale
      : DEFAULT_EXPORT_SCALE

  const maxLogical = Math.max(logicalWidth, logicalHeight)
  const safeScale = Math.min(
    baseScale,
    MAX_EXPORT_DIMENSION_PX / maxLogical,
  )

  return {
    logicalWidth,
    logicalHeight,
    scale: safeScale,
    outputWidth: Math.round(logicalWidth * safeScale),
    outputHeight: Math.round(logicalHeight * safeScale),
  }
}

export function drawPaperBackgroundAndPattern(ctx, width, height, page, scale) {
  const bgColor = page.backgroundColor || '#FFFFFF'
  const pattern = page.paperPattern || 'plain'
  const { lineColor, dotColor } = getCanvasPatternColors(bgColor)

  ctx.fillStyle = bgColor
  ctx.fillRect(0, 0, width, height)

  if (pattern === 'lined') {
    const step = 32 * scale
    ctx.strokeStyle = lineColor
    ctx.lineWidth = Math.max(1, scale)
    ctx.beginPath()
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()
    return
  }

  if (pattern === 'grid') {
    const step = 24 * scale
    ctx.strokeStyle = lineColor
    ctx.lineWidth = Math.max(1, scale)
    ctx.beginPath()
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()
    return
  }

  if (pattern === 'dotted') {
    const step = 20 * scale
    const radius = Math.max(1, 1.1 * scale)
    ctx.fillStyle = dotColor
    for (let y = step / 2; y < height; y += step) {
      for (let x = step / 2; x < width; x += step) {
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}

function canvasToPngBytes(canvasEl) {
  return new Promise((resolve, reject) => {
    canvasEl.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Failed to encode rendered page image as PNG.'))
        return
      }
      try {
        const buffer = await blob.arrayBuffer()
        resolve(new Uint8Array(buffer))
      } catch (err) {
        reject(err)
      }
    }, 'image/png')
  })
}

/**
 * Renders a single notebook page (background + pattern + Fabric objects + Erase2D clipping)
 * to high-resolution PNG bytes using a temporary offscreen canvas.
 */
export async function renderPageToPng(page, requestedScale = DEFAULT_EXPORT_SCALE) {
  const {
    logicalWidth,
    logicalHeight,
    scale,
    outputWidth,
    outputHeight,
  } = computeSafeExportDimensions(page, requestedScale)

  const fabricEl = document.createElement('canvas')
  const exportEl = document.createElement('canvas')
  exportEl.width = outputWidth
  exportEl.height = outputHeight

  const tempCanvas = new StaticCanvas(fabricEl, {
    width: logicalWidth,
    height: logicalHeight,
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

    const ctx = exportEl.getContext('2d')
    if (!ctx) {
      throw new Error('Unable to acquire 2D rendering context for export.')
    }

    drawPaperBackgroundAndPattern(ctx, outputWidth, outputHeight, page, scale)

    const fabricBitmap = tempCanvas.toCanvasElement(scale)
    ctx.drawImage(fabricBitmap, 0, 0, outputWidth, outputHeight)
    fabricBitmap.width = 0
    fabricBitmap.height = 0

    const pngBytes = await canvasToPngBytes(exportEl)
    return {
      name: page.name,
      format: page.format ?? 'a4',
      orientation: page.orientation,
      logicalWidth,
      logicalHeight,
      width: outputWidth,
      height: outputHeight,
      pngBytes,
    }
  } finally {
    await tempCanvas.dispose()
    exportEl.width = 0
    exportEl.height = 0
    fabricEl.width = 0
    fabricEl.height = 0
  }
}

/**
 * Triggers a browser file download for binary bytes.
 */
export function triggerFileDownload(bytes, mimeType, filename) {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    throw new Error('Browser download API is unavailable in this environment.')
  }

  const blob = new Blob([bytes], { type: mimeType })
  const url = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
