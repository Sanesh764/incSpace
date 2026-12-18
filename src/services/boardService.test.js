import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBKeyRange, indexedDB } from 'fake-indexeddb'
import { createDatabase } from '../database/db.js'
import { createBoardService } from './boardService.js'

function createTestService(name) {
  const testDb = createDatabase(name, { indexedDB, IDBKeyRange })
  return { testDb, service: createBoardService(testDb) }
}

test('boardService creates, opens, renames, favorites, and deletes a Notebook transactionally', async () => {
  const { testDb, service } = createTestService('InkSpaceTest_Notebook')

  const created = await service.createBoard({
    mode: 'notebook',
    name: 'Physics Notes',
  })
  assert.equal(created.board.name, 'Physics Notes')
  assert.equal(created.board.mode, 'notebook')
  assert.equal(created.pages.length, 1)
  assert.equal(created.pages[0].name, 'Page 1')

  // Save custom objects including Erase2D clipPath and custom inkspaceType/erasable
  const sampleCanvasData = {
    version: '7.4.0',
    objects: [
      {
        type: 'path',
        inkspaceType: undefined,
        erasable: true,
        clipPath: { type: 'clipping', objects: [] },
      },
      {
        type: 'textbox',
        inkspaceType: 'sticky-note',
        erasable: false,
        text: 'Remember formula',
        backgroundColor: '#FFF1B8',
      },
    ],
  }

  await service.saveBoardSnapshot({
    boardId: created.board.id,
    mode: 'notebook',
    title: 'Physics Notes Updated',
    currentPageId: created.pages[0].id,
    pages: [
      {
        ...created.pages[0],
        backgroundColor: '#151515',
        paperPattern: 'grid',
        orientation: 'landscape',
        canvasData: sampleCanvasData,
      },
    ],
  })

  await service.toggleFavorite(created.board.id)

  const reopened = await service.openBoard(created.board.id)
  assert.equal(reopened.board.name, 'Physics Notes Updated')
  assert.equal(reopened.board.isFavorite, true)
  assert.equal(reopened.pages[0].backgroundColor, '#151515')
  assert.equal(reopened.pages[0].paperPattern, 'grid')
  assert.equal(reopened.pages[0].orientation, 'landscape')
  assert.equal(reopened.pages[0].canvasData.objects[0].erasable, true)
  assert.equal(reopened.pages[0].canvasData.objects[0].clipPath.type, 'clipping')
  assert.equal(reopened.pages[0].canvasData.objects[1].inkspaceType, 'sticky-note')

  // Duplicate and verify independence
  const dup = await service.duplicateBoard(created.board.id)
  assert.equal(dup.name, 'Physics Notes Updated (Copy)')
  const dupOpened = await service.openBoard(dup.id)
  assert.equal(dupOpened.pages[0].canvasData.objects[1].text, 'Remember formula')
  assert.notEqual(dupOpened.pages[0].id, reopened.pages[0].id)

  // Delete original and verify its pages are removed while duplicate remains
  await service.deleteBoard(created.board.id)
  const remaining = await service.getAllBoards()
  assert.equal(remaining.length, 1)
  assert.equal(remaining[0].id, dup.id)
  const deletedPages = await testDb.pages
    .where('boardId')
    .equals(created.board.id)
    .toArray()
  assert.equal(deletedPages.length, 0)

  await testDb.delete()
})

test('boardService persists Infinite Canvas objects at negative coordinates and viewport state', async () => {
  const { testDb, service } = createTestService('InkSpaceTest_Infinite')

  const created = await service.createBoard({
    mode: 'canvas',
    name: 'System Diagram',
  })
  assert.equal(created.board.mode, 'canvas')
  assert.equal(created.canvasState.paperPattern, 'dotted')

  await service.saveBoardSnapshot({
    boardId: created.board.id,
    mode: 'canvas',
    title: 'System Diagram v2',
    backgroundColor: '#151515',
    paperPattern: 'grid',
    viewportTransform: [1.5, 0, 0, 1.5, -1800, 950],
    zoom: 1.5,
    canvasData: {
      objects: [
        { type: 'rect', left: -2400, top: -1200, inkspaceType: 'colored-block' },
      ],
    },
  })

  const reopened = await service.openBoard(created.board.id)
  assert.equal(reopened.board.name, 'System Diagram v2')
  assert.equal(reopened.canvasState.backgroundColor, '#151515')
  assert.equal(reopened.canvasState.zoom, 1.5)
  assert.deepEqual(
    reopened.canvasState.viewportTransform,
    [1.5, 0, 0, 1.5, -1800, 950],
  )
  assert.equal(reopened.canvasState.canvasData.objects[0].left, -2400)
  assert.equal(reopened.canvasState.canvasData.objects[0].top, -1200)

  await service.deleteBoard(created.board.id)
  assert.equal(await testDb.canvasStates.get(created.board.id), undefined)

  await testDb.delete()
})
