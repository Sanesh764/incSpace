import { Suspense, lazy, useEffect, useState } from 'react'
import { BrandMark, InkSpaceIcon } from './components/common/BrandMark.jsx'
import { Dashboard } from './components/dashboard/Dashboard.jsx'
import { EditorErrorBoundary } from './components/editor/EditorErrorBoundary.jsx'
import { boardService } from './services/boardService.js'
import { applyTheme, getInitialTheme } from './utils/theme.js'

const Editor = lazy(() =>
  import('./components/editor/Editor.jsx').then((mod) => ({
    default: mod.Editor,
  })),
)

function EditorLoadingShell({ boardName }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--color-bg-app)] text-[var(--color-text-primary)]"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] px-4">
        <BrandMark />
        <span className="truncate text-xs font-medium text-[var(--color-text-muted)]">
          {boardName || 'Loading board...'}
        </span>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-14 shrink-0 border-r border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] md:block" />
        <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[var(--color-bg-canvas)] p-6">
          <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] px-5 py-3.5 shadow-[var(--shadow-md)]">
            <InkSpaceIcon size={28} />
            <div className="flex flex-col">
              <span className="text-sm font-medium text-[var(--color-text-primary)]">
                Preparing workspace…
              </span>
              <span className="text-xs text-[var(--color-text-muted)]">
                Loading drawing engine
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme)
  const [activeBoardData, setActiveBoardData] = useState(null)
  const [editorRecoveryKey, setEditorRecoveryKey] = useState(0)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  if (activeBoardData) {
    const boardId = activeBoardData.board?.id
    return (
      <EditorErrorBoundary
        boardName={activeBoardData.board?.name}
        onBack={() => setActiveBoardData(null)}
        onRecover={() => setEditorRecoveryKey((k) => k + 1)}
        onReloadSaved={
          boardId
            ? async () => {
                try {
                  const fresh = await boardService.getBoard(boardId)
                  if (fresh) {
                    setActiveBoardData(fresh)
                    setEditorRecoveryKey((k) => k + 1)
                  }
                } catch {
                  setEditorRecoveryKey((k) => k + 1)
                }
              }
            : null
        }
      >
        <Suspense
          fallback={<EditorLoadingShell boardName={activeBoardData.board?.name} />}
        >
          <Editor
            key={`${activeBoardData.board.id}-${editorRecoveryKey}`}
            initialBoardData={activeBoardData}
            theme={theme}
            onThemeChange={setTheme}
            onBack={() => setActiveBoardData(null)}
          />
        </Suspense>
      </EditorErrorBoundary>
    )
  }

  return (
    <Dashboard
      theme={theme}
      onThemeChange={setTheme}
      onOpenBoardData={(data) => setActiveBoardData(data)}
    />
  )
}
