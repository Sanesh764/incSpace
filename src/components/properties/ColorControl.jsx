import { useState } from 'react'
import { PRESET_COLORS } from '../../canvas/tools/brushPresets.js'
import { normalizeHex } from '../../utils/color.js'

/**
 * Reusable color picker with native input, validated HEX field, 16 presets, and recent colors.
 */
export function ColorControl({
  label = 'Color',
  color,
  onChange,
  recentColors = [],
  compact = false,
}) {
  const [draftHex, setDraftHex] = useState(null)

  const hexInput = draftHex ?? color
  const hexError =
    draftHex !== null && draftHex.trim().length > 0 && !normalizeHex(draftHex)

  function handleHexChange(e) {
    const raw = e.target.value
    setDraftHex(raw)

    const normalized = normalizeHex(raw)
    if (normalized) {
      onChange(normalized)
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--color-text-secondary)]">
          {label}
        </span>
        <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
          {color}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <label
          title={`Pick ${label.toLowerCase()}`}
          className="relative inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] shadow-[var(--shadow-sm)]"
          style={{ backgroundColor: color }}
        >
          <input
            type="color"
            value={color}
            onChange={(e) => {
              const normalized = normalizeHex(e.target.value)
              if (normalized) {
                onChange(normalized)
              }
            }}
            aria-label={`${label} picker`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>

        <input
          type="text"
          value={hexInput}
          onChange={handleHexChange}
          onBlur={() => setDraftHex(null)}
          maxLength={7}
          aria-label={`${label} HEX`}
          placeholder="#171717"
          className={[
            'h-8 w-full rounded-[var(--radius-sm)] border bg-[var(--color-surface-secondary)] px-2.5 font-mono text-xs text-[var(--color-text-primary)] focus:bg-[var(--color-surface-primary)] focus:outline-none',
            hexError
              ? 'border-red-500/70 focus:border-red-500'
              : 'border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)]',
          ].join(' ')}
        />
      </div>
      {hexError && (
        <p className="text-[11px] text-red-600">
          Enter a valid 3- or 6-digit HEX color.
        </p>
      )}

      {!compact && (
        <>
          <div className="grid grid-cols-8 gap-1.5 pt-0.5">
            {PRESET_COLORS.map((swatch) => {
              const active = color === swatch
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => onChange(swatch)}
                  title={swatch}
                  aria-label={`${label} ${swatch}`}
                  aria-pressed={active}
                  className={[
                    'h-6 w-6 rounded-full border transition-transform',
                    active
                      ? 'scale-110 border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/35'
                      : 'border-[var(--color-border-strong)] hover:scale-105',
                  ].join(' ')}
                  style={{ backgroundColor: swatch }}
                />
              )
            })}
          </div>

          {recentColors.length > 0 && (
            <div className="pt-1">
              <span className="mb-1.5 block text-[11px] font-medium text-[var(--color-text-muted)]">
                Recently Used
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {recentColors.map((swatch) => {
                  const active = color === swatch
                  return (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => onChange(swatch)}
                      title={swatch}
                      aria-label={`Recent color ${swatch}`}
                      aria-pressed={active}
                      className={[
                        'h-5 w-5 rounded-full border transition-transform',
                        active
                          ? 'scale-110 border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/35'
                          : 'border-[var(--color-border-strong)] hover:scale-105',
                      ].join(' ')}
                      style={{ backgroundColor: swatch }}
                    />
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
