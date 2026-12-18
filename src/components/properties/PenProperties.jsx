import {
  DRAWING_TOOL_DEFAULTS,
  HIGHLIGHTER_PRESETS,
} from '../../canvas/tools/brushPresets.js'
import { ColorControl } from './ColorControl.jsx'

/**
 * Functional stroke properties panel for Pen, Pencil, and Highlighter.
 */
export function PenProperties({
  activeTool,
  color,
  thickness,
  opacity,
  recentColors,
  onColorChange,
  onThicknessChange,
  onOpacityChange,
}) {
  const toolConfig = activeTool ? DRAWING_TOOL_DEFAULTS[activeTool] : null
  const isDisabled = !toolConfig

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          {toolConfig ? `${toolConfig.label} Settings` : 'Stroke Settings'}
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
          {toolConfig ? toolConfig.label : 'Off'}
        </span>
      </div>

      {isDisabled ? (
        <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3 py-4 text-center text-xs text-[var(--color-text-muted)]">
          Select a drawing or shape tool to customize properties.
        </p>
      ) : (
        <>
          {activeTool === 'highlighter' && (
            <div>
              <span className="mb-2 block text-xs font-medium text-[var(--color-text-secondary)]">
                Highlighter Presets
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {HIGHLIGHTER_PRESETS.map((preset) => {
                  const active = color === preset.value
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => onColorChange(preset.value)}
                      title={preset.name}
                      aria-label={`Highlighter ${preset.name}`}
                      aria-pressed={active}
                      className={[
                        'h-6 w-6 rounded-full border transition-transform',
                        active
                          ? 'scale-110 border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/35'
                          : 'border-[var(--color-border-strong)] hover:scale-105',
                      ].join(' ')}
                      style={{ backgroundColor: preset.value }}
                    />
                  )
                })}
              </div>
            </div>
          )}

          <ColorControl
            label="Color"
            color={color}
            recentColors={recentColors}
            onChange={onColorChange}
          />

          {/* Thickness slider (1px - 40px) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label
                htmlFor="pen-thickness"
                className="font-medium text-[var(--color-text-secondary)]"
              >
                Thickness
              </label>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                {thickness} px
              </span>
            </div>
            <input
              id="pen-thickness"
              type="range"
              min="1"
              max="40"
              value={thickness}
              onChange={(e) => onThicknessChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
            />
          </div>

          {/* Opacity slider (10% - 100%) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label
                htmlFor="pen-opacity"
                className="font-medium text-[var(--color-text-secondary)]"
              >
                Opacity
              </label>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                {opacity}%
              </span>
            </div>
            <input
              id="pen-opacity"
              type="range"
              min="10"
              max="100"
              step="5"
              value={opacity}
              onChange={(e) => onOpacityChange(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
            />
          </div>
        </>
      )}
    </section>
  )
}
