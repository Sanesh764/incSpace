import { useMemo, useState } from 'react'
import { Link2, Search, Sparkles, Star, X } from 'lucide-react'
import {
  getShapeItemById,
  SHAPE_CATEGORIES,
  searchShapeLibrary,
} from '../../canvas/tools/shapeLibraryCatalog.js'

/**
 * Compact, searchable Shape Library panel with categories, aliases, favorites,
 * recent shapes, Smart Shape Assist toggle, and Smart Connector trigger.
 */
export function ShapeLibraryPanel({
  shapeAssistEnabled,
  onToggleShapeAssist,
  favoriteShapeIds = [],
  recentShapeIds = [],
  onToggleFavorite,
  onInsertShape,
  onActivateSmartConnect,
  onClose,
}) {
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('all')

  const results = useMemo(
    () => searchShapeLibrary(query, categoryId),
    [query, categoryId],
  )
  const favoriteItems = useMemo(
    () => favoriteShapeIds.map(getShapeItemById).filter(Boolean),
    [favoriteShapeIds],
  )
  const recentItems = useMemo(
    () => recentShapeIds.map(getShapeItemById).filter(Boolean),
    [recentShapeIds],
  )
  const favSet = useMemo(() => new Set(favoriteShapeIds), [favoriteShapeIds])

  return (
    <div
      role="dialog"
      aria-label="Shape Library"
      className="fixed top-16 left-4 z-40 flex max-h-[80vh] w-80 flex-col rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)]/95 shadow-[var(--shadow-md)] backdrop-blur-md sm:left-16 sm:w-96"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold tracking-wider text-[var(--color-text-primary)] uppercase">
            Shape Library
          </h2>
          <span className="rounded-full bg-[var(--color-surface-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--color-text-muted)]">
            {results.length}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleShapeAssist(!shapeAssistEnabled)}
            title="Draw-and-hold auto-converts rough strokes into clean shapes"
            aria-pressed={shapeAssistEnabled}
            className={[
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
              shapeAssistEnabled
                ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)]',
            ].join(' ')}
          >
            <Sparkles className="h-3 w-3" />
            <span>Assist: {shapeAssistEnabled ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shape library"
            className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Search + Connect Shapes */}
      <div className="space-y-2 border-b border-[var(--color-border-subtle)] p-3">
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shapes (db, redis, fifo, pk, uml...)"
              aria-label="Search shapes"
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] py-1.5 pr-2 pl-8 text-xs text-[var(--color-text-primary)] outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onActivateSmartConnect?.()
              onClose?.()
            }}
            title="Click two shapes on canvas to attach a Smart Connector"
            className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]"
          >
            <Link2 className="h-3.5 w-3.5 text-[var(--color-accent-primary)]" />
            <span>Connect</span>
          </button>
        </div>

        {/* Categories */}
        <div className="flex flex-wrap gap-1">
          {SHAPE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryId(cat.id)}
              className={[
                'rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
                categoryId === cat.id
                  ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                  : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
              ].join(' ')}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        {!query && favoriteItems.length > 0 && (
          <div>
            <span className="mb-1.5 block text-[10px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
              Favorites
            </span>
            <div className="flex flex-wrap gap-1.5">
              {favoriteItems.map((item) => (
                <button
                  key={`fav-${item.id}`}
                  type="button"
                  onClick={() => onInsertShape(item.id)}
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1 text-[11px] font-medium text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)]"
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {!query && recentItems.length > 0 && (
          <div>
            <span className="mb-1.5 block text-[10px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
              Recently Used
            </span>
            <div className="flex flex-wrap gap-1.5">
              {recentItems.map((item) => (
                <button
                  key={`rec-${item.id}`}
                  type="button"
                  onClick={() => onInsertShape(item.id)}
                  className="rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-2 py-1 text-[11px] text-[var(--color-text-secondary)] hover:border-[var(--color-accent-primary)] hover:text-[var(--color-text-primary)]"
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {results.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">
            No matching shapes found.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {results.map((item) => {
              const isFav = favSet.has(item.id)
              return (
                <div
                  key={item.id}
                  className="group flex items-center justify-between gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1.5 hover:border-[var(--color-accent-primary)]"
                >
                  <button
                    type="button"
                    onClick={() => onInsertShape(item.id)}
                    title={`${item.name} (${item.category})`}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[11px] font-medium text-[var(--color-text-primary)]">
                      {item.name}
                    </p>
                    <p className="truncate text-[10px] capitalize text-[var(--color-text-muted)]">
                      {item.category}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite?.(item.id)}
                    aria-label={isFav ? `Remove ${item.name} from favorites` : `Favorite ${item.name}`}
                    className="shrink-0 rounded p-0.5 text-[var(--color-text-muted)] hover:text-amber-400"
                  >
                    <Star
                      className={[
                        'h-3 w-3',
                        isFav ? 'fill-amber-400 text-amber-400' : '',
                      ].join(' ')}
                    />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
