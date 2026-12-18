import { getCanvasPatternColors } from '../../utils/canvasTheme.js'
import { getLogicalPageDimensions } from './pdfExportHelper.js'

const SUPPORTED_SVG_OBJECT_TYPES = new Set([
  'path',
  'rect',
  'circle',
  'triangle',
  'line',
  'group',
  'textbox',
  'i-text',
  'text',
  'image',
])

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
 * Builds a sanitized SVG filename in the form InkSpace_BoardName_Page_1.svg.
 */
export function buildNotebookSvgFilename(boardName, pageName) {
  const safeBoard = sanitizeSegment(boardName, 'Notebook')
  const safePage = sanitizeSegment(pageName, 'Page_1')
  return `InkSpace_${safeBoard}_${safePage}.svg`
}

/**
 * Returns A4 SVG physical dimensions (mm) and logical viewBox coordinates.
 */
export function getA4SvgDimensions(orientation) {
  const { width: logicalWidth, height: logicalHeight } =
    getLogicalPageDimensions(orientation)

  if (orientation === 'landscape') {
    return {
      width: '297mm',
      height: '210mm',
      viewBox: `0 0 ${logicalWidth} ${logicalHeight}`,
      logicalWidth,
      logicalHeight,
    }
  }

  return {
    width: '210mm',
    height: '297mm',
    viewBox: `0 0 ${logicalWidth} ${logicalHeight}`,
    logicalWidth,
    logicalHeight,
  }
}

/**
 * Returns SVG dimensions and viewBox for either an A4 or Full Screen Notebook page.
 */
export function getPageSvgDimensions(page) {
  if (page?.format === 'fullscreen') {
    const w = Number(page.logicalWidth)
    const h = Number(page.logicalHeight)
    const logicalWidth = Number.isFinite(w) && w > 0 ? Math.round(w) : 1280
    const logicalHeight = Number.isFinite(h) && h > 0 ? Math.round(h) : 720
    return {
      width: `${logicalWidth}px`,
      height: `${logicalHeight}px`,
      viewBox: `0 0 ${logicalWidth} ${logicalHeight}`,
      logicalWidth,
      logicalHeight,
    }
  }
  return getA4SvgDimensions(page?.orientation)
}

/**
 * Identifies any Fabric objects whose types are not in the supported SVG vector set.
 */
export function findUnsupportedSvgObjects(objects) {
  if (!Array.isArray(objects)) {
    return []
  }
  const unsupported = []
  for (const obj of objects) {
    const type = typeof obj?.type === 'string' ? obj.type.toLowerCase() : 'unknown'
    if (!SUPPORTED_SVG_OBJECT_TYPES.has(type)) {
      unsupported.push(type)
    }
  }
  return unsupported
}

/**
 * Builds SVG <defs> pattern and background <rect> elements for a Notebook page.
 */
export function buildSvgBackgroundAndPattern(page, logicalWidth, logicalHeight) {
  const bgColor = page?.backgroundColor || '#FFFFFF'
  const pattern = page?.paperPattern || 'plain'
  const { lineColor, dotColor } = getCanvasPatternColors(bgColor)

  let patternDef = ''
  let patternOverlay = ''

  if (pattern === 'lined') {
    patternDef = `<pattern id="inkspace-paper-pattern" width="${logicalWidth}" height="32" patternUnits="userSpaceOnUse"><line x1="0" y1="31.5" x2="${logicalWidth}" y2="31.5" stroke="${lineColor}" stroke-width="1" /></pattern>`
    patternOverlay = `<rect x="0" y="0" width="${logicalWidth}" height="${logicalHeight}" fill="url(#inkspace-paper-pattern)" />`
  } else if (pattern === 'grid') {
    patternDef = `<pattern id="inkspace-paper-pattern" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="${lineColor}" stroke-width="1" /></pattern>`
    patternOverlay = `<rect x="0" y="0" width="${logicalWidth}" height="${logicalHeight}" fill="url(#inkspace-paper-pattern)" />`
  } else if (pattern === 'dotted') {
    patternDef = `<pattern id="inkspace-paper-pattern" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1.1" fill="${dotColor}" /></pattern>`
    patternOverlay = `<rect x="0" y="0" width="${logicalWidth}" height="${logicalHeight}" fill="url(#inkspace-paper-pattern)" />`
  }

  const backgroundRect = `<rect x="0" y="0" width="${logicalWidth}" height="${logicalHeight}" fill="${bgColor}" />`

  return {
    patternDef,
    backgroundMarkup: `${backgroundRect}\n${patternOverlay}`.trim(),
  }
}

/**
 * Replaces Fabric's non-inverted <clipPath> blocks emitted for Erase2D ClippingGroups
 * with SVG <mask> cutouts so erased stroke portions stay transparent.
 */
export function convertEraseClipPathsToMasks(svgInnerMarkup, eraserWidthMap) {
  if (!svgInnerMarkup || !eraserWidthMap || eraserWidthMap.size === 0) {
    return { markup: svgInnerMarkup, maskDefs: '' }
  }

  const maskDefs = []
  let clipIndex = 0

  const replaced = svgInnerMarkup.replace(
    /<g([^>]*?)clip-path="url\(#(CLIPPATH_\d+)\)"([^>]*)>\s*<clipPath id="\2"[^>]*>([\s\S]*?)<\/clipPath>/g,
    (fullMatch, beforeAttr, clipId, afterAttr, clipInner) => {
      const widths = eraserWidthMap.get(clipIndex)
      clipIndex += 1
      if (!widths) {
        return fullMatch
      }

      const maskId = `INKSPACE_ERASE_MASK_${clipIndex}`
      let pathIdx = 0
      const maskPaths = clipInner.replace(/<path\b([^>]*?)\/>/g, (_m, attrs) => {
        const strokeWidth = widths[pathIdx] ?? 25
        pathIdx += 1
        return `<path${attrs} style="stroke: #000000; stroke-width: ${strokeWidth}; stroke-linecap: round; stroke-linejoin: round; fill: none;" />`
      })

      maskDefs.push(
        `<mask id="${maskId}" maskUnits="userSpaceOnUse"><rect x="-100000" y="-100000" width="200000" height="200000" fill="#ffffff" />${maskPaths}</mask>`,
      )

      return `<g${beforeAttr}mask="url(#${maskId})"${afterAttr}>`
    },
  )

  return {
    markup: replaced,
    maskDefs: maskDefs.join('\n'),
  }
}

/**
 * Composes a standalone A4 SVG document from Fabric's StaticCanvas.toSVG() output
 * and the Notebook page's background and paper pattern.
 */
export function composeNotebookSvg({
  rawFabricSvg,
  page,
  eraserWidthMap = null,
}) {
  if (typeof rawFabricSvg !== 'string' || !rawFabricSvg.includes('<svg')) {
    throw new Error('Failed to generate valid SVG markup from canvas.')
  }

  const { width, height, viewBox, logicalWidth, logicalHeight } =
    getPageSvgDimensions(page)
  const { patternDef, backgroundMarkup } = buildSvgBackgroundAndPattern(
    page,
    logicalWidth,
    logicalHeight,
  )

  const defsMatch = /<defs>([\s\S]*?)<\/defs>/i.exec(rawFabricSvg)
  const fabricDefs = defsMatch ? defsMatch[1].trim() : ''

  const bodyStart = rawFabricSvg.indexOf('</defs>')
  const svgClose = rawFabricSvg.lastIndexOf('</svg>')
  if (bodyStart === -1 || svgClose === -1) {
    throw new Error('Malformed SVG structure returned by Fabric serializer.')
  }

  const rawBody = rawFabricSvg.slice(bodyStart + '</defs>'.length, svgClose).trim()
  const { markup: processedBody, maskDefs } = convertEraseClipPathsToMasks(
    rawBody,
    eraserWidthMap,
  )

  const combinedDefs = [patternDef, fabricDefs, maskDefs]
    .filter(Boolean)
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="${width}" height="${height}" viewBox="${viewBox}" xml:space="preserve">`,
    `<defs>\n${combinedDefs}\n</defs>`,
    backgroundMarkup,
    processedBody,
    '</svg>',
  ].join('\n')
}
