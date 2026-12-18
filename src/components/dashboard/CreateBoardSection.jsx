import { BookOpen, FileText, Layers, Maximize2 } from 'lucide-react'
import { BOARD_MODES } from '../../utils/pageManager.js'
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

function FullScreenIllustration() {
  return (
    <div
      className="relative flex h-28 flex-col justify-between overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] p-2.5"
      aria-hidden="true"
    >
      <div className="flex flex-1 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-accent-primary)]/35 bg-[var(--color-surface-primary)] p-2">
        <div className="w-full space-y-1.5">
          <div className="h-1.5 w-14 rounded-full bg-[var(--color-accent-primary)]/45" />
          <div className="h-px w-full bg-[var(--color-border-default)]" />
          <div className="h-px w-5/6 bg-[var(--color-border-default)]" />
        </div>
      </div>
      <div className="mt-1.5 flex items-center gap-1">
        <span className="h-2.5 w-7 rounded-[2px] bg-[var(--color-accent-soft)] ring-1 ring-[var(--color-accent-primary)]/50" />
        <span className="h-2.5 w-7 rounded-[2px] bg-[var(--color-surface-primary)]" />
        <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--color-accent-primary)]/40" />
      </div>
    </div>
  )
}

function PdfIllustration() {
  return (
    <div
      className="relative flex h-28 items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-4"
      aria-hidden="true"
    >
      <div className="relative h-20 w-16 rounded-sm border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-2 shadow-[var(--shadow-sm)]">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="rounded-[2px] bg-red-500/15 px-1 py-0.5 text-[7px] font-bold tracking-wider text-red-400">
            PDF
          </span>
          <span className="h-1.5 w-4 rounded-full bg-[var(--color-accent-primary)]/40" />
        </div>
        <div className="space-y-1.5">
          <div className="h-1 w-full rounded bg-[var(--color-accent-primary)]/25" />
          <div className="h-px w-full bg-[var(--color-border-default)]" />
          <div className="h-px w-4/5 bg-[var(--color-border-default)]" />
          <div className="h-px w-full bg-[var(--color-border-default)]" />
        </div>
      </div>
    </div>
  )
}

/**
 * Create New Board section displaying Notebook, Full Screen Pages, Infinite Canvas, and PDF Workspace cards.
 */
export function CreateBoardSection({ onOpenBoard, onImportPdf, isImportingPdf = false }) {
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 lg:gap-5">
        <BoardTypeCard
          title="Notebook"
          badge="Multi-page A4"
          description="Create handwritten notes using multiple printable A4 pages."
          icon={BookOpen}
          illustration={<NotebookIllustration />}
          onSelect={() => onOpenBoard(BOARD_MODES.NOTEBOOK)}
        />

        <BoardTypeCard
          title="Full Screen Pages"
          badge="Full Workspace"
          description="Write across multiple full-screen digital pages without margins."
          icon={Maximize2}
          illustration={<FullScreenIllustration />}
          onSelect={() => onOpenBoard(BOARD_MODES.FULLSCREEN_NOTEBOOK)}
        />

        <BoardTypeCard
          title="Infinite Canvas"
          badge="Freeform Space"
          description="Draw freely and create large unbounded diagrams."
          icon={Layers}
          illustration={<CanvasIllustration />}
          onSelect={() => onOpenBoard(BOARD_MODES.CANVAS)}
        />

        <BoardTypeCard
          title="PDF Workspace"
          badge={isImportingPdf ? 'Importing...' : 'Reader & Editor'}
          description="Read, edit, highlight, write and annotate PDF documents."
          icon={FileText}
          illustration={<PdfIllustration />}
          onSelect={() => onImportPdf?.()}
        />
      </div>
    </section>
  )
}
