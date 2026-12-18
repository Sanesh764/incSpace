import { BLOCK_COLOR_PRESETS } from '../../canvas/tools/annotationBuilder.js'
import { ColorControl } from './ColorControl.jsx'

/**
 * Colored Block properties panel for fill color, opacity, border color, and border thickness.
 */
export function BlockProperties({ blockSettings, onBlockSettingsChange }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          Colored Block
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
          Block
        </span>
      </div>

      {/* Fill toggle */}
      <div className="flex items-center justify-between">
        <label
          htmlFor="block-fill-toggle"
          className="text-xs font-medium text-[var(--color-text-secondary)]"
        >
          Fill Color
        </label>
        <input
          id="block-fill-toggle"
          type="checkbox"
          checked={blockSettings.fillEnabled}
          onChange={(e) =>
            onBlockSettingsChange({ fillEnabled: e.target.checked })
          }
          className="h-4 w-4 cursor-pointer accent-[var(--color-accent-primary)]"
        />
      </div>

      {blockSettings.fillEnabled && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {BLOCK_COLOR_PRESETS.map((preset) => {
              const active = blockSettings.fillColor === preset.value
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() =>
                    onBlockSettingsChange({ fillColor: preset.value })
                  }
                  title={preset.name}
                  aria-label={preset.name}
                  aria-pressed={active}
                  className={[
                    'h-6 w-6 rounded-[var(--radius-sm)] border transition-transform',
                    active
                      ? 'scale-110 border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/35'
                      : 'border-[var(--color-border-strong)] hover:scale-105',
                  ].join(' ')}
                  style={{ backgroundColor: preset.value }}
                />
              )
            })}
          </div>

          <ColorControl
            label="Custom Fill"
            color={blockSettings.fillColor}
            onChange={(fillColor) => onBlockSettingsChange({ fillColor })}
            compact
          />

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label
                htmlFor="block-fill-opacity"
                className="font-medium text-[var(--color-text-secondary)]"
              >
                Fill Opacity
              </label>
              <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                {blockSettings.fillOpacity}%
              </span>
            </div>
            <input
              id="block-fill-opacity"
              type="range"
              min="10"
              max="100"
              step="5"
              value={blockSettings.fillOpacity}
              onChange={(e) =>
                onBlockSettingsChange({ fillOpacity: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
            />
          </div>
        </>
      )}

      {/* Border settings */}
      <div className="space-y-3 border-t border-[var(--color-border-subtle)] pt-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label
              htmlFor="block-border-width"
              className="font-medium text-[var(--color-text-secondary)]"
            >
              Border Width
            </label>
            <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
              {blockSettings.borderWidth === 0
                ? 'None'
                : `${blockSettings.borderWidth} px`}
            </span>
          </div>
          <input
            id="block-border-width"
            type="range"
            min="0"
            max="20"
            value={blockSettings.borderWidth}
            onChange={(e) =>
              onBlockSettingsChange({ borderWidth: Number(e.target.value) })
            }
            className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
          />
        </div>

        {blockSettings.borderWidth > 0 && (
          <ColorControl
            label="Border Color"
            color={blockSettings.borderColor}
            onChange={(borderColor) => onBlockSettingsChange({ borderColor })}
            compact
          />
        )}
      </div>
    </section>
  )
}
