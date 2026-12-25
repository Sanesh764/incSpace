import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { createInternalClipboard } from '../../canvas/clipboard/clipboardManager.js'
import { createUnifiedHistoryCoordinator } from '../../canvas/history/unifiedHistoryCoordinator.js'
import { DEFAULT_SNAPPING_SETTINGS } from '../../canvas/tools/advancedSelection.js'
import { isEditableEventTarget } from '../../canvas/tools/selectionHelper.js'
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
import { DEFAULT_STYLUS_SETTINGS } from '../../canvas/tools/stylusHelper.js'
import { computePdfFitZoom } from '../../canvas/pdf/pdfValidation.js'
import { IMAGE_FILE_ACCEPT } from '../../canvas/tools/imageHelper.js'
import { DEFAULT_SHAPE_SETTINGS } from '../../canvas/tools/shapeBuilder.js'
import { preferenceRepository } from '../../database/preferenceRepository.js'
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
import {
  enterBrowserFullscreen,
  exitBrowserFullscreen,
  getPresentationBackdropColor,
  isPresentationShortcut,
} from '../../utils/presentationHelper.js'
import { DeletePageDialog } from '../pages/DeletePageDialog.jsx'

const PdfModeBar = lazy(() =>
  import('../pdf/PdfModeBar.jsx').then((m) => ({ default: m.PdfModeBar })),
)
const PdfWorkspace = lazy(() =>
  import('../pdf/PdfWorkspace.jsx').then((m) => ({
    default: m.PdfWorkspace,
  })),
)
const CodeBlockModal = lazy(() =>
  import('./CodeBlockModal.jsx').then((m) => ({ default: m.CodeBlockModal })),
)
const ShapeLibraryPanel = lazy(() =>
  import('./ShapeLibraryPanel.jsx').then((m) => ({
    default: m.ShapeLibraryPanel,
  })),
)
import { PropertiesPanel } from '../properties/PropertiesPanel.jsx'
import { DrawingToolbar } from '../toolbar/DrawingToolbar.jsx'
import { EditorCanvas } from './EditorCanvas.jsx'
import { EditorHeader } from './EditorHeader.jsx'
import { EditorLayout } from './EditorLayout.jsx'
import { EditorStatusBar } from './EditorStatusBar.jsx'
import { LaserPointerOverlay } from './LaserPointerOverlay.jsx'
import { PresentationOverlay } from './PresentationOverlay.jsx'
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
  const isPdfBoard = mode === BOARD_MODES.PDF
  const isPagedNotebook = isPagedNotebookMode(mode)
  const isMultiPage = isPagedNotebook || isPdfBoard
  const initialBg =
    isPdfBoard
      ? '#FFFFFF'
      : isPagedNotebook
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

  // PDF Workspace state
  const [pdfDoc, setPdfDoc] = useState(null)
  const [pdfMode, setPdfMode] = useState('read')
  const [pdfFitMode, setPdfFitMode] = useState('fit-page')
  const [pdfZoom, setPdfZoom] = useState(1.15)
  const [pdfWorkspaceSize, setPdfWorkspaceSize] = useState({ width: 0, height: 0 })
  const [hasSelectableText, setHasSelectableText] = useState(true)
  const [pdfSearchQuery, setPdfSearchQuery] = useState('')
  const [pdfSearchResults, setPdfSearchResults] = useState({
    matches: [],
    totalMatches: 0,
  })
  const [activeMatchIndex, setActiveMatchIndex] = useState(0)
  const [pdfEditTool, setPdfEditTool] = useState('insert-text')
  const [pdfEditFontSize, setPdfEditFontSize] = useState(14)
  const [pdfEditColor, setPdfEditColor] = useState('#171717')
  const [pendingReplaceDraft, setPendingReplaceDraft] = useState(null)
  const pdfSearchInputRef = useRef(null)

  // Classroom Presentation Mode state
  const [isPresentationMode, setIsPresentationMode] = useState(false)
  const [isLaserActive, setIsLaserActive] = useState(false)
  const [presentationBg, setPresentationBg] = useState('default')
  const [codeBlockModalData, setCodeBlockModalData] = useState(null)
  const [stylusSettings, setStylusSettings] = useState(DEFAULT_STYLUS_SETTINGS)
  const [snappingSettings, setSnappingSettings] = useState(DEFAULT_SNAPPING_SETTINGS)
  const [isShapeLibraryOpen, setIsShapeLibraryOpen] = useState(false)
  const [shapeAssistEnabled, setShapeAssistEnabled] = useState(false)
  const [autoExpandEnabled, setAutoExpandEnabled] = useState(true)
  const [favoriteShapeIds, setFavoriteShapeIds] = useState([])
  const [recentShapeIds, setRecentShapeIds] = useState([])

  useEffect(() => {
    let active = true
    Promise.all([
      preferenceRepository.getPreference('inkspace-shape-assist', false),
      preferenceRepository.getPreference('inkspace-auto-expand', true),
      preferenceRepository.getPreference('inkspace-favorite-shapes', []),
      preferenceRepository.getPreference('inkspace-recent-shapes', []),
    ])
      .then(([assist, autoExpand, favorites, recents]) => {
        if (!active) return
        if (typeof assist === 'boolean') setShapeAssistEnabled(assist)
        if (typeof autoExpand === 'boolean') setAutoExpandEnabled(autoExpand)
        if (Array.isArray(favorites)) setFavoriteShapeIds(favorites)
        if (Array.isArray(recents)) setRecentShapeIds(recents)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const handleToggleShapeAssist = (nextValue) => {
    const resolved = Boolean(nextValue)
    setShapeAssistEnabled(resolved)
    preferenceRepository
      .setPreference('inkspace-shape-assist', resolved)
      .catch(() => {})
  }

  const handleToggleAutoExpand = (nextValue) => {
    const resolved = Boolean(nextValue)
    setAutoExpandEnabled(resolved)
    preferenceRepository
      .setPreference('inkspace-auto-expand', resolved)
      .catch(() => {})
  }

  const handleToggleFavoriteShape = (shapeId) => {
    if (!shapeId) return
    setFavoriteShapeIds((prev) => {
      const next = prev.includes(shapeId)
        ? prev.filter((id) => id !== shapeId)
        : [shapeId, ...prev]
      preferenceRepository
        .setPreference('inkspace-favorite-shapes', next)
        .catch(() => {})
      return next
    })
  }

  const handleInsertLibraryShape = (shapeId) => {
    if (!shapeId) return
    if (isPdfBoard) {
      setPdfMode('annotate')
    }
    canvasApiRef.current?.insertLibraryShape?.(shapeId)
    setRecentShapeIds((prev) => {
      const next = [shapeId, ...prev.filter((id) => id !== shapeId)].slice(
        0,
        12,
      )
      preferenceRepository
        .setPreference('inkspace-recent-shapes', next)
        .catch(() => {})
      return next
    })
    setIsShapeLibraryOpen(false)
  }
  const [stylusTelemetry, setStylusTelemetry] = useState({
    pointerType: 'mouse',
    hasPressure: false,
    lastPressure: null,
    tiltX: 0,
    tiltY: 0,
  })
  const savedPdfViewRef = useRef(null)
  const wasBrowserFullscreenRef = useRef(false)

  const canvasApiRef = useRef(null)
  const imageInputRef = useRef(null)
  const workspaceSizeRef = useRef({ width: 0, height: 0 })
  const saveControllerRef = useRef(null)
  const hasInitializedCanvasOnceRef = useRef(false)
  const [historyManager] = useState(() => createUnifiedHistoryCoordinator())
  const isApplyingHistoryRef = useRef(false)
  const [historyStatus, setHistoryStatus] = useState({
    canUndo: false,
    canRedo: false,
  })
  const undoRef = useRef(null)
  const redoRef = useRef(null)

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
          ? 'Untitled InkSpace Pages'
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

      if (isPagedNotebookMode(s.mode) || s.mode === BOARD_MODES.PDF) {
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

  // Load PDF.js document when opening a PDF Workspace board
  useEffect(() => {
    if (!isPdfBoard || !initialBoardData.pdfDocument?.pdfBlob) {
      return undefined
    }
    let active = true
    let loaded = null
    import('../../canvas/pdf/pdfEngine.js')
      .then(({ loadPdfDocument }) =>
        loadPdfDocument(initialBoardData.pdfDocument.pdfBlob),
      )
      .then((res) => {
        loaded = res.pdfDoc
        if (active) {
          setPdfDoc(res.pdfDoc)
        } else {
          res.pdfDoc.cleanup?.().catch(() => {})
        }
      })
      .catch((err) => {
        if (active) {
          setClipboardNotice({
            type: 'error',
            message: err?.message || 'Failed to load PDF document.',
          })
        }
      })

    return () => {
      active = false
      if (loaded) {
        loaded.cleanup?.().catch(() => {})
      }
    }
  }, [isPdfBoard, initialBoardData.pdfDocument])

  // Run PDF text search when query changes
  useEffect(() => {
    if (!isPdfBoard || !pdfDoc || !pdfSearchQuery.trim()) {
      return undefined
    }
    let active = true
    import('../../canvas/pdf/pdfEngine.js').then(({ searchPdfDocument }) =>
      searchPdfDocument(pdfDoc, pdfSearchQuery).then((res) => {
        if (active) {
          setPdfSearchResults(res)
          setActiveMatchIndex(0)
        }
      }),
    )
    return () => {
      active = false
    }
  }, [isPdfBoard, pdfDoc, pdfSearchQuery])

  // Ctrl+S / Cmd+S manual save shortcut & Ctrl+F PDF search shortcut
  useEffect(() => {
    const handleSaveShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        saveControllerRef.current?.saveNow(() => buildSnapshotRef.current?.())
        return
      }
      if (
        isPdfBoard &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'f'
      ) {
        event.preventDefault()
        pdfSearchInputRef.current?.focus()
        pdfSearchInputRef.current?.select()
        return
      }
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !isEditableEventTarget(event.target) &&
        !canvasApiRef.current?.isEditingText?.()
      ) {
        const lowerKey = event.key.toLowerCase()
        if (lowerKey === 'z' && !event.shiftKey) {
          event.preventDefault()
          undoRef.current?.()
          return
        }
        if (lowerKey === 'y' || (lowerKey === 'z' && event.shiftKey)) {
          event.preventDefault()
          redoRef.current?.()
          return
        }
      }
      if (isPresentationShortcut(event)) {
        const tag = event.target?.tagName?.toUpperCase?.() ?? ''
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          event.target?.isContentEditable
        ) {
          return
        }
        event.preventDefault()
        if (isPresentationMode) {
          setIsLaserActive(false)
          setIsPresentationMode(false)
          if (isPdfBoard && savedPdfViewRef.current) {
            setPdfFitMode(savedPdfViewRef.current.fitMode)
            setPdfZoom(savedPdfViewRef.current.zoom)
            savedPdfViewRef.current = null
          }
          exitBrowserFullscreen()
        } else {
          if (isPdfBoard) {
            savedPdfViewRef.current = { fitMode: pdfFitMode, zoom: pdfZoom }
            setPdfFitMode('fit-page')
          }
          setIsPresentationMode(true)
          enterBrowserFullscreen().then((entered) => {
            wasBrowserFullscreenRef.current = entered
          })
        }
      }
    }
    window.addEventListener('keydown', handleSaveShortcut)
    return () => {
      window.removeEventListener('keydown', handleSaveShortcut)
    }
  }, [isPdfBoard, isPresentationMode, pdfFitMode, pdfZoom])

  // Sync Presentation Mode if user exits browser fullscreen via Escape
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (
        typeof document !== 'undefined' &&
        !document.fullscreenElement &&
        wasBrowserFullscreenRef.current
      ) {
        wasBrowserFullscreenRef.current = false
        setIsLaserActive(false)
        setIsPresentationMode(false)
        if (isPdfBoard && savedPdfViewRef.current) {
          setPdfFitMode(savedPdfViewRef.current.fitMode)
          setPdfZoom(savedPdfViewRef.current.zoom)
          savedPdfViewRef.current = null
        }
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [isPdfBoard])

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
      stylusSettings,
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
      stylusSettings,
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

  const historyScopeKey =
    isPagedNotebook || isPdfBoard ? (activePage?.id ?? 'page-0') : 'infinite'

  const lastValidSnapshotRef = useRef(null)
  const historyFaultRef = useRef({ halted: false, lastMessage: '', lastTime: 0 })
  const [recoveryNotice, setRecoveryNotice] = useState(null)

  function reportRecoverableEditorError(err, source = 'editor') {
    try {
      const msg =
        err?.message ||
        (typeof err === 'string' ? err : 'Unexpected canvas operation error.')
      const now = Date.now()
      const fault = historyFaultRef.current
      if (fault.lastMessage === msg && now - fault.lastTime < 2500) {
        return
      }
      fault.lastMessage = msg
      fault.lastTime = now
      if (
        source === 'snapshot' ||
        source === 'object:modified' ||
        err instanceof RangeError ||
        /Maximum call stack/i.test(msg)
      ) {
        fault.halted = true
      }
      setRecoveryNotice({
        message: `Canvas operation interrupted (${source}): ${msg}`,
        hasBackupSnapshot: Boolean(lastValidSnapshotRef.current),
      })
    } catch {
      // Never allow error reporting itself to throw
    }
  }

  async function handleRecoverLastValidSnapshot() {
    const valid = lastValidSnapshotRef.current
    historyFaultRef.current.halted = false
    historyFaultRef.current.lastMessage = ''
    setRecoveryNotice(null)
    if (valid && canvasApiRef.current?.loadSnapshot) {
      isApplyingHistoryRef.current = true
      try {
        await canvasApiRef.current.loadSnapshot(valid)
      } catch {
        // Keep notice dismissed; user can still use Back or Reopen Saved
      } finally {
        isApplyingHistoryRef.current = false
      }
    }
  }

  useEffect(() => {
    const isEditorOriginError = (err, message = '') => {
      if (err instanceof RangeError || /Maximum call stack/i.test(message)) {
        return true
      }
      const stack = String(err?.stack || '')
      return /fabric|canvasSnapshot|FabricCanvasSurface|advancedSelection|historyManager|Editor\.jsx/i.test(
        `${message}\n${stack}`,
      )
    }

    const onWindowError = (event) => {
      try {
        const msg = String(event?.message || event?.error?.message || '')
        if (isEditorOriginError(event?.error, msg)) {
          reportRecoverableEditorError(event?.error || msg, 'runtime')
        }
      } catch {
        // Never throw inside global error listener
      }
    }

    const onUnhandledRejection = (event) => {
      try {
        const reason = event?.reason
        const msg = String(reason?.message || reason || '')
        if (isEditorOriginError(reason, msg)) {
          reportRecoverableEditorError(reason, 'async')
        }
      } catch {
        // Never throw inside global rejection listener
      }
    }

    window.addEventListener('error', onWindowError)
    window.addEventListener('unhandledrejection', onUnhandledRejection)
    return () => {
      window.removeEventListener('error', onWindowError)
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [])

  function buildHistoryEntry(overrides = {}) {
    const hasExplicitCanvasData = 'canvasData' in overrides
    const captured = hasExplicitCanvasData
      ? overrides.canvasData
      : (canvasApiRef.current?.getSnapshot({ preserveSelection: true }) ?? null)

    if (captured && typeof captured === 'object') {
      lastValidSnapshotRef.current = captured
    }

    return {
      canvasData: captured,
      _snapshotFailed: !hasExplicitCanvasData && captured === null,
      backgroundColor:
        'backgroundColor' in overrides
          ? overrides.backgroundColor
          : canvasBgColor,
      paperPattern:
        'paperPattern' in overrides ? overrides.paperPattern : paperStyle,
      orientation:
        'orientation' in overrides ? overrides.orientation : paperOrientation,
      editOperations:
        'editOperations' in overrides
          ? overrides.editOperations
          : isPdfBoard
            ? (activePage?.editOperations ?? [])
            : null,
    }
  }

  function handleCanvasModified(options = {}) {
    markDirty()
    const shouldCommit = options?.commitHistory !== false
    if (
      !shouldCommit ||
      isApplyingHistoryRef.current ||
      historyFaultRef.current.halted
    ) {
      return
    }
    try {
      const entry = buildHistoryEntry()
      if (entry._snapshotFailed) {
        return
      }
      delete entry._snapshotFailed
      const nextStatus = historyManager.recordCanvas(
        historyScopeKey,
        entry,
        { useTimeline: isPagedNotebook },
      )
      setHistoryStatus({
        canUndo: nextStatus.canUndo,
        canRedo: nextStatus.canRedo,
      })
    } catch (err) {
      reportRecoverableEditorError(err, 'history')
    }
  }

  async function applyHistoryTransition(direction) {
    if (isApplyingHistoryRef.current || isSwitchingPage) {
      return
    }
    const result =
      direction === 'undo'
        ? historyManager.undo(historyScopeKey, { useTimeline: isPagedNotebook })
        : historyManager.redo(historyScopeKey, { useTimeline: isPagedNotebook })
    if (!result) {
      return
    }

    isApplyingHistoryRef.current = true
    try {
      const { canUndo, canRedo } = result

      if (result.kind === 'page-structure') {
        const restoredPages = result.pages
        const targetPage =
          restoredPages.find((p) => p.id === result.activePageId) ??
          restoredPages[0]
        setPages(restoredPages)
        if (targetPage) {
          setActivePageId(targetPage.id)
          syncAdaptiveToolDefaults(targetPage.backgroundColor ?? '#FFFFFF')
          await canvasApiRef.current?.loadSnapshot(targetPage.canvasData ?? null)
        }
        setHistoryStatus({ canUndo, canRedo })
        markDirty()
        return
      }

      const { state, scopeKey } = result
      if (isPagedNotebook || isPdfBoard) {
        const targetId = scopeKey || activePage.id
        const targetPage =
          pages.find((p) => p.id === targetId) ?? activePage
        const nextBg = state.backgroundColor ?? targetPage.backgroundColor
        setPages((prev) =>
          updatePageInList(prev, targetId, {
            canvasData: state.canvasData ?? null,
            backgroundColor: nextBg,
            paperPattern: state.paperPattern ?? targetPage.paperPattern,
            orientation: state.orientation ?? targetPage.orientation,
            ...(isPdfBoard
              ? { editOperations: state.editOperations ?? [] }
              : {}),
          }),
        )
        if (targetId !== activePage.id) {
          setActivePageId(targetId)
        }
        if (!isPdfBoard) {
          syncAdaptiveToolDefaults(nextBg)
        }
      } else {
        if (state.backgroundColor) {
          setInfiniteBgColor(state.backgroundColor)
          syncAdaptiveToolDefaults(state.backgroundColor)
        }
        if (state.paperPattern) {
          setInfinitePattern(state.paperPattern)
        }
      }

      await canvasApiRef.current?.loadSnapshot(state.canvasData ?? null)
      setHistoryStatus({ canUndo, canRedo })
      markDirty()
    } finally {
      isApplyingHistoryRef.current = false
    }
  }

  function handleUndo() {
    applyHistoryTransition('undo')
  }

  function handleRedo() {
    applyHistoryTransition('redo')
  }

  useEffect(() => {
    undoRef.current = handleUndo
    redoRef.current = handleRedo
  })

  function handleCanvasBgColorChange(nextColor) {
    if (isPagedNotebook || isPdfBoard) {
      setPages((prev) =>
        updatePageInList(prev, activePage.id, { backgroundColor: nextColor }),
      )
    } else {
      setInfiniteBgColor(nextColor)
    }
    syncAdaptiveToolDefaults(nextColor)
    const nextStatus = historyManager.recordCanvas(
      historyScopeKey,
      buildHistoryEntry({ backgroundColor: nextColor }),
      { useTimeline: isPagedNotebook },
    )
    setHistoryStatus({
      canUndo: nextStatus.canUndo,
      canRedo: nextStatus.canRedo,
    })
    markDirty()
  }

  function handlePaperStyleChange(nextStyle) {
    if (isPagedNotebook || isPdfBoard) {
      setPages((prev) =>
        updatePageInList(prev, activePage.id, { paperPattern: nextStyle }),
      )
    } else {
      setInfinitePattern(nextStyle)
    }
    const nextStatus = historyManager.recordCanvas(
      historyScopeKey,
      buildHistoryEntry({ paperPattern: nextStyle }),
      { useTimeline: isPagedNotebook },
    )
    setHistoryStatus({
      canUndo: nextStatus.canUndo,
      canRedo: nextStatus.canRedo,
    })
    markDirty()
  }

  function handleOrientationChange(nextOrientation) {
    if (isPagedNotebook || isPdfBoard) {
      setPages((prev) =>
        updatePageInList(prev, activePage.id, { orientation: nextOrientation }),
      )
      const nextStatus = historyManager.recordCanvas(
        historyScopeKey,
        buildHistoryEntry({ orientation: nextOrientation }),
        { useTimeline: isPagedNotebook },
      )
      setHistoryStatus({
        canUndo: nextStatus.canUndo,
        canRedo: nextStatus.canRedo,
      })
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

    if (isPagedNotebook || isPdfBoard) {
      const currentPage =
        (latestStateRef.current?.pages ?? pages).find(
          (p) => p.id === (latestStateRef.current?.activePageId ?? activePageId),
        ) ?? activePage
      await api.loadSnapshot(currentPage?.canvasData ?? null)
      historyManager.initScope(
        currentPage?.id ?? historyScopeKey,
        {
          canvasData: currentPage?.canvasData ?? null,
          backgroundColor: currentPage?.backgroundColor ?? '#FFFFFF',
          paperPattern: currentPage?.paperPattern ?? 'lined',
          orientation: currentPage?.orientation ?? 'portrait',
          editOperations: isPdfBoard
            ? (currentPage?.editOperations ?? [])
            : null,
        },
      )
      setHistoryStatus(
        historyManager.getStatus(currentPage?.id ?? historyScopeKey, {
          useTimeline: isPagedNotebook,
        }),
      )
    } else {
      const initialData = initialBoardData.canvasState?.canvasData ?? null
      await api.loadSnapshot(initialData)
      if (initialBoardData.canvasState?.viewportTransform) {
        api.setViewportTransform(initialBoardData.canvasState.viewportTransform)
      }
      historyManager.initScope('infinite', {
        canvasData: initialData,
        backgroundColor: infiniteBgColor,
        paperPattern: infinitePattern,
        orientation: 'portrait',
        editOperations: null,
      })
      setHistoryStatus(historyManager.getStatus('infinite'))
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
    if ((!isPagedNotebook && !isPdfBoard) || exportState.status === 'exporting') {
      return
    }

    setExportState({
      status: 'exporting',
      format: 'PDF',
      progress: { current: 1, total: pages.length },
      message: null,
    })

    try {
      const liveCanvasSnapshot = canvasApiRef.current?.getSnapshot() ?? null

      if (isPdfBoard) {
        const { exportPdfWorkspace } = await import(
          '../../canvas/export/pdfWorkspaceExporter.js'
        )
        const result = await exportPdfWorkspace({
          boardName: title.trim() || 'Untitled PDF',
          pdfBlob: initialBoardData.pdfDocument?.pdfBlob,
          pdfDoc,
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
          message:
            result.flattenedPagesCount > 0
              ? `Exported ${result.pageCount}p (${result.flattenedPagesCount} flattened)`
              : `Exported ${result.pageCount}p PDF`,
        })
        return
      }

      const { exportNotebookAsPdf } = await import(
        '../../canvas/export/notebookPdfExporter.js'
      )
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
        message: error?.message || 'Failed to export PDF.',
      })
    }
  }

  async function handleExportPng() {
    if ((!isPagedNotebook && !isPdfBoard) || exportState.status === 'exporting') {
      return
    }

    setExportState({
      status: 'exporting',
      format: 'PNG',
      progress: { current: 1, total: 1 },
      message: null,
    })

    try {
      const liveCanvasSnapshot = canvasApiRef.current?.getSnapshot() ?? null

      if (isPdfBoard) {
        const { exportPdfPageAsPng } = await import(
          '../../canvas/export/pdfWorkspaceExporter.js'
        )
        await exportPdfPageAsPng({
          boardName: title.trim() || 'Untitled PDF',
          page: activePage,
          pdfDoc,
          liveCanvasSnapshot,
        })
        setExportState({
          status: 'success',
          format: 'PNG',
          progress: null,
          message: 'PNG exported',
        })
        return
      }

      const { exportNotebookPageAsPng } = await import(
        '../../canvas/export/notebookPngExporter.js'
      )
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
      !isMultiPage ||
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
      if (!isPdfBoard) {
        syncAdaptiveToolDefaults(targetPage.backgroundColor)
      }
      await canvasApiRef.current?.loadSnapshot(targetPage.canvasData)
      historyManager.initScope(targetPage.id, {
        canvasData: targetPage.canvasData ?? null,
        backgroundColor: targetPage.backgroundColor ?? '#FFFFFF',
        paperPattern: targetPage.paperPattern ?? 'lined',
        orientation: targetPage.orientation ?? 'portrait',
        editOperations: isPdfBoard ? (targetPage.editOperations ?? []) : null,
      })
      const nextStatus = historyManager.getStatus(targetPage.id, {
        useTimeline: isPagedNotebook,
      })
      setHistoryStatus({
        canUndo: nextStatus.canUndo,
        canRedo: nextStatus.canRedo,
      })
      markDirty()
    } finally {
      setIsSwitchingPage(false)
    }
  }

  function handlePdfEditOperationsChange(nextOps) {
    setPages((prev) =>
      updatePageInList(prev, activePage.id, { editOperations: nextOps }),
    )
    const nextStatus = historyManager.recordCanvas(
      historyScopeKey,
      buildHistoryEntry({ editOperations: nextOps }),
      { useTimeline: false },
    )
    setHistoryStatus({
      canUndo: nextStatus.canUndo,
      canRedo: nextStatus.canRedo,
    })
    markDirty()
  }

  function handleCopySelectedPdfText() {
    const selected = window.getSelection?.()?.toString() ?? ''
    if (!selected) {
      setClipboardNotice({
        type: 'info',
        message: 'Select text on the PDF page first, then copy.',
      })
      return
    }
    navigator.clipboard?.writeText?.(selected).then(
      () => {
        setClipboardNotice({
          type: 'info',
          message: 'Copied selected PDF text.',
        })
      },
      () => {
        setClipboardNotice({
          type: 'info',
          message: 'Press Ctrl+C / Cmd+C to copy the selected PDF text.',
        })
      },
    )
  }

  function handleReplaceSelectedPdfText() {
    const sel = window.getSelection?.()
    const selectedText = sel?.toString()?.trim() ?? ''
    if (!selectedText || sel.rangeCount === 0) {
      setClipboardNotice({
        type: 'info',
        message: 'Select PDF text first, then click Replace Text.',
      })
      return
    }
    const range = sel.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    const containerRect = document
      .querySelector('[aria-label^="PDF "]')
      ?.getBoundingClientRect()

    const left = containerRect
      ? Math.max(0, (rect.left - containerRect.left) / effectivePdfZoom)
      : 40
    const top = containerRect
      ? Math.max(0, (rect.top - containerRect.top) / effectivePdfZoom)
      : 40
    const width = Math.max(40, rect.width / effectivePdfZoom)
    const height = Math.max(16, rect.height / effectivePdfZoom)

    setPendingReplaceDraft({
      originalText: selectedText,
      newText: selectedText,
      left,
      top,
      width,
      height,
      fontSize: pdfEditFontSize,
      color: pdfEditColor,
      backgroundColor: '#FFFFFF',
    })
  }

  function handlePdfSearchQueryChange(nextQuery) {
    setPdfSearchQuery(nextQuery)
    if (!nextQuery.trim()) {
      setPdfSearchResults({ matches: [], totalMatches: 0 })
      setActiveMatchIndex(0)
    }
  }

  function handleNavigatePdfMatch(direction) {
    const matches = pdfSearchResults.matches
    if (!matches || matches.length === 0) return
    const nextIdx =
      direction === 'prev'
        ? (activeMatchIndex - 1 + matches.length) % matches.length
        : (activeMatchIndex + 1) % matches.length
    setActiveMatchIndex(nextIdx)
    const matchPage = pages.find((p) => p.pageIndex === matches[nextIdx].pageIndex)
    if (matchPage && matchPage.id !== activePage?.id) {
      handleSelectPage(matchPage.id)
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
      historyManager.initScope(newPage.id, {
        canvasData: null,
        backgroundColor: newPage.backgroundColor,
        paperPattern: newPage.paperPattern,
        orientation: newPage.orientation,
        editOperations: null,
      })
      const nextStatus = historyManager.recordPageStructure(
        { pages: savedPages, activePageId: activePage.id },
        { pages: nextPages, activePageId: newPage.id },
      )
      setHistoryStatus({
        canUndo: nextStatus.canUndo,
        canRedo: nextStatus.canRedo,
      })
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
        historyManager.initScope(newPage.id, {
          canvasData: newPage.canvasData ?? null,
          backgroundColor: newPage.backgroundColor,
          paperPattern: newPage.paperPattern,
          orientation: newPage.orientation,
          editOperations: null,
        })
        const nextStatus = historyManager.recordPageStructure(
          { pages: savedPages, activePageId: activePage.id },
          { pages: nextPages, activePageId: newPage.id },
        )
        setHistoryStatus({
          canUndo: nextStatus.canUndo,
          canRedo: nextStatus.canRedo,
        })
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
        historyManager.initScope(nextActiveId, {
          canvasData: nextPage?.canvasData ?? null,
          backgroundColor: nextPage?.backgroundColor ?? '#FFFFFF',
          paperPattern: nextPage?.paperPattern ?? 'lined',
          orientation: nextPage?.orientation ?? 'portrait',
          editOperations: null,
        })
        const nextStatus = historyManager.recordPageStructure(
          { pages: savedPages, activePageId: activePage.id },
          { pages: nextPages, activePageId: nextActiveId },
        )
        setHistoryStatus({
          canUndo: nextStatus.canUndo,
          canRedo: nextStatus.canRedo,
        })
        markDirty()
      }
    } finally {
      setIsSwitchingPage(false)
    }
  }

  function handleRenamePage(pageId, nextName) {
    const nextPages = renamePageInList(pages, pageId, nextName)
    if (nextPages === pages) return
    setPages(nextPages)
    const nextStatus = historyManager.recordPageStructure(
      { pages, activePageId: activePage.id },
      { pages: nextPages, activePageId: activePage.id },
    )
    setHistoryStatus({
      canUndo: nextStatus.canUndo,
      canRedo: nextStatus.canRedo,
    })
    markDirty()
  }

  function handleMovePage(direction) {
    const nextPages = movePageInList(pages, activePage.id, direction)
    if (nextPages === pages) return
    setPages(nextPages)
    const nextStatus = historyManager.recordPageStructure(
      { pages, activePageId: activePage.id },
      { pages: nextPages, activePageId: activePage.id },
    )
    setHistoryStatus({
      canUndo: nextStatus.canUndo,
      canRedo: nextStatus.canRedo,
    })
    markDirty()
  }

  const pendingDeletePage = pendingDeletePageId
    ? pages.find((p) => p.id === pendingDeletePageId)
    : null

  const effectivePdfZoom =
    isPdfBoard && pdfFitMode !== 'custom'
      ? computePdfFitZoom({
          pageWidth: activePage?.width,
          pageHeight: activePage?.height,
          workspaceWidth: pdfWorkspaceSize.width,
          workspaceHeight: pdfWorkspaceSize.height,
          fitMode: pdfFitMode,
        })
      : pdfZoom

  const effectiveBrushSettings = useMemo(() => {
    if (isLaserActive || (isPdfBoard && pdfMode !== 'annotate')) {
      return { ...brushSettings, activeTool: null }
    }
    return brushSettings
  }, [isLaserActive, isPdfBoard, pdfMode, brushSettings])

  function enterPresentation() {
    if (isPdfBoard) {
      savedPdfViewRef.current = { fitMode: pdfFitMode, zoom: pdfZoom }
      setPdfFitMode('fit-page')
    }
    setIsPresentationMode(true)
    enterBrowserFullscreen().then((entered) => {
      wasBrowserFullscreenRef.current = entered
    })
  }

  function exitPresentation() {
    setIsLaserActive(false)
    setIsPresentationMode(false)
    if (isPdfBoard && savedPdfViewRef.current) {
      setPdfFitMode(savedPdfViewRef.current.fitMode)
      setPdfZoom(savedPdfViewRef.current.zoom)
      savedPdfViewRef.current = null
    }
    exitBrowserFullscreen()
  }

  function handleSelectDrawingTool(nextTool) {
    setIsLaserActive(false)
    if (isPdfBoard && nextTool) {
      setPdfMode('annotate')
    }
    setActiveTool(nextTool)
  }

  function handlePdfModeChange(nextPdfMode) {
    setIsLaserActive(false)
    setPdfMode(nextPdfMode)
    if (nextPdfMode === 'annotate' && !activeTool) {
      setActiveTool('pen')
    }
  }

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
        presentationBackdropColor={
          isPresentationMode
            ? getPresentationBackdropColor(presentationBg)
            : null
        }
        header={
          !isPresentationMode ? (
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
              canUndo={historyStatus.canUndo}
              canRedo={historyStatus.canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onEnterPresentation={enterPresentation}
              isPropertiesOpen={isPropertiesOpen}
              onToggleProperties={() => setIsPropertiesOpen((prev) => !prev)}
            />
          ) : null
        }
        toolbar={
          !isPresentationMode ? (
            <DrawingToolbar
              activeTool={
                isPdfBoard && pdfMode !== 'annotate' ? null : activeTool
              }
              onSelectTool={handleSelectDrawingTool}
              onInsertImage={() => {
                if (isPdfBoard) {
                  setPdfMode('annotate')
                }
                imageInputRef.current?.click()
              }}
              onOpenCodeBlock={() => {
                if (isPdfBoard) {
                  setPdfMode('annotate')
                }
                setCodeBlockModalData({ isEditing: false })
              }}
              isShapeLibraryOpen={isShapeLibraryOpen}
              onToggleShapeLibrary={() => {
                if (isPdfBoard) {
                  setPdfMode('annotate')
                }
                setIsShapeLibraryOpen((prev) => !prev)
              }}
              shapeAssistEnabled={shapeAssistEnabled}
              onToggleShapeAssist={handleToggleShapeAssist}
              mode={mode}
            />
          ) : null
        }
        canvas={
          <>
            {isPdfBoard ? (
              <Suspense fallback={null}>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {!isPresentationMode && (
                  <PdfModeBar
                    pdfMode={pdfMode}
                    onPdfModeChange={handlePdfModeChange}
                    hasSelectableText={hasSelectableText}
                    searchQuery={pdfSearchQuery}
                    onSearchQueryChange={handlePdfSearchQueryChange}
                    searchMatchesCount={pdfSearchResults.totalMatches}
                    activeMatchIndex={activeMatchIndex}
                    onPrevMatch={() => handleNavigatePdfMatch('prev')}
                    onNextMatch={() => handleNavigatePdfMatch('next')}
                    onClearSearch={() => handlePdfSearchQueryChange('')}
                    searchInputRef={pdfSearchInputRef}
                    onCopySelectedPdfText={handleCopySelectedPdfText}
                    editTool={pdfEditTool}
                    onEditToolChange={setPdfEditTool}
                    editFontSize={pdfEditFontSize}
                    onEditFontSizeChange={setPdfEditFontSize}
                    editColor={pdfEditColor}
                    onEditColorChange={setPdfEditColor}
                    onReplaceSelectedText={handleReplaceSelectedPdfText}
                    hasPageEdits={
                      Array.isArray(activePage?.editOperations) &&
                      activePage.editOperations.length > 0
                    }
                    onDiscardPageEdits={() => handlePdfEditOperationsChange([])}
                  />
                )}
                <PdfWorkspace
                  pdfDoc={pdfDoc}
                  page={activePage}
                  pdfZoom={effectivePdfZoom}
                  pdfMode={pdfMode}
                  editTool={pdfEditTool}
                  editFontSize={pdfEditFontSize}
                  editColor={pdfEditColor}
                  searchMatchesOnPage={pdfSearchResults.matches.filter(
                    (m) => m.pageIndex === (activePage?.pageIndex ?? 0),
                  )}
                  activeMatchOnPage={
                    pdfSearchResults.matches[activeMatchIndex]?.pageIndex ===
                    (activePage?.pageIndex ?? 0)
                      ? pdfSearchResults.matches[activeMatchIndex]
                      : null
                  }
                  onSelectableTextStatus={setHasSelectableText}
                  onEditOperationsChange={handlePdfEditOperationsChange}
                  onWorkspaceResize={setPdfWorkspaceSize}
                  pendingReplaceDraft={pendingReplaceDraft}
                  onCancelReplaceDraft={() => setPendingReplaceDraft(null)}
                  onConfirmReplaceDraft={(draft) => {
                    if (!draft.apply) {
                      setPendingReplaceDraft(draft)
                      return
                    }
                    const newOp = {
                      id: `replace-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      type: 'replace-text',
                      left: draft.left,
                      top: draft.top,
                      width: draft.width,
                      height: draft.height,
                      originalText: draft.originalText,
                      newText: draft.newText,
                      fontSize: draft.fontSize,
                      color: draft.color,
                      backgroundColor: draft.backgroundColor,
                    }
                    handlePdfEditOperationsChange([
                      ...(activePage?.editOperations ?? []),
                      newOp,
                    ])
                    setPendingReplaceDraft(null)
                  }}
                  brushSettings={effectiveBrushSettings}
                  onSelectionChange={setSelectedObject}
                  deleteSignal={deleteSignal}
                  selectedStyleUpdate={selectedStyleUpdate}
                  onCanvasReady={handleCanvasReady}
                  onCanvasModified={handleCanvasModified}
                  clipboard={clipboard}
                  onActivateSelectTool={() => setActiveTool('select')}
                  onClipboardNotice={setClipboardNotice}
                  onStylusTelemetry={setStylusTelemetry}
                  onEditCodeBlock={(summary) =>
                    setCodeBlockModalData({ ...summary, isEditing: true })
                  }
                  snappingSettings={snappingSettings}
                  shapeAssistEnabled={shapeAssistEnabled}
                  onCanvasError={reportRecoverableEditorError}
                />
              </div>
              </Suspense>
            ) : (
              <EditorCanvas
                mode={mode}
                pageName={activePage?.name}
                pageFormat={activePageFormat}
                logicalWidth={activePage?.logicalWidth}
                logicalHeight={activePage?.logicalHeight}
                paperStyle={paperStyle}
                paperOrientation={paperOrientation}
                canvasBgColor={canvasBgColor}
                brushSettings={effectiveBrushSettings}
                onSelectionChange={setSelectedObject}
                deleteSignal={deleteSignal}
                selectedStyleUpdate={selectedStyleUpdate}
                viewportTransform={viewportTransform}
                onViewportChange={handleViewportChange}
                onCanvasReady={handleCanvasReady}
                onCanvasModified={handleCanvasModified}
                clipboard={clipboard}
                onActivateSelectTool={() => setActiveTool('select')}
                onClipboardNotice={setClipboardNotice}
                onStylusTelemetry={setStylusTelemetry}
                onEditCodeBlock={(summary) =>
                  setCodeBlockModalData({ ...summary, isEditing: true })
                }
                snappingSettings={snappingSettings}
                shapeAssistEnabled={shapeAssistEnabled}
                autoExpandEnabled={autoExpandEnabled}
                onCanvasError={reportRecoverableEditorError}
                onWorkspaceResize={(size) => {
                  workspaceSizeRef.current = size
                }}
              />
            )}
            <LaserPointerOverlay active={isPresentationMode && isLaserActive} />
          </>
        }
        properties={
          !isPresentationMode && (!isPdfBoard || pdfMode === 'annotate') ? (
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
              stylusSettings={stylusSettings}
              stylusTelemetry={stylusTelemetry}
              onStylusSettingsChange={(patch) =>
                setStylusSettings((prev) => ({ ...prev, ...patch }))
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
              onEditCodeBlock={(summary) =>
                setCodeBlockModalData({ ...summary, isEditing: true })
              }
              onRunDsaAction={(action, payload) =>
                canvasApiRef.current?.runDsaAction?.(action, payload)
              }
              onGroupSelected={() => canvasApiRef.current?.groupSelected?.()}
              onUngroupSelected={() => canvasApiRef.current?.ungroupSelected?.()}
              onAlignSelected={(alignment) =>
                canvasApiRef.current?.alignSelected?.(alignment)
              }
              onApplyBulkOpacity={(val) =>
                canvasApiRef.current?.applyBulkOpacity?.(val)
              }
              shapeAssistEnabled={shapeAssistEnabled}
              onToggleShapeAssist={handleToggleShapeAssist}
              onUpdateLibraryShape={(patch) =>
                canvasApiRef.current?.updateSelectedLibraryShape?.(patch)
              }
              snappingSettings={snappingSettings}
              onSnappingSettingsChange={(patch) =>
                setSnappingSettings((prev) => ({ ...prev, ...patch }))
              }
              autoExpandEnabled={autoExpandEnabled}
              onToggleAutoExpand={handleToggleAutoExpand}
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
          ) : null
        }
        statusBar={
          !isPresentationMode ? (
            <EditorStatusBar
              mode={mode}
              pdfMode={pdfMode}
              pdfDoc={pdfDoc}
              pdfFitMode={pdfFitMode}
              onPdfFitModeChange={(nextFit) => setPdfFitMode(nextFit)}
              activeTool={
                isPdfBoard && pdfMode !== 'annotate' ? null : activeTool
              }
              pages={pages}
              activePageId={activePage?.id}
              isSwitchingPage={isSwitchingPage}
              onSelectPage={handleSelectPage}
              onAddPage={handleAddPage}
              onDuplicatePage={handleDuplicatePage}
              onRequestDeletePage={() => setPendingDeletePageId(activePage?.id)}
              onRenamePage={handleRenamePage}
              onMovePage={handleMovePage}
              zoom={isPdfBoard ? effectivePdfZoom : viewportTransform.zoom}
              onZoomIn={() => {
                if (isPdfBoard) {
                  setPdfFitMode('custom')
                  setPdfZoom(
                    Math.min(3, Number((effectivePdfZoom + 0.15).toFixed(2))),
                  )
                } else {
                  canvasApiRef.current?.zoomIn?.()
                }
              }}
              onZoomOut={() => {
                if (isPdfBoard) {
                  setPdfFitMode('custom')
                  setPdfZoom(
                    Math.max(0.35, Number((effectivePdfZoom - 0.15).toFixed(2))),
                  )
                } else {
                  canvasApiRef.current?.zoomOut?.()
                }
              }}
              onFitToContent={() => canvasApiRef.current?.fitToContent?.()}
            />
          ) : null
        }
      />

      {isPresentationMode && (
        <PresentationOverlay
          mode={mode}
          pdfMode={pdfMode}
          onPdfModeChange={handlePdfModeChange}
          pdfFitMode={pdfFitMode}
          onPdfFitModeChange={(nextFit) => setPdfFitMode(nextFit)}
          activeTool={activeTool}
          isLaserActive={isLaserActive}
          onSelectTool={handleSelectDrawingTool}
          onToggleLaser={() => setIsLaserActive((prev) => !prev)}
          canUndo={historyStatus.canUndo}
          canRedo={historyStatus.canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onInsertImage={() => {
            setIsLaserActive(false)
            if (isPdfBoard) {
              setPdfMode('annotate')
            }
            imageInputRef.current?.click()
          }}
          onOpenCodeBlock={() => {
            setIsLaserActive(false)
            if (isPdfBoard) {
              setPdfMode('annotate')
            }
            setCodeBlockModalData({ isEditing: false })
          }}
          onToggleShapeLibrary={() => {
            setIsLaserActive(false)
            if (isPdfBoard) {
              setPdfMode('annotate')
            }
            setIsShapeLibraryOpen((prev) => !prev)
          }}
          shapeAssistEnabled={shapeAssistEnabled}
          onToggleShapeAssist={handleToggleShapeAssist}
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
          eraserWidth={eraserWidth}
          onEraserWidthChange={setEraserWidth}
          textSettings={textSettings}
          onTextSettingsChange={(patch) => {
            if (patch.textColor) {
              customizedColorsRef.current.text = true
            }
            setTextSettings((prev) => ({ ...prev, ...patch }))
          }}
          pages={pages}
          activePageId={activePage?.id}
          isSwitchingPage={isSwitchingPage}
          onSelectPage={handleSelectPage}
          onAddPage={handleAddPage}
          onDuplicatePage={handleDuplicatePage}
          zoom={isPdfBoard ? effectivePdfZoom : viewportTransform.zoom}
          onZoomIn={() => {
            if (isPdfBoard) {
              setPdfFitMode('custom')
              setPdfZoom(
                Math.min(3, Number((effectivePdfZoom + 0.15).toFixed(2))),
              )
            } else {
              canvasApiRef.current?.zoomIn?.()
            }
          }}
          onZoomOut={() => {
            if (isPdfBoard) {
              setPdfFitMode('custom')
              setPdfZoom(
                Math.max(0.35, Number((effectivePdfZoom - 0.15).toFixed(2))),
              )
            } else {
              canvasApiRef.current?.zoomOut?.()
            }
          }}
          onFitToContent={() => canvasApiRef.current?.fitToContent?.()}
          onResetZoom={() => canvasApiRef.current?.setViewportTransform?.([1, 0, 0, 1, 0, 0])}
          presentationBg={presentationBg}
          onPresentationBgChange={setPresentationBg}
          onExitPresentation={exitPresentation}
        />
      )}

      {pendingDeletePage && (
        <DeletePageDialog
          pageName={pendingDeletePage.name}
          onConfirm={handleConfirmDeletePage}
          onCancel={() => setPendingDeletePageId(null)}
        />
      )}

      {codeBlockModalData && (
        <Suspense fallback={null}>
          <CodeBlockModal
            initialData={codeBlockModalData}
            onSave={async (data) => {
              const replaceActive = Boolean(codeBlockModalData.isEditing)
              setCodeBlockModalData(null)
              await canvasApiRef.current?.insertOrUpdateCodeBlock?.(data, {
                replaceActive,
              })
            }}
            onClose={() => setCodeBlockModalData(null)}
          />
        </Suspense>
      )}

      {isShapeLibraryOpen && (
        <Suspense fallback={null}>
          <ShapeLibraryPanel
            shapeAssistEnabled={shapeAssistEnabled}
            onToggleShapeAssist={handleToggleShapeAssist}
            favoriteShapeIds={favoriteShapeIds}
            recentShapeIds={recentShapeIds}
            onToggleFavorite={handleToggleFavoriteShape}
            onInsertShape={handleInsertLibraryShape}
            onActivateSmartConnect={() => {
              if (isPdfBoard) {
                setPdfMode('annotate')
              }
              setActiveTool('smart-connect')
              setIsShapeLibraryOpen(false)
            }}
            onClose={() => setIsShapeLibraryOpen(false)}
          />
        </Suspense>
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
      {recoveryNotice && (
        <div
          role="alert"
          className="fixed top-16 left-1/2 z-50 flex max-w-lg -translate-x-1/2 items-center gap-3 rounded-lg border border-amber-500/40 bg-[var(--color-surface-elevated)] px-4 py-2.5 text-xs text-[var(--color-text-primary)] shadow-[var(--shadow-md)]"
        >
          <span className="min-w-0 flex-1 truncate">
            {recoveryNotice.message}
          </span>
          {recoveryNotice.hasBackupSnapshot && (
            <button
              type="button"
              onClick={handleRecoverLastValidSnapshot}
              className="shrink-0 rounded bg-[var(--color-accent-primary)] px-2.5 py-1 font-medium text-neutral-950 hover:opacity-90"
            >
              Restore Last Valid
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              historyFaultRef.current.halted = false
              setRecoveryNotice(null)
            }}
            className="shrink-0 rounded border border-[var(--color-border-default)] px-2 py-1 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Dismiss
          </button>
        </div>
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
