import {
  ChevronDown,
  ChevronUp,
  Copy,
  Eraser,
  FilePenLine,
  MousePointerClick,
  PenTool,
  Replace,
  RotateCcw,
  Search,
  Type,
  X,
} from 'lucide-react'

const PDF_MODES = [
  { id: 'read', label: 'Read & Select', icon: MousePointerClick },
  { id: 'annotate', label: 'Annotate', icon: PenTool },
  { id: 'edit', label: 'Edit PDF', icon: FilePenLine },
]

/**
 * Top sub-toolbar for PDF Workspace: switches between Read & Select, Annotate, and Edit PDF,
 * plus PDF text search (Ctrl+F) and Edit PDF tools.
 */
export function PdfModeBar({
  pdfMode,
  onPdfModeChange,
  hasSelectableText,
  searchQuery,
  onSearchQueryChange,
  searchMatchesCount,
  activeMatchIndex,
  onPrevMatch,
  onNextMatch,
  onClearSearch,
  searchInputRef,
  onCopySelectedPdfText,
  editTool,
  onEditToolChange,
  editFontSize,
  onEditFontSizeChange,
  editColor,
  onEditColorChange,
  onReplaceSelectedText,
  onDiscardPageEdits,
  hasPageEdits,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-sidebar)] px-3 py-1.5 text-xs">
      {/* Left: Three PDF Mode Tabs */}
      <div
        role="tablist"
        aria-label="PDF Workspace modes"
        className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-0.5"
      >
        {PDF_MODES.map(({ id, label, icon: Icon }) => {
          const active = pdfMode === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onPdfModeChange(id)}
              className={[
                'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors',
                active
                  ? 'bg-[var(--color-surface-primary)] text-[var(--color-accent-text)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
              ].join(' ')}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {/* Center: Mode-specific contextual controls */}
      {pdfMode === 'read' && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopySelectedPdfText}
            title="Copy selected PDF text"
            className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Text</span>
          </button>

          {!hasSelectableText && (
            <span className="rounded-[var(--radius-sm)] bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-400">
              Scanned / image-only page — no selectable text
            </span>
          )}
        </div>
      )}

      {pdfMode === 'edit' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEditToolChange('insert-text')}
            aria-pressed={editTool === 'insert-text'}
            title="Click on PDF to insert new text"
            className={[
              'inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border px-2 font-medium transition-colors',
              editTool === 'insert-text'
                ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            <Type className="h-3.5 w-3.5" />
            <span>Insert Text</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onEditToolChange('replace-text')
              onReplaceSelectedText?.()
            }}
            aria-pressed={editTool === 'replace-text'}
            title="Select PDF text, then click to replace"
            className={[
              'inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border px-2 font-medium transition-colors',
              editTool === 'replace-text'
                ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            <Replace className="h-3.5 w-3.5" />
            <span>Replace Text</span>
          </button>

          <button
            type="button"
            onClick={() => onEditToolChange('redact')}
            aria-pressed={editTool === 'redact'}
            title="Drag across PDF area to remove/redact content (flattens page on export)"
            className={[
              'inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border px-2 font-medium transition-colors',
              editTool === 'redact'
                ? 'border-red-500/70 bg-red-500/15 text-red-400'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Redact Area</span>
          </button>

          <div className="flex items-center gap-1 pl-1">
            <label htmlFor="pdf-edit-size" className="text-[11px] text-[var(--color-text-muted)]">
              Size
            </label>
            <input
              id="pdf-edit-size"
              type="number"
              min="8"
              max="72"
              value={editFontSize}
              onChange={(e) =>
                onEditFontSizeChange(
                  Math.min(72, Math.max(8, Number(e.target.value) || 14)),
                )
              }
              className="h-7 w-12 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-1.5 font-mono text-xs text-[var(--color-text-primary)]"
            />
            <input
              type="color"
              aria-label="PDF edit text color"
              value={editColor}
              onChange={(e) => onEditColorChange(e.target.value)}
              className="h-7 w-7 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-transparent p-0.5"
            />
          </div>

          {hasPageEdits && (
            <button
              type="button"
              onClick={onDiscardPageEdits}
              title="Discard all PDF edit operations on this page"
              className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 text-xs text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Discard Edits</span>
            </button>
          )}
        </div>
      )}

      {/* Right: Find in PDF (Ctrl+F) */}
      <div className="flex items-center gap-1">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Find in PDF (Ctrl+F)"
            aria-label="Find in PDF"
            className="h-7 w-40 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] pr-6 pl-7 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent-primary)] focus:outline-none sm:w-48"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Clear PDF search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {searchQuery && (
          <div className="flex items-center gap-1">
            <span className="min-w-[3.2rem] text-center font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums">
              {searchMatchesCount > 0
                ? `${activeMatchIndex + 1}/${searchMatchesCount}`
                : '0/0'}
            </span>
            <button
              type="button"
              disabled={searchMatchesCount === 0}
              onClick={onPrevMatch}
              aria-label="Previous search match"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={searchMatchesCount === 0}
              onClick={onNextMatch}
              aria-label="Next search match"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
