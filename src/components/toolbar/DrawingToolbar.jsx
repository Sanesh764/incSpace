import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { TOOL_RAIL_SECTIONS } from './drawingTools.js'
import { ToolbarItem } from './ToolbarItem.jsx'

function RailDivider() {
  return (
    <div
      className="mx-1 h-5 w-px shrink-0 bg-[var(--color-border-subtle)] md:mx-auto md:my-1.5 md:h-px md:w-6"
      aria-hidden="true"
    />
  )
}

/**
 * Compact, categorized vertical tool rail on desktop/tablet with independently
 * scrollable middle region, viewport-clamped popovers, and a horizontal bar on mobile.
 */
export function DrawingToolbar({
  activeTool,
  onSelectTool,
  onInsertImage,
  onOpenCodeBlock,
  onToggleShapeLibrary,
  isShapeLibraryOpen = false,
  shapeAssistEnabled = false,
  onToggleShapeAssist,
  mode = 'notebook',
}) {
  const [openMenu, setOpenMenu] = useState(null) // { id, title, items, top, left }
  const railRef = useRef(null)
  const popoverRef = useRef(null)

  useEffect(() => {
    if (!openMenu) {
      return undefined
    }

    const handleOutside = (event) => {
      const inRail = railRef.current?.contains(event.target)
      const inPopover = popoverRef.current?.contains(event.target)
      if (!inRail && !inPopover) {
        setOpenMenu(null)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpenMenu(null)
      }
    }

    window.addEventListener('pointerdown', handleOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('pointerdown', handleOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [openMenu])

  const isToolActive = (tool) => {
    if (tool.id === 'shapes-library') {
      return isShapeLibraryOpen
    }
    if (tool.submenu) {
      return tool.submenu.some((sub) => sub.id === activeTool)
    }
    return activeTool === tool.id
  }

  const handleSubToolClick = (subId) => {
    setOpenMenu(null)
    if (subId === 'code-block') {
      onOpenCodeBlock?.()
      return
    }
    onSelectTool(activeTool === subId ? null : subId)
  }

  const handleToolClick = (tool, event) => {
    if (tool.submenu) {
      if (openMenu?.id === tool.id) {
        setOpenMenu(null)
        return
      }
      const btnRect = event.currentTarget.getBoundingClientRect()
      const railRect = railRef.current?.getBoundingClientRect()
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768
      const estimatedHeight = tool.submenu.length * 38 + 44
      const maxTop =
        typeof window !== 'undefined'
          ? Math.max(60, window.innerHeight - estimatedHeight - 48)
          : btnRect.top
      const clampedTop = Math.max(58, Math.min(btnRect.top, maxTop))

      setOpenMenu({
        id: tool.id,
        title: tool.label,
        items: tool.submenu,
        top: isMobile ? btnRect.bottom + 8 : clampedTop,
        left: isMobile
          ? Math.max(8, Math.min(btnRect.left, (window?.innerWidth ?? 360) - 210))
          : (railRect?.right ?? btnRect.right) + 8,
      })
      return
    }

    setOpenMenu(null)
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
    onSelectTool(activeTool === tool.id ? null : tool.id)
  }

  const renderToolButton = (tool) => {
    const isDisabled = !tool.enabled || (tool.id === 'pan' && mode !== 'canvas')
    return (
      <ToolbarItem
        key={tool.id}
        icon={tool.icon}
        label={tool.label}
        active={isToolActive(tool)}
        disabled={isDisabled}
        disabledReason={tool.disabledReason}
        hasSubmenu={Boolean(tool.submenu)}
        submenuOpen={openMenu?.id === tool.id}
        onClick={(e) => handleToolClick(tool, e)}
        compact
      />
    )
  }

  return (
    <aside
      ref={railRef}
      aria-label="Drawing tools"
      onWheel={(e) => e.stopPropagation()}
      className="relative z-20 flex shrink-0 items-center border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] px-2 py-1.5 md:w-[58px] md:min-h-0 md:flex-col md:items-center md:border-r md:border-b-0 md:px-0 md:py-2.5"
    >
      {/* Top Pinned Region: Selection & Navigation */}
      <div
        role="group"
        aria-label="Selection and navigation tools"
        className="flex shrink-0 items-center gap-1 md:flex-col md:gap-1.5"
      >
        {TOOL_RAIL_SECTIONS.navigation.map(renderToolButton)}
      </div>

      <RailDivider />

      {/* Middle Independently Scrollable Region: Drawing, Annotation & Diagrams */}
      <div className="inkspace-rail-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto md:w-full md:min-h-0 md:flex-col md:items-center md:gap-1.5 md:overflow-x-hidden md:overflow-y-auto md:py-0.5">
        <div
          role="group"
          aria-label="Drawing tools"
          className="flex shrink-0 items-center gap-1 md:flex-col md:gap-1.5"
        >
          {TOOL_RAIL_SECTIONS.drawing.map(renderToolButton)}
        </div>

        <RailDivider />

        <div
          role="group"
          aria-label="Annotation tools"
          className="flex shrink-0 items-center gap-1 md:flex-col md:gap-1.5"
        >
          {TOOL_RAIL_SECTIONS.annotation.map(renderToolButton)}
        </div>

        <RailDivider />

        <div
          role="group"
          aria-label="Shapes and diagrams"
          className="flex shrink-0 items-center gap-1 md:flex-col md:gap-1.5"
        >
          {TOOL_RAIL_SECTIONS.diagrams.map(renderToolButton)}
        </div>
      </div>

      <RailDivider />

      {/* Bottom Pinned Region: Media & Smart Shape Assist */}
      <div
        role="group"
        aria-label="Media and assist tools"
        className="flex shrink-0 items-center gap-1 md:flex-col md:gap-1.5"
      >
        {TOOL_RAIL_SECTIONS.media.map(renderToolButton)}
        {onToggleShapeAssist && (
          <ToolbarItem
            icon={Sparkles}
            label={`Smart Shape Assist (${shapeAssistEnabled ? 'ON' : 'OFF'})`}
            active={shapeAssistEnabled}
            onClick={() => onToggleShapeAssist(!shapeAssistEnabled)}
            compact
          />
        )}
      </div>

      {/* Viewport-clamped Popover Menu (never clipped by middle scroll region) */}
      {openMenu && (
        <div
          ref={popoverRef}
          role="menu"
          aria-label={openMenu.title}
          style={{ top: `${openMenu.top}px`, left: `${openMenu.left}px` }}
          className="fixed z-50 w-52 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-1.5 shadow-[var(--shadow-md)]"
        >
          <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[var(--color-text-muted)] uppercase">
            {openMenu.title}
          </div>
          {openMenu.items.map((sub) => {
            const SubIcon = sub.icon
            const subActive = activeTool === sub.id
            return (
              <button
                key={sub.id}
                type="button"
                role="menuitem"
                onClick={() => handleSubToolClick(sub.id)}
                className={[
                  'flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-xs font-medium transition-colors',
                  subActive
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                ].join(' ')}
              >
                <SubIcon className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span>{sub.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </aside>
  )
}
