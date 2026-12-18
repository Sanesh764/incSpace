import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react'
import { PageStripItem } from './PageStripItem.jsx'

/**
 * Notebook Mode bottom page navigation bar with page strip and page management actions.
 */
export function PageNavigationBar({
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
  const activeIndex = pages.findIndex((p) => p.id === activePageId)
  const isFirst = activeIndex <= 0
  const isLast = activeIndex === -1 || activeIndex >= pages.length - 1
  const canDelete = pages.length > 1

  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 overflow-hidden">
      {/* Prev / Page X of Y / Next */}
      <div
        aria-label="Page navigation"
        className="flex shrink-0 items-center gap-1"
      >
        <button
          type="button"
          disabled={isFirst || isSwitching}
          onClick={() => onSelectPage(pages[activeIndex - 1]?.id)}
          title="Previous page"
          aria-label="Previous page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <span className="px-1.5 font-medium text-[var(--color-text-secondary)] tabular-nums">
          Page {activeIndex + 1} of {pages.length}
        </span>

        <button
          type="button"
          disabled={isLast || isSwitching}
          onClick={() => onSelectPage(pages[activeIndex + 1]?.id)}
          title="Next page"
          aria-label="Next page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable horizontal page strip */}
      <div
        role="list"
        aria-label="Notebook pages"
        className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-1"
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

      {/* Page management actions */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          disabled={isSwitching}
          onClick={onAddPage}
          title="Add blank page"
          aria-label="Add page"
          className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Add</span>
        </button>

        <button
          type="button"
          disabled={isSwitching}
          onClick={onDuplicatePage}
          title="Duplicate current page"
          aria-label="Duplicate page"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={isFirst || isSwitching}
          onClick={() => onMovePage('up')}
          title="Move page earlier"
          aria-label="Move page earlier"
          className="hidden h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          disabled={isLast || isSwitching}
          onClick={() => onMovePage('down')}
          title="Move page later"
          aria-label="Move page later"
          className="hidden h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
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
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-red-600 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:text-[var(--color-text-muted)] disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
