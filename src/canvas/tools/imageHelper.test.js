import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBKeyRange, indexedDB } from 'fake-indexeddb'
import { createDatabase } from '../../database/db.js'
import { createBoardService } from '../../services/boardService.js'
import {
  createManualSaveController,
  saveBoardManually,
} from '../../services/saveService.js'
import { createInternalClipboard } from '../clipboard/clipboardManager.js'
import { restoreCanvasState, serializeCanvasState } from '../engine/canvasSnapshot.js'
import { composeNotebookSvg, findUnsupportedSvgObjects } from '../export/svgExportHelper.js'
import { markCanvasObjectsErasable, markObjectErasable } from './eraserAdapter.js'
import {
  computeImagePlacement,
  createFabricImageFromElement,
  extractClipboardImageFiles,
  extractDroppedImageFiles,
  IMAGE_LIMITS,
  validateDecodedImageDimensions,
  validateImageFile,
} from './imageHelper.js'

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

function setupFabricDomShim() {
  globalThis.window = globalThis
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)

  const createMockElement = (tag = 'div') => {
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      width: 120,
      height: 60,
      naturalWidth: 120,
      naturalHeight: 60,
      _src: TINY_PNG_DATA_URL,
      onload: null,
      onerror: null,
      get src() {
        return el._src
      },
      set src(val) {
        el._src = val
        queueMicrotask(() => {
          el.onload?.()
        })
      },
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

  globalThis.Image = class MockImage {
    constructor() {
      this.width = 120
      this.height = 60
      this.naturalWidth = 120
      this.naturalHeight = 60
      this._src = ''
      this.onload = null
      this.onerror = null
    }
    set src(val) {
      this._src = val
      queueMicrotask(() => {
        this.onload?.()
      })
    }
    get src() {
      return this._src
    }
  }

  return createMockElement
}

function attachSelectionSupport(staticCanvas) {
  let active = null
  staticCanvas.setActiveObject = (obj) => {
    active = obj
  }
  staticCanvas.getActiveObject = () => active
  staticCanvas.discardActiveObject = () => {
    active = null
  }
  return staticCanvas
}

test('validateImageFile accepts PNG/JPG/WebP and rejects SVG, empty, oversized, and unsupported files', () => {
  assert.equal(validateImageFile({ type: 'image/png', size: 1024 }).valid, true)
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 2048 }).valid, true)
  assert.equal(validateImageFile({ type: 'image/webp', size: 4096 }).valid, true)

  const svgRes = validateImageFile({ type: 'image/svg+xml', size: 512 })
  assert.equal(svgRes.valid, false)
  assert.ok(svgRes.error.includes('SVG'))

  assert.equal(validateImageFile({ type: 'text/plain', size: 100 }).valid, false)
  assert.equal(validateImageFile({ type: 'image/png', size: 0 }).valid, false)
  assert.equal(
    validateImageFile({
      type: 'image/png',
      size: IMAGE_LIMITS.maxFileSizeBytes + 1,
    }).valid,
    false,
  )
})

test('validateDecodedImageDimensions enforces positive dimensions and 20MP limit', () => {
  assert.equal(validateDecodedImageDimensions(1920, 1080).valid, true)
  assert.equal(validateDecodedImageDimensions(0, 100).valid, false)
  assert.equal(validateDecodedImageDimensions(5000, 5000).valid, false)
})

test('extractClipboardImageFiles and extractDroppedImageFiles detect valid and unsupported images', () => {
  const pngFile = { type: 'image/png', size: 500 }
  const clipboardRes = extractClipboardImageFiles({
    items: [
      { type: 'text/plain', getAsFile: () => null },
      { type: 'image/png', getAsFile: () => pngFile },
    ],
  })
  assert.equal(clipboardRes.images.length, 1)
  assert.equal(clipboardRes.images[0], pngFile)
  assert.equal(clipboardRes.hasUnsupportedImage, false)

  const unsupportedRes = extractClipboardImageFiles({
    items: [{ type: 'image/svg+xml', getAsFile: () => ({ type: 'image/svg+xml' }) }],
  })
  assert.equal(unsupportedRes.images.length, 0)
  assert.equal(unsupportedRes.hasUnsupportedImage, true)

  const dropped = extractDroppedImageFiles({ files: [pngFile] })
  assert.equal(dropped.length, 1)
})

test('computeImagePlacement preserves aspect ratio, clamps Notebook A4 bounds, and supports Infinite Canvas negative coords', () => {
  const nb = computeImagePlacement({
    naturalWidth: 2000,
    naturalHeight: 1000,
    mode: 'notebook',
    canvasWidth: 640,
    canvasHeight: 905,
    pointerScenePoint: { x: 620, y: 890 },
  })
  assert.equal(nb.scaleX, nb.scaleY)
  assert.ok(nb.scaleX < 1)
  assert.ok(nb.left >= IMAGE_LIMITS.notebookMarginPx)
  assert.ok(nb.left + 2000 * nb.scaleX <= 640 - IMAGE_LIMITS.notebookMarginPx + 0.01)

  const inf = computeImagePlacement({
    naturalWidth: 400,
    naturalHeight: 200,
    mode: 'canvas',
    canvasWidth: 1000,
    canvasHeight: 800,
    zoom: 2,
    viewportTransform: [2, 0, 0, 2, 1000, 800],
    pointerScenePoint: { x: -600, y: -400 },
  })
  assert.equal(inf.scaleX, 1)
  assert.equal(inf.scaleY, 1)
  assert.equal(inf.left, -800)
  assert.equal(inf.top, -500)
})

test('eraserAdapter never marks image objects as erasable', () => {
  const img = { type: 'image', inkspaceType: 'image', erasable: false }
  const stroke = { type: 'path', erasable: false }
  const fakeCanvas = { getObjects: () => [img, stroke] }

  markObjectErasable(img)
  assert.equal(img.erasable, false)

  markCanvasObjectsErasable(fakeCanvas)
  assert.equal(img.erasable, false)
})

test('FabricImage serializes, copies/pastes, exports to SVG, marks dirty, and persists in Dexie', async () => {
  const mkEl = setupFabricDomShim()
  const { StaticCanvas, FabricImage } = await import('fabric')

  // Node StaticCanvas Image load shim for data URLs during loadFromJSON
  const origFromURL = FabricImage.fromURL
  FabricImage.fromURL = async (url, opts) => {
    const el = mkEl('img')
    el.src = url
    el.width = 120
    el.height = 60
    el.naturalWidth = 120
    el.naturalHeight = 60
    return new FabricImage(el, opts)
  }

  try {
    const db = createDatabase(
      `InkSpaceImageTest_${Date.now()}_${Math.random()}`,
      { indexedDB, IDBKeyRange },
    )
    const service = createBoardService(db)
    const created = await service.createBoard({ mode: 'notebook', name: 'Image Board' })

    const canvas = attachSelectionSupport(
      new StaticCanvas(mkEl('canvas'), { width: 640, height: 905 }),
    )

    const imgEl = mkEl('img')
    imgEl.src = TINY_PNG_DATA_URL
    imgEl.width = 120
    imgEl.height = 60
    imgEl.naturalWidth = 120
    imgEl.naturalHeight = 60

    const imgObj = createFabricImageFromElement(imgEl, {
      left: 40,
      top: 50,
      scaleX: 0.5,
      scaleY: 0.5,
    })
    assert.equal(imgObj.inkspaceType, 'image')
    assert.equal(imgObj.erasable, false)

    canvas.add(imgObj)
    canvas.setActiveObject(imgObj)

    const controller = createManualSaveController({
      onSave: async (snapshot) =>
        saveBoardManually(snapshot.boardId, snapshot, service),
    })
    controller.markDirty()
    assert.equal(controller.isDirty(), true)

    // Internal clipboard copy & paste
    const clipboard = createInternalClipboard()
    assert.equal(clipboard.copyFromCanvas(canvas), true)
    const pasted = await clipboard.pasteToCanvas(canvas, { mode: 'notebook' })
    assert.equal(pasted.length, 1)
    assert.equal(pasted[0].inkspaceType, 'image')
    assert.equal(pasted[0].erasable, false)

    // SVG export compatibility
    assert.deepEqual(findUnsupportedSvgObjects(canvas.getObjects()), [])
    const rawSvg = canvas.toSVG()
    const svgDoc = composeNotebookSvg({
      rawFabricSvg: rawSvg,
      page: { orientation: 'portrait', backgroundColor: '#FFFFFF', paperPattern: 'plain' },
    })
    assert.ok(svgDoc.includes('<image '))
    assert.ok(svgDoc.includes('data:image/png;base64,'))

    // Manual save to Dexie and reload
    const snapshot = serializeCanvasState(canvas)
    assert.equal(snapshot.objects.length, 2)
    assert.equal(snapshot.objects[0].inkspaceType, 'image')

    const ok = await controller.saveNow(() => ({
      boardId: created.board.id,
      mode: 'notebook',
      title: 'Image Board',
      currentPageId: created.pages[0].id,
      pages: [{ ...created.pages[0], canvasData: snapshot }],
    }))
    assert.equal(ok, true)
    assert.equal(controller.isDirty(), false)

    const reopened = await service.openBoard(created.board.id)
    assert.equal(reopened.pages[0].canvasData.objects.length, 2)

    await restoreCanvasState(canvas, reopened.pages[0].canvasData)
    assert.equal(canvas.getObjects().length, 2)
    assert.equal(canvas.getObjects()[0].inkspaceType, 'image')

    canvas.dispose()
    await db.delete()
  } finally {
    FabricImage.fromURL = origFromURL
  }
})

test('applyBrushSettings clears stale transform/drawing state and image transform undo/redo preserves coords', async () => {
  const mkEl = setupFabricDomShim()
  const { StaticCanvas, FabricImage } = await import('fabric')
  const { applyBrushSettings } = await import('./brushPresets.js')
  const { createHistoryManager } = await import('../history/historyManager.js')

  const origFromURL = FabricImage.fromURL
  FabricImage.fromURL = async (url, opts) => {
    const el = mkEl('img')
    el.src = url
    el.width = 120
    el.height = 60
    el.naturalWidth = 120
    el.naturalHeight = 60
    return new FabricImage(el, opts)
  }

  try {
    const canvas = attachSelectionSupport(
      new StaticCanvas(mkEl('canvas'), { width: 1000, height: 800 }),
    )
    const imgEl = mkEl('img')
    imgEl.src = TINY_PNG_DATA_URL
    imgEl.width = 120
    imgEl.height = 60
    imgEl.naturalWidth = 120
    imgEl.naturalHeight = 60

    const placement = computeImagePlacement({
      naturalWidth: 120,
      naturalHeight: 60,
      mode: 'canvas',
      canvasWidth: 1000,
      canvasHeight: 800,
      zoom: 1.5,
      viewportTransform: [1.5, 0, 0, 1.5, 300, -150],
      pointerScenePoint: { x: -200, y: 120 },
    })
    const imgObj = createFabricImageFromElement(imgEl, placement)
    canvas.add(imgObj)
    canvas.setActiveObject(imgObj)

    // Simulate stale transform/drawing flags before switching to select
    canvas._currentTransform = { target: imgObj, action: 'drag' }
    canvas._isCurrentlyDrawing = true
    applyBrushSettings(canvas, { activeTool: 'select' }, {})
    assert.equal(canvas._currentTransform, null)
    assert.equal(canvas._isCurrentlyDrawing, false)
    assert.equal(canvas.isDrawingMode, false)
    assert.equal(imgObj.left, placement.left)
    assert.equal(imgObj.top, placement.top)

    const history = createHistoryManager()
    history.initScope('infinite', {
      canvasData: serializeCanvasState(canvas),
      backgroundColor: '#151515',
      paperPattern: 'dotted',
      orientation: 'portrait',
      editOperations: null,
    })

    // Simulate deliberate move + resize + rotate
    imgObj.set({ left: -50, top: 240, scaleX: 1.5, scaleY: 1.5, angle: 30 })
    imgObj.setCoords()
    history.record('infinite', {
      canvasData: serializeCanvasState(canvas),
      backgroundColor: '#151515',
      paperPattern: 'dotted',
      orientation: 'portrait',
      editOperations: null,
    })

    const undone = history.undo('infinite')
    await restoreCanvasState(canvas, undone.state.canvasData)
    assert.equal(canvas.getObjects()[0].left, placement.left)
    assert.equal(canvas.getObjects()[0].top, placement.top)
    assert.equal(canvas.getObjects()[0].angle ?? 0, 0)

    const redone = history.redo('infinite')
    await restoreCanvasState(canvas, redone.state.canvasData)
    assert.equal(canvas.getObjects()[0].left, -50)
    assert.equal(canvas.getObjects()[0].top, 240)
    assert.equal(canvas.getObjects()[0].angle, 30)

    canvas.dispose()
  } finally {
    FabricImage.fromURL = origFromURL
  }
})
