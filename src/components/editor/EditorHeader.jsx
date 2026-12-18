import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ClipboardPaste,
  Download,
  FileCode2,
  FileImage,
  FileText,
  Loader2,
  MoreHorizontal,
  Presentation,
  Redo2,
  Save,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react'
import { BOARD_MODES, isPagedNotebookMode } from '../../utils/pageManager.js'
import { InkSpaceIcon } from '../common/BrandMark.jsx'
import { ThemeToggle } from '../common/ThemeToggle.jsx'

function formatSavedTime(timestamp) {
  if (!timestamp) {
    return ''
  }
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp))
  } catch {
    return ''
  }
}

function SaveStatusBadge({ saveStatus }) {
  const { status, error, savedAt } = saveStatus ?? {
    status: 'saved',
    error: null,
    savedAt: null,
  }

  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 text-[11px] font-medium text-[var(--color-text-secondary)]">
        <Loader2 className="h-3 w-3 animate-spin" />
        <span className="hidden lg:inline">Saving...</span>
      </span>
    )
  }

  if (status === 'failed') {
    return (
      <span
        role="status"
        title={error || 'Save failed'}
        className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-600"
      >
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span className="hidden lg:inline">Save Failed</span>
      </span>
    )
  }

  if (status === 'unsaved') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 text-[11px] font-medium text-amber-600">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        <span className="hidden lg:inline">Unsaved Changes</span>
      </span>
    )
  }

  const timeLabel = formatSavedTime(savedAt)

  return (
    <span
      title={timeLabel ? `Last saved at ${timeLabel}` : 'All changes saved'}
      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-[11px] font-medium text-emerald-600"
    >
      <Check className="h-3 w-3" />
      <span className="hidden lg:inline">
        {timeLabel ? `Saved · ${timeLabel}` : 'Saved'}
      </span>
    </span>
  )
}

/**
 * Top editor toolbar with back navigation, editable title, save status/action, theme switcher, and properties toggle.
 */
export function EditorHeader({
  mode,
  title,
  onTitleChange,
  onBack,
  theme,
  onThemeChange,
  saveStatus,
  onManualSave,
  exportState,
  onExportPdf,
  onExportPng,
  onExportSvg,
  hasClipboard,
  onPaste,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onEnterPresentation,
  isPropertiesOpen,
  onToggleProperties,
}) {
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false)
  const exportMenuRef = useRef(null)

  const isPdfBoard = mode === BOARD_MODES.PDF
  const modeLabel = isPdfBoard
    ? 'PDF Workspace'
    : mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
      ? 'Full Screen Pages'
      : mode === BOARD_MODES.NOTEBOOK
        ? 'Notebook'
        : 'Infinite Canvas'
  const isNotebook = isPagedNotebookMode(mode)
  const canExport = isNotebook || isPdfBoard
  const isExporting = exportState?.status === 'exporting'

  useEffect(() => {
    if (!isExportMenuOpen) {
      return undefined
    }
    const handlePointerDown = (event) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target)
      ) {
        setIsExportMenuOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsExportMenuOpen(false)
      }
    }
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isExportMenuOpen])

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] px-3 sm:px-4">
      {/* Left: Back + Brand + Editable Title */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onBack}
          title="Save and return to dashboard"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2.5 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Boards</span>
        </button>

        <span className="hidden sm:inline-flex" title="InkSpace">
          <InkSpaceIcon size={28} />
        </span>

        <div className="flex min-w-0 items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="Board title"
            placeholder="Untitled Board"
            className="w-36 min-w-0 truncate rounded-[var(--radius-sm)] border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:bg-[var(--color-surface-secondary)] focus:outline-none sm:w-48 md:w-60"
          />
          <span className="hidden rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)] md:inline-block">
            {modeLabel}
          </span>
        </div>
      </div>

      {/* Center/Right: History, Save status, Save button, Export, Theme, Properties */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title={canUndo ? 'Undo (Ctrl+Z)' : 'Nothing to undo (Ctrl+Z)'}
          aria-label="Undo"
          className={[
            'hidden h-8 w-8 items-center justify-center rounded-[var(--radius-md)] transition-colors sm:inline-flex',
            canUndo
              ? 'text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]'
              : 'cursor-not-allowed text-[var(--color-text-muted)] opacity-45',
          ].join(' ')}
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title={canRedo ? 'Redo (Ctrl+Y / Ctrl+Shift+Z)' : 'Nothing to redo (Ctrl+Y)'}
          aria-label="Redo"
          className={[
            'hidden h-8 w-8 items-center justify-center rounded-[var(--radius-md)] transition-colors sm:inline-flex',
            canRedo
              ? 'text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]'
              : 'cursor-not-allowed text-[var(--color-text-muted)] opacity-45',
          ].join(' ')}
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onPaste}
          disabled={!hasClipboard}
          title={hasClipboard ? 'Paste (Ctrl+V)' : 'Clipboard is empty'}
          aria-label="Paste from clipboard"
          className={[
            'hidden h-8 items-center gap-1 rounded-[var(--radius-md)] border px-2 text-xs font-medium transition-colors sm:inline-flex',
            hasClipboard
              ? 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]'
              : 'cursor-not-allowed border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] opacity-45',
          ].join(' ')}
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Paste</span>
        </button>

        <div
          className="mx-1 hidden h-4 w-px bg-[var(--color-border-subtle)] sm:block"
          aria-hidden="true"
        />

        <SaveStatusBadge saveStatus={saveStatus} />

        <button
          type="button"
          onClick={onManualSave}
          disabled={saveStatus?.status === 'saving'}
          title={
            saveStatus?.status === 'failed'
              ? 'Retry saving to IndexedDB (Ctrl+S)'
              : 'Save board (Ctrl+S)'
          }
          aria-label="Save board"
          className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2.5 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {saveStatus?.status === 'failed' ? 'Retry' : 'Save'}
          </span>
        </button>

        {exportState?.status === 'success' && (
          <span className="hidden rounded-[var(--radius-sm)] bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-600 xl:inline-flex">
            {exportState.message}
          </span>
        )}
        {exportState?.status === 'error' && (
          <span
            role="status"
            title={exportState.message}
            className="hidden rounded-[var(--radius-sm)] bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-600 lg:inline-flex"
          >
            Export Failed
          </span>
        )}

        <div ref={exportMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setIsExportMenuOpen((prev) => !prev)}
            disabled={!canExport || isExporting}
            aria-expanded={isExportMenuOpen}
            aria-haspopup="menu"
            title={
              !canExport
                ? 'Infinite Canvas export coming in a later phase'
                : isExporting
                  ? 'Export in progress...'
                  : 'Export'
            }
            aria-label="Export options"
            className={[
              'inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 text-xs font-medium transition-colors',
              !canExport || isExporting
                ? 'cursor-not-allowed border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] opacity-50'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span className="hidden lg:inline">
              {isExporting && exportState?.progress
                ? `${exportState.format ?? 'Export'} ${exportState.progress.current}/${exportState.progress.total}`
                : 'Export'}
            </span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {isExportMenuOpen && canExport && !isExporting && (
            <div
              role="menu"
              aria-label="Export formats"
              className="absolute right-0 z-50 mt-1.5 w-56 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-1 shadow-[var(--shadow-md)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsExportMenuOpen(false)
                  onExportPdf()
                }}
                className="flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-left text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
              >
                <FileText className="h-3.5 w-3.5 text-[var(--color-accent-text)]" />
                <span>{isPdfBoard ? 'Export PDF' : 'Export Notebook as PDF'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsExportMenuOpen(false)
                  onExportPng()
                }}
                className="flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-left text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
              >
                <FileImage className="h-3.5 w-3.5 text-[var(--color-accent-text)]" />
                <span>Export Current Page as PNG</span>
              </button>

              {isNotebook && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsExportMenuOpen(false)
                    onExportSvg()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-left text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--color-accent-text)]" />
                  <span>Export Current Page as SVG</span>
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled
          title="More options (coming soon)"
          aria-label="More options"
          className="hidden h-8 w-8 cursor-not-allowed items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] opacity-45 xl:inline-flex"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>

        <div className="hidden sm:block">
          <ThemeToggle theme={theme} onThemeChange={onThemeChange} compact />
        </div>

        <button
          type="button"
          onClick={onEnterPresentation}
          title="Classroom Presentation Mode (Ctrl+Shift+P)"
          aria-label="Enter Presentation Mode"
          className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2.5 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-accent-primary)]/60 hover:bg-[var(--color-surface-hover)]"
        >
          <Presentation className="h-3.5 w-3.5 text-[var(--color-accent-primary)]" />
          <span className="hidden xl:inline">Present</span>
        </button>

        <button
          type="button"
          onClick={onToggleProperties}
          aria-pressed={isPropertiesOpen}
          title={
            isPropertiesOpen
              ? 'Hide properties panel'
              : 'Show properties panel'
          }
          aria-label="Toggle properties panel"
          className={[
            'inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 text-xs font-medium transition-colors',
            isPropertiesOpen
              ? 'border-[var(--color-accent-primary)]/40 bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
              : 'border-[var(--color-border-default)] bg-[var(--color-surface-primary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
          ].join(' ')}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Properties</span>
        </button>
      </div>
    </header>
  )
}
