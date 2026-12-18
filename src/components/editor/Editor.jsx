import { useEffect, useMemo, useRef, useState } from 'react'
import { createInternalClipboard } from '../../canvas/clipboard/clipboardManager.js'
import {
  DEFAULT_BLOCK_SETTINGS,
  DEFAULT_STICKY_SETTINGS,
  DEFAULT_TEXT_SETTINGS,
} from '../../canvas/tools/annotationBuilder.js'
import {
  DRAWING_TOOL_DEFAULTS,
  isDrawingTool,
} from '../../canvas/tools/brushPresets.js'
import { DEFAULT_ERASER_WIDTH } from '../../canvas/tools/eraserAdapter.js'
import { IMAGE_FILE_ACCEPT } from '../../canvas/tools/imageHelper.js'
import { DEFAULT_SHAPE_SETTINGS } from '../../canvas/tools/shapeBuilder.js'
import { boardService } from '../../services/boardService.js'
import {
  createManualSaveController,
  saveBoardManually,
} from '../../services/saveService.js'
import { getAdaptiveToolDefaults } from '../../utils/canvasTheme.js'
import {
  BOARD_MODES,
  PAGE_FORMATS,
  addPageToList,
  computeFullScreenLogicalSize,
  createPage,
  deletePageFromList,
  duplicatePageInList,
  getPageFormat,
  isPagedNotebookMode,
  movePageInList,
  renamePageInList,
  updatePageInList,
} from '../../utils/pageManager.js'
import { DeletePageDialog } from '../pages/DeletePageDialog.jsx'
import { PropertiesPanel } from '../properties/PropertiesPanel.jsx'
import { DrawingToolbar } from '../toolbar/DrawingToolbar.jsx'
import { EditorCanvas } from './EditorCanvas.jsx'
import { EditorHeader } from './EditorHeader.jsx'
import { EditorLayout } from './EditorLayout.jsx'
import { EditorStatusBar } from './EditorStatusBar.jsx'
import { UnsavedChangesDialog } from './UnsavedChangesDialog.jsx'

const MAX_RECENT_COLORS = 8

function getInitialPropertiesOpen() {
  if (typeof window !== 'undefined') {
    return window.innerWidth >= 1024
  }
  return true
}

function createInitialToolSettings(bgColor) {
  const adaptive = getAdaptiveToolDefaults(bgColor)
  return {
    pen: { ...DRAWING_TOOL_DEFAULTS.pen, color: adaptive.penColor },
    pencil: { ...DRAWING_TOOL_DEFAULTS.pencil, color: adaptive.pencilColor },
    highlighter: { ...DRAWING_TOOL_DEFAULTS.highlighter },
  }
}

/**
 * Main InkSpace editor with explicit manual saving to IndexedDB.
 */
export function Editor({ initialBoardData, theme, onThemeChange, onBack }) {
  const { board } = initialBoardData
  const mode = board.mode
  const isPagedNotebook = isPagedNotebookMode(mode)
  const initialBg =
    isPagedNotebook
      ? (initialBoardData.pages?.[0]?.backgroundColor ?? '#151515')
      : (initialBoardData.canvasState?.backgroundColor ?? '#151515')
  const initialAdaptive = getAdaptiveToolDefaults(initialBg)

  const [title, setTitle] = useState(board.name)
  const [activeTool, setActiveTool] = useState('pen')
  const [toolSettings, setToolSettings] = useState(() =>
    createInitialToolSettings(initialBg),
  )
  const [shapeSettings, setShapeSettings] = useState(() => ({
    ...DEFAULT_SHAPE_SETTINGS,
    strokeColor: initialAdaptive.shapeStrokeColor,
  }))
  const [textSettings, setTextSettings] = useState(() => ({
    ...DEFAULT_TEXT_SETTINGS,
    textColor: initialAdaptive.textColor,
  }))
  const [stickySettings, setStickySettings] = useState(() => ({
    ...DEFAULT_STICKY_SETTINGS,
  }))
  const [blockSettings, setBlockSettings] = useState(() => ({
    ...DEFAULT_BLOCK_SETTINGS,
  }))
  const [eraserWidth, setEraserWidth] = useState(DEFAULT_ERASER_WIDTH)
  const [recentColors, setRecentColors] = useState([])
  const [selectedObject, setSelectedObject] = useState(null)
  const [deleteSignal, setDeleteSignal] = useState(0)
  const [selectedStyleUpdate, setSelectedStyleUpdate] = useState(null)
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(
    getInitialPropertiesOpen,
  )
  const [saveStatus, setSaveStatus] = useState({
    status: 'saved',
    error: null,
    savedAt: board.updatedAt ?? null,
  })
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false)
  const [hasClipboard, setHasClipboard] = useState(false)
  const [clipboard] = useState(() =>
    createInternalClipboard((hasContent) => setHasClipboard(hasContent)),
  )
  const [clipboardNotice, setClipboardNotice] = useState(null)
  const [exportState, setExportState] = useState({
    status: 'idle',
    progress: null,
    message: null,
  })

  const customizedColorsRef = useRef({
    pen: false,
    pencil: false,
    text: false,
    shape: false,
  })

  // Infinite Canvas appearance & viewport state
  const [infiniteBgColor, setInfiniteBgColor] = useState(
    initialBoardData.canvasState?.backgroundColor ?? '#151515',
  )
  const [infinitePattern, setInfinitePattern] = useState(
    initialBoardData.canvasState?.paperPattern ?? 'dotted',
  )
  const [viewportTransform, setViewportTransform] = useState(() => {
    const vpt = initialBoardData.canvasState?.viewportTransform ?? [
      1, 0, 0, 1, 0, 0,
    ]
    return {
      zoom: initialBoardData.canvasState?.zoom ?? vpt[0] ?? 1,
      translateX: vpt[4] ?? 0,
      translateY: vpt[5] ?? 0,
    }
  })

  // Notebook multi-page state
  const [pages, setPages] = useState(() =>
    initialBoardData.pages?.length > 0 ? initialBoardData.pages : [createPage()],
  )
  const [activePageId, setActivePageId] = useState(
    () =>
      board.currentPageId ??
      initialBoardData.pages?.[0]?.id ??
      pages[0]?.id,
  )
  const [isSwitchingPage, setIsSwitchingPage] = useState(false)
  const [pendingDeletePageId, setPendingDeletePageId] = useState(null)

  const canvasApiRef = useRef(null)
  const imageInputRef = useRef(null)
  const workspaceSizeRef = useRef({ width: 0, height: 0 })
  const saveControllerRef = useRef(null)
  const hasInitializedCanvasOnceRef = useRef(false)

  const activePage =
    pages.find((page) => page.id === activePageId) ?? pages[0]

  const canvasBgColor =
    isPagedNotebook ? activePage.backgroundColor : infiniteBgColor
  const paperStyle =
    isPagedNotebook ? activePage.paperPattern : infinitePattern
  const paperOrientation =
    isPagedNotebook ? activePage.orientation : 'portrait'
  const activePageFormat =
    mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
      ? PAGE_FORMATS.FULLSCREEN
      : getPageFormat(activePage)

  useEffect(() => {
    if (!clipboardNotice) {
      return undefined
    }
    const timer = window.setTimeout(() => setClipboardNotice(null), 4000)
    return () => window.clearTimeout(timer)
  }, [clipboardNotice])

  // Keep latest state ref synced for manual save snapshots
  const latestStateRef = useRef(null)
  const buildSnapshotRef = useRef(null)

  useEffect(() => {
    latestStateRef.current = {
      boardId: board.id,
      mode,
      title:
        title.trim() ||
        (mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
          ? 'Untitled Full Screen Pages'
          : isPagedNotebook
            ? 'Untitled Notebook'
            : 'Untitled Canvas'),
      pages,
      activePageId: activePage?.id,
      infiniteBgColor,
      infinitePattern,
      viewportTransform,
    }

    buildSnapshotRef.current = () => {
      const s = latestStateRef.current
      const canvasData = canvasApiRef.current?.getSnapshot() ?? null

      if (isPagedNotebookMode(s.mode)) {
        const updatedPages = updatePageInList(s.pages, s.activePageId, {
          canvasData,
        })
        return {
          boardId: s.boardId,
          mode: s.mode,
          title: s.title,
          currentPageId: s.activePageId,
          pages: updatedPages,
        }
      }

      const vpt = [
        s.viewportTransform.zoom,
        0,
        0,
        s.viewportTransform.zoom,
        s.viewportTransform.translateX,
        s.viewportTransform.translateY,
      ]
      return {
        boardId: s.boardId,
        mode: 'canvas',
        title: s.title,
        canvasData,
        backgroundColor: s.infiniteBgColor,
        paperPattern: s.infinitePattern,
        viewportTransform: vpt,
        zoom: s.viewportTransform.zoom,
      }
    }
  })

  // Initialize explicit manual save controller (zero automatic DB writes)
  useEffect(() => {
    const controller = createManualSaveController({
      onSave: (snapshot) =>
        saveBoardManually(snapshot.boardId, snapshot, boardService),
      onStatusChange: setSaveStatus,
    })
    saveControllerRef.current = controller
    return () => {
      saveControllerRef.current = null
    }
  }, [board.id])

  // Warn user on browser tab close/refresh when unsaved changes exist
  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (saveStatus.status !== 'saved') {
        event.preventDefault()
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [saveStatus.status])

  // Ctrl+S / Cmd+S manual save shortcut
  useEffect(() => {
    const handleSaveShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        saveControllerRef.current?.saveNow(() => buildSnapshotRef.current?.())
      }
    }
    window.addEventListener('keydown', handleSaveShortcut)
    return () => {
      window.removeEventListener('keydown', handleSaveShortcut)
    }
  }, [])

  function markDirty() {
    saveControllerRef.current?.markDirty()
  }

  const currentSettings = isDrawingTool(activeTool)
    ? toolSettings[activeTool]
    : toolSettings.pen

  const brushSettings = useMemo(
    () => ({
      activeTool,
      color: currentSettings.color,
      thickness: currentSettings.thickness,
      opacity: currentSettings.opacity,
      eraserWidth,
      shapeSettings,
      textSettings,
      stickySettings,
      blockSettings,
    }),
    [
      activeTool,
      currentSettings.color,
      currentSettings.thickness,
      currentSettings.opacity,
      eraserWidth,
      shapeSettings,
      textSettings,
      stickySettings,
      blockSettings,
    ],
  )

  function pushRecentColor(nextColor) {
    setRecentColors((prev) =>
      [nextColor, ...prev.filter((c) => c !== nextColor)].slice(
        0,
        MAX_RECENT_COLORS,
      ),
    )
  }

  function updateActiveToolSetting(patch) {
    if (!isDrawingTool(activeTool)) {
      return
    }
    setToolSettings((prev) => ({
      ...prev,
      [activeTool]: {
        ...prev[activeTool],
        ...patch,
      },
    }))
  }

  function handleColorChange(nextColor) {
    if (activeTool === 'pen') {
      customizedColorsRef.current.pen = true
    } else if (activeTool === 'pencil') {
      customizedColorsRef.current.pencil = true
    }
    updateActiveToolSetting({ color: nextColor })
    pushRecentColor(nextColor)
  }

  function handleShapeSettingsChange(patch) {
    if (patch.strokeColor) {
      customizedColorsRef.current.shape = true
    }
    setShapeSettings((prev) => ({ ...prev, ...patch }))
    if (patch.strokeColor) {
      pushRecentColor(patch.strokeColor)
    }
    if (patch.fillColor) {
      pushRecentColor(patch.fillColor)
    }
  }

  function syncAdaptiveToolDefaults(nextBgColor) {
    const adaptive = getAdaptiveToolDefaults(nextBgColor)
    const custom = customizedColorsRef.current

    if (!custom.pen || !custom.pencil) {
      setToolSettings((prev) => ({
        ...prev,
        ...(custom.pen ? {} : { pen: { ...prev.pen, color: adaptive.penColor } }),
        ...(custom.pencil
          ? {}
          : { pencil: { ...prev.pencil, color: adaptive.pencilColor } }),
      }))
    }
    if (!custom.text) {
      setTextSettings((prev) => ({ ...prev, textColor: adaptive.textColor }))
    }
    if (!custom.shape) {
      setShapeSettings((prev) => ({
        ...prev,
        strokeColor: adaptive.shapeStrokeColor,
      }))
    }
  }

  function handleUpdateSelectedAppearance(nextSettings) {
    setSelectedStyleUpdate((prev) => ({
      version: (prev?.version ?? 0) + 1,
      settings: nextSettings,
    }))
  }

  function handleTitleChange(nextTitle) {
    setTitle(nextTitle)
    markDirty()
  }

  function handleCanvasBgColorChange(nextColor) {
    if (isPagedNotebook) {
      setPages((prev) =>
        updatePageInList(prev, activePage.id, { backgroundColor: nextColor }),
      )
    } else {
      setInfiniteBgColor(nextColor)
    }
    syncAdaptiveToolDefaults(nextColor)
    markDirty()
  }

  function handlePaperStyleChange(nextStyle) {
    if (isPagedNotebook) {
      setPages((prev) =>
        updatePageInList(prev, activePage.id, { paperPattern: nextStyle }),
      )
    } else {
      setInfinitePattern(nextStyle)
    }
    markDirty()
  }

  function handleOrientationChange(nextOrientation) {
    if (isPagedNotebook) {
      setPages((prev) =>
        updatePageInList(prev, activePage.id, { orientation: nextOrientation }),
      )
      markDirty()
    }
  }

  function handleViewportChange(nextVpt) {
    setViewportTransform(nextVpt)
    if (hasInitializedCanvasOnceRef.current) {
      markDirty()
    }
  }

  async function handleCanvasReady(api) {
    canvasApiRef.current = api
    if (!api) {
      return
    }

    if (isPagedNotebook) {
      const currentPage =
        (latestStateRef.current?.pages ?? pages).find(
          (p) => p.id === (latestStateRef.current?.activePageId ?? activePageId),
        ) ?? activePage
      await api.loadSnapshot(currentPage?.canvasData ?? null)
    } else {
      await api.loadSnapshot(initialBoardData.canvasState?.canvasData ?? null)
      if (initialBoardData.canvasState?.viewportTransform) {
        api.setViewportTransform(initialBoardData.canvasState.viewportTransform)
      }
    }
    hasInitializedCanvasOnceRef.current = true
  }

  async function handleManualSave() {
    return (
      (await saveControllerRef.current?.saveNow(() =>
        buildSnapshotRef.current?.(),
      )) ?? false
    )
  }

  function handleBack() {
    if (saveStatus.status !== 'saved') {
      setShowUnsavedDialog(true)
      return
    }
    onBack()
  }

  async function handleSaveAndLeave() {
    const ok = await handleManualSave()
    if (ok) {
      setShowUnsavedDialog(false)
      onBack()
    }
  }

  async function handleExportPdf() {
    if (!isPagedNotebook || exportState.status === 'exporting') {
      return
    }

      setExportState({
        status: 'exporting',
        format: 'PDF',
        progress: { current: 1, total: pages.length },
        message: null,
      })

      try {
        const { exportNotebookAsPdf } = await import(
          '../../canvas/export/notebookPdfExporter.js'
        )
        const liveCanvasSnapshot = canvasApiRef.current?.getSnapshot() ?? null
        const result = await exportNotebookAsPdf({
          boardName: title.trim() || 'Untitled Notebook',
          pages,
          activePageId: activePage?.id,
          liveCanvasSnapshot,
          onProgress: (progress) =>
            setExportState({
              status: 'exporting',
              format: 'PDF',
              progress,
              message: null,
            }),
        })

        setExportState({
          status: 'success',
          format: 'PDF',
          progress: null,
          message: `Exported ${result.pageCount}p PDF`,
        })
      } catch (error) {
        setExportState({
          status: 'error',
          format: 'PDF',
          progress: null,
          message: error?.message || 'Failed to export Notebook as PDF.',
        })
      }
  }

  async function handleExportPng() {
    if (!isPagedNotebook || exportState.status === 'exporting') {
      return
    }

    setExportState({
      status: 'exporting',
      format: 'PNG',
      progress: { current: 1, total: 1 },
      message: null,
    })

    try {
      const { exportNotebookPageAsPng } = await import(
        '../../canvas/export/notebookPngExporter.js'
      )
      const liveCanvasSnapshot = canvasApiRef.current?.getSnapshot() ?? null
      await exportNotebookPageAsPng({
        boardName: title.trim() || 'Untitled Notebook',
        page: activePage,
        liveCanvasSnapshot,
      })

      setExportState({
        status: 'success',
        format: 'PNG',
        progress: null,
        message: 'PNG exported',
      })
    } catch (error) {
      setExportState({
        status: 'error',
        format: 'PNG',
        progress: null,
        message: error?.message || 'Failed to export page as PNG.',
      })
    }
  }

  async function handleExportSvg() {
    if (!isPagedNotebook || exportState.status === 'exporting') {
      return
    }

    setExportState({
      status: 'exporting',
      format: 'SVG',
      progress: { current: 1, total: 1 },
      message: null,
    })

    try {
      const { exportNotebookPageAsSvg } = await import(
        '../../canvas/export/notebookSvgExporter.js'
      )
      const liveCanvasSnapshot = canvasApiRef.current?.getSnapshot() ?? null
      await exportNotebookPageAsSvg({
        boardName: title.trim() || 'Untitled Notebook',
        page: activePage,
        liveCanvasSnapshot,
      })

      setExportState({
        status: 'success',
        format: 'SVG',
        progress: null,
        message: 'SVG exported',
      })
    } catch (error) {
      setExportState({
        status: 'error',
        format: 'SVG',
        progress: null,
        message: error?.message || 'Failed to export page as SVG.',
      })
    }
  }

  function captureCurrentPageSnapshot(pageList) {
    const snapshot = canvasApiRef.current?.getSnapshot() ?? null
    return updatePageInList(pageList, activePage.id, { canvasData: snapshot })
  }

  async function handleSelectPage(targetPageId) {
    if (
      !isPagedNotebook ||
      isSwitchingPage ||
      !targetPageId ||
      targetPageId === activePage.id
    ) {
      return
    }

    const targetPage = pages.find((p) => p.id === targetPageId)
    if (!targetPage) {
      return
    }

    setIsSwitchingPage(true)
    try {
      const updated = captureCurrentPageSnapshot(pages)
      setPages(updated)
      setActivePageId(targetPageId)
      syncAdaptiveToolDefaults(targetPage.backgroundColor)
      await canvasApiRef.current?.loadSnapshot(targetPage.canvasData)
      markDirty()
    } finally {
      setIsSwitchingPage(false)
    }
  }

  async function handleAddPage(format = PAGE_FORMATS.A4) {
    if (!isPagedNotebook || isSwitchingPage) {
      return
    }

    setIsSwitchingPage(true)
    try {
      const savedPages = captureCurrentPageSnapshot(pages)
      const isFullScreen =
        mode === BOARD_MODES.FULLSCREEN_NOTEBOOK ||
        format === PAGE_FORMATS.FULLSCREEN
      const fullScreenSize = isFullScreen
        ? computeFullScreenLogicalSize(
            workspaceSizeRef.current.width,
            workspaceSizeRef.current.height,
          )
        : null

      const { pages: nextPages, newPage } = addPageToList(savedPages, {
        format: isFullScreen ? PAGE_FORMATS.FULLSCREEN : PAGE_FORMATS.A4,
        logicalWidth: fullScreenSize?.width ?? null,
        logicalHeight: fullScreenSize?.height ?? null,
      })
      setPages(nextPages)
      setActivePageId(newPage.id)
      syncAdaptiveToolDefaults(newPage.backgroundColor)
      await canvasApiRef.current?.loadSnapshot(null)
      markDirty()
    } finally {
      setIsSwitchingPage(false)
    }
  }

  async function handleDuplicatePage() {
    if (!isPagedNotebook || isSwitchingPage) {
      return
    }

    setIsSwitchingPage(true)
    try {
      const savedPages = captureCurrentPageSnapshot(pages)
      const { pages: nextPages, newPage } = duplicatePageInList(
        savedPages,
        activePage.id,
      )
      if (newPage) {
        setPages(nextPages)
        setActivePageId(newPage.id)
        syncAdaptiveToolDefaults(newPage.backgroundColor)
        await canvasApiRef.current?.loadSnapshot(newPage.canvasData)
        markDirty()
      }
    } finally {
      setIsSwitchingPage(false)
    }
  }

  async function handleConfirmDeletePage() {
    if (
      !isPagedNotebook ||
      isSwitchingPage ||
      !pendingDeletePageId ||
      pages.length <= 1
    ) {
      setPendingDeletePageId(null)
      return
    }

    const targetId = pendingDeletePageId
    setPendingDeletePageId(null)
    setIsSwitchingPage(true)

    try {
      const savedPages = captureCurrentPageSnapshot(pages)
      const {
        pages: nextPages,
        nextActiveId,
        deleted,
      } = deletePageFromList(savedPages, targetId)

      if (deleted && nextActiveId) {
        const nextPage = nextPages.find((p) => p.id === nextActiveId)
        setPages(nextPages)
        setActivePageId(nextActiveId)
        syncAdaptiveToolDefaults(nextPage?.backgroundColor ?? '#FFFFFF')
        await canvasApiRef.current?.loadSnapshot(nextPage?.canvasData ?? null)
        markDirty()
      }
    } finally {
      setIsSwitchingPage(false)
    }
  }

  function handleRenamePage(pageId, nextName) {
    setPages((prev) => renamePageInList(prev, pageId, nextName))
    markDirty()
  }

  function handleMovePage(direction) {
    setPages((prev) => movePageInList(prev, activePage.id, direction))
    markDirty()
  }

  const pendingDeletePage = pendingDeletePageId
    ? pages.find((p) => p.id === pendingDeletePageId)
    : null

  async function handleImageFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    await canvasApiRef.current?.insertImageFile?.(file)
  }

  return (
    <>
      <input
        ref={imageInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        onChange={handleImageFileChange}
        aria-label="Insert image file"
        className="hidden"
      />
      <EditorLayout
        header={
          <EditorHeader
            mode={mode}
            title={title}
            onTitleChange={handleTitleChange}
            onBack={handleBack}
            theme={theme}
            onThemeChange={onThemeChange}
            saveStatus={saveStatus}
            onManualSave={handleManualSave}
            exportState={exportState}
            onExportPdf={handleExportPdf}
            onExportPng={handleExportPng}
            onExportSvg={handleExportSvg}
            hasClipboard={hasClipboard}
            onPaste={() => canvasApiRef.current?.pasteFromClipboard?.()}
            isPropertiesOpen={isPropertiesOpen}
            onToggleProperties={() => setIsPropertiesOpen((prev) => !prev)}
          />
        }
        toolbar={
          <DrawingToolbar
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            onInsertImage={() => imageInputRef.current?.click()}
            mode={mode}
          />
        }
        canvas={
          <EditorCanvas
            mode={mode}
            pageName={activePage?.name}
            pageFormat={activePageFormat}
            logicalWidth={activePage?.logicalWidth}
            logicalHeight={activePage?.logicalHeight}
            paperStyle={paperStyle}
            paperOrientation={paperOrientation}
            canvasBgColor={canvasBgColor}
            brushSettings={brushSettings}
            onSelectionChange={setSelectedObject}
            deleteSignal={deleteSignal}
            selectedStyleUpdate={selectedStyleUpdate}
            viewportTransform={viewportTransform}
            onViewportChange={handleViewportChange}
            onCanvasReady={handleCanvasReady}
            onCanvasModified={markDirty}
            clipboard={clipboard}
            onActivateSelectTool={() => setActiveTool('select')}
            onClipboardNotice={setClipboardNotice}
            onWorkspaceResize={(size) => {
              workspaceSizeRef.current = size
            }}
          />
        }
        properties={
          <PropertiesPanel
            isOpen={isPropertiesOpen}
            onClose={() => setIsPropertiesOpen(false)}
            mode={mode}
            activeTool={activeTool}
            penColor={currentSettings.color}
            onPenColorChange={handleColorChange}
            penThickness={currentSettings.thickness}
            onPenThicknessChange={(thickness) =>
              updateActiveToolSetting({ thickness })
            }
            penOpacity={currentSettings.opacity}
            onPenOpacityChange={(opacity) =>
              updateActiveToolSetting({ opacity })
            }
            shapeSettings={shapeSettings}
            onShapeSettingsChange={handleShapeSettingsChange}
            textSettings={textSettings}
            onTextSettingsChange={(patch) => {
              if (patch.textColor) {
                customizedColorsRef.current.text = true
              }
              setTextSettings((prev) => ({ ...prev, ...patch }))
            }}
            stickySettings={stickySettings}
            onStickySettingsChange={(patch) =>
              setStickySettings((prev) => ({ ...prev, ...patch }))
            }
            blockSettings={blockSettings}
            onBlockSettingsChange={(patch) =>
              setBlockSettings((prev) => ({ ...prev, ...patch }))
            }
            recentColors={recentColors}
            eraserWidth={eraserWidth}
            onEraserWidthChange={setEraserWidth}
            selectedObject={selectedObject}
            onDeleteSelected={() => setDeleteSignal((n) => n + 1)}
            onCopySelected={() => canvasApiRef.current?.copySelected?.()}
            onCutSelected={() => canvasApiRef.current?.cutSelected?.()}
            onDuplicateSelected={() =>
              canvasApiRef.current?.duplicateSelected?.()
            }
            onUpdateSelectedAppearance={handleUpdateSelectedAppearance}
            canvasBgColor={canvasBgColor}
            onCanvasBgColorChange={handleCanvasBgColorChange}
            paperStyle={paperStyle}
            onPaperStyleChange={handlePaperStyleChange}
            paperOrientation={paperOrientation}
            onPaperOrientationChange={handleOrientationChange}
            pageFormat={activePageFormat}
            logicalWidth={activePage?.logicalWidth}
            logicalHeight={activePage?.logicalHeight}
          />
        }
        statusBar={
          <EditorStatusBar
            mode={mode}
            activeTool={activeTool}
            pages={pages}
            activePageId={activePage?.id}
            isSwitchingPage={isSwitchingPage}
            onSelectPage={handleSelectPage}
            onAddPage={handleAddPage}
            onDuplicatePage={handleDuplicatePage}
            onRequestDeletePage={() => setPendingDeletePageId(activePage?.id)}
            onRenamePage={handleRenamePage}
            onMovePage={handleMovePage}
            zoom={viewportTransform.zoom}
            onZoomIn={() => canvasApiRef.current?.zoomIn?.()}
            onZoomOut={() => canvasApiRef.current?.zoomOut?.()}
            onFitToContent={() => canvasApiRef.current?.fitToContent?.()}
          />
        }
      />

      {pendingDeletePage && (
        <DeletePageDialog
          pageName={pendingDeletePage.name}
          onConfirm={handleConfirmDeletePage}
          onCancel={() => setPendingDeletePageId(null)}
        />
      )}

      {showUnsavedDialog && (
        <UnsavedChangesDialog
          isSaving={saveStatus.status === 'saving'}
          error={saveStatus.status === 'failed' ? saveStatus.error : null}
          onSaveAndLeave={handleSaveAndLeave}
          onDiscard={() => {
            setShowUnsavedDialog(false)
            onBack()
          }}
          onCancel={() => setShowUnsavedDialog(false)}
        />
      )}
      {clipboardNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-12 left-1/2 z-50 -translate-x-1/2 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--color-text-primary)] shadow-[var(--shadow-md)]"
        >
          {clipboardNotice.message}
        </div>
      )}
    </>
  )
}
