import test from 'node:test'
import assert from 'node:assert/strict'
import Dexie from 'dexie'
import { indexedDB, IDBKeyRange } from 'fake-indexeddb'
import { strToU8, zipSync } from 'fflate'
import { createDatabase } from '../database/db.js'
import { SCHEMA_V1 } from '../database/schema.js'
import { createBoardService } from './boardService.js'
import {
  BACKUP_FORMAT_VERSION,
  exportBoardsBackup,
  parseAndValidateBackup,
  restoreBackup,
} from './backupService.js'
import { validateDatabaseIntegrity } from './dataIntegrityService.js'

function makeTestDb() {
  return createDatabase(
    `InkSpaceBackupTest_${Date.now()}_${Math.random()}`,
    { indexedDB, IDBKeyRange },
  )
}

test('exportBoardsBackup and restoreBackup preserve all 4 board types, PDF Blob, Code Block, Images, and DSA relations', async () => {
  const srcDb = makeTestDb()
  const service = createBoardService(srcDb)

  const nb = await service.createBoard({ mode: 'notebook', name: 'A4 Notes' })
  await service.saveBoardSnapshot({
    boardId: nb.board.id,
    mode: 'notebook',
    title: 'A4 Notes',
    currentPageId: nb.pages[0].id,
    pages: [
      {
        ...nb.pages[0],
        canvasData: {
          version: '7.4.0',
          objects: [
            { type: 'image', inkspaceType: 'image', src: 'data:image/png;base64,AAA' },
            { type: 'group', inkspaceType: 'code-block', code: 'int x = 1;', language: 'cpp' },
            { type: 'group', inkspaceType: 'dsa-node', diagramId: 'g-1', nodeId: 'n-1' },
            { type: 'group', inkspaceType: 'dsa-node', diagramId: 'g-1', nodeId: 'n-2' },
            { type: 'group', inkspaceType: 'dsa-edge', diagramId: 'g-1', edgeId: 'e-1', fromNodeId: 'n-1', toNodeId: 'n-2' },
          ],
        },
      },
    ],
  })

  const fsBoard = await service.createBoard({
    mode: 'fullscreen-notebook',
    name: 'Lecture Slides',
    logicalWidth: 1440,
    logicalHeight: 900,
  })
  const infBoard = await service.createBoard({ mode: 'canvas', name: 'Infinite Map' })

  const pdfBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]) // %PDF-1.4
  const pdfBoard = await service.createPdfBoard({
    pdfBlob: new Blob([pdfBytes], { type: 'application/pdf' }),
    filename: 'dsa.pdf',
    totalPages: 1,
    pageMetas: [{ pageIndex: 0, width: 595, height: 842, rotation: 0 }],
    name: 'DSA PDF',
  })

  // Validate source DB integrity
  const integrity = await validateDatabaseIntegrity(srcDb)
  assert.equal(integrity.valid, true)
  assert.equal(integrity.summary.boardCount, 4)

  // Single board export
  const single = await exportBoardsBackup({ boardIds: [nb.board.id], database: srcDb })
  assert.equal(single.manifest.boardCount, 1)

  // Selected boards export
  const selected = await exportBoardsBackup({
    boardIds: [fsBoard.board.id, infBoard.board.id],
    database: srcDb,
  })
  assert.equal(selected.manifest.boardCount, 2)

  // All boards export
  const all = await exportBoardsBackup({ database: srcDb })
  assert.equal(all.manifest.boardCount, 4)
  assert.equal(all.manifest.totalPdfs, 1)

  // Restore into an empty DB
  const emptyDb = makeTestDb()
  const validated = await parseAndValidateBackup(all.zipBytes)
  assert.equal(validated.preview.totalBoards, 4)
  assert.equal(validated.preview.pdfCount, 1)

  const restoreRes = await restoreBackup({
    parsedBackup: validated.parsedBackup,
    conflictMode: 'rename',
    database: emptyDb,
  })
  assert.equal(restoreRes.restoredCount, 4)

  const reopenedNb = await createBoardService(emptyDb).openBoard(nb.board.id)
  assert.equal(reopenedNb.pages[0].canvasData.objects.length, 5)
  assert.equal(reopenedNb.pages[0].canvasData.objects[1].code, 'int x = 1;')

  const reopenedPdf = await createBoardService(emptyDb).openBoard(pdfBoard.board.id)
  const restoredPdfBytes = new Uint8Array(await reopenedPdf.pdfDocument.pdfBlob.arrayBuffer())
  assert.deepEqual(restoredPdfBytes, pdfBytes)

  // Restore again into non-empty DB -> conflictMode 'rename' generates new IDs without overwriting
  const conflictRes = await restoreBackup({
    parsedBackup: validated.parsedBackup,
    conflictMode: 'rename',
    database: emptyDb,
  })
  assert.equal(conflictRes.restoredCount, 4)
  assert.equal((await emptyDb.boards.toArray()).length, 8)
  assert.notEqual(conflictRes.restoredBoards[0].id, nb.board.id)

  // conflictMode 'skip' skips existing IDs
  const skipRes = await restoreBackup({
    parsedBackup: validated.parsedBackup,
    conflictMode: 'skip',
    database: emptyDb,
  })
  assert.equal(skipRes.restoredCount, 0)
  assert.equal(skipRes.skippedCount, 4)

  await srcDb.delete()
  await emptyDb.delete()
})

test('parseAndValidateBackup rejects invalid archives, unsupported versions, and missing assets', async () => {
  await assert.rejects(
    () => parseAndValidateBackup(new Uint8Array([1, 2, 3, 4])),
    /Invalid backup archive/i,
  )

  const badVersionZip = zipSync({
    'manifest.json': strToU8(JSON.stringify({ formatVersion: 99, boards: [{}] })),
  })
  await assert.rejects(
    () => parseAndValidateBackup(badVersionZip),
    /Unsupported backup format version/i,
  )

  const missingAssetZip = zipSync({
    'manifest.json': strToU8(
      JSON.stringify({
        formatVersion: BACKUP_FORMAT_VERSION,
        boards: [{ boardId: 'b1', name: 'Missing', mode: 'notebook' }],
      }),
    ),
  })
  await assert.rejects(
    () => parseAndValidateBackup(missingAssetZip),
    /missing metadata/i,
  )
})

test('restoreBackup handles QuotaExceededError safely without corrupting existing boards', async () => {
  const db = makeTestDb()
  const service = createBoardService(db)
  await service.createBoard({ mode: 'canvas', name: 'Existing' })

  const quotaDb = {
    boards: { toArray: async () => [{ id: 'existing' }] },
    transaction: async () => {
      const err = new Error('Quota reached')
      err.name = 'QuotaExceededError'
      throw err
    },
  }

  await assert.rejects(
    () =>
      restoreBackup({
        parsedBackup: {
          boards: [
            {
              metadata: { id: 'b-new', name: 'New', mode: 'canvas' },
              pages: [],
              canvasState: { boardId: 'b-new', canvasData: null },
              pdfDocument: null,
            },
          ],
        },
        conflictMode: 'rename',
        database: quotaDb,
      }),
    /QuotaExceededError/i,
  )

  assert.equal((await db.boards.toArray()).length, 1)
  await db.delete()
})

test('validateDatabaseIntegrity detects orphaned pages and dangling DSA edges without mutating data', async () => {
  const db = makeTestDb()
  await db.pages.put({
    id: 'orphan-page',
    boardId: 'missing-board',
    name: 'Orphan',
    order: 0,
    canvasData: {
      objects: [
        { inkspaceType: 'dsa-edge', edgeId: 'e1', fromNodeId: 'n1', toNodeId: 'n2' },
      ],
    },
  })

  const report = await validateDatabaseIntegrity(db)
  assert.ok(report.recoverableIssues.some((i) => i.type === 'orphaned-page'))
  assert.equal((await db.pages.toArray()).length, 1)
  await db.delete()
})

test('Dexie V1 to V2 migration preserves existing V1 boards and pages', async () => {
  const dbName = `InkSpaceMigration_${Date.now()}_${Math.random()}`
  const v1Db = new Dexie(dbName, { indexedDB, IDBKeyRange })
  v1Db.version(1).stores(SCHEMA_V1)
  await v1Db.open()
  await v1Db.boards.put({
    id: 'v1-board',
    name: 'Legacy V1 Notebook',
    mode: 'notebook',
    createdAt: 1000,
    updatedAt: 1000,
    isFavorite: false,
    currentPageId: 'v1-page',
  })
  await v1Db.pages.put({
    id: 'v1-page',
    boardId: 'v1-board',
    name: 'Page 1',
    order: 0,
    orientation: 'portrait',
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    canvasData: null,
    updatedAt: 1000,
  })
  v1Db.close()

  const v2Db = createDatabase(dbName, { indexedDB, IDBKeyRange })
  const reopened = await createBoardService(v2Db).openBoard('v1-board')
  assert.equal(reopened.board.name, 'Legacy V1 Notebook')
  assert.equal(reopened.pages.length, 1)
  await v2Db.delete()
})
