/**
 * Reusable toolbar button with Lucide icon, tooltip, and active/disabled states.
 */
export function ToolbarItem({
  icon: Icon,
  label,
  active = false,
  disabled = false,
  onClick,
  compact = false,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? `${label} (coming soon)` : label}
      aria-label={label}
      aria-pressed={active}
      className={[
        'group relative inline-flex items-center justify-center rounded-[var(--radius-md)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-primary)]',
        compact ? 'h-9 w-9 shrink-0' : 'h-9 w-9 lg:h-9 lg:w-9',
        disabled
          ? 'cursor-not-allowed opacity-40 text-[var(--color-text-muted)]'
          : active
            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] ring-1 ring-[var(--color-accent-primary)]/30'
            : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
      ].join(' ')}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
    </button>
  )
}
