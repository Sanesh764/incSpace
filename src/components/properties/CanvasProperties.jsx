import {
  DARK_CANVAS_PRESETS,
  LIGHT_CANVAS_PRESETS,
  PAPER_PATTERNS,
} from '../../utils/canvasTheme.js'
import { isPagedNotebookMode } from '../../utils/pageManager.js'
import { ColorControl } from './ColorControl.jsx'

const ORIENTATIONS = [
  { id: 'portrait', label: 'Portrait' },
  { id: 'landscape', label: 'Landscape' },
]

/**
 * Canvas and page appearance settings (light & dark backgrounds, custom HEX, pattern, orientation).
 */
export function CanvasProperties({
  mode,
  pageFormat = 'a4',
  logicalWidth = null,
  logicalHeight = null,
  bgColor,
  onBgColorChange,
  paperStyle,
  onPaperStyleChange,
  orientation,
  onOrientationChange,
  snappingSettings,
  onSnappingSettingsChange,
  autoExpandEnabled = true,
  onToggleAutoExpand,
}) {
  const isPagedNotebook = isPagedNotebookMode(mode)

  return (
    <section className="space-y-4">
      <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
        {isPagedNotebook ? 'Page Settings' : 'Canvas Settings'}
      </h3>

      {/* Light & Dark Background Presets */}
      <div className="space-y-2.5">
        <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
          Background Color
        </span>

        <div>
          <span className="mb-1.5 block text-[11px] text-[var(--color-text-muted)]">
            Light Paper
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {LIGHT_CANVAS_PRESETS.map((swatch) => {
              const active = bgColor.toUpperCase() === swatch.value
              return (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() => onBgColorChange(swatch.value)}
                  title={`${swatch.name} (${swatch.value})`}
                  aria-label={swatch.name}
                  aria-pressed={active}
                  className={[
                    'h-6 w-6 rounded-[var(--radius-sm)] border transition-transform',
                    active
                      ? 'scale-110 border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/35'
                      : 'border-[var(--color-border-strong)] hover:scale-105',
                  ].join(' ')}
                  style={{ backgroundColor: swatch.value }}
                />
              )
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] text-[var(--color-text-muted)]">
              Dark Canvas
            </span>
            <button
              type="button"
              onClick={() => onBgColorChange('#151515')}
              className={[
                'rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                bgColor.toUpperCase() === '#151515'
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                  : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
              ].join(' ')}
            >
              Midnight Black
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {DARK_CANVAS_PRESETS.map((swatch) => {
              const active = bgColor.toUpperCase() === swatch.value
              return (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() => onBgColorChange(swatch.value)}
                  title={`${swatch.name} (${swatch.value})`}
                  aria-label={swatch.name}
                  aria-pressed={active}
                  className={[
                    'h-6 w-6 rounded-[var(--radius-sm)] border transition-transform',
                    active
                      ? 'scale-110 border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/35'
                      : 'border-[var(--color-border-strong)] hover:scale-105',
                  ].join(' ')}
                  style={{ backgroundColor: swatch.value }}
                />
              )
            })}
          </div>
        </div>

        <ColorControl
          label="Custom Background"
          color={bgColor}
          onChange={onBgColorChange}
          compact
        />
      </div>

      {/* Paper / background style */}
      <div>
        <span className="mb-2 block text-xs font-medium text-[var(--color-text-secondary)]">
          {isPagedNotebook ? 'Paper Pattern' : 'Canvas Pattern'}
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {PAPER_PATTERNS.map((style) => {
            const active = paperStyle === style.id
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onPaperStyleChange(style.id)}
                aria-pressed={active}
                className={[
                  'rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                    : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                ].join(' ')}
              >
                {style.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Orientation (A4 Notebook only) or Format badge (Full Screen) */}
      {isPagedNotebook && pageFormat === 'fullscreen' && (
        <div className="rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2.5 py-2 text-xs">
          <span className="block font-medium text-[var(--color-text-secondary)]">
            Page Format
          </span>
          <span className="mt-0.5 block text-[11px] text-[var(--color-text-muted)]">
            InkSpace Page · {logicalWidth || 1280} × {logicalHeight || 720}
          </span>
        </div>
      )}

      {isPagedNotebook && pageFormat !== 'fullscreen' && (
        <div>
          <span className="mb-2 block text-xs font-medium text-[var(--color-text-secondary)]">
            A4 Orientation
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {ORIENTATIONS.map((item) => {
              const active = orientation === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOrientationChange(item.id)}
                  aria-pressed={active}
                  className={[
                    'rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                      : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {!isPagedNotebook && mode === 'canvas' && onToggleAutoExpand && (
        <div className="space-y-1.5 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
          <label className="flex cursor-pointer items-center justify-between text-[var(--color-text-secondary)]">
            <div>
              <span className="block font-medium text-[var(--color-text-primary)]">
                Auto-Expand Workspace
              </span>
              <span className="block text-[11px] text-[var(--color-text-muted)]">
                Grow canvas area automatically near edges
              </span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(autoExpandEnabled)}
              onChange={(e) => onToggleAutoExpand(e.target.checked)}
              aria-label="Auto-Expand Workspace"
              className="h-3.5 w-3.5 shrink-0 accent-[var(--color-accent-primary)]"
            />
          </label>
        </div>
      )}

      {onSnappingSettingsChange && snappingSettings && (
        <div className="space-y-2 border-t border-[var(--color-border-subtle)] pt-3 text-xs">
          <span className="block font-medium text-[var(--color-text-secondary)]">
            Snapping &amp; Guides (Hold Alt to bypass)
          </span>
          <label className="flex cursor-pointer items-center justify-between text-[var(--color-text-secondary)]">
            <span>Snap to Grid</span>
            <input
              type="checkbox"
              checked={Boolean(snappingSettings.snapToGrid)}
              onChange={(e) =>
                onSnappingSettingsChange({ snapToGrid: e.target.checked })
              }
              className="h-3.5 w-3.5 accent-[var(--color-accent-primary)]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-[var(--color-text-secondary)]">
            <span>Smart Alignment Guides</span>
            <input
              type="checkbox"
              checked={Boolean(snappingSettings.smartGuides)}
              onChange={(e) =>
                onSnappingSettingsChange({ smartGuides: e.target.checked })
              }
              className="h-3.5 w-3.5 accent-[var(--color-accent-primary)]"
            />
          </label>
        </div>
      )}
    </section>
  )
}
