import { PenTool } from 'lucide-react'

/**
 * Displays the InkSpace logo mark and application name.
 */
export function BrandMark() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <span
        className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]"
        aria-hidden="true"
      >
        <PenTool className="h-4 w-4" strokeWidth={2} />
      </span>
      <span className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]">
        InkSpace
      </span>
    </div>
  )
}
