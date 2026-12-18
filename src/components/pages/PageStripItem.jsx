import { useState } from 'react'
import { Pencil } from 'lucide-react'

/**
 * Single page item in the horizontal notebook page strip with inline rename.
 */
export function PageStripItem({
  page,
  index,
  isActive,
  disabled,
  onSelect,
  onRename,
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [draftName, setDraftName] = useState(page.name)

  function startEditing(e) {
    e.stopPropagation()
    if (disabled) {
      return
    }
    setDraftName(page.name)
    setIsEditing(true)
  }

  function commitRename() {
    const trimmed = draftName.trim()
    if (trimmed && trimmed !== page.name) {
      onRename(page.id, trimmed)
    }
    setIsEditing(false)
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitRename()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setDraftName(page.name)
      setIsEditing(false)
    }
  }

  const isLandscape = page.orientation === 'landscape'

  return (
    <div
      className={[
        'group flex shrink-0 items-center gap-2 rounded-[var(--radius-sm)] border px-2 py-1 text-xs transition-colors',
        isActive
          ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
          : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
        disabled ? 'pointer-events-none opacity-60' : '',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={() => onSelect(page.id)}
        disabled={disabled}
        aria-current={isActive ? 'page' : undefined}
        className="flex items-center gap-2 text-left focus:outline-none"
      >
        {/* Clean paper-style thumbnail indicator */}
        <span
          className={[
            'inline-flex shrink-0 items-center justify-center rounded-[2px] border border-[var(--color-border-strong)] text-[9px] font-semibold text-neutral-500 shadow-xs',
            isLandscape ? 'h-4 w-5' : 'h-5 w-4',
          ].join(' ')}
          style={{ backgroundColor: page.backgroundColor }}
          aria-hidden="true"
        >
          {index + 1}
        </span>

        {isEditing ? (
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            autoFocus
            aria-label={`Rename ${page.name}`}
            className="w-24 rounded border border-[var(--color-accent-primary)] bg-[var(--color-surface-primary)] px-1 py-0.5 text-xs text-[var(--color-text-primary)] focus:outline-none"
          />
        ) : (
          <span
            onDoubleClick={startEditing}
            title={`${page.name} (double-click to rename)`}
            className="max-w-[7rem] truncate font-medium"
          >
            {page.name}
          </span>
        )}
      </button>

      {!isEditing && isActive && (
        <button
          type="button"
          onClick={startEditing}
          disabled={disabled}
          title="Rename page"
          aria-label={`Rename ${page.name}`}
          className="rounded p-0.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-primary)] hover:text-[var(--color-text-primary)]"
        >
          <Pencil className="h-3 w-3" />
        </button>
      )}
    </div>
  )
}
