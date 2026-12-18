import { BookOpen, Layers } from 'lucide-react'
import { BoardTypeCard } from './BoardTypeCard.jsx'

function NotebookIllustration() {
  return (
    <div
      className="flex h-28 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-4"
      aria-hidden="true"
    >
      {/* Mini A4 page with subtle ruled lines */}
      <div className="relative h-20 w-16 rounded-sm border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-2.5 shadow-[var(--shadow-sm)]">
        <div className="mb-2 h-1.5 w-8 rounded-full bg-[var(--color-accent-primary)]/35" />
        <div className="space-y-1.5">
          <div className="h-px w-full bg-[var(--color-border-default)]" />
          <div className="h-px w-full bg-[var(--color-border-default)]" />
          <div className="h-px w-4/5 bg-[var(--color-border-default)]" />
          <div className="h-px w-full bg-[var(--color-border-default)]" />
          <div className="h-px w-3/5 bg-[var(--color-border-default)]" />
        </div>
        <span className="absolute right-1.5 bottom-1 text-[8px] font-medium text-[var(--color-text-muted)]">
          A4
        </span>
      </div>
    </div>
  )
}

function CanvasIllustration() {
  return (
    <div
      className="relative flex h-28 items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-4"
      style={{
        backgroundImage:
          'radial-gradient(var(--color-border-strong) 1px, transparent 1px)',
        backgroundSize: '12px 12px',
      }}
      aria-hidden="true"
    >
      {/* Mini spatial diagram nodes */}
      <div className="flex items-center gap-3">
        <div className="h-8 w-12 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-primary)] shadow-[var(--shadow-sm)]" />
        <div className="h-px w-5 bg-[var(--color-accent-primary)]/50" />
        <div className="h-10 w-10 rounded-full border border-[var(--color-accent-primary)]/40 bg-[var(--color-accent-soft)]" />
        <div className="h-px w-5 bg-[var(--color-accent-primary)]/50" />
        <div className="h-8 w-11 rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-primary)] shadow-[var(--shadow-sm)]" />
      </div>
    </div>
  )
}

/**
 * Create New Board section displaying Notebook and Infinite Canvas mode cards.
 */
export function CreateBoardSection({ onOpenBoard }) {
  return (
    <section aria-labelledby="create-board-heading">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="create-board-heading"
          className="text-sm font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase"
        >
          Create New Board
        </h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:gap-5">
        <BoardTypeCard
          title="Notebook"
          badge="Multi-page A4"
          description="Create handwritten notes using multiple A4 pages."
          icon={BookOpen}
          illustration={<NotebookIllustration />}
          onSelect={() => onOpenBoard('notebook')}
        />

        <BoardTypeCard
          title="Infinite Canvas"
          badge="Freeform Space"
          description="Draw freely and create large diagrams."
          icon={Layers}
          illustration={<CanvasIllustration />}
          onSelect={() => onOpenBoard('canvas')}
        />
      </div>
    </section>
  )
}
