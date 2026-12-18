import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBKeyRange, indexedDB } from 'fake-indexeddb'
import { createDatabase } from '../database/db.js'
import { createBoardService } from './boardService.js'
import {
  createManualSaveController,
  saveBoardManually,
} from './saveService.js'

test('markDirty does not trigger database writes; saveNow persists explicitly', async () => {
  let dbWrites = 0
  const statuses = []

  const controller = createManualSaveController({
    onSave: async () => {
      dbWrites += 1
    },
    onStatusChange: (s) => statuses.push(s.status),
  })

  // Simulate typing 10 characters or drawing 10 strokes
  for (let i = 0; i < 10; i++) {
    controller.markDirty()
  }

  assert.equal(dbWrites, 0)
  assert.equal(controller.isDirty(), true)
  assert.equal(statuses.at(-1), 'unsaved')

  const ok = await controller.saveNow(() => ({ boardId: 'b1' }))
  assert.equal(ok, true)
  assert.equal(dbWrites, 1)
  assert.equal(controller.isDirty(), false)
  assert.equal(statuses.at(-1), 'saved')
})

test('changes made during an active save keep the board unsaved afterward', async () => {
  const statuses = []
  let saveCalls = 0
  let releaseSave = null

  const controller = createManualSaveController({
    onSave: async () => {
      saveCalls += 1
      await new Promise((resolve) => {
        releaseSave = resolve
      })
    },
    onStatusChange: (s) => statuses.push(s.status),
  })

  controller.markDirty()
  const savePromise = controller.saveNow(() => ({ boardId: 'b1', rev: 1 }))

  // Edit happens while IndexedDB transaction is in flight
  controller.markDirty()

  // Concurrent second Save click is ignored while in flight
  const secondClick = controller.saveNow(() => ({ boardId: 'b1', rev: 2 }))

  releaseSave()
  await Promise.all([savePromise, secondClick])

  assert.equal(saveCalls, 1)
  assert.equal(controller.isDirty(), true)
  assert.equal(statuses.at(-1), 'unsaved')
})

test('failed save retains dirty state and reports failed status', async () => {
  const statuses = []

  const controller = createManualSaveController({
    onSave: async () => {
      const err = new Error('Storage quota exceeded')
      err.name = 'QuotaExceededError'
      throw err
    },
    onStatusChange: (s) => statuses.push(s),
  })

  controller.markDirty()
  const ok = await controller.saveNow(() => ({ boardId: 'b1' }))

  assert.equal(ok, false)
  assert.equal(controller.isDirty(), true)
  assert.equal(statuses.at(-1).status, 'failed')
  assert.ok(statuses.at(-1).error.includes('QuotaExceededError'))
})

test('saveBoardManually saves multi-page Notebook in one Dexie transaction', async () => {
  const testDb = createDatabase('InkSpaceManualSaveTest', {
    indexedDB,
    IDBKeyRange,
  })
  const service = createBoardService(testDb)
  const created = await service.createBoard({ mode: 'notebook', name: 'Notes' })

  const page1 = {
    ...created.pages[0],
    canvasData: { objects: [{ type: 'textbox', text: 'Page one text' }] },
  }
  const page2 = {
    id: 'page-2',
    boardId: created.board.id,
    name: 'Page 2',
    order: 1,
    orientation: 'landscape',
    backgroundColor: '#151515',
    paperPattern: 'grid',
    canvasData: { objects: [{ type: 'textbox', text: 'Page two text' }] },
  }

  const result = await saveBoardManually(
    created.board.id,
    {
      mode: 'notebook',
      title: 'Notes Final',
      currentPageId: 'page-2',
      pages: [page1, page2],
    },
    service,
  )

  assert.equal(result.ok, true)

  const reopened = await service.openBoard(created.board.id)
  assert.equal(reopened.board.name, 'Notes Final')
  assert.equal(reopened.board.currentPageId, 'page-2')
  assert.equal(reopened.pages.length, 2)
  assert.equal(reopened.pages[0].canvasData.objects[0].text, 'Page one text')
  assert.equal(reopened.pages[1].canvasData.objects[0].text, 'Page two text')

  await testDb.delete()
})
