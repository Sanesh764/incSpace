import { useEffect, useRef, useState } from 'react'
import { GitBranch, GitFork, List } from 'lucide-react'
import { DRAWING_TOOLS } from './drawingTools.js'
import { ToolbarItem } from './ToolbarItem.jsx'

const DSA_SUB_TOOLS = [
  { id: 'dsa-graph', label: 'Graph Builder', icon: GitFork },
  { id: 'dsa-tree', label: 'Binary Tree Builder', icon: GitBranch },
  { id: 'dsa-list', label: 'Linked List Builder', icon: List },
]

/**
 * Vertical drawing toolbar on desktop/tablet; compact horizontal bar on mobile.
 */
export function DrawingToolbar({
  activeTool,
  onSelectTool,
  onInsertImage,
  onOpenCodeBlock,
  onToggleShapeLibrary,
  isShapeLibraryOpen = false,
  mode = 'notebook',
}) {
  const [isDsaMenuOpen, setIsDsaMenuOpen] = useState(false)
  const dsaMenuRef = useRef(null)

  useEffect(() => {
    if (!isDsaMenuOpen) {
      return undefined
    }
    const handleOutside = (event) => {
      if (dsaMenuRef.current && !dsaMenuRef.current.contains(event.target)) {
        setIsDsaMenuOpen(false)
      }
    }
    window.addEventListener('mousedown', handleOutside)
    return () => window.removeEventListener('mousedown', handleOutside)
  }, [isDsaMenuOpen])

  return (
    <aside
      aria-label="Drawing tools"
      className="relative flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] px-2 py-1.5 md:w-14 md:flex-col md:overflow-x-visible md:overflow-y-visible md:border-r md:border-b-0 md:px-0 md:py-3"
    >
      {DRAWING_TOOLS.map((tool, index) => {
        const prevGroup = index > 0 ? DRAWING_TOOLS[index - 1].group : tool.group
        const showDivider = index > 0 && tool.group !== prevGroup
        const isDsaActive =
          tool.id === 'dsa-diagrams' &&
          typeof activeTool === 'string' &&
          activeTool.startsWith('dsa-')
        const isActive =
          activeTool === tool.id ||
          isDsaActive ||
          (tool.id === 'shapes-library' && isShapeLibraryOpen)
        const isDisabled = !tool.enabled || (tool.id === 'pan' && mode !== 'canvas')

        if (tool.id === 'dsa-diagrams') {
          return (
            <div
              key={tool.id}
              ref={dsaMenuRef}
              className="relative flex shrink-0 items-center md:flex-col"
            >
              {showDivider && (
                <div
                  className="mx-1 h-5 w-px bg-[var(--color-border-subtle)] md:mx-0 md:my-1.5 md:h-px md:w-6"
                  aria-hidden="true"
                />
              )}
              <ToolbarItem
                icon={tool.icon}
                label={tool.label}
                active={isActive}
                disabled={isDisabled}
                onClick={() => setIsDsaMenuOpen((prev) => !prev)}
                compact
              />
              {isDsaMenuOpen && (
                <div
                  role="menu"
                  aria-label="DSA Diagram tools"
                  className="fixed top-28 left-4 z-50 w-48 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-1.5 shadow-[var(--shadow-md)] md:absolute md:top-0 md:left-full md:ml-2"
                >
                  <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
                    DSA Diagrams
                  </div>
                  {DSA_SUB_TOOLS.map((sub) => {
                    const SubIcon = sub.icon
                    const subActive = activeTool === sub.id
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsDsaMenuOpen(false)
                          onSelectTool(subActive ? null : sub.id)
                        }}
                        className={[
                          'flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                          subActive
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                            : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                        ].join(' ')}
                      >
                        <SubIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{sub.label}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        }

        return (
          <div
            key={tool.id}
            className="flex shrink-0 items-center md:flex-col"
          >
            {showDivider && (
              <div
                className="mx-1 h-5 w-px bg-[var(--color-border-subtle)] md:mx-0 md:my-1.5 md:h-px md:w-6"
                aria-hidden="true"
              />
            )}
            <ToolbarItem
              icon={tool.icon}
              label={tool.label}
              active={isActive}
              disabled={isDisabled}
              onClick={() => {
                if (tool.id === 'image') {
                  onInsertImage?.()
                  return
                }
                if (tool.id === 'code-block') {
                  onOpenCodeBlock?.()
                  return
                }
                if (tool.id === 'shapes-library') {
                  onToggleShapeLibrary?.()
                  return
                }
                onSelectTool(isActive ? null : tool.id)
              }}
              compact
            />
          </div>
        )
      })}
    </aside>
  )
}
