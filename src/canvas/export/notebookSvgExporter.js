import '@erase2d/fabric'
import { StaticCanvas } from 'fabric'
import { triggerFileDownload } from './pageRenderer.js'
import {
  buildNotebookSvgFilename,
  composeNotebookSvg,
  findUnsupportedSvgObjects,
  getA4SvgDimensions,
} from './svgExportHelper.js'

function collectEraserClipWidths(objects) {
  const widthMap = new Map()
  let clipCounter = 0

  for (const obj of objects) {
    if (obj?.clipPath && obj.clipPath.type === 'clipping') {
      const clipObjects =
        typeof obj.clipPath.getObjects === 'function'
          ? obj.clipPath.getObjects()
          : (obj.clipPath._objects ?? [])
      const widths = clipObjects.map((p) => Number(p?.strokeWidth) || 25)
      if (obj.clipPath.inverted) {
        widthMap.set(clipCounter, widths)
      }
      clipCounter += 1
    }
  }

  return widthMap
}

/**
 * Exports the currently active Notebook page as a standalone vector SVG file.
 * Does not modify IndexedDB, the live canvas, or the board's Saved/Unsaved status.
 */
export async function exportNotebookPageAsSvg({
  boardName,
  page,
  liveCanvasSnapshot,
  onProgress,
}) {
  if (!page) {
    throw new Error('Cannot export SVG: no active page found.')
  }

  onProgress?.({ current: 1, total: 1 })

  const { logicalWidth, logicalHeight } = getA4SvgDimensions(page.orientation)
  const canvasData = liveCanvasSnapshot ?? page.canvasData ?? null

  const fabricEl = document.createElement('canvas')
  const tempCanvas = new StaticCanvas(fabricEl, {
    width: logicalWidth,
    height: logicalHeight,
    renderOnAddRemove: false,
    backgroundColor: 'transparent',
  })

  try {
    const hasObjects =
      canvasData &&
      Array.isArray(canvasData.objects) &&
      canvasData.objects.length > 0

    if (hasObjects) {
      await tempCanvas.loadFromJSON(canvasData)
      tempCanvas.backgroundColor = 'transparent'
      tempCanvas.renderAll()
    }

    const objects = tempCanvas.getObjects()
    const unsupported = findUnsupportedSvgObjects(objects)
    if (unsupported.length > 0) {
      throw new Error(
        `Cannot export SVG faithfully: unsupported object type(s): ${[...new Set(unsupported)].join(', ')}.`,
      )
    }

    const eraserWidthMap = collectEraserClipWidths(objects)
    const rawFabricSvg = tempCanvas.toSVG()
    const standaloneSvg = composeNotebookSvg({
      rawFabricSvg,
      page,
      eraserWidthMap,
    })

    const filename = buildNotebookSvgFilename(boardName, page.name)
    const bytes = new TextEncoder().encode(standaloneSvg)
    triggerFileDownload(bytes, 'image/svg+xml;charset=utf-8', filename)

    return { filename }
  } finally {
    await tempCanvas.dispose()
    fabricEl.width = 0
    fabricEl.height = 0
  }
}
