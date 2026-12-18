import { ArrowRight } from 'lucide-react'

/**
 * Actionable card representing a board mode (Notebook or Infinite Canvas).
 */
export function BoardTypeCard({
  title,
  description,
  badge,
  icon: Icon,
  illustration,
  onSelect,
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative flex w-full flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-5 text-left shadow-[var(--shadow-sm)] transition-all duration-150 hover:border-[var(--color-accent-primary)]/60 hover:shadow-[var(--shadow-md)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-primary)] sm:p-6"
    >
      {/* Top row: icon + badge + open indicator */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] transition-colors group-hover:border-[var(--color-accent-primary)]/30 group-hover:bg-[var(--color-accent-soft)] group-hover:text-[var(--color-accent-text)]">
            <Icon className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <div>
            <span className="inline-block text-[11px] font-medium tracking-wide text-[var(--color-text-muted)] uppercase">
              {badge}
            </span>
            <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
              {title}
            </h3>
          </div>
        </div>

        <span
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-text-muted)] transition-all group-hover:translate-x-0.5 group-hover:bg-[var(--color-accent-soft)] group-hover:text-[var(--color-accent-text)]"
          aria-hidden="true"
        >
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </span>
      </div>

      {/* Subtle visual preview */}
      <div className="my-5">{illustration}</div>

      {/* Description */}
      <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
        {description}
      </p>
    </button>
  )
}
