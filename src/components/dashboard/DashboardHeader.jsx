import { Menu, Search, User, X } from 'lucide-react'
import { ThemeToggle } from '../common/ThemeToggle.jsx'

/**
 * Top dashboard header with section title, search bar, theme switcher, and guest indicator.
 */
export function DashboardHeader({
  sectionTitle,
  searchQuery,
  onSearchChange,
  theme,
  onThemeChange,
  onOpenSidebar,
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)]/90 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: mobile menu trigger + section title */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <h1 className="truncate text-base font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-lg">
            {sectionTitle}
          </h1>
        </div>

        {/* Center/Right: search input */}
        <div className="flex flex-1 items-center justify-end gap-2.5 sm:gap-3">
          <div className="relative w-full max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
              strokeWidth={1.8}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search boards..."
              aria-label="Search boards"
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] pr-8 pl-9 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent-primary)] focus:bg-[var(--color-surface-primary)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ThemeToggle theme={theme} onThemeChange={onThemeChange} />

          {/* Guest Workspace indicator */}
          <div className="hidden items-center gap-2 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] md:inline-flex">
            <User className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
            <span>Guest Workspace</span>
          </div>
        </div>
      </div>
    </header>
  )
}
