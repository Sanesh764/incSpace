import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Maximize2,
  Plus,
  Trash2,
} from 'lucide-react'
import { BOARD_MODES, PAGE_FORMATS } from '../../utils/pageManager.js'
import { PageStripItem } from './PageStripItem.jsx'

/**
 * Notebook Mode bottom page navigation bar with inline Add Page button
 * (direct Full Screen creation in Full Screen Pages boards; format menu in A4 Notebook).
 */
export function PageNavigationBar({
  boardMode = BOARD_MODES.NOTEBOOK,
  pages,
  activePageId,
  isSwitching,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onRequestDeletePage,
  onRenamePage,
  onMovePage,
}) {
  const isFullScreenBoard = boardMode === BOARD_MODES.FULLSCREEN_NOTEBOOK
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false)
  const addMenuRef = useRef(null)

  const activeIndex = pages.findIndex((p) => p.id === activePageId)
  const isFirst = activeIndex <= 0
  const isLast = activeIndex === -1 || activeIndex >= pages.length - 1
  const canDelete = pages.length > 1

  useEffect(() => {
    if (!isAddMenuOpen) {
      return undefined
    }
    const handlePointerDown = (event) => {
      if (addMenuRef.current && !addMenuRef.current.contains(event.target)) {
        setIsAddMenuOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsAddMenuOpen(false)
      }
    }
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isAddMenuOpen])

  function handleSelectAddFormat(format) {
    setIsAddMenuOpen(false)
    onAddPage(format)
  }

  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
      {/* Left/Center: [Prev] [Scrollable Page Tabs] [+ Add Page] [Next] */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <button
          type="button"
          disabled={isFirst || isSwitching}
          onClick={() => onSelectPage(pages[activeIndex - 1]?.id)}
          title="Previous page"
          aria-label="Previous page"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {/* Scrollable horizontal page strip sized to content up to available width */}
        <div
          role="list"
          aria-label="Notebook pages"
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto py-0.5"
        >
          {pages.map((page, idx) => (
            <PageStripItem
              key={page.id}
              page={page}
              index={idx}
              isActive={page.id === activePageId}
              disabled={isSwitching}
              onSelect={onSelectPage}
              onRename={onRenamePage}
            />
          ))}
        </div>

        {/* Add Page button immediately beside the page tabs */}
        <div ref={addMenuRef} className="relative shrink-0">
          <button
            type="button"
            disabled={isSwitching}
            onClick={() => {
              if (isFullScreenBoard) {
                onAddPage(PAGE_FORMATS.FULLSCREEN)
                return
              }
              setIsAddMenuOpen((prev) => !prev)
            }}
            aria-expanded={isFullScreenBoard ? undefined : isAddMenuOpen}
            aria-haspopup={isFullScreenBoard ? undefined : 'menu'}
            title={
              isFullScreenBoard
                ? 'Add new Full Screen page'
                : 'Add new page (A4 or Full Screen)'
            }
            aria-label="Add page"
            className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-accent-primary)]/60 hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--color-accent-primary)]" />
            <span className="hidden sm:inline">Add Page</span>
            {!isFullScreenBoard && (
              <ChevronDown className="h-3 w-3 opacity-70" />
            )}
          </button>

          {!isFullScreenBoard && isAddMenuOpen && (
            <div
              role="menu"
              aria-label="Choose new page format"
              className="absolute bottom-full left-0 z-50 mb-2 w-56 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-1 shadow-[var(--shadow-md)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => handleSelectAddFormat(PAGE_FORMATS.A4)}
                className="flex w-full items-start gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left transition-colors hover:bg-[var(--color-surface-hover)]"
              >
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent-text)]" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--color-text-primary)]">
                    A4 Page
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)]">
                    Standard printable A4 sheet
                  </div>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleSelectAddFormat(PAGE_FORMATS.FULLSCREEN)}
                className="flex w-full items-start gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left transition-colors hover:bg-[var(--color-surface-hover)]"
              >
                <Maximize2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent-text)]" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--color-text-primary)]">
                    Full Screen Page
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)]">
                    Fills available writing workspace
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={isLast || isSwitching}
          onClick={() => onSelectPage(pages[activeIndex + 1]?.id)}
          title="Next page"
          aria-label="Next page"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <span className="hidden shrink-0 px-1 text-[11px] font-medium text-[var(--color-text-muted)] tabular-nums md:inline">
          {activeIndex + 1}/{pages.length}
        </span>
      </div>

      {/* Right: Page management actions */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          disabled={isSwitching}
          onClick={onDuplicatePage}
          title="Duplicate current page"
          aria-label="Duplicate page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={isFirst || isSwitching}
          onClick={() => onMovePage('up')}
          title="Move page earlier"
          aria-label="Move page earlier"
          className="hidden h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={isLast || isSwitching}
          onClick={() => onMovePage('down')}
          title="Move page later"
          aria-label="Move page later"
          className="hidden h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={!canDelete || isSwitching}
          onClick={onRequestDeletePage}
          title={
            canDelete
              ? 'Delete current page'
              : 'At least one page is required'
          }
          aria-label="Delete page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-red-500 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:text-[var(--color-text-muted)] disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
