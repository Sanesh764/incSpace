import { useEffect, useRef, useState } from 'react'
import { FabricCanvasSurface } from '../../canvas/engine/FabricCanvasSurface.jsx'
import { getCanvasPatternColors } from '../../utils/canvasTheme.js'
import {
  DEFAULT_FULLSCREEN_LOGICAL_SIZE,
  PAGE_FORMATS,
} from '../../utils/pageManager.js'

function getPaperPatternStyle(paperStyle, bgColor, scale = 1) {
  const { lineColor, dotColor } = getCanvasPatternColors(bgColor)
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1

  switch (paperStyle) {
    case 'lined': {
      const step = Math.max(8, 32 * safeScale)
      return {
        backgroundColor: bgColor,
        backgroundImage: `linear-gradient(to bottom, transparent ${step - 1}px, ${lineColor} ${step}px)`,
        backgroundSize: `100% ${step}px`,
      }
    }
    case 'grid': {
      const step = Math.max(8, 24 * safeScale)
      return {
        backgroundColor: bgColor,
        backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
        backgroundSize: `${step}px ${step}px`,
      }
    }
    case 'dotted': {
      const step = Math.max(6, 20 * safeScale)
      const radius = Math.max(0.6, 1.1 * safeScale)
      return {
        backgroundColor: bgColor,
        backgroundImage: `radial-gradient(${dotColor} ${radius}px, transparent ${radius}px)`,
        backgroundSize: `${step}px ${step}px`,
      }
    }
    case 'plain':
    default:
      return {
        backgroundColor: bgColor,
      }
  }
}

/**
 * Notebook workspace supporting both centered A4 paper sheets and bounded Full Screen pages.
 */
export function NotebookWorkspace({
  pageName = 'Page 1',
  pageFormat = PAGE_FORMATS.A4,
  orientation,
  logicalWidth = null,
  logicalHeight = null,
  paperStyle,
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
  onStylusTelemetry,
  onEditCodeBlock,
  snappingSettings,
  shapeAssistEnabled,
  onCanvasError,
  onWorkspaceResize,
}) {
  const workspaceRef = useRef(null)
  const onWorkspaceResizeRef = useRef(onWorkspaceResize)
  const [workspaceSize, setWorkspaceSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    onWorkspaceResizeRef.current = onWorkspaceResize
  }, [onWorkspaceResize])

  useEffect(() => {
    const el = workspaceRef.current
    if (!el || typeof ResizeObserver === 'undefined') {
      return undefined
    }

    const updateSize = (w, h) => {
      const width = Math.max(1, Math.floor(w))
      const height = Math.max(1, Math.floor(h))
      setWorkspaceSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      )
      onWorkspaceResizeRef.current?.({ width, height })
    }

    const rect = el.getBoundingClientRect()
    updateSize(rect.width, rect.height)

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      updateSize(entry.contentRect.width, entry.contentRect.height)
    })

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const isFullScreen = pageFormat === PAGE_FORMATS.FULLSCREEN
  const isLandscape = !isFullScreen && orientation === 'landscape'
  const { labelColor } = getCanvasPatternColors(bgColor)

  if (isFullScreen) {
    const targetLogicalW =
      Number(logicalWidth) > 0
        ? Number(logicalWidth)
        : DEFAULT_FULLSCREEN_LOGICAL_SIZE.width
    const targetLogicalH =
      Number(logicalHeight) > 0
        ? Number(logicalHeight)
        : DEFAULT_FULLSCREEN_LOGICAL_SIZE.height

    const hasWorkspace = workspaceSize.width > 0 && workspaceSize.height > 0
    const fitScale = hasWorkspace
      ? Math.min(
          workspaceSize.width / targetLogicalW,
          workspaceSize.height / targetLogicalH,
        )
      : 1
    const boxWidth = hasWorkspace
      ? Math.max(1, Math.floor(targetLogicalW * fitScale))
      : undefined
    const boxHeight = hasWorkspace
      ? Math.max(1, Math.floor(targetLogicalH * fitScale))
      : undefined

    const patternStyle = getPaperPatternStyle(paperStyle, bgColor, fitScale)

    return (
      <div
        ref={workspaceRef}
        className="flex flex-1 items-center justify-center overflow-hidden bg-[var(--color-bg-canvas)]"
      >
        <div
          role="region"
          aria-label={`Full Screen ${paperStyle} notebook page: ${pageName}`}
          className="relative overflow-hidden border border-[var(--color-border-subtle)] transition-colors duration-150"
          style={{
            width: boxWidth ? `${boxWidth}px` : '100%',
            height: boxHeight ? `${boxHeight}px` : '100%',
            ...patternStyle,
          }}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-0 flex items-center justify-between px-4 pt-2.5 text-[11px] font-medium select-none"
            style={{ color: labelColor }}
          >
            <span>{pageName}</span>
            <span className="uppercase">
              Full Screen · {paperStyle}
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
            onStylusTelemetry={onStylusTelemetry}
            onEditCodeBlock={onEditCodeBlock}
            snappingSettings={snappingSettings}
            shapeAssistEnabled={shapeAssistEnabled}
            onCanvasError={onCanvasError}
            logicalSize={{ width: targetLogicalW, height: targetLogicalH }}
            className="absolute inset-0 z-10"
          />
        </div>
      </div>
    )
  }

  const patternStyle = getPaperPatternStyle(paperStyle, bgColor, 1)

  return (
    <div
      ref={workspaceRef}
      className="flex flex-1 items-start justify-center overflow-auto bg-[var(--color-bg-canvas)] p-4 sm:p-8 lg:p-10"
    >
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
          shapeAssistEnabled={shapeAssistEnabled}
          onCanvasError={onCanvasError}
          logicalSize={null}
          className="absolute inset-0 z-10"
        />
      </div>
    </div>
  )
}
