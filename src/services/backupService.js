import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { db as defaultDb, formatStorageError } from '../database/db.js'
import { BOARD_MODES, isPagedNotebookMode } from '../utils/pageManager.js'

export const BACKUP_FORMAT_VERSION = 1
export const APP_BACKUP_VERSION = '1.0.0'

const SUPPORTED_MODES = new Set([
  BOARD_MODES.NOTEBOOK,
  BOARD_MODES.FULLSCREEN_NOTEBOOK,
  BOARD_MODES.CANVAS,
  BOARD_MODES.PDF,
])

function computeFnv1aChecksum(bytes) {
  let hash = 0x811c9dc5
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i]
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

async function blobToUint8Array(blobOrBytes) {
  if (!blobOrBytes) return null
  if (blobOrBytes instanceof Uint8Array) return blobOrBytes
  if (typeof blobOrBytes.arrayBuffer === 'function') {
    const buf = await blobOrBytes.arrayBuffer()
    return new Uint8Array(buf)
  }
  return null
}

function createUniqueRemappedId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function buildBackupFilename(date = new Date()) {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `inkspace-backup-${yyyy}-${mm}-${dd}.zip`
}

/**
 * Exports all, selected, or a single board from IndexedDB into a versioned
 * InkSpace ZIP archive with binary PDF preservation and manifest checksums.
 */
export async function exportBoardsBackup({
  boardIds = null,
  database = defaultDb,
} = {}) {
  const allBoards = await database.boards.toArray()
  const targetBoards =
    Array.isArray(boardIds) && boardIds.length > 0
      ? allBoards.filter((b) => boardIds.includes(b.id))
      : allBoards

  if (Array.isArray(boardIds) && boardIds.length > 0 && targetBoards.length !== boardIds.length) {
    throw new Error('One or more selected boards could not be found in local storage.')
  }
  if (targetBoards.length === 0) {
    throw new Error('No boards available to back up.')
  }

  const zipEntries = {}
  const manifestBoards = []
  let totalPages = 0
  let totalPdfs = 0

  for (const board of targetBoards) {
    if (!board?.id || !SUPPORTED_MODES.has(board.mode)) {
      throw new Error(`Board "${board?.name || board?.id}" has an unsupported mode.`)
    }

    const prefix = `boards/${board.id}`
    const metaBytes = strToU8(JSON.stringify(board, null, 2))
    zipEntries[`${prefix}/metadata.json`] = metaBytes

    let pageCount = 0
    let hasPdf = false
    let payloadChecksum = computeFnv1aChecksum(metaBytes)

    if (isPagedNotebookMode(board.mode) || board.mode === BOARD_MODES.PDF) {
      const pages = await database.pages
        .where('boardId')
        .equals(board.id)
        .sortBy('order')
      if (!pages || pages.length === 0) {
        throw new Error(`Board "${board.name}" is missing its pages and cannot be backed up safely.`)
      }
      pageCount = pages.length
      totalPages += pageCount
      const pagesBytes = strToU8(JSON.stringify(pages, null, 2))
      zipEntries[`${prefix}/pages.json`] = pagesBytes
      payloadChecksum = `${payloadChecksum}:${computeFnv1aChecksum(pagesBytes)}`
    } else {
      const canvasState = await database.canvasStates.get(board.id)
      const canvasBytes = strToU8(
        JSON.stringify(
          canvasState ?? {
            boardId: board.id,
            canvasData: null,
            backgroundColor: '#151515',
            paperPattern: 'dotted',
            viewportTransform: [1, 0, 0, 1, 0, 0],
            zoom: 1,
          },
          null,
          2,
        ),
      )
      zipEntries[`${prefix}/canvas-data.json`] = canvasBytes
      payloadChecksum = `${payloadChecksum}:${computeFnv1aChecksum(canvasBytes)}`
    }

    if (board.mode === BOARD_MODES.PDF) {
      const pdfRecord = await database.pdfDocuments.get(board.id)
      const pdfBytes = await blobToUint8Array(pdfRecord?.pdfBlob)
      if (!pdfRecord || !pdfBytes || pdfBytes.length === 0) {
        throw new Error(`PDF board "${board.name}" is missing its original PDF file.`)
      }
      hasPdf = true
      totalPdfs += 1
      const pdfMetaBytes = strToU8(
        JSON.stringify({
          filename: pdfRecord.filename ?? `${board.name}.pdf`,
          fileSize: pdfRecord.fileSize ?? pdfBytes.length,
          totalPages: pdfRecord.totalPages ?? pageCount,
          metadata: pdfRecord.metadata ?? null,
          updatedAt: pdfRecord.updatedAt ?? Date.now(),
        }),
      )
      zipEntries[`${prefix}/pdf-meta.json`] = pdfMetaBytes
      // Store binary PDF uncompressed (level 0) to avoid extra CPU/memory duplication
      zipEntries[`${prefix}/pdf-document.pdf`] = [pdfBytes, { level: 0 }]
      payloadChecksum = `${payloadChecksum}:${computeFnv1aChecksum(pdfBytes)}`
    }

    manifestBoards.push({
      boardId: board.id,
      name: board.name || 'Untitled Board',
      mode: board.mode,
      pageCount,
      hasPdf,
      updatedAt: board.updatedAt ?? Date.now(),
      checksum: payloadChecksum,
    })
  }

  const createdAt = new Date().toISOString()
  const manifest = {
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: APP_BACKUP_VERSION,
    createdAt,
    boardCount: manifestBoards.length,
    totalPages,
    totalPdfs,
    boards: manifestBoards,
  }

  zipEntries['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2))
  zipEntries['backup-info.json'] = strToU8(
    JSON.stringify(
      {
        application: 'InkSpace',
        formatVersion: BACKUP_FORMAT_VERSION,
        appVersion: APP_BACKUP_VERSION,
        createdAt,
        boardCount: manifestBoards.length,
        totalPages,
        totalPdfs,
      },
      null,
      2,
    ),
  )

  const zipBytes = zipSync(zipEntries, { level: 6 })
  return {
    zipBytes,
    filename: buildBackupFilename(),
    manifest,
  }
}

/**
 * Parses and validates an InkSpace .zip backup archive, returning a preview summary
 * and validated board payloads ready for atomic restoration.
 */
export async function parseAndValidateBackup(fileOrBytes) {
  const bytes = await blobToUint8Array(fileOrBytes)
  if (!bytes || bytes.length === 0) {
    throw new Error('The selected backup file is empty or unreadable.')
  }

  let unzipped
  try {
    unzipped = unzipSync(bytes)
  } catch {
    throw new Error('Invalid backup archive. Please select a valid InkSpace .zip backup file.')
  }

  const manifestEntry = unzipped['manifest.json']
  if (!manifestEntry) {
    throw new Error('Invalid InkSpace backup: missing manifest.json.')
  }

  let manifest
  try {
    manifest = JSON.parse(strFromU8(manifestEntry))
  } catch {
    throw new Error('Corrupted InkSpace backup: manifest.json is not valid JSON.')
  }

  if (manifest?.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error(
      `Unsupported backup format version (${manifest?.formatVersion ?? 'unknown'}).`,
    )
  }
  if (!Array.isArray(manifest.boards) || manifest.boards.length === 0) {
    throw new Error('Backup contains no boards to restore.')
  }

  const validatedBoards = []
  let totalPages = 0
  let pdfCount = 0

  for (const item of manifest.boards) {
    const prefix = `boards/${item.boardId}`
    const metaBytes = unzipped[`${prefix}/metadata.json`]
    if (!metaBytes) {
      throw new Error(`Backup is incomplete: missing metadata for board "${item.name || item.boardId}".`)
    }

    let metadata
    try {
      metadata = JSON.parse(strFromU8(metaBytes))
    } catch {
      throw new Error(`Corrupted metadata for board "${item.name || item.boardId}".`)
    }

    if (!metadata?.id || !SUPPORTED_MODES.has(metadata.mode)) {
      throw new Error(`Unsupported board type in backup: ${metadata?.mode || 'unknown'}.`)
    }

    let checksum = computeFnv1aChecksum(metaBytes)
    let pages = []
    let canvasState = null
    let pdfDocument = null

    if (isPagedNotebookMode(metadata.mode) || metadata.mode === BOARD_MODES.PDF) {
      const pagesBytes = unzipped[`${prefix}/pages.json`]
      if (!pagesBytes) {
        throw new Error(`Backup is incomplete: missing pages for board "${metadata.name}".`)
      }
      try {
        pages = JSON.parse(strFromU8(pagesBytes))
      } catch {
        throw new Error(`Corrupted page data for board "${metadata.name}".`)
      }
      if (!Array.isArray(pages) || pages.length === 0) {
        throw new Error(`Board "${metadata.name}" has invalid or empty pages in backup.`)
      }
      checksum = `${checksum}:${computeFnv1aChecksum(pagesBytes)}`
      totalPages += pages.length
    } else {
      const canvasBytes = unzipped[`${prefix}/canvas-data.json`]
      if (!canvasBytes) {
        throw new Error(`Backup is incomplete: missing canvas data for board "${metadata.name}".`)
      }
      try {
        canvasState = JSON.parse(strFromU8(canvasBytes))
      } catch {
        throw new Error(`Corrupted canvas data for board "${metadata.name}".`)
      }
      checksum = `${checksum}:${computeFnv1aChecksum(canvasBytes)}`
    }

    if (metadata.mode === BOARD_MODES.PDF) {
      const pdfBytes = unzipped[`${prefix}/pdf-document.pdf`]
      const pdfMetaBytes = unzipped[`${prefix}/pdf-meta.json`]
      if (!pdfBytes || pdfBytes.length === 0) {
        throw new Error(`Backup is missing PDF document asset for "${metadata.name}".`)
      }
      let pdfMeta = {}
      if (pdfMetaBytes) {
        try {
          pdfMeta = JSON.parse(strFromU8(pdfMetaBytes))
        } catch {
          pdfMeta = {}
        }
      }
      checksum = `${checksum}:${computeFnv1aChecksum(pdfBytes)}`
      pdfCount += 1
      pdfDocument = {
        boardId: metadata.id,
        pdfBlob: new Blob([pdfBytes], { type: 'application/pdf' }),
        filename: pdfMeta.filename ?? `${metadata.name}.pdf`,
        fileSize: pdfMeta.fileSize ?? pdfBytes.length,
        totalPages: pdfMeta.totalPages ?? pages.length,
        metadata: pdfMeta.metadata ?? null,
        updatedAt: pdfMeta.updatedAt ?? Date.now(),
      }
    }

    if (item.checksum && item.checksum !== checksum) {
      throw new Error(`Checksum mismatch for board "${metadata.name}". The backup file may be corrupted.`)
    }

    validatedBoards.push({
      metadata,
      pages,
      canvasState,
      pdfDocument,
    })
  }

  return {
    valid: true,
    parsedBackup: {
      manifest,
      boards: validatedBoards,
    },
    preview: {
      formatVersion: manifest.formatVersion,
      appVersion: manifest.appVersion,
      createdAt: manifest.createdAt,
      totalBoards: validatedBoards.length,
      totalPages,
      pdfCount,
      estimatedSizeBytes: bytes.length,
      boards: manifest.boards.map((b) => ({
        boardId: b.boardId,
        name: b.name,
        mode: b.mode,
        pageCount: b.pageCount,
        hasPdf: Boolean(b.hasPdf),
      })),
    },
  }
}

/**
 * Restores a validated backup into IndexedDB with safe conflict resolution
 * ('rename' creates new IDs; 'skip' skips existing board IDs) and per-board atomic transactions.
 */
export async function restoreBackup({
  parsedBackup,
  conflictMode = 'rename',
  database = defaultDb,
} = {}) {
  if (!parsedBackup || !Array.isArray(parsedBackup.boards)) {
    throw new Error('Cannot restore: invalid backup payload.')
  }
  if (conflictMode === 'cancel') {
    return { restoredCount: 0, skippedCount: 0, restoredBoards: [], failedBoards: [] }
  }

  const existingIds = new Set(
    (await database.boards.toArray()).map((b) => b.id),
  )

  const restoredBoards = []
  const failedBoards = []
  let skippedCount = 0

  for (const entry of parsedBackup.boards) {
    const srcBoard = entry.metadata
    const hasConflict = existingIds.has(srcBoard.id)

    if (hasConflict && conflictMode === 'skip') {
      skippedCount += 1
      continue
    }

    const now = Date.now()
    const targetBoardId = hasConflict
      ? createUniqueRemappedId('board')
      : srcBoard.id
    existingIds.add(targetBoardId)

    const pageIdMap = new Map()
    const targetPages = (entry.pages ?? []).map((p, idx) => {
      const nextPageId = hasConflict
        ? createUniqueRemappedId('page')
        : p.id
      pageIdMap.set(p.id, nextPageId)
      return {
        ...p,
        id: nextPageId,
        boardId: targetBoardId,
        order: typeof p.order === 'number' ? p.order : idx,
        updatedAt: now,
      }
    })

    const targetBoard = {
      ...srcBoard,
      id: targetBoardId,
      name: hasConflict ? `${srcBoard.name} (Restored)` : srcBoard.name,
      currentPageId: srcBoard.currentPageId
        ? (pageIdMap.get(srcBoard.currentPageId) ?? targetPages[0]?.id ?? null)
        : (targetPages[0]?.id ?? null),
      updatedAt: now,
    }

    try {
      await database.transaction(
        'rw',
        database.boards,
        database.pages,
        database.canvasStates,
        database.pdfDocuments,
        async () => {
          await database.boards.put(targetBoard)
          if (targetPages.length > 0) {
            await database.pages.bulkPut(targetPages)
          }
          if (entry.canvasState) {
            await database.canvasStates.put({
              ...entry.canvasState,
              boardId: targetBoardId,
              updatedAt: now,
            })
          }
          if (entry.pdfDocument) {
            await database.pdfDocuments.put({
              ...entry.pdfDocument,
              boardId: targetBoardId,
              updatedAt: now,
            })
          }
        },
      )
      restoredBoards.push(targetBoard)
    } catch (error) {
      failedBoards.push({
        boardId: srcBoard.id,
        name: srcBoard.name,
        error: formatStorageError(error),
      })
      if (error?.name === 'QuotaExceededError') {
        throw new Error(formatStorageError(error))
      }
    }
  }

  return {
    restoredCount: restoredBoards.length,
    skippedCount,
    restoredBoards,
    failedBoards,
  }
}
