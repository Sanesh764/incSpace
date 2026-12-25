import { isPagedNotebookMode } from '../../utils/pageManager.js'
import { InfiniteWorkspace } from './InfiniteWorkspace.jsx'
import { NotebookWorkspace } from './NotebookWorkspace.jsx'

/**
 * Central canvas container switching between Notebook and Infinite Canvas modes.
 */
export function EditorCanvas({
  mode,
  pageName,
  pageFormat,
  logicalWidth,
  logicalHeight,
  paperStyle,
  paperOrientation,
  canvasBgColor,
  brushSettings,
  onSelectionChange,
  deleteSignal,
  selectedStyleUpdate,
  onCanvasReady,
  onCanvasModified,
  viewportTransform,
  onViewportChange,
  clipboard,
  onActivateSelectTool,
  onClipboardNotice,
  onStylusTelemetry,
  onEditCodeBlock,
  snappingSettings,
  shapeAssistEnabled,
  autoExpandEnabled = true,
  onCanvasError,
  onWorkspaceResize,
}) {
  if (isPagedNotebookMode(mode)) {
    return (
      <NotebookWorkspace
        pageName={pageName}
        pageFormat={pageFormat}
        logicalWidth={logicalWidth}
        logicalHeight={logicalHeight}
        paperStyle={paperStyle}
        orientation={paperOrientation}
        bgColor={canvasBgColor}
        brushSettings={brushSettings}
        onSelectionChange={onSelectionChange}
        deleteSignal={deleteSignal}
        selectedStyleUpdate={selectedStyleUpdate}
        onCanvasReady={onCanvasReady}
        onCanvasModified={onCanvasModified}
        clipboard={clipboard}
        onActivateSelectTool={onActivateSelectTool}
        onClipboardNotice={onClipboardNotice}
        onStylusTelemetry={onStylusTelemetry}
        onEditCodeBlock={onEditCodeBlock}
        snappingSettings={snappingSettings}
        shapeAssistEnabled={shapeAssistEnabled}
        onCanvasError={onCanvasError}
        onWorkspaceResize={onWorkspaceResize}
      />
    )
  }

  return (
    <InfiniteWorkspace
      paperStyle={paperStyle}
      bgColor={canvasBgColor}
      brushSettings={brushSettings}
      onSelectionChange={onSelectionChange}
      deleteSignal={deleteSignal}
      selectedStyleUpdate={selectedStyleUpdate}
      viewportTransform={viewportTransform}
      onViewportChange={onViewportChange}
      onCanvasReady={onCanvasReady}
      onCanvasModified={onCanvasModified}
      clipboard={clipboard}
      onActivateSelectTool={onActivateSelectTool}
      onClipboardNotice={onClipboardNotice}
      onStylusTelemetry={onStylusTelemetry}
      onEditCodeBlock={onEditCodeBlock}
      snappingSettings={snappingSettings}
      shapeAssistEnabled={shapeAssistEnabled}
      autoExpandEnabled={autoExpandEnabled}
      onCanvasError={onCanvasError}
    />
  )
}
