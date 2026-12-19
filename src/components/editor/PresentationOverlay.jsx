import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Code2,
  Copy,
  Eraser,
  GitBranch,
  GitFork,
  GripVertical,
  Highlighter,
  Image,
  Layers,
  List,
  Maximize2,
  MousePointer2,
  MousePointerClick,
  MoreHorizontal,
  PenTool,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { formatZoomPercent } from '../../canvas/engine/viewportHelper.js'
import { isDrawingTool } from '../../canvas/tools/brushPresets.js'
import { BOARD_MODES, PAGE_FORMATS, isPagedNotebookMode } from '../../utils/pageManager.js'
import {
  CLASSROOM_INK_SWATCHES,
  PRESENTATION_BACKGROUNDS,
} from '../../utils/presentationHelper.js'

const PRIMARY_TOOLS = [
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'pen', label: 'Pen', icon: PenTool },
  { id: 'pencil', label: 'Pencil', icon: Pencil },
  { id: 'highlighter', label: 'Highlighter', icon: Highlighter },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'laser', label: 'Laser Pointer', icon: Sparkles },
]

const MORE_TOOLS = [
  { id: 'sticky', label: 'Sticky Note', icon: StickyNote },
  { id: 'rectangle', label: 'Rectangle', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
]

/**
 * Compact floating teaching toolbar, quick properties popover, and page/zoom controls
 * for Classroom Presentation Mode.
 */
export function PresentationOverlay({
  mode,
  pdfMode = 'read',
  onPdfModeChange,
  pdfFitMode = 'fit-page',
  onPdfFitModeChange,
  activeTool,
  isLaserActive,
  onSelectTool,
  onToggleLaser,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onInsertImage,
  onOpenCodeBlock,
  onToggleShapeLibrary,
  shapeAssistEnabled = false,
  onToggleShapeAssist,
  penColor,
  onPenColorChange,
  penThickness,
  onPenThicknessChange,
  penOpacity,
  onPenOpacityChange,
  eraserWidth,
  onEraserWidthChange,
  textSettings,
  onTextSettingsChange,
  pages,
  activePageId,
  isSwitchingPage = false,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  zoom = 1,
  onZoomIn,
  onZoomOut,
  onFitToContent,
  onResetZoom,
  presentationBg,
  onPresentationBgChange,
  onExitPresentation,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [openPopover, setOpenPopover] = useState(null) // 'props' | 'more' | null
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const dragRef = useRef(null)

  const isPdfBoard = mode === BOARD_MODES.PDF
  const isPagedNotebook = isPagedNotebookMode(mode)
  const isMultiPage = isPagedNotebook || isPdfBoard
  const activeIndex = pages?.findIndex((p) => p.id === activePageId) ?? 0
  const totalPages = pages?.length ?? 1
  const canShowProps =
    !isLaserActive &&
    (isDrawingTool(activeTool) ||
      activeTool === 'eraser' ||
      activeTool === 'text')

  function handleDragStart(event) {
    dragRef.current = {
      startX: event.clientX - dragOffset.x,
      startY: event.clientY - dragOffset.y,
    }
    const handleMove = (e) => {
      if (!dragRef.current) return
      setDragOffset({
        x: e.clientX - dragRef.current.startX,
        y: e.clientY - dragRef.current.startY,
      })
    }
    const handleUp = () => {
      dragRef.current = null
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3"
      style={{
        transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
      }}
    >
      <div className="pointer-events-auto relative flex flex-col items-center gap-2">
        {/* Floating Quick Properties Popover */}
        {openPopover === 'props' && canShowProps && !isCollapsed && (
          <div className="w-72 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)]/95 p-3 text-xs shadow-[var(--shadow-md)] backdrop-blur-md">
            {activeTool === 'eraser' ? (
              <div>
                <div className="mb-1.5 flex justify-between">
                  <span className="font-medium text-[var(--color-text-secondary)]">
                    Eraser Size
                  </span>
                  <span className="font-mono text-[var(--color-text-muted)]">
                    {eraserWidth} px
                  </span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="80"
                  value={eraserWidth}
                  onChange={(e) => onEraserWidthChange(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                />
              </div>
            ) : activeTool === 'text' ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--color-text-secondary)]">
                    Text Color &amp; Size
                  </span>
                  <input
                    type="number"
                    min="10"
                    max="96"
                    value={textSettings.fontSize}
                    onChange={(e) =>
                      onTextSettingsChange({
                        fontSize: Math.min(96, Math.max(10, Number(e.target.value) || 20)),
                      })
                    }
                    className="h-7 w-14 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-1.5 font-mono text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CLASSROOM_INK_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() => onTextSettingsChange({ textColor: swatch.value })}
                      title={swatch.name}
                      className={[
                        'h-6 w-6 rounded-full border',
                        textSettings.textColor?.toUpperCase() === swatch.value
                          ? 'border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/40'
                          : 'border-[var(--color-border-strong)]',
                      ].join(' ')}
                      style={{ backgroundColor: swatch.value }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {CLASSROOM_INK_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() => onPenColorChange(swatch.value)}
                      title={swatch.name}
                      className={[
                        'h-6 w-6 rounded-full border',
                        penColor?.toUpperCase() === swatch.value
                          ? 'border-[var(--color-accent-primary)] ring-2 ring-[var(--color-accent-primary)]/40'
                          : 'border-[var(--color-border-strong)]',
                      ].join(' ')}
                      style={{ backgroundColor: swatch.value }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom ink color"
                    value={penColor}
                    onChange={(e) => onPenColorChange(e.target.value)}
                    className="h-6 w-6 cursor-pointer rounded-full border border-[var(--color-border-default)] bg-transparent p-0"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-[var(--color-text-secondary)]">
                      Thickness
                    </span>
                    <span className="font-mono text-[var(--color-text-muted)]">
                      {penThickness} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="40"
                    value={penThickness}
                    onChange={(e) => onPenThicknessChange(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-[var(--color-text-secondary)]">
                      Opacity
                    </span>
                    <span className="font-mono text-[var(--color-text-muted)]">
                      {penOpacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={penOpacity}
                    onChange={(e) => onPenOpacityChange(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[var(--color-accent-primary)]"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* More Tools + Presentation Backdrop Popover */}
        {openPopover === 'more' && !isCollapsed && (
          <div className="w-64 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)]/95 p-2.5 text-xs shadow-[var(--shadow-md)] backdrop-blur-md">
            <div className="mb-2 grid grid-cols-2 gap-1">
              {MORE_TOOLS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectTool(id)
                    setOpenPopover(null)
                  }}
                  className={[
                    'flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors',
                    activeTool === id && !isLaserActive
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                  ].join(' ')}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null)
                  onInsertImage?.()
                }}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
              >
                <Image className="h-3.5 w-3.5" />
                <span>Insert Image</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null)
                  onOpenCodeBlock?.()
                }}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>Code Block</span>
              </button>
              {onToggleShapeLibrary && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenPopover(null)
                    onToggleShapeLibrary()
                  }}
                  className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
                >
                  <Shapes className="h-3.5 w-3.5" />
                  <span>Shape Library</span>
                </button>
              )}
              {onToggleShapeAssist && (
                <button
                  type="button"
                  onClick={() => onToggleShapeAssist(!shapeAssistEnabled)}
                  className={[
                    'flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors',
                    shapeAssistEnabled
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                  ].join(' ')}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Shape Assist: {shapeAssistEnabled ? 'ON' : 'OFF'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSelectTool('dsa-graph')
                  setOpenPopover(null)
                }}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
              >
                <GitFork className="h-3.5 w-3.5" />
                <span>Graph Builder</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTool('dsa-tree')
                  setOpenPopover(null)
                }}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span>Binary Tree</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTool('dsa-list')
                  setOpenPopover(null)
                }}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
              >
                <List className="h-3.5 w-3.5" />
                <span>Linked List</span>
              </button>
              {isPdfBoard && (
                <button
                  type="button"
                  onClick={() => {
                    onPdfModeChange?.(pdfMode === 'read' ? 'annotate' : 'read')
                    setOpenPopover(null)
                  }}
                  className={[
                    'flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors',
                    pdfMode === 'read'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                  ].join(' ')}
                >
                  <MousePointerClick className="h-3.5 w-3.5" />
                  <span>Read PDF</span>
                </button>
              )}
            </div>

            <div className="border-t border-[var(--color-border-subtle)] pt-2">
              <span className="mb-1.5 block text-[11px] font-medium text-[var(--color-text-muted)]">
                Presentation Backdrop
              </span>
              <div className="grid grid-cols-3 gap-1">
                {PRESENTATION_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => onPresentationBgChange(bg.id)}
                    className={[
                      'rounded-[var(--radius-sm)] border px-1.5 py-1 text-[11px] font-medium transition-colors',
                      presentationBg === bg.id
                        ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                        : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                    ].join(' ')}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Pages Section Popover */}
        {openPopover === 'pages' && isMultiPage && !isCollapsed && (
          <div className="w-64 rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)]/95 p-3 text-xs shadow-[var(--shadow-md)] backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-[var(--color-text-primary)]">
                Pages ({totalPages})
              </span>
              <button
                type="button"
                onClick={() => setOpenPopover(null)}
                aria-label="Close pages menu"
                className="rounded p-0.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="max-h-48 space-y-1 overflow-y-auto pr-0.5">
              {(pages || []).map((page, index) => {
                const isActive = page.id === activePageId
                const pageLabel = page.name || `Page ${index + 1}`
                const formatBadge = isPagedNotebook
                  ? page.format === PAGE_FORMATS.FULLSCREEN
                    ? 'Full'
                    : 'A4'
                  : null
                return (
                  <button
                    key={page.id}
                    type="button"
                    disabled={isSwitchingPage}
                    onClick={() => {
                      onSelectPage?.(page.id)
                      setOpenPopover(null)
                    }}
                    className={[
                      'flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors',
                      isActive
                        ? 'bg-[var(--color-accent-soft)] font-medium text-[var(--color-accent-text)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                    ].join(' ')}
                  >
                    <span className="truncate">
                      {index + 1}. {pageLabel}
                    </span>
                    {formatBadge && (
                      <span className="shrink-0 rounded bg-[var(--color-surface-secondary)] px-1.5 py-0.5 text-[10px] text-[var(--color-text-muted)]">
                        {formatBadge}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {isPagedNotebook && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--color-border-subtle)] pt-2">
                {mode === BOARD_MODES.FULLSCREEN_NOTEBOOK ? (
                  <button
                    type="button"
                    disabled={isSwitchingPage}
                    onClick={() => {
                      onAddPage?.(PAGE_FORMATS.FULLSCREEN)
                      setOpenPopover(null)
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1.5 font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Page</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isSwitchingPage}
                      onClick={() => {
                        onAddPage?.(PAGE_FORMATS.A4)
                        setOpenPopover(null)
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1.5 font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>A4 Page</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSwitchingPage}
                      onClick={() => {
                        onAddPage?.(PAGE_FORMATS.FULLSCREEN)
                        setOpenPopover(null)
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1.5 font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Full Page</span>
                    </button>
                  </>
                )}
                {onDuplicatePage && (
                  <button
                    type="button"
                    disabled={isSwitchingPage}
                    onClick={() => {
                      onDuplicatePage?.()
                      setOpenPopover(null)
                    }}
                    title="Duplicate current page"
                    aria-label="Duplicate current page"
                    className="inline-flex items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] disabled:opacity-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Main Floating Dock */}
        <div className="flex flex-wrap items-center gap-1 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-primary)]/95 px-2 py-1.5 shadow-[var(--shadow-md)] backdrop-blur-md">
          <button
            type="button"
            onPointerDown={handleDragStart}
            title="Drag toolbar"
            aria-label="Drag presentation toolbar"
            className="inline-flex h-7 w-5 cursor-grab items-center justify-center text-[var(--color-text-muted)] active:cursor-grabbing"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>

          {!isCollapsed && (
            <>
              {PRIMARY_TOOLS.map(({ id, label, icon: Icon }) => {
                const active =
                  id === 'laser'
                    ? isLaserActive
                    : !isLaserActive &&
                      activeTool === id &&
                      (!isPdfBoard || pdfMode === 'annotate')

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === 'laser') {
                        onToggleLaser()
                        return
                      }
                      onSelectTool(id)
                    }}
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    className={[
                      'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                      active
                        ? id === 'laser'
                          ? 'bg-red-500/20 text-red-400 ring-1 ring-red-500/60'
                          : 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] ring-1 ring-[var(--color-accent-primary)]/60'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]',
                    ].join(' ')}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                )
              })}

              {canShowProps && (
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((p) => (p === 'props' ? null : 'props'))
                  }
                  title="Quick tool properties"
                  aria-label="Quick tool properties"
                  aria-expanded={openPopover === 'props'}
                  className={[
                    'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                    openPopover === 'props'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                  ].join(' ')}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setOpenPopover((p) => (p === 'more' ? null : 'more'))
                }
                title="More tools & backdrop"
                aria-label="More teaching tools"
                aria-expanded={openPopover === 'more'}
                className={[
                  'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                  openPopover === 'more'
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                ].join(' ')}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              <div className="mx-0.5 h-4 w-px bg-[var(--color-border-subtle)]" />

              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title={canUndo ? 'Undo (Ctrl+Z)' : 'Nothing to undo'}
                aria-label="Undo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title={canRedo ? 'Redo (Ctrl+Y / Ctrl+Shift+Z)' : 'Nothing to redo'}
                aria-label="Redo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Redo2 className="h-4 w-4" />
              </button>

              <div className="mx-1 h-4 w-px bg-[var(--color-border-subtle)]" />

              {/* Page Navigation (Notebook / Full Screen / PDF) OR Zoom (Infinite Canvas) */}
              {isMultiPage ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={activeIndex <= 0 || isSwitchingPage}
                    onClick={() => onSelectPage(pages[activeIndex - 1]?.id)}
                    title="Previous page"
                    aria-label="Previous page"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenPopover((p) => (p === 'pages' ? null : 'pages'))
                    }
                    title="Pages"
                    aria-label="Open pages section"
                    aria-expanded={openPopover === 'pages'}
                    className={[
                      'inline-flex h-7 items-center gap-1 rounded-full px-2 font-mono text-xs font-medium tabular-nums transition-colors',
                      openPopover === 'pages'
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                        : 'text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]',
                    ].join(' ')}
                  >
                    <Layers className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
                    <span>
                      {activeIndex + 1}/{totalPages}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex >= totalPages - 1 || isSwitchingPage}
                    onClick={() => onSelectPage(pages[activeIndex + 1]?.id)}
                    title="Next page"
                    aria-label="Next page"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  {isPagedNotebook && onAddPage && (
                    <button
                      type="button"
                      disabled={isSwitchingPage}
                      onClick={() =>
                        onAddPage(
                          mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
                            ? PAGE_FORMATS.FULLSCREEN
                            : PAGE_FORMATS.A4,
                        )
                      }
                      title="Add new page"
                      aria-label="Add new page"
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 text-[11px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Page</span>
                    </button>
                  )}

                  {isPdfBoard && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onPdfFitModeChange?.(
                            pdfFitMode === 'fit-page' ? 'fit-width' : 'fit-page',
                          )
                        }
                        title={
                          pdfFitMode === 'fit-page' ? 'Switch to Fit Width' : 'Fit Page'
                        }
                        className="rounded-full border border-[var(--color-border-default)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                      >
                        {pdfFitMode === 'fit-page' ? 'Fit Page' : 'Fit Width'}
                      </button>
                      <button
                        type="button"
                        onClick={onZoomOut}
                        aria-label="Zoom out"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onZoomIn}
                        aria-label="Zoom in"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onZoomOut}
                    aria-label="Zoom out"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[2.6rem] text-center font-mono text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                    {formatZoomPercent(zoom)}%
                  </span>
                  <button
                    type="button"
                    onClick={onZoomIn}
                    aria-label="Zoom in"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onFitToContent}
                    title="Fit to content"
                    aria-label="Fit to content"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetZoom}
                    title="Reset view to 100%"
                    aria-label="Reset view"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="mx-1 h-4 w-px bg-[var(--color-border-subtle)]" />
            </>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed((c) => !c)}
            title={isCollapsed ? 'Expand toolbar' : 'Collapse toolbar'}
            aria-label={isCollapsed ? 'Expand presentation toolbar' : 'Collapse presentation toolbar'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
          >
            {isCollapsed ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onExitPresentation}
            title="Exit Presentation Mode (Ctrl+Shift+P)"
            aria-label="Exit Presentation Mode"
            className="inline-flex h-7 items-center gap-1 rounded-full bg-red-500/15 px-2.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/25"
          >
            <X className="h-3.5 w-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </div>
    </div>
  )
}
