import {
  createHistoryManager,
  DEFAULT_MAX_HISTORY_PER_BOARD,
  DEFAULT_MAX_HISTORY_PER_PAGE,
} from './historyManager.js'

function clonePageListSnapshot(pages = []) {
  return pages.map((p) => ({
    id: p.id,
    boardId: p.boardId ?? null,
    name: p.name,
    order: p.order,
    format: p.format,
    logicalWidth: p.logicalWidth ?? null,
    logicalHeight: p.logicalHeight ?? null,
    orientation: p.orientation ?? 'portrait',
    backgroundColor: p.backgroundColor ?? '#FFFFFF',
    paperPattern: p.paperPattern ?? 'lined',
    canvasData: p.canvasData ? JSON.parse(JSON.stringify(p.canvasData)) : null,
    updatedAt: p.updatedAt ?? null,
  }))
}

/**
 * Coordinates per-page canvas Undo/Redo with chronological board-level
 * page-structure Undo/Redo (Add, Delete, Duplicate, Rename, Reorder).
 */
export function createUnifiedHistoryCoordinator({
  maxPerPage = DEFAULT_MAX_HISTORY_PER_PAGE,
  maxPerBoard = DEFAULT_MAX_HISTORY_PER_BOARD,
} = {}) {
  const canvasHistory = createHistoryManager({ maxPerPage, maxPerBoard })
  let pastTimeline = []
  let futureTimeline = []

  function getStatus(activeScopeKey, { useTimeline = false } = {}) {
    if (!useTimeline) {
      return canvasHistory.getStatus(activeScopeKey)
    }
    return {
      canUndo: pastTimeline.length > 0,
      canRedo: futureTimeline.length > 0,
      undoCount: pastTimeline.length,
      redoCount: futureTimeline.length,
    }
  }

  function initScope(scopeKey, initialState) {
    return canvasHistory.initScope(scopeKey, initialState)
  }

  function recordCanvas(scopeKey, nextState, { useTimeline = false } = {}) {
    canvasHistory.record(scopeKey, nextState)
    if (useTimeline) {
      pastTimeline.push({ kind: 'canvas', scopeKey })
      if (pastTimeline.length > maxPerBoard) {
        pastTimeline.shift()
      }
      futureTimeline = []
    }
    return getStatus(scopeKey, { useTimeline })
  }

  function recordPageStructure(before, after) {
    pastTimeline.push({
      kind: 'page-structure',
      before: {
        pages: clonePageListSnapshot(before.pages),
        activePageId: before.activePageId,
      },
      after: {
        pages: clonePageListSnapshot(after.pages),
        activePageId: after.activePageId,
      },
    })
    if (pastTimeline.length > maxPerBoard) {
      pastTimeline.shift()
    }
    futureTimeline = []
    return getStatus(after.activePageId, { useTimeline: true })
  }

  function undo(activeScopeKey, { useTimeline = false } = {}) {
    if (!useTimeline) {
      const res = canvasHistory.undo(activeScopeKey)
      return res ? { kind: 'canvas', scopeKey: activeScopeKey, ...res } : null
    }

    if (pastTimeline.length === 0) {
      return null
    }
    const entry = pastTimeline.pop()
    if (entry.kind === 'page-structure') {
      futureTimeline.push(entry)
      return {
        kind: 'page-structure',
        pages: clonePageListSnapshot(entry.before.pages),
        activePageId: entry.before.activePageId,
        ...getStatus(entry.before.activePageId, { useTimeline: true }),
      }
    }

    const res = canvasHistory.undo(entry.scopeKey)
    if (!res) {
      return undo(activeScopeKey, { useTimeline: true })
    }
    futureTimeline.push(entry)
    return {
      kind: 'canvas',
      scopeKey: entry.scopeKey,
      state: res.state,
      ...getStatus(entry.scopeKey, { useTimeline: true }),
    }
  }

  function redo(activeScopeKey, { useTimeline = false } = {}) {
    if (!useTimeline) {
      const res = canvasHistory.redo(activeScopeKey)
      return res ? { kind: 'canvas', scopeKey: activeScopeKey, ...res } : null
    }

    if (futureTimeline.length === 0) {
      return null
    }
    const entry = futureTimeline.pop()
    if (entry.kind === 'page-structure') {
      pastTimeline.push(entry)
      return {
        kind: 'page-structure',
        pages: clonePageListSnapshot(entry.after.pages),
        activePageId: entry.after.activePageId,
        ...getStatus(entry.after.activePageId, { useTimeline: true }),
      }
    }

    const res = canvasHistory.redo(entry.scopeKey)
    if (!res) {
      return redo(activeScopeKey, { useTimeline: true })
    }
    pastTimeline.push(entry)
    return {
      kind: 'canvas',
      scopeKey: entry.scopeKey,
      state: res.state,
      ...getStatus(entry.scopeKey, { useTimeline: true }),
    }
  }

  function clearAll() {
    canvasHistory.clearAll()
    pastTimeline = []
    futureTimeline = []
  }

  return {
    initScope,
    recordCanvas,
    recordPageStructure,
    undo,
    redo,
    getStatus,
    clearAll,
  }
}
