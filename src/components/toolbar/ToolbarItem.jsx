/**
 * Reusable toolbar button with Lucide icon, accessible tooltip, non-color-only
 * active indicator, submenu affordance, and clear hover/disabled/focus states.
 */
export function ToolbarItem({
  icon: Icon,
  label,
  shortcut = null,
  active = false,
  disabled = false,
  disabledReason = 'Unavailable in current mode',
  hasSubmenu = false,
  submenuOpen = false,
  onClick,
  compact = false,
}) {
  const tooltipText = disabled
    ? `${label} — ${disabledReason}`
    : shortcut
      ? `${label} (${shortcut})`
      : label

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={tooltipText}
      aria-label={tooltipText}
      aria-pressed={hasSubmenu ? undefined : active}
      aria-haspopup={hasSubmenu ? 'menu' : undefined}
      aria-expanded={hasSubmenu ? submenuOpen : undefined}
      className={[
        'group relative inline-flex shrink-0 items-center justify-center rounded-[var(--radius-md)] transition-colors duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-primary)]',
        compact ? 'h-9 w-9 md:h-10 md:w-10' : 'h-10 w-10',
        disabled
          ? 'cursor-not-allowed opacity-40 text-[var(--color-text-muted)]'
          : active || submenuOpen
            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] ring-1 ring-[var(--color-accent-primary)]/40'
            : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
      ].join(' ')}
    >
      {active && !disabled && (
        <span
          aria-hidden="true"
          className="hidden md:block absolute -left-2 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--color-accent-primary)]"
        />
      )}

      <Icon className="h-[19px] w-[19px]" strokeWidth={1.85} />

      {hasSubmenu && (
        <span
          aria-hidden="true"
          className={[
            'absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full transition-colors',
            submenuOpen || active
              ? 'bg-[var(--color-accent-primary)]'
              : 'bg-[var(--color-text-muted)] group-hover:bg-[var(--color-text-primary)]',
          ].join(' ')}
        />
      )}
    </button>
  )
}
