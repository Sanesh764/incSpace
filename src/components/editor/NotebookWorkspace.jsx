import { FabricCanvasSurface } from '../../canvas/engine/FabricCanvasSurface.jsx'
import { getCanvasPatternColors } from '../../utils/canvasTheme.js'

function getPaperPatternStyle(paperStyle, bgColor) {
  const { lineColor, dotColor } = getCanvasPatternColors(bgColor)

  switch (paperStyle) {
    case 'lined':
      return {
        backgroundColor: bgColor,
        backgroundImage: `linear-gradient(to bottom, transparent 31px, ${lineColor} 32px)`,
        backgroundSize: '100% 32px',
      }
    case 'grid':
      return {
        backgroundColor: bgColor,
        backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
        backgroundSize: '24px 24px',
      }
    case 'dotted':
      return {
        backgroundColor: bgColor,
        backgroundImage: `radial-gradient(${dotColor} 1.1px, transparent 1.1px)`,
        backgroundSize: '20px 20px',
      }
    case 'plain':
    default:
      return {
        backgroundColor: bgColor,
      }
  }
}

/**
 * Centered A4 paper workspace with an embedded Fabric.js drawing surface.
 */
export function NotebookWorkspace({
  pageName = 'Page 1',
  paperStyle,
  orientation,
  bgColor,
  brushSettings,
  onSelectionChange,
  deleteSignal,
  selectedStyleUpdate,
  onCanvasReady,
  onCanvasModified,
  clipboard,
  onActivateSelectTool,
  onClipboardNotice,
}) {
  const isLandscape = orientation === 'landscape'
  const patternStyle = getPaperPatternStyle(paperStyle, bgColor)
  const { labelColor } = getCanvasPatternColors(bgColor)

  return (
    <div className="flex flex-1 items-start justify-center overflow-auto bg-[var(--color-bg-canvas)] p-4 sm:p-8 lg:p-10">
      <div
        role="region"
        aria-label={`A4 ${orientation} ${paperStyle} notebook page: ${pageName}`}
        className={[
          'relative w-full overflow-hidden rounded-sm border border-[var(--color-border-default)] shadow-[var(--shadow-md)] transition-all duration-200',
          isLandscape
            ? 'max-w-[880px] aspect-[297/210]'
            : 'max-w-[640px] aspect-[210/297]',
        ].join(' ')}
        style={patternStyle}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-0 flex items-center justify-between px-5 pt-3 text-[11px] font-medium select-none sm:px-7"
          style={{ color: labelColor }}
        >
          <span>{pageName}</span>
          <span className="uppercase">
            A4 · {orientation} · {paperStyle}
          </span>
        </div>

        <FabricCanvasSurface
          brushSettings={brushSettings}
          onSelectionChange={onSelectionChange}
          deleteSignal={deleteSignal}
          selectedStyleUpdate={selectedStyleUpdate}
          onCanvasReady={onCanvasReady}
          onCanvasModified={onCanvasModified}
          clipboard={clipboard}
          onActivateSelectTool={onActivateSelectTool}
          canvasBgColor={bgColor}
          onClipboardNotice={onClipboardNotice}
          className="absolute inset-0 z-10"
        />
      </div>
    </div>
  )
}
