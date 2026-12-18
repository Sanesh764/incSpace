import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildNotebookSvgFilename,
  buildSvgBackgroundAndPattern,
  composeNotebookSvg,
  convertEraseClipPathsToMasks,
  findUnsupportedSvgObjects,
  getA4SvgDimensions,
  getPageSvgDimensions,
} from './svgExportHelper.js'

function setupFabricDomShim() {
  globalThis.window = globalThis
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)

  const createMockElement = (tag = 'div') => {
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      classList: { add: () => {}, remove: () => {} },
      setAttribute: () => {},
      getAttribute: () => null,
      hasAttribute: () => false,
      removeAttribute: () => {},
      appendChild: (c) => {
        c.parentNode = el
        return c
      },
      removeChild: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      getContext: () => ({
        canvas: el,
        save: () => {},
        restore: () => {},
        scale: () => {},
        translate: () => {},
        transform: () => {},
        setTransform: () => {},
        clearRect: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        arc: () => {},
        rect: () => {},
        clip: () => {},
        fill: () => {},
        stroke: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        drawImage: () => {},
        fillText: () => {},
        strokeText: () => {},
        measureText: (t) => ({ width: (t || '').length * 8 }),
      }),
    }
    return el
  }

  globalThis.document = {
    createElement: createMockElement,
    documentElement: { style: {}, clientLeft: 0, clientTop: 0 },
  }

  return createMockElement
}

function decodeXmlEntities(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

/**
 * Lightweight strict XML parser for validating standalone SVG structure,
 * tag nesting, attributes, and decoded text nodes.
 */
function parseSvgXml(svgString) {
  const withoutDecl = svgString
    .replace(/^\s*<\?xml[^>]*\?>\s*/i, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim()

  const root = { tag: '#root', attrs: {}, children: [], text: '' }
  const stack = [root]
  const tokenRe = /<(\/?)([a-zA-Z_][\w:.-]*)([^>]*?)(\/?)>|([^<]+)/g

  let match
  while ((match = tokenRe.exec(withoutDecl)) !== null) {
    const [, isClose, tagName, rawAttrs, isSelfClose, textChunk] = match
    if (textChunk !== undefined) {
      // Check for stray unescaped '&' in text nodes
      const unescapedAmp = textChunk.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g, '')
      if (unescapedAmp.includes('&')) {
        throw new Error(`Unescaped '&' found in XML text: ${textChunk}`)
      }
      stack[stack.length - 1].text += decodeXmlEntities(textChunk)
      continue
    }

    if (isClose) {
      const top = stack.pop()
      assert.equal(top?.tag, tagName, `Mismatched closing tag </${tagName}>`)
      continue
    }

    const attrs = {}
    const attrRe = /([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g
    let attrMatch
    while ((attrMatch = attrRe.exec(rawAttrs)) !== null) {
      attrs[attrMatch[1]] = decodeXmlEntities(attrMatch[2])
    }

    const node = { tag: tagName, attrs, children: [], text: '' }
    stack[stack.length - 1].children.push(node)
    if (!isSelfClose) {
      stack.push(node)
    }
  }

  assert.equal(stack.length, 1, 'Unclosed XML tags remain in SVG output')
  assert.equal(root.children.length, 1, 'SVG must have exactly one root element')
  return root.children[0]
}

function findAllNodes(node, predicate, acc = []) {
  if (predicate(node)) {
    acc.push(node)
  }
  for (const child of node.children) {
    findAllNodes(child, predicate, acc)
  }
  return acc
}

function collectNodeText(node) {
  let out = node.text || ''
  for (const child of node.children) {
    out += collectNodeText(child)
  }
  return out
}

test('getA4SvgDimensions returns exact mm dimensions and logical viewBox', () => {
  assert.deepEqual(getA4SvgDimensions('portrait'), {
    width: '210mm',
    height: '297mm',
    viewBox: '0 0 640 905',
    logicalWidth: 640,
    logicalHeight: 905,
  })
  assert.deepEqual(getA4SvgDimensions('landscape'), {
    width: '297mm',
    height: '210mm',
    viewBox: '0 0 880 622',
    logicalWidth: 880,
    logicalHeight: 622,
  })
})

test('buildNotebookSvgFilename sanitizes invalid characters', () => {
  assert.equal(
    buildNotebookSvgFilename('My Notes: 1*', 'Page 1'),
    'InkSpace_My_Notes_1_Page_1.svg',
  )
  assert.equal(
    buildNotebookSvgFilename('', ''),
    'InkSpace_Notebook_Page_1.svg',
  )
})

test('buildSvgBackgroundAndPattern generates adaptive pattern defs for light and dark pages', () => {
  const lightGrid = buildSvgBackgroundAndPattern(
    { backgroundColor: '#FFFFFF', paperPattern: 'grid' },
    640,
    905,
  )
  assert.ok(lightGrid.patternDef.includes('<pattern id="inkspace-paper-pattern"'))
  assert.ok(lightGrid.backgroundMarkup.includes('fill="#FFFFFF"'))
  assert.ok(lightGrid.backgroundMarkup.includes('fill="url(#inkspace-paper-pattern)"'))

  const darkDotted = buildSvgBackgroundAndPattern(
    { backgroundColor: '#151515', paperPattern: 'dotted' },
    640,
    905,
  )
  assert.ok(darkDotted.patternDef.includes('255, 255, 255'))
  assert.ok(darkDotted.backgroundMarkup.includes('fill="#151515"'))
})

test('composeNotebookSvg produces valid standalone SVG with vector elements and Erase2D mask', () => {
  const mockFabricSvg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="905" viewBox="0 0 640 905">',
    '<defs></defs>',
    '<g transform="matrix(1 0 0 1 55 55)" clip-path="url(#CLIPPATH_0)">',
    '<clipPath id="CLIPPATH_0"><path d="M 40 40 L 60 60" /></clipPath>',
    '<path style="stroke: rgb(23,23,23); stroke-width: 4; opacity: 1;" d="M 10 10 L 100 100" />',
    '</g>',
    '<g transform="matrix(1 0 0 1 100 100)"><text font-family="Arial" font-size="20">Hello &amp; World</text></g>',
    '</svg>',
  ].join('\n')

  const widthMap = new Map([[0, [25]]])
  const svg = composeNotebookSvg({
    rawFabricSvg: mockFabricSvg,
    page: {
      orientation: 'portrait',
      backgroundColor: '#F5F0E6',
      paperPattern: 'lined',
    },
    eraserWidthMap: widthMap,
  })

  const svgNode = parseSvgXml(svg)
  assert.equal(svgNode.tag, 'svg')
  assert.equal(svgNode.attrs.width, '210mm')
  assert.equal(svgNode.attrs.height, '297mm')
  assert.equal(svgNode.attrs.viewBox, '0 0 640 905')
  assert.equal(svgNode.attrs.xmlns, 'http://www.w3.org/2000/svg')

  const masks = findAllNodes(svgNode, (n) => n.tag === 'mask')
  assert.equal(masks.length, 1)
  assert.equal(masks[0].attrs.id, 'INKSPACE_ERASE_MASK_1')

  const clipPaths = findAllNodes(svgNode, (n) => n.tag === 'clipPath')
  assert.equal(clipPaths.length, 0)

  const textNodes = findAllNodes(svgNode, (n) => n.tag === 'text')
  assert.equal(textNodes.length, 1)
  assert.equal(collectNodeText(textNodes[0]), 'Hello & World')
})

test('findUnsupportedSvgObjects flags unsupported object types', () => {
  assert.deepEqual(
    findUnsupportedSvgObjects([
      { type: 'path' },
      { type: 'textbox' },
      { type: 'group' },
      { type: 'image' },
    ]),
    [],
  )
  assert.deepEqual(
    findUnsupportedSvgObjects([{ type: 'path' }, { type: 'video' }]),
    ['video'],
  )
})

test('convertEraseClipPathsToMasks leaves non-eraser clipPaths untouched', () => {
  const input = '<g clip-path="url(#CLIPPATH_0)"><clipPath id="CLIPPATH_0"><rect /></clipPath></g>'
  const res = convertEraseClipPathsToMasks(input, new Map())
  assert.equal(res.markup, input)
  assert.equal(res.maskDefs, '')
})

test('real StaticCanvas.toSVG preserves pasted-text, vector shapes, and Erase2D ClippingGroup', async () => {
  const mkEl = setupFabricDomShim()
  const { StaticCanvas, Path, Rect, Circle, Triangle, Line } = await import('fabric')
  const { ClippingGroup } = await import('@erase2d/fabric')
  const { createPastedTextObject } = await import('../clipboard/externalClipboardHelper.js')

  const canvas = new StaticCanvas(mkEl('canvas'), {
    width: 640,
    height: 905,
    backgroundColor: 'transparent',
  })

  const pastedText = 'a < b && c > "d"\n\n  ∑→✓'
  const pastedObj = createPastedTextObject(
    pastedText,
    { left: 24, top: 32 },
    { canvasBgColor: '#151515' },
  )
  pastedObj.set({ fontWeight: 'bold', fontStyle: 'italic', textAlign: 'center' })

  const penStroke = new Path('M 10 10 L 140 140', {
    stroke: '#FFFFFF',
    strokeWidth: 3,
    fill: '',
    erasable: true,
  })
  const eraserCut = new Path('M 50 50 L 80 80', {
    stroke: '#000000',
    strokeWidth: 25,
    fill: '',
  })
  penStroke.clipPath = new ClippingGroup([eraserCut], { inverted: true })

  const rect = new Rect({ left: 200, top: 200, width: 80, height: 50, stroke: '#1688C9', strokeWidth: 2, fill: 'transparent' })
  const circle = new Circle({ left: 320, top: 200, radius: 30, stroke: '#27864A', strokeWidth: 2, fill: 'rgba(39,134,74,0.2)' })
  const triangle = new Triangle({ left: 420, top: 200, width: 60, height: 60, stroke: '#E53935', strokeWidth: 2, fill: 'transparent' })
  const line = new Line([50, 320, 200, 360], { stroke: '#E5B72D', strokeWidth: 3 })

  canvas.add(pastedObj, penStroke, rect, circle, triangle, line)

  const rawSvg = canvas.toSVG()
  const eraserWidthMap = new Map([[0, [25]]])
  const standaloneSvg = composeNotebookSvg({
    rawFabricSvg: rawSvg,
    page: {
      orientation: 'portrait',
      backgroundColor: '#151515',
      paperPattern: 'grid',
    },
    eraserWidthMap,
  })

  const svgNode = parseSvgXml(standaloneSvg)
  assert.equal(svgNode.tag, 'svg')
  assert.equal(svgNode.attrs.width, '210mm')
  assert.equal(svgNode.attrs.height, '297mm')
  assert.equal(svgNode.attrs.viewBox, '0 0 640 905')

  const patterns = findAllNodes(svgNode, (n) => n.tag === 'pattern')
  assert.equal(patterns.length, 1)
  assert.equal(patterns[0].attrs.id, 'inkspace-paper-pattern')

  const masks = findAllNodes(svgNode, (n) => n.tag === 'mask')
  assert.equal(masks.length, 1)
  assert.equal(masks[0].attrs.id, 'INKSPACE_ERASE_MASK_1')

  const paths = findAllNodes(svgNode, (n) => n.tag === 'path')
  assert.ok(paths.length >= 1)

  const rects = findAllNodes(svgNode, (n) => n.tag === 'rect')
  assert.ok(rects.length >= 3)

  const circles = findAllNodes(svgNode, (n) => n.tag === 'circle')
  assert.ok(circles.length >= 1)

  const lines = findAllNodes(svgNode, (n) => n.tag === 'line')
  assert.ok(lines.length >= 1)

  const texts = findAllNodes(svgNode, (n) => n.tag === 'text')
  assert.equal(texts.length, 1)
  assert.equal(texts[0].attrs['font-family'], 'monospace')
  assert.equal(texts[0].attrs['font-size'], '16')
  assert.equal(texts[0].attrs['font-weight'], 'bold')
  assert.equal(texts[0].attrs['font-style'], 'italic')

  const decodedText = collectNodeText(texts[0])
  assert.ok(decodedText.includes('a < b && c > "d"'))
  assert.ok(decodedText.includes('∑→✓'))

  await canvas.dispose()
})

test('getPageSvgDimensions and composeNotebookSvg preserve Full Screen dimensions and viewBox', () => {
  const fsPage = {
    format: 'fullscreen',
    logicalWidth: 1280,
    logicalHeight: 800,
    backgroundColor: '#151515',
    paperPattern: 'dotted',
  }
  assert.deepEqual(getPageSvgDimensions(fsPage), {
    width: '1280px',
    height: '800px',
    viewBox: '0 0 1280 800',
    logicalWidth: 1280,
    logicalHeight: 800,
  })

  const mockSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800"><defs></defs><rect x="10" y="10" width="100" height="50" /></svg>'
  const composed = composeNotebookSvg({ rawFabricSvg: mockSvg, page: fsPage })
  const parsed = parseSvgXml(composed)
  assert.equal(parsed.attrs.width, '1280px')
  assert.equal(parsed.attrs.height, '800px')
  assert.equal(parsed.attrs.viewBox, '0 0 1280 800')
})
