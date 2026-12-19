import { useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Download, Upload, X } from 'lucide-react'
import {
  exportBoardsBackup,
  parseAndValidateBackup,
  restoreBackup,
} from '../../services/backupService.js'
import { triggerFileDownload } from '../../canvas/export/pageRenderer.js'
import { formatStorageError } from '../../database/db.js'

/**
 * Backup & Restore modal supporting All / Selected / Single board .zip export
 * and validated atomic restore with conflict-safe preview.
 */
export function BackupRestoreModal({
  boards = [],
  onRestored,
  onClose,
}) {
  const [tab, setTab] = useState('backup')
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [busyMessage, setBusyMessage] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [restorePreview, setRestorePreview] = useState(null)
  const [parsedBackup, setParsedBackup] = useState(null)
  const [conflictMode, setConflictMode] = useState('rename')
  const fileInputRef = useRef(null)

  function toggleBoard(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleExport(boardIds = null) {
    setErrorMessage(null)
    setSuccessMessage(null)
    setBusyMessage('Creating backup archive...')
    try {
      const { zipBytes, filename, manifest } = await exportBoardsBackup({ boardIds })
      triggerFileDownload(zipBytes, 'application/zip', filename)
      setSuccessMessage(
        `Backup "${filename}" ready (${manifest.boardCount} board${manifest.boardCount === 1 ? '' : 's'}).`,
      )
    } catch (err) {
      setErrorMessage(err?.message || 'Failed to generate backup archive.')
    } finally {
      setBusyMessage(null)
    }
  }

  async function handleSelectBackupFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setErrorMessage(null)
    setSuccessMessage(null)
    setRestorePreview(null)
    setParsedBackup(null)
    setBusyMessage('Validating backup archive...')
    try {
      const validated = await parseAndValidateBackup(file)
      setRestorePreview(validated.preview)
      setParsedBackup(validated.parsedBackup)
    } catch (err) {
      setErrorMessage(err?.message || 'Backup validation failed.')
    } finally {
      setBusyMessage(null)
    }
  }

  async function handleConfirmRestore() {
    if (!parsedBackup) return
    setErrorMessage(null)
    setSuccessMessage(null)
    setBusyMessage('Restoring boards into IndexedDB...')
    try {
      const res = await restoreBackup({ parsedBackup, conflictMode })
      onRestored?.()
      setSuccessMessage(
        `Restored ${res.restoredCount} board${res.restoredCount === 1 ? '' : 's'}${res.skippedCount > 0 ? `, skipped ${res.skippedCount}` : ''}.`,
      )
      setRestorePreview(null)
      setParsedBackup(null)
    } catch (err) {
      setErrorMessage(formatStorageError(err))
    } finally {
      setBusyMessage(null)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Backup and Restore"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] shadow-[var(--shadow-md)]">
        <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Backup &amp; Restore
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Portable local .zip archives for your notebooks, canvases, and PDFs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup dialog"
            className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-[var(--color-border-subtle)] px-5 pt-2.5">
          {[
            { id: 'backup', label: 'Backup' },
            { id: 'restore', label: 'Restore' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id)
                setErrorMessage(null)
                setSuccessMessage(null)
              }}
              className={[
                'border-b-2 px-3 pb-2 text-xs font-medium transition-colors',
                tab === item.id
                  ? 'border-[var(--color-accent-primary)] text-[var(--color-accent-text)]'
                  : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[var(--radius-md)] border border-red-500/30 bg-red-500/10 p-3 text-red-400"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-[var(--radius-md)] border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-400"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {busyMessage && (
            <p className="text-xs font-medium text-[var(--color-text-secondary)]">
              {busyMessage}
            </p>
          )}

          {tab === 'backup' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={boards.length === 0 || Boolean(busyMessage)}
                  onClick={() => handleExport(null)}
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-accent-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export All Boards ({boards.length})</span>
                </button>
                <button
                  type="button"
                  disabled={selectedIds.size === 0 || Boolean(busyMessage)}
                  onClick={() => handleExport([...selectedIds])}
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-45"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Selected ({selectedIds.size})</span>
                </button>
              </div>

              {boards.length > 0 ? (
                <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-2.5">
                  {boards.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 hover:bg-[var(--color-surface-hover)]"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(b.id)}
                          onChange={() => toggleBoard(b.id)}
                          className="accent-[var(--color-accent-primary)]"
                        />
                        <span className="truncate font-medium text-[var(--color-text-primary)]">
                          {b.name}
                        </span>
                        <span className="shrink-0 rounded bg-[var(--color-surface-primary)] px-1.5 py-0.5 text-[10px] text-[var(--color-text-muted)]">
                          {b.mode}
                        </span>
                      </label>
                      <button
                        type="button"
                        disabled={Boolean(busyMessage)}
                        onClick={() => handleExport([b.id])}
                        title={`Export "${b.name}"`}
                        className="shrink-0 rounded border border-[var(--color-border-default)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-primary)]"
                      >
                        Export
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[var(--color-text-muted)]">
                  Create a board first to export a backup.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip,application/zip"
                onChange={handleSelectBackupFile}
                aria-label="Select InkSpace backup zip"
                className="hidden"
              />
              <button
                type="button"
                disabled={Boolean(busyMessage)}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Choose Backup File (.zip)</span>
              </button>

              {restorePreview && (
                <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-3.5">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded bg-[var(--color-surface-primary)] p-2">
                      <p className="font-mono text-sm font-semibold text-[var(--color-text-primary)]">
                        {restorePreview.totalBoards}
                      </p>
                      <p className="text-[10px] text-[var(--color-text-muted)]">Boards</p>
                    </div>
                    <div className="rounded bg-[var(--color-surface-primary)] p-2">
                      <p className="font-mono text-sm font-semibold text-[var(--color-text-primary)]">
                        {restorePreview.totalPages}
                      </p>
                      <p className="text-[10px] text-[var(--color-text-muted)]">Pages</p>
                    </div>
                    <div className="rounded bg-[var(--color-surface-primary)] p-2">
                      <p className="font-mono text-sm font-semibold text-[var(--color-text-primary)]">
                        {restorePreview.pdfCount}
                      </p>
                      <p className="text-[10px] text-[var(--color-text-muted)]">PDFs</p>
                    </div>
                  </div>

                  <div className="max-h-36 space-y-1 overflow-y-auto text-[11px]">
                    {restorePreview.boards.map((b) => (
                      <div key={b.boardId} className="flex justify-between text-[var(--color-text-secondary)]">
                        <span className="truncate font-medium text-[var(--color-text-primary)]">
                          {b.name}
                        </span>
                        <span className="shrink-0 text-[var(--color-text-muted)]">
                          {b.mode} {b.pageCount > 0 ? `· ${b.pageCount}p` : ''}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 border-t border-[var(--color-border-subtle)] pt-2.5">
                    <span className="block font-medium text-[var(--color-text-secondary)]">
                      If a board ID already exists:
                    </span>
                    <select
                      aria-label="Restore conflict handling"
                      value={conflictMode}
                      onChange={(e) => setConflictMode(e.target.value)}
                      className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-2 py-1.5 text-xs text-[var(--color-text-primary)]"
                    >
                      <option value="rename">Restore as new copies (Safe Default)</option>
                      <option value="skip">Skip conflicting boards</option>
                    </select>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRestorePreview(null)
                        setParsedBackup(null)
                      }}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border-default)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyMessage)}
                      onClick={handleConfirmRestore}
                      className="rounded-[var(--radius-md)] bg-[var(--color-accent-primary)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                    >
                      Restore Backup
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
