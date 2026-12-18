import { Point } from 'fabric'
import { useEffect, useRef, useState } from 'react'
import {
  computeImagePlacement,
  extractClipboardImageFiles,
  extractDroppedImageFiles,
  IMAGE_LIMITS,
  loadValidatedFabricImage,
} from '../tools/imageHelper.js'
import {
  computeExternalPastePosition,
  createPastedTextObject,
  DEFAULT_PASTED_TEXT_WIDTH,
  extractExternalClipboardText,
  extractInternalClipboardPayload,
  INKSPACE_CLIPBOARD_MIME,
} from '../clipboard/externalClipboardHelper.js'
import {
  applyAnnotationAppearanceUpdate,
  createBlockObject,
  createStickyNoteObject,
  createTextObject,
  isBlockLargeEnough,
  isBlockTool,
  isEmptyTextObject,
  isTextPlacementTool,
} from '../tools/annotationBuilder.js'
import { applyBrushSettings, isDrawingTool } from '../tools/brushPresets.js'
import { markObjectErasable } from '../tools/eraserAdapter.js'
import {
  getSelectedObjectSummary,
  isEditableEventTarget,
  shouldBypassCanvasClipboard,
} from '../tools/selectionHelper.js'
import {
  applyShapeAppearanceUpdate,
  clampPointToCanvas,
  createShapeObject,
  isShapeLargeEnough,
  isShapeTool,
} from '../tools/shapeBuilder.js'
import { restoreCanvasState, serializeCanvasState } from './canvasSnapshot.js'
import { createFabricCanvas } from './createFabricCanvas.js'
import {
  computeFitViewportTransform,
  computeSteppedZoom,
  computeWheelZoom,
} from './viewportHelper.js'

function emitViewportState(canvas, callback) {
  if (!canvas || !callback) {
    return
  }
  const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0]
  callback({
    zoom: canvas.getZoom(),
    translateX: vpt[4] ?? 0,
    translateY: vpt[5] ?? 0,
  })
}

/**
 * Reusable Fabric.js drawing surface that syncs with its container size,
 * manages tool modes (drawing, shapes, text, sticky notes, blocks, selection, erasing, pan/zoom),
 * and cleans up on unmount.
 */
export function FabricCanvasSurface({
  brushSettings,
  onSelectionChange,
  deleteSignal = 0,
  selectedStyleUpdate = null,
  onCanvasReady = null,
  onCanvasModified = null,
  enableViewportNavigation = false,
  onViewportChange = null,
  clipboard = null,
  onActivateSelectTool = null,
  canvasBgColor = '#FFFFFF',
  onClipboardNotice = null,
  logicalSize = null,
  className = '',
}) {
  const containerRef = useRef(null)
  const canvasElRef = useRef(null)
  const fabricRef = useRef(null)
  const brushRefs = useRef({ pencilBrush: null, eraserBrush: null })
  const brushSettingsRef = useRef(brushSettings)
  const initialBrushRef = useRef(brushSettings)
  const onSelectionChangeRef = useRef(onSelectionChange)
  const onCanvasReadyRef = useRef(onCanvasReady)
  const onCanvasModifiedRef = useRef(onCanvasModified)
  const onViewportChangeRef = useRef(onViewportChange)
  const clipboardRef = useRef(clipboard)
  const onActivateSelectToolRef = useRef(onActivateSelectTool)
  const canvasBgColorRef = useRef(canvasBgColor)
  const onClipboardNoticeRef = useRef(onClipboardNotice)
  const logicalSizeRef = useRef(logicalSize)
  const enableViewportNavRef = useRef(enableViewportNavigation)
  const isSpacePanningRef = useRef(false)
  const isRestoringRef = useRef(false)
  const lastPointerScenePointRef = useRef(null)
  const externalPasteStateRef = useRef({ text: null, count: 0 })
  const insertImagesRef = useRef(null)
  const [isDragOver, setIsDragOver] = useState(false)

  useEffect(() => {
    clipboardRef.current = clipboard
  }, [clipboard])

  useEffect(() => {
    onActivateSelectToolRef.current = onActivateSelectTool
  }, [onActivateSelectTool])

  useEffect(() => {
    canvasBgColorRef.current = canvasBgColor
  }, [canvasBgColor])

  useEffect(() => {
    onClipboardNoticeRef.current = onClipboardNotice
  }, [onClipboardNotice])

  useEffect(() => {
    logicalSizeRef.current = logicalSize
    const canvas = fabricRef.current
    if (!canvas || enableViewportNavRef.current) {
      return
    }
    if (logicalSize?.width > 0) {
      const nextZoom = Math.max(0.1, canvas.getWidth() / logicalSize.width)
      canvas.setZoom(nextZoom)
      canvas.requestRenderAll()
    } else if (canvas.getZoom() !== 1) {
      canvas.setZoom(1)
      canvas.requestRenderAll()
    }
  }, [logicalSize])

  useEffect(() => {
    enableViewportNavRef.current = enableViewportNavigation
  }, [enableViewportNavigation])

  useEffect(() => {
    brushSettingsRef.current = brushSettings
  }, [brushSettings])

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange
  }, [onSelectionChange])

  useEffect(() => {
    onCanvasReadyRef.current = onCanvasReady
  }, [onCanvasReady])

  useEffect(() => {
    onCanvasModifiedRef.current = onCanvasModified
  }, [onCanvasModified])

  useEffect(() => {
    onViewportChangeRef.current = onViewportChange
  }, [onViewportChange])

  // Initialize Fabric canvas once on mount and observe container resizes
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !containerRef.current ||
      !canvasElRef.current ||
      fabricRef.current
    ) {
      return undefined
    }

    const container = containerRef.current
    const brushes = brushRefs.current
    const rect = container.getBoundingClientRect()
    const initialWidth = Math.max(1, Math.floor(rect.width))
    const initialHeight = Math.max(1, Math.floor(rect.height))

    const canvas = createFabricCanvas(canvasElRef.current, {
      width: initialWidth,
      height: initialHeight,
      isDrawingMode: isDrawingTool(initialBrushRef.current?.activeTool),
    })

    brushes.pencilBrush = canvas.freeDrawingBrush
    applyBrushSettings(canvas, initialBrushRef.current, brushes)
    fabricRef.current = canvas

    onCanvasReadyRef.current?.({
      getSnapshot: () => serializeCanvasState(fabricRef.current),
      loadSnapshot: async (canvasData) => {
        isRestoringRef.current = true
        try {
          await restoreCanvasState(fabricRef.current, canvasData, () => {
            applyBrushSettings(
              fabricRef.current,
              brushSettingsRef.current,
              brushes,
            )
            onSelectionChangeRef.current?.(null)
          })
        } finally {
          isRestoringRef.current = false
        }
      },
      setViewportTransform: (vpt) => {
        const c = fabricRef.current
        if (!c || !Array.isArray(vpt)) return
        c.setViewportTransform(vpt)
        c.requestRenderAll()
        emitViewportState(c, onViewportChangeRef.current)
      },
      zoomIn: () => {
        const c = fabricRef.current
        if (!c) return
        const nextZoom = computeSteppedZoom(c.getZoom(), 'in')
        c.zoomToPoint(new Point(c.getWidth() / 2, c.getHeight() / 2), nextZoom)
        c.requestRenderAll()
        emitViewportState(c, onViewportChangeRef.current)
      },
      zoomOut: () => {
        const c = fabricRef.current
        if (!c) return
        const nextZoom = computeSteppedZoom(c.getZoom(), 'out')
        c.zoomToPoint(new Point(c.getWidth() / 2, c.getHeight() / 2), nextZoom)
        c.requestRenderAll()
        emitViewportState(c, onViewportChangeRef.current)
      },
      fitToContent: () => {
        const c = fabricRef.current
        if (!c) return
        const visibleObjects = c
          .getObjects()
          .filter((obj) => obj && obj.visible !== false)
        const boundsList = visibleObjects.map((obj) => obj.getBoundingRect())
        const { viewportTransform } = computeFitViewportTransform(
          boundsList,
          c.getWidth(),
          c.getHeight(),
        )
        c.setViewportTransform(viewportTransform)
        c.requestRenderAll()
        emitViewportState(c, onViewportChangeRef.current)
      },
      copySelected: () => clipboardRef.current?.copyFromCanvas(fabricRef.current) ?? false,
      cutSelected: () =>
        clipboardRef.current?.cutFromCanvas(fabricRef.current, () => {
          onSelectionChangeRef.current?.(null)
          onCanvasModifiedRef.current?.()
        }) ?? false,
      pasteFromClipboard: async () => {
        if (!clipboardRef.current?.hasContent()) return []
        onActivateSelectToolRef.current?.()
        return clipboardRef.current.pasteToCanvas(fabricRef.current, {
          mode: enableViewportNavRef.current ? 'canvas' : 'notebook',
          onModified: () => onCanvasModifiedRef.current?.(),
          onSelectionSynced: (obj) =>
            onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
        })
      },
      duplicateSelected: async () => {
        onActivateSelectToolRef.current?.()
        return (
          clipboardRef.current?.duplicateOnCanvas(fabricRef.current, {
            mode: enableViewportNavRef.current ? 'canvas' : 'notebook',
            onModified: () => onCanvasModifiedRef.current?.(),
            onSelectionSynced: (obj) =>
              onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
          }) ?? []
        )
      },
      insertImageFile: async (file, options = {}) => {
        if (!insertImagesRef.current) return []
        return insertImagesRef.current([file], options)
      },
    })

    const notifyModified = (event) => {
      if (isRestoringRef.current || event?.target?.inkspacePreview) {
        return
      }
      onCanvasModifiedRef.current?.()
    }

    const handlePathCreated = (event) => {
      if (event?.path) {
        markObjectErasable(event.path)
        event.path.set({ selectable: false, evented: false })
      }
      notifyModified(event)
    }

    const syncSelection = () => {
      onSelectionChangeRef.current?.(
        getSelectedObjectSummary(canvas.getActiveObject()),
      )
    }

    const handleObjectModified = (event) => {
      syncSelection()
      notifyModified(event)
    }

    const handleObjectRemoved = (event) => {
      syncSelection()
      notifyModified(event)
    }

    const handleEditingExited = (event) => {
      const target = event?.target
      if (target && isEmptyTextObject(target)) {
        canvas.remove(target)
        canvas.discardActiveObject()
        canvas.requestRenderAll()
        onSelectionChangeRef.current?.(null)
        return
      }
      syncSelection()
      notifyModified(event)
    }

    const handlePointerTrack = (opt) => {
      if (!opt?.e) return
      const pt = canvas.getScenePoint(opt.e)
      if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        lastPointerScenePointRef.current = { x: pt.x, y: pt.y }
      }
    }

    canvas.on('mouse:move', handlePointerTrack)
    canvas.on('mouse:down', handlePointerTrack)
    canvas.on('path:created', handlePathCreated)
    canvas.on('object:added', notifyModified)
    canvas.on('selection:created', syncSelection)
    canvas.on('selection:updated', syncSelection)
    canvas.on('selection:cleared', syncSelection)
    canvas.on('object:modified', handleObjectModified)
    canvas.on('object:removed', handleObjectRemoved)
    canvas.on('text:changed', notifyModified)
    canvas.on('editing:exited', handleEditingExited)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry || !fabricRef.current) {
        return
      }

      const nextWidth = Math.max(1, Math.floor(entry.contentRect.width))
      const nextHeight = Math.max(1, Math.floor(entry.contentRect.height))

      if (
        fabricRef.current.getWidth() !== nextWidth ||
        fabricRef.current.getHeight() !== nextHeight
      ) {
        fabricRef.current.setDimensions({
          width: nextWidth,
          height: nextHeight,
        })
        if (!enableViewportNavRef.current && logicalSizeRef.current?.width > 0) {
          fabricRef.current.setZoom(
            Math.max(0.1, nextWidth / logicalSizeRef.current.width),
          )
        }
        fabricRef.current.requestRenderAll()
      }
    })

    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      canvas.off('mouse:move', handlePointerTrack)
      canvas.off('mouse:down', handlePointerTrack)
      canvas.off('path:created', handlePathCreated)
      canvas.off('object:added', notifyModified)
      canvas.off('selection:created', syncSelection)
      canvas.off('selection:updated', syncSelection)
      canvas.off('selection:cleared', syncSelection)
      canvas.off('object:modified', handleObjectModified)
      canvas.off('object:removed', handleObjectRemoved)
      canvas.off('text:changed', notifyModified)
      canvas.off('editing:exited', handleEditingExited)

      if (brushes.eraserBrush) {
        brushes.eraserBrush.dispose()
        brushes.eraserBrush = null
      }
      brushes.pencilBrush = null

      onCanvasReadyRef.current?.(null)

      if (fabricRef.current) {
        fabricRef.current.dispose()
        fabricRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    insertImagesRef.current = async (files, { pointerScenePoint = null } = {}) => {
      const canvas = fabricRef.current
      if (!canvas || !Array.isArray(files) || files.length === 0) {
        return []
      }

      const maxFiles = IMAGE_LIMITS.maxSimultaneousFiles
      const queue = files.slice(0, maxFiles)
      if (files.length > maxFiles) {
        onClipboardNoticeRef.current?.({
          type: 'warning',
          message: `Only the first ${maxFiles} images were inserted at once.`,
        })
      }

      onClipboardNoticeRef.current?.({
        type: 'info',
        message: queue.length > 1 ? 'Loading images...' : 'Loading image...',
      })

      const mode = enableViewportNavRef.current ? 'canvas' : 'notebook'
      const anchorPoint = pointerScenePoint ?? lastPointerScenePointRef.current
      const inserted = []

      for (let i = 0; i < queue.length; i += 1) {
        try {
          const imgObj = await loadValidatedFabricImage(
            queue[i],
            ({ naturalWidth, naturalHeight }) =>
              computeImagePlacement({
                naturalWidth,
                naturalHeight,
                mode,
                canvasWidth:
                  !enableViewportNavRef.current && logicalSizeRef.current?.width
                    ? logicalSizeRef.current.width
                    : canvas.getWidth(),
                canvasHeight:
                  !enableViewportNavRef.current && logicalSizeRef.current?.height
                    ? logicalSizeRef.current.height
                    : canvas.getHeight(),
                zoom: canvas.getZoom(),
                viewportTransform: canvas.viewportTransform,
                pointerScenePoint: anchorPoint,
                offsetIndex: i,
              }),
          )

          canvas.add(imgObj)
          imgObj.setCoords?.()
          inserted.push(imgObj)
        } catch (error) {
          onClipboardNoticeRef.current?.({
            type: 'error',
            message: error?.message || 'Failed to insert image.',
          })
        }
      }

      if (inserted.length > 0) {
        const lastInserted = inserted[inserted.length - 1]
        onActivateSelectToolRef.current?.()
        canvas.setActiveObject(lastInserted)
        canvas.requestRenderAll()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(lastInserted))
        onCanvasModifiedRef.current?.()
        onClipboardNoticeRef.current?.(null)
      }

      return inserted
    }
  }, [])

  // Synchronize Fabric brush/selection mode whenever React tool settings change
  useEffect(() => {
    if (isSpacePanningRef.current) {
      return
    }
    applyBrushSettings(fabricRef.current, brushSettings, brushRefs.current)
  }, [brushSettings])

  // Subscribe to Erase2D commit completion so autosave captures committed ClippingGroups
  useEffect(() => {
    const canvas = fabricRef.current
    const eraserBrush = brushRefs.current.eraserBrush
    if (brushSettings?.activeTool !== 'eraser' || !canvas || !eraserBrush) {
      return undefined
    }

    const unsubscribe = eraserBrush.on('end', (event) => {
      event.preventDefault()
      eraserBrush.commit(event.detail).then(() => {
        canvas.requestRenderAll()
        onCanvasModifiedRef.current?.()
      })
    })

    return () => {
      unsubscribe?.()
    }
  }, [brushSettings?.activeTool])

  const activeTool = brushSettings?.activeTool

  // Infinite Canvas mouse wheel zoom (centered on cursor) and Pan / Space+Drag
  useEffect(() => {
    const canvas = fabricRef.current
    const container = containerRef.current
    if (!enableViewportNavigation || !canvas || !container) {
      return undefined
    }

    let isPanDragging = false
    let lastClientX = 0
    let lastClientY = 0
    let pendingDx = 0
    let pendingDy = 0
    let panRafId = null

    const flushPan = () => {
      panRafId = null
      if (!fabricRef.current || (pendingDx === 0 && pendingDy === 0)) {
        return
      }
      const dx = pendingDx
      const dy = pendingDy
      pendingDx = 0
      pendingDy = 0
      fabricRef.current.relativePan(new Point(dx, dy))
      emitViewportState(fabricRef.current, onViewportChangeRef.current)
    }

    const handleWheel = (event) => {
      event.preventDefault()
      const currentZoom = canvas.getZoom()
      const nextZoom = computeWheelZoom(currentZoom, event.deltaY)
      if (nextZoom === currentZoom) {
        return
      }
      const vptPoint = canvas.getViewportPoint(event)
      canvas.zoomToPoint(new Point(vptPoint.x, vptPoint.y), nextZoom)
      canvas.requestRenderAll()
      emitViewportState(canvas, onViewportChangeRef.current)
    }

    const stopPanDrag = () => {
      if (!isPanDragging) {
        return
      }
      isPanDragging = false
      if (panRafId !== null) {
        window.cancelAnimationFrame(panRafId)
        flushPan()
      }
      const shouldBeGrab =
        isSpacePanningRef.current ||
        brushSettingsRef.current?.activeTool === 'pan'
      const nextCursor = shouldBeGrab ? 'grab' : 'default'
      canvas.defaultCursor = nextCursor
      canvas.hoverCursor = nextCursor
      canvas.setCursor?.(nextCursor)
    }

    const handleMouseDown = (opt) => {
      const canPan =
        brushSettingsRef.current?.activeTool === 'pan' ||
        isSpacePanningRef.current
      if (!canPan || !opt?.e) {
        return
      }
      isPanDragging = true
      lastClientX = opt.e.clientX
      lastClientY = opt.e.clientY
      canvas.defaultCursor = 'grabbing'
      canvas.hoverCursor = 'grabbing'
      canvas.setCursor?.('grabbing')
    }

    const handleMouseMove = (opt) => {
      if (!isPanDragging || !opt?.e) {
        return
      }
      pendingDx += opt.e.clientX - lastClientX
      pendingDy += opt.e.clientY - lastClientY
      lastClientX = opt.e.clientX
      lastClientY = opt.e.clientY

      if (panRafId === null) {
        panRafId = window.requestAnimationFrame(flushPan)
      }
    }

    const handleSpaceKeyDown = (event) => {
      if (event.code !== 'Space') {
        return
      }
      const activeObj = canvas.getActiveObject()
      if (isEditableEventTarget(event.target) || activeObj?.isEditing) {
        return
      }
      event.preventDefault()
      if (isSpacePanningRef.current) {
        return
      }
      isSpacePanningRef.current = true
      canvas.discardActiveObject()
      canvas.isDrawingMode = false
      canvas.selection = false
      for (const obj of canvas.getObjects()) {
        obj.set({ selectable: false, evented: false })
      }
      canvas.defaultCursor = 'grab'
      canvas.hoverCursor = 'grab'
      canvas.requestRenderAll()
    }

    const endSpacePan = () => {
      if (!isSpacePanningRef.current) {
        return
      }
      isSpacePanningRef.current = false
      stopPanDrag()
      applyBrushSettings(canvas, brushSettingsRef.current, brushRefs.current)
    }

    const handleSpaceKeyUp = (event) => {
      if (event.code === 'Space') {
        endSpacePan()
      }
    }

    container.addEventListener('wheel', handleWheel, { passive: false })
    canvas.on('mouse:down', handleMouseDown)
    canvas.on('mouse:move', handleMouseMove)
    canvas.on('mouse:up', stopPanDrag)
    window.addEventListener('mouseup', stopPanDrag)
    window.addEventListener('keydown', handleSpaceKeyDown)
    window.addEventListener('keyup', handleSpaceKeyUp)
    window.addEventListener('blur', endSpacePan)

    return () => {
      stopPanDrag()
      isSpacePanningRef.current = false
      container.removeEventListener('wheel', handleWheel)
      canvas.off('mouse:down', handleMouseDown)
      canvas.off('mouse:move', handleMouseMove)
      canvas.off('mouse:up', stopPanDrag)
      window.removeEventListener('mouseup', stopPanDrag)
      window.removeEventListener('keydown', handleSpaceKeyDown)
      window.removeEventListener('keyup', handleSpaceKeyUp)
      window.removeEventListener('blur', endSpacePan)
    }
  }, [enableViewportNavigation])

  // Drag-to-draw interaction for geometric shapes, lines, arrows, and colored blocks
  useEffect(() => {
    const canvas = fabricRef.current
    const isDragTool = isShapeTool(activeTool) || isBlockTool(activeTool)
    if (!canvas || !isDragTool) {
      return undefined
    }

    let dragState = null

    const getPoint = (rawEvent) => {
      const rawPoint = canvas.getScenePoint(rawEvent)
      if (enableViewportNavigation) {
        return { x: rawPoint.x, y: rawPoint.y }
      }
      const boundW = logicalSizeRef.current?.width ?? canvas.getWidth()
      const boundH = logicalSizeRef.current?.height ?? canvas.getHeight()
      return clampPointToCanvas(rawPoint, boundW, boundH)
    }

    const clearPreview = () => {
      if (dragState?.preview) {
        canvas.remove(dragState.preview)
        dragState.preview = null
      }
    }

    const isLargeEnough = (start, end) =>
      activeTool === 'block'
        ? isBlockLargeEnough(start, end)
        : isShapeLargeEnough(activeTool, start, end)

    const buildObject = (start, end, isPreview) => {
      if (activeTool === 'block') {
        return createBlockObject(
          start,
          end,
          brushSettingsRef.current?.blockSettings,
          { isPreview },
        )
      }
      return createShapeObject(
        activeTool,
        start,
        end,
        brushSettingsRef.current?.shapeSettings,
        { isPreview },
      )
    }

    const handleMouseDown = (opt) => {
      if (isSpacePanningRef.current) {
        return
      }
      const start = getPoint(opt.e)
      dragState = { start, preview: null }
    }

    const handleMouseMove = (opt) => {
      if (!dragState || isSpacePanningRef.current) {
        return
      }
      const current = getPoint(opt.e)

      clearPreview()

      if (isLargeEnough(dragState.start, current)) {
        const preview = buildObject(dragState.start, current, true)
        if (preview) {
          preview.set?.('inkspacePreview', true)
          dragState.preview = preview
          canvas.add(preview)
        }
      }

      canvas.requestRenderAll()
    }

    const handleMouseUp = (opt) => {
      if (!dragState) {
        return
      }
      const start = dragState.start
      clearPreview()
      dragState = null

      if (isSpacePanningRef.current) {
        canvas.requestRenderAll()
        return
      }

      const end = getPoint(opt.e)

      if (isLargeEnough(start, end)) {
        const finalObj = buildObject(start, end, false)
        if (finalObj) {
          canvas.add(finalObj)
        }
      }

      canvas.requestRenderAll()
    }

    canvas.on('mouse:down', handleMouseDown)
    canvas.on('mouse:move', handleMouseMove)
    canvas.on('mouse:up', handleMouseUp)

    return () => {
      clearPreview()
      dragState = null
      canvas.off('mouse:down', handleMouseDown)
      canvas.off('mouse:move', handleMouseMove)
      canvas.off('mouse:up', handleMouseUp)
    }
  }, [activeTool, enableViewportNavigation])

  // Click-to-place interaction for Text and Sticky Note tools
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas || !isTextPlacementTool(activeTool)) {
      return undefined
    }

    const handleMouseDown = (opt) => {
      if (isSpacePanningRef.current) {
        return
      }
      const currentActive = canvas.getActiveObject()
      if (currentActive?.isEditing) {
        return
      }

      const rawPoint = canvas.getScenePoint(opt.e)
      const boundW = logicalSizeRef.current?.width ?? canvas.getWidth()
      const boundH = logicalSizeRef.current?.height ?? canvas.getHeight()
      const point = enableViewportNavigation
        ? { x: rawPoint.x, y: rawPoint.y }
        : clampPointToCanvas(
            rawPoint,
            Math.max(1, boundW - 40),
            Math.max(1, boundH - 40),
          )

      const obj =
        activeTool === 'sticky'
          ? createStickyNoteObject(
              point,
              brushSettingsRef.current?.stickySettings,
            )
          : createTextObject(point, brushSettingsRef.current?.textSettings)

      canvas.add(obj)
      canvas.setActiveObject(obj)
      obj.enterEditing()
      obj.selectAll()
      canvas.requestRenderAll()
    }

    canvas.on('mouse:down', handleMouseDown)
    return () => {
      canvas.off('mouse:down', handleMouseDown)
    }
  }, [activeTool, enableViewportNavigation])

  // Keyboard Delete / Backspace / Escape handling (safe during text editing)
  useEffect(() => {
    const handleKeyDown = (event) => {
      const canvas = fabricRef.current
      if (!canvas) {
        return
      }

      const active = canvas.getActiveObject()
      const isEditingText = Boolean(active?.isEditing)

      if (event.key === 'Escape') {
        if (isEditingText && typeof active.exitEditing === 'function') {
          active.exitEditing()
          canvas.requestRenderAll()
          onSelectionChangeRef.current?.(getSelectedObjectSummary(active))
          return
        }
        if (activeTool === 'select' && active) {
          canvas.discardActiveObject()
          canvas.requestRenderAll()
          onSelectionChangeRef.current?.(null)
        }
        return
      }

      if (shouldBypassCanvasClipboard(event, canvas)) {
        return
      }

      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        const key = event.key.toLowerCase()
        if (key === 'd' && active && clipboardRef.current) {
          event.preventDefault()
          onActivateSelectToolRef.current?.()
          clipboardRef.current.duplicateOnCanvas(canvas, {
            mode: enableViewportNavigation ? 'canvas' : 'notebook',
            onModified: () => onCanvasModifiedRef.current?.(),
            onSelectionSynced: (obj) =>
              onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
          })
          return
        }
      }

      if (
        activeTool === 'select' &&
        (event.key === 'Delete' || event.key === 'Backspace') &&
        active
      ) {
        event.preventDefault()
        canvas.remove(active)
        canvas.discardActiveObject()
        canvas.requestRenderAll()
        onSelectionChangeRef.current?.(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeTool, enableViewportNavigation])

  // Native ClipboardEvent handlers for internal MIME format & external plain text paste
  useEffect(() => {
    const handleCopy = (event) => {
      const canvas = fabricRef.current
      if (!canvas || !clipboardRef.current) {
        return
      }
      if (shouldBypassCanvasClipboard(event, canvas)) {
        return
      }
      const active = canvas.getActiveObject()
      if (!active) {
        return
      }

      const copied = clipboardRef.current.copyFromCanvas(canvas)
      if (!copied) {
        return
      }

      const entry = clipboardRef.current.getEntry()
      if (entry && event.clipboardData) {
        try {
          event.clipboardData.setData(
            INKSPACE_CLIPBOARD_MIME,
            JSON.stringify(entry),
          )
          if (typeof active.text === 'string' && active.text.length > 0) {
            event.clipboardData.setData('text/plain', active.text)
          }
          event.preventDefault()
        } catch {
          // Ignore DataTransfer write restrictions; session clipboard remains populated
        }
      }
    }

    const handleCut = (event) => {
      const canvas = fabricRef.current
      if (!canvas || !clipboardRef.current) {
        return
      }
      if (shouldBypassCanvasClipboard(event, canvas)) {
        return
      }
      const active = canvas.getActiveObject()
      if (!active) {
        return
      }

      const plainText = typeof active.text === 'string' ? active.text : ''
      const cut = clipboardRef.current.cutFromCanvas(canvas, () => {
        onSelectionChangeRef.current?.(null)
        onCanvasModifiedRef.current?.()
      })
      if (!cut) {
        return
      }

      const entry = clipboardRef.current.getEntry()
      if (entry && event.clipboardData) {
        try {
          event.clipboardData.setData(
            INKSPACE_CLIPBOARD_MIME,
            JSON.stringify(entry),
          )
          if (plainText.length > 0) {
            event.clipboardData.setData('text/plain', plainText)
          }
          event.preventDefault()
        } catch {
          // Session clipboard remains populated
        }
      }
    }

    const handlePaste = (event) => {
      const canvas = fabricRef.current
      if (!canvas) {
        return
      }
      if (shouldBypassCanvasClipboard(event, canvas)) {
        return
      }

      const mode = enableViewportNavigation ? 'canvas' : 'notebook'

      // 1. Prefer explicit internal InkSpace clipboard MIME format
      const internalPayload = extractInternalClipboardPayload(
        event.clipboardData,
      )
      if (internalPayload && clipboardRef.current) {
        event.preventDefault()
        onActivateSelectToolRef.current?.()
        clipboardRef.current.pastePayload(canvas, internalPayload, {
          mode,
          onModified: () => onCanvasModifiedRef.current?.(),
          onSelectionSynced: (obj) =>
            onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
        })
        return
      }

      // 2. Check for clipboard screenshot / image items (PNG, JPG, WebP)
      const clipboardImages = extractClipboardImageFiles(event.clipboardData)
      if (clipboardImages.images.length > 0) {
        event.preventDefault()
        insertImagesRef.current?.(clipboardImages.images)
        return
      }
      if (clipboardImages.hasUnsupportedImage) {
        event.preventDefault()
        onClipboardNoticeRef.current?.({
          type: 'error',
          message: `Unsupported clipboard image (${clipboardImages.unsupportedType}). Use Insert Image with PNG, JPG, or WebP.`,
        })
        return
      }

      // 3. Otherwise check for external plain text
      const external = extractExternalClipboardText(event.clipboardData)
      if (external.error) {
        onClipboardNoticeRef.current?.({
          type: 'error',
          message: external.error,
        })
        return
      }

      if (!external.isEmpty) {
        event.preventDefault()

        const prev = externalPasteStateRef.current
        const nextCount = prev.text === external.text ? prev.count + 1 : 1
        externalPasteStateRef.current = { text: external.text, count: nextCount }

        const canvasWidth =
          !enableViewportNavigation && logicalSizeRef.current?.width
            ? logicalSizeRef.current.width
            : canvas.getWidth()
        const canvasHeight =
          !enableViewportNavigation && logicalSizeRef.current?.height
            ? logicalSizeRef.current.height
            : canvas.getHeight()
        const width = enableViewportNavigation
          ? DEFAULT_PASTED_TEXT_WIDTH
          : Math.min(DEFAULT_PASTED_TEXT_WIDTH, Math.max(180, canvasWidth - 32))

        const position = computeExternalPastePosition({
          mode,
          canvasWidth,
          canvasHeight,
          zoom: canvas.getZoom(),
          viewportTransform: canvas.viewportTransform,
          pointerScenePoint: lastPointerScenePointRef.current,
          boxWidth: width,
          boxHeight: 120,
          pasteIndex: nextCount,
        })

        const pastedObj = createPastedTextObject(external.text, position, {
          canvasBgColor: canvasBgColorRef.current,
          width,
        })

        canvas.add(pastedObj)
        pastedObj.setCoords?.()
        canvas.setActiveObject(pastedObj)
        canvas.requestRenderAll()
        onActivateSelectToolRef.current?.()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(pastedObj))
        onCanvasModifiedRef.current?.()

        if (external.wasTruncated) {
          onClipboardNoticeRef.current?.({
            type: 'warning',
            message:
              'Pasted text exceeded 50,000 characters and was truncated.',
          })
        }
        return
      }

      // 3. Fallback to session clipboard when clipboardData has no text/plain
      const rawPlain = event.clipboardData?.getData?.('text/plain')
      if (
        (!rawPlain || rawPlain.length === 0) &&
        clipboardRef.current?.hasContent()
      ) {
        event.preventDefault()
        onActivateSelectToolRef.current?.()
        clipboardRef.current.pasteToCanvas(canvas, {
          mode,
          onModified: () => onCanvasModifiedRef.current?.(),
          onSelectionSynced: (obj) =>
            onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
        })
      }
    }

    window.addEventListener('copy', handleCopy)
    window.addEventListener('cut', handleCut)
    window.addEventListener('paste', handlePaste)
    return () => {
      window.removeEventListener('copy', handleCopy)
      window.removeEventListener('cut', handleCut)
      window.removeEventListener('paste', handlePaste)
    }
  }, [enableViewportNavigation])

  // Delete selected object when triggered from the Properties Panel
  useEffect(() => {
    if (!deleteSignal || !fabricRef.current) {
      return
    }
    const canvas = fabricRef.current
    const active = canvas.getActiveObject()
    if (active) {
      if (active.isEditing && typeof active.exitEditing === 'function') {
        active.exitEditing()
      }
      canvas.remove(active)
      canvas.discardActiveObject()
      canvas.requestRenderAll()
      onSelectionChangeRef.current?.(null)
    }
  }, [deleteSignal])

  // Apply appearance edits to the currently selected object
  useEffect(() => {
    if (!selectedStyleUpdate || !fabricRef.current) {
      return
    }
    const canvas = fabricRef.current
    const active = canvas.getActiveObject()
    if (active) {
      const updatedAnnotation = applyAnnotationAppearanceUpdate(
        active,
        selectedStyleUpdate.settings,
      )
      if (!updatedAnnotation) {
        applyShapeAppearanceUpdate(active, selectedStyleUpdate.settings)
      }
      canvas.requestRenderAll()
      onSelectionChangeRef.current?.(getSelectedObjectSummary(active))
      onCanvasModifiedRef.current?.()
    }
  }, [selectedStyleUpdate])

  const handleDragEnter = (event) => {
    if (event.dataTransfer?.types?.includes('Files')) {
      event.preventDefault()
      event.stopPropagation()
      setIsDragOver(true)
    }
  }

  const handleDragOver = (event) => {
    if (event.dataTransfer?.types?.includes('Files')) {
      event.preventDefault()
      event.stopPropagation()
      if (!isDragOver) {
        setIsDragOver(true)
      }
    }
  }

  const handleDragLeave = (event) => {
    if (!containerRef.current?.contains(event.relatedTarget)) {
      setIsDragOver(false)
    }
  }

  const handleDrop = (event) => {
    const files = extractDroppedImageFiles(event.dataTransfer)
    if (files.length === 0) {
      setIsDragOver(false)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    setIsDragOver(false)

    const canvas = fabricRef.current
    const dropPoint = canvas ? canvas.getScenePoint(event) : null
    const pointerScenePoint =
      dropPoint && Number.isFinite(dropPoint.x) && Number.isFinite(dropPoint.y)
        ? { x: dropPoint.x, y: dropPoint.y }
        : null

    insertImagesRef.current?.(files, { pointerScenePoint })
  }

  return (
    <div
      ref={containerRef}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={[
        'relative h-full w-full overflow-hidden',
        isDragOver ? 'ring-2 ring-inset ring-[var(--color-accent-primary)]' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <canvas ref={canvasElRef} className="block h-full w-full" />
    </div>
  )
}
