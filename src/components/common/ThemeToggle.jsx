import { Moon, Sun } from 'lucide-react'

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'warm', label: 'Warm', icon: null },
  { id: 'dark', label: 'Dark', icon: Moon },
]

/**
 * Compact segmented control for switching between Light, Warm, and Dark app themes.
 */
export function ThemeToggle({ theme, onThemeChange, compact = false }) {
  return (
    <div
      role="group"
      aria-label="Application theme"
      className="inline-flex shrink-0 items-center rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-0.5"
    >
      {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
        const active = theme === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => onThemeChange(id)}
            aria-pressed={active}
            title={`${label} theme`}
            className={[
              'inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium transition-colors',
              active
                ? 'bg-[var(--color-surface-primary)] text-[var(--color-text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]',
            ].join(' ')}
          >
            {Icon ? (
              <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
            ) : (
              <span
                className="h-2.5 w-2.5 rounded-full border border-[var(--color-border-strong)] bg-[#e8dcc8]"
                aria-hidden="true"
              />
            )}
            {!compact && <span className="hidden md:inline">{label}</span>}
          </button>
        )
      })}
    </div>
  )
}
