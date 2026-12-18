import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Underline,
} from 'lucide-react'
import { FONT_FAMILIES } from '../../canvas/tools/annotationBuilder.js'
import { ColorControl } from './ColorControl.jsx'

const ALIGN_OPTIONS = [
  { id: 'left', label: 'Align left', icon: AlignLeft },
  { id: 'center', label: 'Align center', icon: AlignCenter },
  { id: 'right', label: 'Align right', icon: AlignRight },
]

/**
 * Reusable text formatting controls used by Text tool, Sticky Note tool, and Selection.
 */
export function TextFormatControls({ settings, onChange, compact = false }) {
  const isBold = settings.fontWeight === 'bold'
  const isItalic = settings.fontStyle === 'italic'

  return (
    <div className="space-y-3.5">
      {/* Font family & size */}
      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-2">
          <label
            htmlFor="text-font-family"
            className="mb-1 block text-xs font-medium text-[var(--color-text-secondary)]"
          >
            Font
          </label>
          <select
            id="text-font-family"
            value={settings.fontFamily}
            onChange={(e) => onChange({ fontFamily: e.target.value })}
            className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent-primary)] focus:outline-none"
          >
            {FONT_FAMILIES.map((font) => (
              <option key={font} value={font}>
                {font}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="text-font-size"
            className="mb-1 block text-xs font-medium text-[var(--color-text-secondary)]"
          >
            Size
          </label>
          <input
            id="text-font-size"
            type="number"
            min="10"
            max="96"
            value={settings.fontSize}
            onChange={(e) =>
              onChange({
                fontSize: Math.min(96, Math.max(10, Number(e.target.value) || 16)),
              })
            }
            className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 font-mono text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent-primary)] focus:outline-none"
          />
        </div>
      </div>

      {/* Style & Alignment toggles */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              onChange({ fontWeight: isBold ? 'normal' : 'bold' })
            }
            aria-pressed={isBold}
            title="Bold"
            aria-label="Bold"
            className={[
              'inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border transition-colors',
              isBold
                ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              onChange({ fontStyle: isItalic ? 'normal' : 'italic' })
            }
            aria-pressed={isItalic}
            title="Italic"
            aria-label="Italic"
            className={[
              'inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border transition-colors',
              isItalic
                ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onChange({ underline: !settings.underline })}
            aria-pressed={settings.underline}
            title="Underline"
            aria-label="Underline"
            className={[
              'inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border transition-colors',
              settings.underline
                ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
            ].join(' ')}
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          {ALIGN_OPTIONS.map(({ id, label, icon: Icon }) => {
            const active = settings.textAlign === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ textAlign: id })}
                aria-pressed={active}
                title={label}
                aria-label={label}
                className={[
                  'inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border transition-colors',
                  active
                    ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                    : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                ].join(' ')}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            )
          })}
        </div>
      </div>

      {/* Text color */}
      <ColorControl
        label="Text Color"
        color={settings.textColor}
        onChange={(textColor) => onChange({ textColor })}
        compact={compact}
      />
    </div>
  )
}

/**
 * Text tool settings section.
 */
export function TextProperties({ textSettings, onTextSettingsChange }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          Text Settings
        </h3>
        <span className="rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
          Text
        </span>
      </div>

      <TextFormatControls
        settings={textSettings}
        onChange={onTextSettingsChange}
      />
    </section>
  )
}
