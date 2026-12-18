import { Trash2 } from 'lucide-react'

/**
 * Confirmation dialog for deleting a saved board and all its pages/canvas data.
 */
export function DeleteBoardDialog({ boardName, onConfirm, onCancel }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-board-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-sm rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-5 shadow-[var(--shadow-md)]">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-600">
            <Trash2 className="h-4 w-4" />
          </span>
          <div>
            <h2
              id="delete-board-title"
              className="text-sm font-semibold text-[var(--color-text-primary)]"
            >
              Delete &ldquo;{boardName}&rdquo;?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              This will permanently remove the board and all its saved pages or
              drawings from this browser.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-[var(--radius-sm)] bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Delete Board
          </button>
        </div>
      </div>
    </div>
  )
}
