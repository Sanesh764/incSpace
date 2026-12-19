import { useEffect, useRef, useState } from 'react'
import { Maximize2, Pencil } from 'lucide-react'
import { PAGE_FORMATS, getPageFormat } from '../../utils/pageManager.js'

/**
 * Single page tab in the horizontal notebook page strip with format badge and inline rename.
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
  const itemRef = useRef(null)

  useEffect(() => {
    if (isActive && itemRef.current?.scrollIntoView) {
      itemRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'nearest',
        block: 'nearest',
      })
    }
  }, [isActive])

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

  const format = getPageFormat(page)
  const isFullScreen = format === PAGE_FORMATS.FULLSCREEN
  const isLandscape = !isFullScreen && page.orientation === 'landscape'
  const formatLabel = isFullScreen
    ? 'InkSpace Page'
    : isLandscape
      ? 'A4 Landscape'
      : 'A4 Portrait'

  return (
    <div
      ref={itemRef}
      role="listitem"
      className={[
        'group flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-1 text-xs transition-colors',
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
        title={`${page.name} · ${formatLabel}`}
        className="flex items-center gap-1.5 text-left focus:outline-none"
      >
        <span
          className={[
            'inline-flex shrink-0 items-center justify-center rounded-[2px] border border-[var(--color-border-strong)] text-[9px] font-semibold',
            isFullScreen
              ? 'h-4 w-5'
              : isLandscape
                ? 'h-4 w-5'
                : 'h-5 w-4',
          ].join(' ')}
          style={{ backgroundColor: page.backgroundColor }}
          aria-hidden="true"
        >
          {isFullScreen ? (
            <Maximize2 className="h-2.5 w-2.5 text-[var(--color-text-secondary)]" />
          ) : (
            <span className="text-[var(--color-text-muted)]">{index + 1}</span>
          )}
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
            title={`${page.name} · ${formatLabel} (double-click to rename)`}
            className="max-w-[7rem] truncate font-medium"
          >
            {page.name}
          </span>
        )}

        {isFullScreen && !isEditing && (
          <span className="rounded bg-[var(--color-surface-primary)]/80 px-1 py-0.2 text-[9px] font-semibold tracking-wide text-[var(--color-text-muted)] uppercase">
            FS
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
