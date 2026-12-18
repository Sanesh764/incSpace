import { formatStorageError } from '../database/db.js'
import { boardService } from './boardService.js'

/**
 * Explicitly saves a complete board snapshot to IndexedDB and awaits transaction completion.
 */
export async function saveBoardManually(
  boardId,
  boardState,
  service = boardService,
) {
  if (!boardId || typeof boardId !== 'string') {
    throw new Error('Cannot save board: missing or invalid board ID.')
  }
  await service.saveBoardSnapshot({
    ...boardState,
    boardId,
  })
  return { ok: true, savedAt: Date.now() }
}

/**
 * Explicit manual-save controller with revision tracking so edits made while
 * a save is in flight never falsely transition the board to "saved".
 */
export function createManualSaveController({ onSave, onStatusChange }) {
  let revision = 0
  let savedRevision = 0
  let lastSavedAt = null
  let inFlightPromise = null

  function emit(status, error = null) {
    onStatusChange?.({ status, error, savedAt: lastSavedAt })
  }

  function markDirty() {
    revision += 1
    if (!inFlightPromise) {
      emit('unsaved', null)
    }
  }

  async function saveNow(getSnapshot) {
    if (inFlightPromise) {
      return inFlightPromise
    }

    const targetRevision = revision
    const snapshot =
      typeof getSnapshot === 'function' ? getSnapshot() : getSnapshot

    if (!snapshot || !snapshot.boardId) {
      emit('failed', 'Cannot save board: missing board data.')
      return false
    }

    emit('saving', null)

    inFlightPromise = (async () => {
      try {
        await onSave(snapshot)
        savedRevision = Math.max(savedRevision, targetRevision)
        lastSavedAt = Date.now()

        if (revision > savedRevision) {
          emit('unsaved', null)
        } else {
          emit('saved', null)
        }
        return true
      } catch (error) {
        emit('failed', formatStorageError(error))
        return false
      } finally {
        inFlightPromise = null
      }
    })()

    return inFlightPromise
  }

  return {
    markDirty,
    saveNow,
    getRevision: () => revision,
    getSavedRevision: () => savedRevision,
    isDirty: () => revision > savedRevision,
    isSaving: () => inFlightPromise !== null,
  }
}
