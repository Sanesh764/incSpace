import { STICKY_NOTE_PRESETS } from '../../canvas/tools/annotationBuilder.js'
import { ColorControl } from './ColorControl.jsx'
import { TextFormatControls } from './TextProperties.jsx'

/**
 * Sticky Note properties panel with background presets, custom color, and text formatting.
 */
export function StickyNoteProperties({
  stickySettings,
  onStickySettingsChange,
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          Sticky Note
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
          Note
        </span>
      </div>

      {/* Note Background Presets */}
      <div>
        <span className="mb-2 block text-xs font-medium text-[var(--color-text-secondary)]">
          Note Color
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {STICKY_NOTE_PRESETS.map((preset) => {
            const active = stickySettings.backgroundColor === preset.value
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() =>
                  onStickySettingsChange({ backgroundColor: preset.value })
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
      </div>

      <ColorControl
        label="Custom Note Color"
        color={stickySettings.backgroundColor}
        onChange={(backgroundColor) =>
          onStickySettingsChange({ backgroundColor })
        }
        compact
      />

      <div className="h-px bg-[var(--color-border-subtle)]" />

      <TextFormatControls
        settings={stickySettings}
        onChange={onStickySettingsChange}
        compact
      />
    </section>
  )
}
