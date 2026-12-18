import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBKeyRange, indexedDB } from 'fake-indexeddb'
import { createDatabase } from '../../database/db.js'
import { createBoardService } from '../../services/boardService.js'
import { saveBoardManually } from '../../services/saveService.js'
import {
  createBlockObject,
  createStickyNoteObject,
  createTextObject,
} from '../tools/annotationBuilder.js'
import { restoreCanvasState, serializeCanvasState } from './canvasSnapshot.js'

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

test('real Fabric Textbox, Sticky Note, and Colored Block survive IndexedDB save and loadFromJSON', async () => {
  const createMockElement = setupFabricDomShim()
  const { StaticCanvas } = await import('fabric')

  const canvas1 = new StaticCanvas(createMockElement('canvas'), {
    width: 640,
    height: 905,
  })

  // 1. Create Textbox, modify multiline + special chars, and simulate active editing
  const textObj = createTextObject(
    { x: 40, y: 60 },
    {
      textColor: '#E53935',
      fontSize: 24,
      fontFamily: 'Georgia',
      fontWeight: 'bold',
      fontStyle: 'italic',
      underline: true,
      textAlign: 'center',
    },
  )
  textObj.set('text', 'Line 1: E = mc²\nLine 2: <alpha & "beta">')
  let exitCalled = false
  textObj.isEditing = true
  textObj.exitEditing = () => {
    textObj.isEditing = false
    exitCalled = true
  }

  // 2. Create Sticky Note
  const stickyObj = createStickyNoteObject(
    { x: 100, y: 200 },
    {
      backgroundColor: '#DDF4E4',
      textColor: '#171717',
      fontSize: 16,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      underline: false,
      textAlign: 'left',
    },
  )
  stickyObj.set('text', 'Sticky note reminder!')

  // 3. Create Colored Block
  const blockObj = createBlockObject(
    { x: 50, y: 350 },
    { x: 250, y: 450 },
    {
      fillEnabled: true,
      fillColor: '#DCEEFF',
      fillOpacity: 80,
      borderColor: '#2854B8',
      borderWidth: 2,
    },
  )

  canvas1.add(textObj, stickyObj, blockObj)
  canvas1.getActiveObject = () => textObj

  // Serialize right after editing
  const snapshot = serializeCanvasState(canvas1)
  assert.equal(exitCalled, true)
  assert.equal(snapshot.objects.length, 3)
  assert.equal(
    snapshot.objects[0].text,
    'Line 1: E = mc²\nLine 2: <alpha & "beta">',
  )
  assert.equal(snapshot.objects[0].inkspaceType, 'text')
  assert.equal(snapshot.objects[1].inkspaceType, 'sticky-note')
  assert.equal(snapshot.objects[1].backgroundColor, '#DDF4E4')
  assert.equal(snapshot.objects[2].inkspaceType, 'colored-block')

  // Persist through Dexie + fake-indexeddb
  const testDb = createDatabase('InkSpaceTextPersistTest', {
    indexedDB,
    IDBKeyRange,
  })
  const service = createBoardService(testDb)
  const created = await service.createBoard({ mode: 'notebook', name: 'Text Test' })

  await saveBoardManually(
    created.board.id,
    {
      mode: 'notebook',
      title: 'Text Test',
      currentPageId: created.pages[0].id,
      pages: [{ ...created.pages[0], canvasData: snapshot }],
    },
    service,
  )

  // Read back from IndexedDB and restore into a fresh Fabric canvas
  const reopened = await service.openBoard(created.board.id)
  const canvas2 = new StaticCanvas(createMockElement('canvas'), {
    width: 640,
    height: 905,
  })
  await restoreCanvasState(canvas2, reopened.pages[0].canvasData)

  const restoredObjects = canvas2.getObjects()
  assert.equal(restoredObjects.length, 3)

  const restoredText = restoredObjects[0]
  assert.equal(
    restoredText.text,
    'Line 1: E = mc²\nLine 2: <alpha & "beta">',
  )
  assert.equal(restoredText.inkspaceType, 'text')
  assert.equal(restoredText.editable, true)
  assert.equal(restoredText.fontSize, 24)
  assert.equal(restoredText.fontFamily, 'Georgia')
  assert.equal(restoredText.fontWeight, 'bold')
  assert.equal(restoredText.fontStyle, 'italic')
  assert.equal(restoredText.underline, true)
  assert.equal(restoredText.textAlign, 'center')

  const restoredSticky = restoredObjects[1]
  assert.equal(restoredSticky.text, 'Sticky note reminder!')
  assert.equal(restoredSticky.inkspaceType, 'sticky-note')
  assert.equal(restoredSticky.backgroundColor, '#DDF4E4')
  assert.equal(restoredSticky.editable, true)

  const restoredBlock = restoredObjects[2]
  assert.equal(restoredBlock.inkspaceType, 'colored-block')
  assert.equal(restoredBlock.strokeWidth, 2)

  await canvas1.dispose()
  await canvas2.dispose()
  await testDb.delete()
})
