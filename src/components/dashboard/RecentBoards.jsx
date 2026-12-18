import { Search, Star } from 'lucide-react'
import { BoardCard } from './BoardCard.jsx'
import { EmptyState } from './EmptyState.jsx'

const SECTION_HEADINGS = {
  all: 'All Boards',
  recent: 'Recent Boards',
  favorites: 'Favorite Boards',
}

/**
 * Displays saved boards from IndexedDB, loading skeleton, or honest empty/filter states.
 */
export function RecentBoards({
  boards,
  isLoading,
  activeSection,
  searchQuery,
  onClearSearch,
  onOpenBoard,
  onRenameBoard,
  onDuplicateBoard,
  onRequestDeleteBoard,
  onToggleFavorite,
}) {
  const heading = SECTION_HEADINGS[activeSection] ?? 'Recent Boards'
  const trimmedQuery = searchQuery.trim().toLowerCase()

  const filteredBoards = boards.filter((board) => {
    if (activeSection === 'favorites' && !board.isFavorite) {
      return false
    }
    if (trimmedQuery && !board.name.toLowerCase().includes(trimmedQuery)) {
      return false
    }
    return true
  })

  return (
    <section aria-labelledby="recent-boards-heading">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2
          id="recent-boards-heading"
          className="text-sm font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase"
        >
          {heading}
        </h2>
      </div>

      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading saved boards"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)]"
            />
          ))}
        </div>
      ) : boards.length === 0 && !trimmedQuery ? (
        <EmptyState />
      ) : filteredBoards.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-6 py-12 text-center">
          <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)]">
            {trimmedQuery ? (
              <Search className="h-4 w-4" strokeWidth={1.8} />
            ) : (
              <Star className="h-4 w-4" strokeWidth={1.8} />
            )}
          </span>
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
            {trimmedQuery
              ? `No boards matching "${searchQuery.trim()}"`
              : 'No favorite boards yet'}
          </h3>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            {trimmedQuery
              ? 'Try a different search term or clear the search.'
              : 'Star any board to pin it to Favorites.'}
          </p>
          {trimmedQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
            >
              Clear search
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBoards.map((board) => (
            <BoardCard
              key={board.id}
              board={board}
              onOpen={onOpenBoard}
              onRename={onRenameBoard}
              onDuplicate={onDuplicateBoard}
              onRequestDelete={onRequestDeleteBoard}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </section>
  )
}
