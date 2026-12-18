import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { MAX_ZOOM, MIN_ZOOM, formatZoomPercent } from '../../canvas/engine/viewportHelper.js'
import { BOARD_MODES, isPagedNotebookMode } from '../../utils/pageManager.js'
import { PageNavigationBar } from '../pages/PageNavigationBar.jsx'
import { DRAWING_TOOLS } from '../toolbar/drawingTools.js'

/**
 * Bottom navigation bar for page management (Notebook) or zoom controls (Infinite Canvas).
 */
export function EditorStatusBar({
  mode,
  activeTool,
  pages,
  activePageId,
  isSwitchingPage,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onRequestDeletePage,
  onRenamePage,
  onMovePage,
  zoom = 1,
  onZoomIn,
  onZoomOut,
  onFitToContent,
}) {
  const toolLabel =
    DRAWING_TOOLS.find((tool) => tool.id === activeTool)?.label ?? 'Off (View)'

  const zoomPercent = formatZoomPercent(zoom)
  const atMinZoom = zoom <= MIN_ZOOM + 0.001
  const atMaxZoom = zoom >= MAX_ZOOM - 0.001

  return (
    <footer className="flex h-12 shrink-0 items-center justify-between gap-3 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] px-3 text-xs sm:px-4">
      {/* Left: Active tool preview */}
      <div className="flex shrink-0 items-center gap-2 text-[var(--color-text-muted)]">
        <span className="hidden sm:inline">Tool:</span>
        <span className="font-medium text-[var(--color-text-secondary)]">
          {toolLabel}
        </span>
      </div>

      {/* Center: Mode-specific navigation controls */}
      {isPagedNotebookMode(mode) ? (
        <PageNavigationBar
          boardMode={mode}
          pages={pages}
          activePageId={activePageId}
          isSwitching={isSwitchingPage}
          onSelectPage={onSelectPage}
          onAddPage={onAddPage}
          onDuplicatePage={onDuplicatePage}
          onRequestDeletePage={onRequestDeletePage}
          onRenamePage={onRenamePage}
          onMovePage={onMovePage}
        />
      ) : (
        <div
          aria-label="Canvas zoom controls"
          className="flex items-center gap-1.5"
        >
          <button
            type="button"
            disabled={atMinZoom}
            onClick={onZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>

          <span
            aria-label="Current zoom level"
            className="min-w-[3.25rem] text-center font-mono font-medium text-[var(--color-text-secondary)] tabular-nums"
          >
            {zoomPercent}%
          </span>

          <button
            type="button"
            disabled={atMaxZoom}
            onClick={onZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <div
            className="mx-1 h-4 w-px bg-[var(--color-border-subtle)]"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onFitToContent}
            title="Fit all objects in view"
            aria-label="Fit canvas to content"
            className="inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
          >
            <Maximize2 className="h-3 w-3" />
            <span className="hidden sm:inline">Fit</span>
          </button>
        </div>
      )}

      {/* Right: Subtle mode label */}
      <span className="hidden shrink-0 text-[11px] text-[var(--color-text-muted)] lg:inline">
        {mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
          ? 'Full Screen Pages'
          : isPagedNotebookMode(mode)
            ? pages?.find((p) => p.id === activePageId)?.format === 'fullscreen'
              ? 'Full Screen Page'
              : 'A4 Notebook'
            : 'Infinite Canvas'}
      </span>
    </footer>
  )
}
