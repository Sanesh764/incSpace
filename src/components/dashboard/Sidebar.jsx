import { useEffect, useState } from 'react'
import { Archive, Clock, FolderKanban, HardDrive, Star, X } from 'lucide-react'
import { getStorageEstimate } from '../../database/db.js'
import { BrandMark } from '../common/BrandMark.jsx'

const NAV_ITEMS = [
  { id: 'all', label: 'All Boards', icon: FolderKanban },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'favorites', label: 'Favorites', icon: Star },
]

/**
 * Left navigation sidebar with responsive mobile drawer support.
 */
export function Sidebar({
  activeSection,
  onSelectSection,
  onOpenBackup,
  isOpen,
  onClose,
}) {
  const [storageLabel, setStorageLabel] = useState('Stored in IndexedDB')

  useEffect(() => {
    let mounted = true
    getStorageEstimate().then((est) => {
      if (!mounted || !est) return
      const usedMb = (est.usage / (1024 * 1024)).toFixed(1)
      setStorageLabel(`IndexedDB · ${usedMb} MB used`)
    })
    return () => {
      mounted = false
    }
  }, [])

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace navigation"
        className={[
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[var(--color-border-subtle)] bg-[var(--color-bg-sidebar)] transition-transform duration-200 ease-out lg:static lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        {/* Brand header */}
        <div className="flex h-16 items-center justify-between border-b border-[var(--color-border-subtle)] px-5">
          <BrandMark />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1 px-3 py-4">
          <p className="px-3 pb-2 text-[11px] font-medium tracking-wider text-[var(--color-text-muted)] uppercase">
            Workspace
          </p>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSection(id)
                  onClose()
                }}
                aria-current={isActive ? 'page' : undefined}
                className={[
                  'flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                ].join(' ')}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        {/* Local workspace indicator & Backup */}
        <div className="space-y-2.5 border-t border-[var(--color-border-subtle)] p-4">
          {onOpenBackup && (
            <button
              type="button"
              onClick={() => {
                onOpenBackup()
                onClose()
              }}
              className="flex w-full items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3 py-2 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
            >
              <Archive className="h-3.5 w-3.5 text-[var(--color-accent-primary)]" />
              <span>Backup &amp; Restore</span>
            </button>
          )}
          <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-secondary)] px-3 py-2.5">
            <HardDrive
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-text-muted)]"
              strokeWidth={1.8}
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--color-text-primary)]">
                Local Workspace
              </p>
              <p className="text-[11px] leading-snug text-[var(--color-text-muted)]">
                {storageLabel}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
