import { useState } from 'react'
import {
  BookOpen,
  Copy,
  FileText,
  Layers,
  Maximize2,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react'
import { BOARD_MODES } from '../../utils/pageManager.js'

function formatModifiedDate(timestamp) {
  if (!timestamp) {
    return ''
  }
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp))
  } catch {
    return ''
  }
}

/**
 * Saved board card with open, favorite, inline rename, duplicate, and delete actions.
 */
export function BoardCard({
  board,
  onOpen,
  onRename,
  onDuplicate,
  onRequestDelete,
  onToggleFavorite,
}) {
  const [isRenaming, setIsRenaming] = useState(false)
  const [draftName, setDraftName] = useState(board.name)

  const isPdfBoard = board.mode === BOARD_MODES.PDF
  const isFullScreenNotebook = board.mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
  const isNotebook = board.mode === BOARD_MODES.NOTEBOOK
  const ModeIcon = isPdfBoard
    ? FileText
    : isFullScreenNotebook
      ? Maximize2
      : isNotebook
        ? BookOpen
        : Layers
  const modeLabel = isPdfBoard
    ? 'PDF Workspace'
    : isFullScreenNotebook
      ? 'Full Screen Pages'
      : isNotebook
        ? 'Notebook'
        : 'Infinite Canvas'

  function startRename(e) {
    e.stopPropagation()
    setDraftName(board.name)
    setIsRenaming(true)
  }

  function commitRename() {
    const trimmed = draftName.trim()
    if (trimmed && trimmed !== board.name) {
      onRename(board.id, trimmed)
    }
    setIsRenaming(false)
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitRename()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setDraftName(board.name)
      setIsRenaming(false)
    }
  }

  return (
    <article className="group flex flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-4 shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-accent-primary)]/50 hover:shadow-[var(--shadow-md)]">
      {/* Top row: mode icon + favorite */}
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(board.id)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] text-[var(--color-accent-text)]">
            <ModeIcon className="h-4 w-4" strokeWidth={1.85} />
          </span>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium tracking-wide text-[var(--color-text-muted)] uppercase">
              {modeLabel}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onToggleFavorite(board.id)
          }}
          aria-pressed={board.isFavorite}
          title={board.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-label={
            board.isFavorite ? 'Remove from favorites' : 'Add to favorites'
          }
          className={[
            'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors',
            board.isFavorite
              ? 'text-amber-500 hover:bg-amber-500/10'
              : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
          ].join(' ')}
        >
          <Star
            className="h-4 w-4"
            fill={board.isFavorite ? 'currentColor' : 'none'}
          />
        </button>
      </div>

      {/* Board title (clickable to open, or inline rename) */}
      <div className="mt-3">
        {isRenaming ? (
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={handleKeyDown}
            autoFocus
            aria-label={`Rename ${board.name}`}
            className="w-full rounded-[var(--radius-sm)] border border-[var(--color-accent-primary)] bg-[var(--color-surface-secondary)] px-2 py-1 text-sm font-semibold text-[var(--color-text-primary)] focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => onOpen(board.id)}
            className="block w-full truncate text-left text-sm font-semibold text-[var(--color-text-primary)] hover:text-[var(--color-accent-text)] focus:outline-none"
          >
            {board.name}
          </button>
        )}
        <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
          Edited {formatModifiedDate(board.updatedAt)}
        </p>
      </div>

      {/* Footer actions */}
      <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border-subtle)] pt-2.5">
        <button
          type="button"
          onClick={() => onOpen(board.id)}
          className="text-xs font-medium text-[var(--color-accent-text)] hover:underline"
        >
          Open
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={startRename}
            title="Rename board"
            aria-label={`Rename ${board.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onDuplicate(board.id)}
            title="Duplicate board"
            aria-label={`Duplicate ${board.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onRequestDelete(board.id)}
            title="Delete board"
            aria-label={`Delete ${board.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-red-500/10 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  )
}
