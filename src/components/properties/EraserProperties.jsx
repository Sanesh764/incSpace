import {
  MAX_ERASER_WIDTH,
  MIN_ERASER_WIDTH,
} from '../../canvas/tools/eraserAdapter.js'

/**
 * Eraser settings panel with adjustable thickness slider.
 */
export function EraserProperties({ eraserWidth, onEraserWidthChange }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          Eraser Settings
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
          Eraser
        </span>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <label
            htmlFor="eraser-thickness"
            className="font-medium text-[var(--color-text-secondary)]"
          >
            Eraser Size
          </label>
          <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
            {eraserWidth} px
          </span>
        </div>
        <input
          id="eraser-thickness"
          type="range"
          min={MIN_ERASER_WIDTH}
          max={MAX_ERASER_WIDTH}
          value={eraserWidth}
          onChange={(e) => onEraserWidthChange(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
        />
        <div className="mt-1 flex justify-between text-[10px] text-[var(--color-text-muted)]">
          <span>{MIN_ERASER_WIDTH} px</span>
          <span>{MAX_ERASER_WIDTH} px</span>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
        Drag across strokes to erase only the touched portions.
      </p>
    </section>
  )
}
