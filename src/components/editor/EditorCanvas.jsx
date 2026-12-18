import { InfiniteWorkspace } from './InfiniteWorkspace.jsx'
import { NotebookWorkspace } from './NotebookWorkspace.jsx'

/**
 * Central canvas container switching between Notebook and Infinite Canvas modes.
 */
export function EditorCanvas({
  mode,
  pageName,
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
}) {
  if (mode === 'notebook') {
    return (
      <NotebookWorkspace
        pageName={pageName}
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
    />
  )
}
