import { X } from 'lucide-react'
import { isShapeTool } from '../../canvas/tools/shapeBuilder.js'
import { BlockProperties } from './BlockProperties.jsx'
import { CanvasProperties } from './CanvasProperties.jsx'
import { DsaProperties } from './DsaProperties.jsx'
import { EraserProperties } from './EraserProperties.jsx'
import { ObjectProperties } from './ObjectProperties.jsx'
import { PenProperties } from './PenProperties.jsx'
import { ShapeProperties } from './ShapeProperties.jsx'
import { StickyNoteProperties } from './StickyNoteProperties.jsx'
import { TextProperties } from './TextProperties.jsx'

/**
 * Collapsible right-side properties panel (drawer on mobile/tablet, docked on desktop).
 */
export function PropertiesPanel({
  isOpen,
  onClose,
  mode,
  activeTool,
  penColor,
  onPenColorChange,
  penThickness,
  onPenThicknessChange,
  penOpacity,
  onPenOpacityChange,
  stylusSettings,
  stylusTelemetry,
  onStylusSettingsChange,
  shapeAssistEnabled,
  onToggleShapeAssist,
  shapeSettings,
  onShapeSettingsChange,
  textSettings,
  onTextSettingsChange,
  stickySettings,
  onStickySettingsChange,
  blockSettings,
  onBlockSettingsChange,
  recentColors,
  eraserWidth,
  onEraserWidthChange,
  selectedObject,
  onDeleteSelected,
  onCopySelected,
  onCutSelected,
  onDuplicateSelected,
  onUpdateSelectedAppearance,
  onEditCodeBlock,
  onUpdateLibraryShape,
  onRunDsaAction,
  onGroupSelected,
  onUngroupSelected,
  onAlignSelected,
  onApplyBulkOpacity,
  snappingSettings,
  onSnappingSettingsChange,
  autoExpandEnabled = true,
  onToggleAutoExpand,
  canvasBgColor,
  onCanvasBgColorChange,
  paperStyle,
  onPaperStyleChange,
  paperOrientation,
  onPaperOrientationChange,
  pageFormat,
  logicalWidth,
  logicalHeight,
}) {
  if (!isOpen) {
    return null
  }

  return (
    <>
      {/* Backdrop for mobile/tablet drawer */}
      <div
        className="fixed inset-0 z-30 bg-black/20 backdrop-blur-[1px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Properties panel"
        className="fixed inset-y-0 right-0 z-40 flex w-72 shrink-0 flex-col border-l border-[var(--color-border-subtle)] bg-[var(--color-surface-primary)] shadow-[var(--shadow-md)] lg:static lg:z-auto lg:shadow-none"
      >
        <div className="flex h-12 items-center justify-between border-b border-[var(--color-border-subtle)] px-4">
          <span className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
            Properties
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close properties panel"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-4">
          {activeTool === 'eraser' ? (
            <EraserProperties
              eraserWidth={eraserWidth}
              onEraserWidthChange={onEraserWidthChange}
            />
          ) : activeTool?.startsWith('dsa-') ||
            selectedObject?.type === 'dsa-node' ||
            selectedObject?.type === 'dsa-edge' ? (
            <DsaProperties
              activeTool={activeTool}
              selectedObject={selectedObject}
              onRunDsaAction={onRunDsaAction}
            />
          ) : activeTool === 'select' ? (
            <ObjectProperties
              selectedObject={selectedObject}
              onDeleteSelected={onDeleteSelected}
              onCopySelected={onCopySelected}
              onCutSelected={onCutSelected}
              onDuplicateSelected={onDuplicateSelected}
              onUpdateAppearance={onUpdateSelectedAppearance}
              onEditCodeBlock={onEditCodeBlock}
              onUpdateLibraryShape={onUpdateLibraryShape}
              onGroupSelected={onGroupSelected}
              onUngroupSelected={onUngroupSelected}
              onAlignSelected={onAlignSelected}
              onApplyBulkOpacity={onApplyBulkOpacity}
            />
          ) : isShapeTool(activeTool) ? (
            <ShapeProperties
              activeTool={activeTool}
              shapeSettings={shapeSettings}
              recentColors={recentColors}
              onShapeSettingsChange={onShapeSettingsChange}
            />
          ) : activeTool === 'text' ? (
            <TextProperties
              textSettings={textSettings}
              onTextSettingsChange={onTextSettingsChange}
            />
          ) : activeTool === 'sticky' ? (
            <StickyNoteProperties
              stickySettings={stickySettings}
              onStickySettingsChange={onStickySettingsChange}
            />
          ) : activeTool === 'block' ? (
            <BlockProperties
              blockSettings={blockSettings}
              onBlockSettingsChange={onBlockSettingsChange}
            />
          ) : (
            <PenProperties
              activeTool={activeTool}
              color={penColor}
              thickness={penThickness}
              opacity={penOpacity}
              recentColors={recentColors}
              onColorChange={onPenColorChange}
              onThicknessChange={onPenThicknessChange}
              onOpacityChange={onPenOpacityChange}
              stylusSettings={stylusSettings}
              stylusTelemetry={stylusTelemetry}
              onStylusSettingsChange={onStylusSettingsChange}
              shapeAssistEnabled={shapeAssistEnabled}
              onToggleShapeAssist={onToggleShapeAssist}
            />
          )}

          <div className="h-px bg-[var(--color-border-subtle)]" />

          <CanvasProperties
            mode={mode}
            pageFormat={pageFormat}
            logicalWidth={logicalWidth}
            logicalHeight={logicalHeight}
            bgColor={canvasBgColor}
            onBgColorChange={onCanvasBgColorChange}
            paperStyle={paperStyle}
            onPaperStyleChange={onPaperStyleChange}
            orientation={paperOrientation}
            onOrientationChange={onPaperOrientationChange}
            snappingSettings={snappingSettings}
            onSnappingSettingsChange={onSnappingSettingsChange}
            autoExpandEnabled={autoExpandEnabled}
            onToggleAutoExpand={onToggleAutoExpand}
          />

          {activeTool !== 'select' && (
            <>
              <div className="h-px bg-[var(--color-border-subtle)]" />
              <ObjectProperties
                selectedObject={selectedObject}
                onDeleteSelected={onDeleteSelected}
                onCopySelected={onCopySelected}
                onCutSelected={onCutSelected}
                onDuplicateSelected={onDuplicateSelected}
                onUpdateAppearance={onUpdateSelectedAppearance}
                onEditCodeBlock={onEditCodeBlock}
                onUpdateLibraryShape={onUpdateLibraryShape}
                onGroupSelected={onGroupSelected}
                onUngroupSelected={onUngroupSelected}
                onAlignSelected={onAlignSelected}
                onApplyBulkOpacity={onApplyBulkOpacity}
              />
            </>
          )}
        </div>
      </aside>
    </>
  )
}
