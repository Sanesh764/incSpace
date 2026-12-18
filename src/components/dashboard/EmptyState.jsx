import { FileText, Layers, PenTool } from 'lucide-react'

/**
 * Friendly empty state displayed when no boards exist yet.
 */
export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-6 py-12 text-center sm:py-16">
      {/* Lucide icon composition */}
      <div
        className="mb-5 flex items-center justify-center gap-2"
        aria-hidden="true"
      >
        <span className="inline-flex h-10 w-10 -rotate-6 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] shadow-[var(--shadow-sm)]">
          <FileText className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-accent-primary)]/25 bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] shadow-[var(--shadow-sm)]">
          <PenTool className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <span className="inline-flex h-10 w-10 rotate-6 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] shadow-[var(--shadow-sm)]">
          <Layers className="h-4 w-4" strokeWidth={1.8} />
        </span>
      </div>

      <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
        Your workspace is ready.
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--color-text-secondary)]">
        Create your first notebook or start drawing on an infinite canvas.
      </p>
    </div>
  )
}
