import { useState } from 'react'
import { FabricCanvasSurface } from '../../canvas/engine/FabricCanvasSurface.jsx'
import { normalizePatternOffset } from '../../canvas/engine/viewportHelper.js'
import { getCanvasPatternColors } from '../../utils/canvasTheme.js'

function getCanvasPatternStyle(paperStyle, bgColor, viewportTransform) {
  const { lineColor, dotColor } = getCanvasPatternColors(bgColor)
  const zoom = viewportTransform?.zoom ?? 1
  const tx = viewportTransform?.translateX ?? 0
  const ty = viewportTransform?.translateY ?? 0

  switch (paperStyle) {
    case 'lined': {
      const spacing = Math.max(8, 32 * zoom)
      const offsetY = normalizePatternOffset(ty, spacing)
      return {
        backgroundColor: bgColor,
        backgroundImage: `linear-gradient(to bottom, transparent ${spacing - 1}px, ${lineColor} ${spacing}px)`,
        backgroundSize: `100% ${spacing}px`,
        backgroundPosition: `0px ${offsetY}px`,
      }
    }
    case 'grid': {
      const spacing = Math.max(8, 28 * zoom)
      const offsetX = normalizePatternOffset(tx, spacing)
      const offsetY = normalizePatternOffset(ty, spacing)
      return {
        backgroundColor: bgColor,
        backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
        backgroundSize: `${spacing}px ${spacing}px`,
        backgroundPosition: `${offsetX}px ${offsetY}px`,
      }
    }
    case 'plain':
      return {
        backgroundColor: bgColor,
      }
    case 'dotted':
    default: {
      const spacing = Math.max(6, 22 * zoom)
      const offsetX = normalizePatternOffset(tx, spacing)
      const offsetY = normalizePatternOffset(ty, spacing)
      const dotRadius = Math.max(0.6, Math.min(2.2, 1.2 * zoom))
      return {
        backgroundColor: bgColor,
        backgroundImage: `radial-gradient(${dotColor} ${dotRadius}px, transparent ${dotRadius}px)`,
        backgroundSize: `${spacing}px ${spacing}px`,
        backgroundPosition: `${offsetX}px ${offsetY}px`,
      }
    }
  }
}

/**
 * Full-area workspace with an embedded Fabric.js drawing surface and
 * viewport-synchronized infinite background grid.
 */
export function InfiniteWorkspace({
  paperStyle,
  bgColor,
  brushSettings,
  onSelectionChange,
  deleteSignal,
  selectedStyleUpdate,
  viewportTransform,
  onViewportChange,
  onCanvasReady,
  onCanvasModified,
  clipboard,
  onActivateSelectTool,
  onClipboardNotice,
  onStylusTelemetry,
  onEditCodeBlock,
  snappingSettings,
  shapeAssistEnabled,
  autoExpandEnabled = true,
  onCanvasError,
}) {
  const [workspaceBounds, setWorkspaceBounds] = useState(null)

  const patternStyle = getCanvasPatternStyle(
    paperStyle,
    bgColor,
    viewportTransform,
  )

  const zoom = viewportTransform?.zoom ?? 1
  const tx = viewportTransform?.translateX ?? 0
  const ty = viewportTransform?.translateY ?? 0
  const boundsWidth = workspaceBounds
    ? Math.max(0, Math.round(workspaceBounds.maxX - workspaceBounds.minX))
    : 0
  const boundsHeight = workspaceBounds
    ? Math.max(0, Math.round(workspaceBounds.maxY - workspaceBounds.minY))
    : 0

  return (
    <div
      role="region"
      aria-label="Infinite canvas drawing workspace"
      className="relative flex-1 overflow-hidden border-[var(--color-border-subtle)]"
      style={patternStyle}
    >
      {workspaceBounds && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-0 border border-[var(--color-border-subtle)]/70"
          style={{
            left: `${workspaceBounds.minX * zoom + tx}px`,
            top: `${workspaceBounds.minY * zoom + ty}px`,
            width: `${boundsWidth * zoom}px`,
            height: `${boundsHeight * zoom}px`,
          }}
        />
      )}

      {workspaceBounds && autoExpandEnabled && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute right-3 bottom-3 z-20 max-w-[calc(100%-1.5rem)] truncate rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-primary)]/85 px-2.5 py-1 text-[11px] font-medium text-[var(--color-text-secondary)] shadow-[var(--shadow-sm)] backdrop-blur-xs select-none"
        >
          Workspace {boundsWidth.toLocaleString()} × {boundsHeight.toLocaleString()}
        </div>
      )}

      <FabricCanvasSurface
        brushSettings={brushSettings}
        onSelectionChange={onSelectionChange}
        deleteSignal={deleteSignal}
        selectedStyleUpdate={selectedStyleUpdate}
        enableViewportNavigation
        onViewportChange={onViewportChange}
        onCanvasReady={onCanvasReady}
        onCanvasModified={onCanvasModified}
        clipboard={clipboard}
        onActivateSelectTool={onActivateSelectTool}
        canvasBgColor={bgColor}
        onClipboardNotice={onClipboardNotice}
        onStylusTelemetry={onStylusTelemetry}
        onEditCodeBlock={onEditCodeBlock}
        snappingSettings={snappingSettings}
        shapeAssistEnabled={shapeAssistEnabled}
        autoExpandEnabled={autoExpandEnabled}
        onWorkspaceBoundsChange={setWorkspaceBounds}
        onCanvasError={onCanvasError}
        className="relative z-10 h-full w-full"
      />
    </div>
  )
}
