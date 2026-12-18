import { BrandMark } from './BrandMark.jsx'

/**
 * Root responsive layout shell for the InkSpace application.
 */
export function AppShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg-app)] text-[var(--color-text-primary)]">
      <header className="sticky top-0 z-10 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandMark />
          <span className="text-xs font-medium text-[var(--color-text-muted)]">
            Local-first Workspace
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
    </div>
  )
}
