export const DEFAULT_MAX_HISTORY_PER_PAGE = 50
export const DEFAULT_MAX_HISTORY_PER_BOARD = 100

/**
 * Deep-clones a serializable history snapshot entry while keeping immutable
 * references (if any) safe and avoiding live Fabric object references.
 */
function cloneHistoryEntry(entry) {
  if (!entry || typeof entry !== 'object') {
    return null
  }
  return {
    canvasData: entry.canvasData
      ? JSON.parse(JSON.stringify(entry.canvasData))
      : null,
    backgroundColor: entry.backgroundColor ?? null,
    paperPattern: entry.paperPattern ?? null,
    orientation: entry.orientation ?? null,
    editOperations: Array.isArray(entry.editOperations)
      ? JSON.parse(JSON.stringify(entry.editOperations))
      : null,
  }
}

/**
 * Creates a centralized, page-scoped Undo/Redo history manager with per-page
 * and board-wide memory limits.
 */
export function createHistoryManager({
  maxPerPage = DEFAULT_MAX_HISTORY_PER_PAGE,
  maxPerBoard = DEFAULT_MAX_HISTORY_PER_BOARD,
} = {}) {
  const scopes = new Map()
  // Track chronological order of reversible entries across all scopes for board-level eviction.
  // Each item is { scopeKey, stack: 'past' | 'future', id }
  let sequenceCounter = 0

  function getOrCreateScope(scopeKey) {
    if (!scopes.has(scopeKey)) {
      scopes.set(scopeKey, {
        initialized: false,
        present: null,
        past: [],
        future: [],
      })
    }
    return scopes.get(scopeKey)
  }

  function getTotalReversibleCount() {
    let total = 0
    for (const scope of scopes.values()) {
      total += scope.past.length + scope.future.length
    }
    return total
  }

  function enforceLimits(activeScopeKey) {
    const activeScope = scopes.get(activeScopeKey)
    if (activeScope) {
      while (activeScope.past.length > maxPerPage) {
        activeScope.past.shift()
      }
      while (activeScope.future.length > maxPerPage) {
        activeScope.future.shift()
      }
    }

    // Enforce board-wide cap by evicting the oldest reversible entry across scopes
    while (getTotalReversibleCount() > maxPerBoard) {
      let oldestCandidate = null

      for (const [key, scope] of scopes.entries()) {
        if (scope.past.length > 0) {
          const item = scope.past[0]
          if (!oldestCandidate || item.seq < oldestCandidate.seq) {
            oldestCandidate = { key, stack: 'past', seq: item.seq }
          }
        }
        if (scope.future.length > 0) {
          const item = scope.future[0]
          if (!oldestCandidate || item.seq < oldestCandidate.seq) {
            oldestCandidate = { key, stack: 'future', seq: item.seq }
          }
        }
      }

      if (!oldestCandidate) {
        break
      }
      const targetScope = scopes.get(oldestCandidate.key)
      targetScope[oldestCandidate.stack].shift()
    }
  }

  function getStatus(scopeKey) {
    const scope = scopes.get(scopeKey)
    if (!scope || !scope.initialized) {
      return {
        canUndo: false,
        canRedo: false,
        undoCount: 0,
        redoCount: 0,
      }
    }
    return {
      canUndo: scope.past.length > 0,
      canRedo: scope.future.length > 0,
      undoCount: scope.past.length,
      redoCount: scope.future.length,
    }
  }

  function initScope(scopeKey, initialState) {
    if (!scopeKey) {
      return getStatus(scopeKey)
    }
    const scope = getOrCreateScope(scopeKey)
    if (!scope.initialized) {
      scope.present = cloneHistoryEntry(initialState)
      scope.initialized = true
    }
    return getStatus(scopeKey)
  }

  function record(scopeKey, nextState) {
    if (!scopeKey) {
      return getStatus(scopeKey)
    }
    const scope = getOrCreateScope(scopeKey)
    if (!scope.initialized) {
      scope.present = cloneHistoryEntry(nextState)
      scope.initialized = true
      return getStatus(scopeKey)
    }

    sequenceCounter += 1
    scope.past.push({
      seq: sequenceCounter,
      state: scope.present,
    })
    scope.present = cloneHistoryEntry(nextState)
    scope.future = []

    enforceLimits(scopeKey)
    return getStatus(scopeKey)
  }

  function undo(scopeKey) {
    const scope = scopes.get(scopeKey)
    if (!scope || !scope.initialized || scope.past.length === 0) {
      return null
    }

    const previous = scope.past.pop()
    sequenceCounter += 1
    scope.future.push({
      seq: sequenceCounter,
      state: scope.present,
    })
    scope.present = previous.state

    return {
      state: cloneHistoryEntry(scope.present),
      ...getStatus(scopeKey),
    }
  }

  function redo(scopeKey) {
    const scope = scopes.get(scopeKey)
    if (!scope || !scope.initialized || scope.future.length === 0) {
      return null
    }

    const next = scope.future.pop()
    sequenceCounter += 1
    scope.past.push({
      seq: sequenceCounter,
      state: scope.present,
    })
    scope.present = next.state

    return {
      state: cloneHistoryEntry(scope.present),
      ...getStatus(scopeKey),
    }
  }

  function clearScope(scopeKey) {
    scopes.delete(scopeKey)
  }

  function clearAll() {
    scopes.clear()
    sequenceCounter = 0
  }

  return {
    initScope,
    record,
    undo,
    redo,
    getStatus,
    getTotalReversibleCount,
    clearScope,
    clearAll,
  }
}
