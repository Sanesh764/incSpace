import { DRAWING_TOOLS } from './drawingTools.js'
import { ToolbarItem } from './ToolbarItem.jsx'

/**
 * Vertical drawing toolbar on desktop/tablet; compact horizontal bar on mobile.
 */
export function DrawingToolbar({
  activeTool,
  onSelectTool,
  onInsertImage,
  mode = 'notebook',
}) {
  return (
    <aside
      aria-label="Drawing tools"
      className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] px-2 py-1.5 md:w-14 md:flex-col md:overflow-x-visible md:overflow-y-auto md:border-r md:border-b-0 md:px-0 md:py-3"
    >
      {DRAWING_TOOLS.map((tool, index) => {
        const prevGroup = index > 0 ? DRAWING_TOOLS[index - 1].group : tool.group
        const showDivider = index > 0 && tool.group !== prevGroup
        const isActive = activeTool === tool.id
        const isDisabled = !tool.enabled || (tool.id === 'pan' && mode === 'notebook')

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
