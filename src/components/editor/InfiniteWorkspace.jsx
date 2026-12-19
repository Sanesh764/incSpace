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
  onCanvasError,
}) {
  const patternStyle = getCanvasPatternStyle(
    paperStyle,
    bgColor,
    viewportTransform,
  )

  return (
    <div
      role="region"
      aria-label="Infinite canvas drawing workspace"
      className="relative flex-1 overflow-hidden border-[var(--color-border-subtle)]"
      style={patternStyle}
    >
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
        onCanvasError={onCanvasError}
        className="h-full w-full"
      />
    </div>
  )
}
