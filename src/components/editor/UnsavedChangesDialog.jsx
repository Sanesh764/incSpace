import { AlertTriangle } from 'lucide-react'

/**
 * Confirmation dialog shown when leaving the editor with unsaved changes.
 */
export function UnsavedChangesDialog({
  isSaving,
  error,
  onSaveAndLeave,
  onDiscard,
  onCancel,
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-changes-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-5 shadow-[var(--shadow-md)]">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div>
            <h2
              id="unsaved-changes-title"
              className="text-sm font-semibold text-[var(--color-text-primary)]"
            >
              Unsaved changes
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              You have unsaved changes on this board. Would you like to save
              them to local storage before leaving?
            </p>
            {error && (
              <p className="mt-2 rounded bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-600">
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onDiscard}
            className="rounded-[var(--radius-sm)] border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-500/15 disabled:opacity-50"
          >
            Discard Changes
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSaveAndLeave}
            className="rounded-[var(--radius-sm)] bg-[var(--color-accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save and Leave'}
          </button>
        </div>
      </div>
    </div>
  )
}
