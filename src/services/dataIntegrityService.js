import { db as defaultDb } from '../database/db.js'
import { BOARD_MODES, isPagedNotebookMode } from '../utils/pageManager.js'

const VALID_MODES = new Set([
  BOARD_MODES.NOTEBOOK,
  BOARD_MODES.FULLSCREEN_NOTEBOOK,
  BOARD_MODES.CANVAS,
  BOARD_MODES.PDF,
])

/**
 * Non-destructive internal integrity audit for InkSpaceDB.
 * Reports recoverable and non-recoverable issues without modifying user data.
 */
export async function validateDatabaseIntegrity(database = defaultDb) {
  const [boards, pages, canvasStates, pdfDocuments] = await Promise.all([
    database.boards.toArray(),
    database.pages.toArray(),
    database.canvasStates.toArray(),
    database.pdfDocuments.toArray(),
  ])

  const recoverableIssues = []
  const nonRecoverableIssues = []

  const boardIds = new Set()
  for (const b of boards) {
    if (!b || !b.id) {
      nonRecoverableIssues.push({ type: 'invalid-board-record', detail: 'Board record is missing an id.' })
      continue
    }
    boardIds.add(b.id)
    if (!VALID_MODES.has(b.mode)) {
      nonRecoverableIssues.push({
        type: 'unsupported-board-mode',
        boardId: b.id,
        detail: `Unsupported board mode: ${b.mode}`,
      })
    }
  }

  const pagesByBoard = new Map()
  for (const p of pages) {
    if (!p || !p.id || !p.boardId) {
      nonRecoverableIssues.push({ type: 'invalid-page-record', detail: 'Page record missing id or boardId.' })
      continue
    }
    if (!boardIds.has(p.boardId)) {
      recoverableIssues.push({
        type: 'orphaned-page',
        pageId: p.id,
        boardId: p.boardId,
        detail: `Page "${p.name || p.id}" references missing board ${p.boardId}.`,
      })
      continue
    }
    const list = pagesByBoard.get(p.boardId) ?? []
    list.push(p)
    pagesByBoard.set(p.boardId, list)

    // Inspect serialized objects if present
    const objs = p.canvasData?.objects
    if (Array.isArray(objs)) {
      const nodeIds = new Set(
        objs.filter((o) => o?.inkspaceType === 'dsa-node' && o.nodeId).map((o) => o.nodeId),
      )
      for (const obj of objs) {
        if (obj?.inkspaceType === 'dsa-edge') {
          if (!nodeIds.has(obj.fromNodeId) || !nodeIds.has(obj.toNodeId)) {
            recoverableIssues.push({
              type: 'dangling-dsa-edge',
              pageId: p.id,
              edgeId: obj.edgeId,
              detail: `DSA edge on page "${p.name || p.id}" references missing node.`,
            })
          }
        } else if (obj?.inkspaceType === 'code-block' && typeof obj.code !== 'string') {
          recoverableIssues.push({
            type: 'invalid-code-block',
            pageId: p.id,
            detail: `Code Block on page "${p.name || p.id}" is missing raw code text.`,
          })
        }
      }
    }
  }

  const canvasByBoard = new Map()
  for (const cs of canvasStates) {
    if (!cs || !cs.boardId) continue
    if (!boardIds.has(cs.boardId)) {
      recoverableIssues.push({
        type: 'orphaned-canvas-state',
        boardId: cs.boardId,
        detail: `Canvas state references missing board ${cs.boardId}.`,
      })
      continue
    }
    canvasByBoard.set(cs.boardId, cs)
  }

  const pdfByBoard = new Map()
  for (const pdf of pdfDocuments) {
    if (!pdf || !pdf.boardId) continue
    if (!boardIds.has(pdf.boardId)) {
      recoverableIssues.push({
        type: 'orphaned-pdf-document',
        boardId: pdf.boardId,
        detail: `PDF document references missing board ${pdf.boardId}.`,
      })
      continue
    }
    pdfByBoard.set(pdf.boardId, pdf)
  }

  for (const b of boards) {
    if (!b?.id) continue
    if (isPagedNotebookMode(b.mode) || b.mode === BOARD_MODES.PDF) {
      const bPages = pagesByBoard.get(b.id) ?? []
      if (bPages.length === 0) {
        nonRecoverableIssues.push({
          type: 'missing-board-pages',
          boardId: b.id,
          detail: `Board "${b.name}" has no pages.`,
        })
      } else if (b.currentPageId && !bPages.some((p) => p.id === b.currentPageId)) {
        recoverableIssues.push({
          type: 'stale-current-page-id',
          boardId: b.id,
          detail: `Board "${b.name}" currentPageId points to a non-existent page.`,
        })
      }
    }
    if (b.mode === BOARD_MODES.PDF) {
      const doc = pdfByBoard.get(b.id)
      if (!doc || !doc.pdfBlob) {
        nonRecoverableIssues.push({
          type: 'missing-pdf-blob',
          boardId: b.id,
          detail: `PDF board "${b.name}" is missing its original PDF Blob.`,
        })
      }
    }
  }

  return {
    valid: nonRecoverableIssues.length === 0,
    summary: {
      boardCount: boards.length,
      pageCount: pages.length,
      canvasStateCount: canvasStates.length,
      pdfCount: pdfDocuments.length,
    },
    recoverableIssues,
    nonRecoverableIssues,
  }
}
