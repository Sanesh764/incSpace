import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBKeyRange, indexedDB } from 'fake-indexeddb'
import { createDatabase } from '../../database/db.js'
import { createBoardService } from '../../services/boardService.js'
import {
  createManualSaveController,
  saveBoardManually,
} from '../../services/saveService.js'
import { restoreCanvasState, serializeCanvasState } from '../engine/canvasSnapshot.js'
import { createInternalClipboard } from './clipboardManager.js'
import {
  computeExternalPastePosition,
  createPastedTextObject,
  extractExternalClipboardText,
  extractInternalClipboardPayload,
  INKSPACE_CLIPBOARD_MIME,
  MAX_PASTED_TEXT_LENGTH,
  normalizePastedText,
} from './externalClipboardHelper.js'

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

test('extractExternalClipboardText handles empty, missing, error, and oversized text safely', () => {
  assert.deepEqual(extractExternalClipboardText(null), {
    text: '',
    isEmpty: true,
    wasTruncated: false,
    originalLength: 0,
  })

  const emptyTransfer = { getData: () => '   \n\t  ' }
  assert.equal(extractExternalClipboardText(emptyTransfer).isEmpty, true)

  const throwingTransfer = {
    getData: () => {
      throw new Error('Permission denied')
    },
  }
  const errRes = extractExternalClipboardText(throwingTransfer)
  assert.equal(errRes.isEmpty, true)
  assert.equal(errRes.error, 'Permission denied')

  const oversized = 'a'.repeat(MAX_PASTED_TEXT_LENGTH + 50)
  const truncRes = extractExternalClipboardText({ getData: () => oversized })
  assert.equal(truncRes.isEmpty, false)
  assert.equal(truncRes.wasTruncated, true)
  assert.equal(truncRes.text.length, MAX_PASTED_TEXT_LENGTH)
})

test('normalizePastedText preserves newlines, blank lines, indentation, tabs, Unicode, and special chars', () => {
  const leetCodeSample =
    '[2,7,11,15]\r\n9\r\n\r\n[3,2,4]\r6\n\n  function dfs(node) {\n\treturn node?.val ?? "∑→✓"\n  }'
  const normalized = normalizePastedText(leetCodeSample)

  assert.equal(
    normalized,
    '[2,7,11,15]\n9\n\n[3,2,4]\n6\n\n  function dfs(node) {\n    return node?.val ?? "∑→✓"\n  }',
  )
  assert.ok(normalized.includes('\n\n'))
  assert.ok(normalized.includes('  function'))
  assert.ok(normalized.includes('    return'))
  assert.ok(normalized.includes('∑→✓'))
})

test('extractInternalClipboardPayload distinguishes InkSpace MIME payload from invalid/empty data', () => {
  assert.equal(extractInternalClipboardPayload(null), null)
  assert.equal(
    extractInternalClipboardPayload({
      getData: () => 'not-json',
    }),
    null,
  )
  assert.equal(
    extractInternalClipboardPayload({
      getData: (mime) =>
        mime === INKSPACE_CLIPBOARD_MIME
          ? JSON.stringify({ objects: [] })
          : '',
    }),
    null,
  )

  const valid = extractInternalClipboardPayload({
    getData: (mime) =>
      mime === INKSPACE_CLIPBOARD_MIME
        ? JSON.stringify({ objects: [{ type: 'rect', left: 10, top: 20 }] })
        : '',
  })
  assert.equal(valid.objects.length, 1)
  assert.equal(valid.objects[0].type, 'rect')
})

test('createPastedTextObject sets pasted-text metadata and adapts colors to light vs dark canvases', () => {
  setupFabricDomShim()
  const lightBox = createPastedTextObject(
    'console.log(1)',
    { left: 50, top: 60 },
    { canvasBgColor: '#FFFFFF' },
  )
  assert.equal(lightBox.inkspaceType, 'pasted-text')
  assert.equal(lightBox.editable, true)
  assert.equal(lightBox.fontFamily, 'monospace')
  assert.equal(lightBox.fontSize, 16)
  assert.equal(lightBox.padding, 12)
  assert.equal(lightBox.fill, '#171717')
  assert.equal(lightBox.backgroundColor, '#F3F4F6')

  const darkBox = createPastedTextObject(
    'console.log(2)',
    { left: 50, top: 60 },
    { canvasBgColor: '#151515' },
  )
  assert.equal(darkBox.fill, '#F1F5F9')
  assert.equal(darkBox.backgroundColor, '#1E293B')
})

test('computeExternalPastePosition supports repeated offsets, A4 clamping, and Infinite Canvas zoom/pan', () => {
  const nb1 = computeExternalPastePosition({
    mode: 'notebook',
    canvasWidth: 640,
    canvasHeight: 905,
    pointerScenePoint: { x: 100, y: 120 },
    pasteIndex: 1,
  })
  const nb2 = computeExternalPastePosition({
    mode: 'notebook',
    canvasWidth: 640,
    canvasHeight: 905,
    pointerScenePoint: { x: 100, y: 120 },
    pasteIndex: 2,
  })
  assert.deepEqual(nb1, { left: 100, top: 120 })
  assert.deepEqual(nb2, { left: 120, top: 140 })

  const nbClamped = computeExternalPastePosition({
    mode: 'notebook',
    canvasWidth: 640,
    canvasHeight: 905,
    pointerScenePoint: { x: 630, y: 900 },
    boxWidth: 360,
    boxHeight: 120,
    pasteIndex: 1,
  })
  assert.ok(nbClamped.left <= 640 - 360)

  const infNeg = computeExternalPastePosition({
    mode: 'canvas',
    canvasWidth: 1000,
    canvasHeight: 800,
    zoom: 2,
    viewportTransform: [2, 0, 0, 2, 1000, 800],
    pointerScenePoint: { x: -450, y: -320 },
    pasteIndex: 3,
  })
  // Offset = (20 / 2) * (3 - 1) = 20 in scene units
  assert.deepEqual(infNeg, { left: -430, top: -300 })
})

test('pasted-text serializes via Fabric, pastes across pages, marks dirty, and persists in Dexie', async () => {
  const mkEl = setupFabricDomShim()
  const { StaticCanvas } = await import('fabric')

  const db = createDatabase(
    `InkSpaceExternalPasteTest_${Date.now()}_${Math.random()}`,
    { indexedDB, IDBKeyRange },
  )
  const service = createBoardService(db)
  const created = await service.createBoard({ mode: 'notebook', name: 'Algo Notes' })
  const page1Id = created.pages[0].id
  const page2 = {
    id: 'page-2-test',
    boardId: created.board.id,
    name: 'Page 2',
    order: 1,
    orientation: 'portrait',
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    canvasData: null,
  }

  const canvas = attachSelectionSupport(
    new StaticCanvas(mkEl('canvas'), { width: 640, height: 905 }),
  )

  const sampleText = '[2,7,11,15]\n9\n\n[3,2,4]\n6'
  const pasted1 = createPastedTextObject(sampleText, { left: 40, top: 50 })
  canvas.add(pasted1)

  const controller = createManualSaveController({
    onSave: async (snapshot) =>
      saveBoardManually(snapshot.boardId, snapshot, service),
  })
  controller.markDirty()
  assert.equal(controller.isDirty(), true)

  const page1Snapshot = serializeCanvasState(canvas)
  assert.equal(page1Snapshot.objects.length, 1)
  assert.equal(page1Snapshot.objects[0].inkspaceType, 'pasted-text')
  assert.equal(page1Snapshot.objects[0].text, sampleText)

  // Simulate switching to Page 2 and pasting again independently
  await restoreCanvasState(canvas, null)
  const pasted2 = createPastedTextObject(sampleText, { left: 60, top: 70 })
  canvas.add(pasted2)
  const page2Snapshot = serializeCanvasState(canvas)

  // Save both pages manually to Dexie
  const savedOk = await controller.saveNow(() => ({
    boardId: created.board.id,
    mode: 'notebook',
    title: 'Algo Notes',
    currentPageId: page2.id,
    pages: [
      { ...created.pages[0], id: page1Id, canvasData: page1Snapshot },
      { ...page2, canvasData: page2Snapshot },
    ],
  }))
  assert.equal(savedOk, true)
  assert.equal(controller.isDirty(), false)

  // Reload from Dexie and verify both pages retained pasted-text
  const reloaded = await service.openBoard(created.board.id)
  assert.equal(reloaded.pages[0].canvasData.objects[0].text, sampleText)
  assert.equal(
    reloaded.pages[0].canvasData.objects[0].inkspaceType,
    'pasted-text',
  )
  assert.equal(reloaded.pages[1].canvasData.objects[0].text, sampleText)

  // Verify internal clipboard still copies and pastes pasted-text cleanly
  const clipboard = createInternalClipboard()
  await restoreCanvasState(canvas, reloaded.pages[0].canvasData)
  const restoredObj = canvas.getObjects()[0]
  canvas.setActiveObject(restoredObj)
  assert.equal(clipboard.copyFromCanvas(canvas), true)
  const cloned = await clipboard.pasteToCanvas(canvas, { mode: 'notebook' })
  assert.equal(cloned.length, 1)
  assert.equal(cloned[0].text, sampleText)
  assert.equal(cloned[0].inkspaceType, 'pasted-text')

  canvas.dispose()
  await db.delete()
})
