import test from 'node:test'
import assert from 'node:assert/strict'
import { indexedDB, IDBKeyRange } from 'fake-indexeddb'
import { createDatabase, formatStorageError } from '../database/db.js'
import { createBoardService } from './boardService.js'
import { createManualSaveController, saveBoardManually } from './saveService.js'
import {
  computeSafeExportDimensions,
  MAX_EXPORT_DIMENSION_PX,
} from '../canvas/export/pageRenderer.js'

test('saveBoardSnapshot refuses empty pages array and preserves previously saved IndexedDB pages', async () => {
  const db = createDatabase(
    `InkSpaceReliability_${Date.now()}_${Math.random()}`,
    { indexedDB, IDBKeyRange },
  )
  const service = createBoardService(db)
  const created = await service.createBoard({ mode: 'notebook', name: 'Safe Notes' })

  await assert.rejects(
    () =>
      service.saveBoardSnapshot({
        boardId: created.board.id,
        mode: 'notebook',
        title: 'Safe Notes',
        pages: [],
      }),
    /empty or invalid/i,
  )

  const reopened = await service.openBoard(created.board.id)
  assert.equal(reopened.pages.length, 1)
  assert.equal(reopened.pages[0].id, created.pages[0].id)
  await db.delete()
})

test('QuotaExceededError and AbortError keep dirty state and never falsely mark board as Saved', async () => {
  const quotaErr = new Error('Storage limit reached')
  quotaErr.name = 'QuotaExceededError'
  assert.match(formatStorageError(quotaErr), /QuotaExceededError/i)

  const abortErr = new Error('Aborted')
  abortErr.name = 'AbortError'
  assert.match(formatStorageError(abortErr), /interrupted/i)

  const statuses = []
  const controller = createManualSaveController({
    onSave: async () => {
      throw quotaErr
    },
    onStatusChange: (s) => statuses.push(s),
  })

  controller.markDirty()
  const ok = await controller.saveNow(() => ({ boardId: 'b-1', mode: 'canvas' }))
  assert.equal(ok, false)
  assert.equal(controller.isDirty(), true)
  assert.equal(statuses[statuses.length - 1].status, 'failed')
  assert.match(statuses[statuses.length - 1].error, /QuotaExceededError/i)
})

test('saveBoardManually rejects missing boardId before touching database', async () => {
  await assert.rejects(
    () => saveBoardManually('', {}),
    /missing or invalid board ID/i,
  )
})

test('computeSafeExportDimensions caps scale so output never exceeds MAX_EXPORT_DIMENSION_PX', () => {
  const dims = computeSafeExportDimensions(
    { format: 'fullscreen', logicalWidth: 3000, logicalHeight: 2000 },
    2,
  )
  assert.equal(MAX_EXPORT_DIMENSION_PX, 4096)
  assert.ok(dims.outputWidth <= MAX_EXPORT_DIMENSION_PX)
  assert.ok(dims.outputHeight <= MAX_EXPORT_DIMENSION_PX)
})
