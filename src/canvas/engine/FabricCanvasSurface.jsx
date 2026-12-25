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
import {
  alignSelectedObjects,
  computeSnappedDelta,
  DEFAULT_SNAPPING_SETTINGS,
  groupSelectedObjects,
  selectAllObjects,
  selectEntireDsaDiagram,
  selectObjectsInLasso,
  ungroupSelectedObject,
} from '../tools/advancedSelection.js'
import { applyBrushSettings, isDrawingTool } from '../tools/brushPresets.js'
import { createCodeBlockObject } from '../tools/codeBlockBuilder.js'
import { createLibraryShapeObject } from '../tools/shapeLibraryBuilder.js'
import { createShapeAssistController } from '../tools/shapeRecognition.js'
import {
  createSmartConnectorObject,
  isSmartConnector,
  syncAllSmartConnectors,
  syncSmartConnectorsForShape,
} from '../tools/smartConnector.js'
import {
  addBinaryTreeChild,
  applyBinaryTreeLayout,
  applyGraphLayout,
  applyLinkedListLayout,
  createDsaEdgeObject,
  createDsaId,
  createDsaNodeObject,
  createLinkedListDiagram,
  deleteDsaNodeAndConnectedEdges,
  duplicateDsaDiagram,
  getDiagramEdges,
  getDiagramNodes,
  insertLinkedListNodeAfter,
  isDsaNode,
  rebuildLinkedListConnectors,
  syncAllDiagramEdges,
  syncDiagramEdgesForNode,
  updateDsaNodeLabel,
} from '../tools/dsaDiagramBuilder.js'
import {
  createPalmRejectionGuard,
  extractStylusTelemetry,
  isBarrelButtonPressed,
} from '../tools/stylusHelper.js'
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
  applyRelativePan,
  computeFitViewportTransform,
  computeSteppedZoom,
  computeWheelZoom,
} from './viewportHelper.js'
import {
  computeBoundsFromObjects,
  computeEdgeScrollDelta,
  createInitialWorkspaceBounds,
  expandBoundsForPoint,
  expandBoundsForRect,
} from './workspaceExpansion.js'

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
  onStylusTelemetry = null,
  onEditCodeBlock = null,
  onCanvasError = null,
  snappingSettings = DEFAULT_SNAPPING_SETTINGS,
  shapeAssistEnabled = false,
  autoExpandEnabled = true,
  onWorkspaceBoundsChange = null,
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
  const onStylusTelemetryRef = useRef(onStylusTelemetry)
  const onEditCodeBlockRef = useRef(onEditCodeBlock)
  const onCanvasErrorRef = useRef(onCanvasError)
  const snappingSettingsRef = useRef(snappingSettings)
  const shapeAssistEnabledRef = useRef(shapeAssistEnabled)
  const autoExpandEnabledRef = useRef(autoExpandEnabled)
  const onWorkspaceBoundsChangeRef = useRef(onWorkspaceBoundsChange)
  const workspaceBoundsRef = useRef(null)
  const shapeAssistControllerRef = useRef(null)
  const shapeAssistPreviewRafRef = useRef(null)
  const smartConnectFromRef = useRef(null)
  const dsaGraphStateRef = useRef({
    diagramId: null,
    connectMode: false,
    pendingFromNode: null,
    directed: true,
    showWeight: true,
  })
  const logicalSizeRef = useRef(logicalSize)
  const enableViewportNavRef = useRef(enableViewportNavigation)
  const isSpacePanningRef = useRef(false)
  const palmGuardRef = useRef(null)
  const barrelOverrideRef = useRef(null)
  const lastTelemetryEmitRef = useRef({ time: 0, pointerType: null, hasPressure: null })
  const resetPanInteractionRef = useRef(null)
  const isRestoringRef = useRef(false)
  const isSuppressingHistoryRef = useRef(false)
  const isSerializingRef = useRef(false)
  const isHandlingObjectModifiedRef = useRef(false)
  const editingTextSessionRef = useRef(null)
  const lastPointerScenePointRef = useRef(null)
  const edgeScrollStateRef = useRef({
    rafId: null,
    viewportPt: null,
    pointerSnapshot: null,
    lastNativeMoveAt: 0,
    lastExtendedScenePt: null,
  })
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
    onStylusTelemetryRef.current = onStylusTelemetry
  }, [onStylusTelemetry])

  useEffect(() => {
    onEditCodeBlockRef.current = onEditCodeBlock
  }, [onEditCodeBlock])

  useEffect(() => {
    onCanvasErrorRef.current = onCanvasError
  }, [onCanvasError])

  useEffect(() => {
    snappingSettingsRef.current = snappingSettings
  }, [snappingSettings])

  useEffect(() => {
    shapeAssistEnabledRef.current = shapeAssistEnabled
    shapeAssistControllerRef.current?.setEnabled(
      Boolean(shapeAssistEnabled && isDrawingTool(brushSettings?.activeTool)),
    )
  }, [shapeAssistEnabled, brushSettings?.activeTool])

  useEffect(() => {
    autoExpandEnabledRef.current = autoExpandEnabled
    if (!autoExpandEnabled && edgeScrollStateRef.current.rafId !== null) {
      window.cancelAnimationFrame(edgeScrollStateRef.current.rafId)
      edgeScrollStateRef.current.rafId = null
      edgeScrollStateRef.current.viewportPt = null
      edgeScrollStateRef.current.pointerSnapshot = null
    }
  }, [autoExpandEnabled])

  useEffect(() => {
    onWorkspaceBoundsChangeRef.current = onWorkspaceBoundsChange
  }, [onWorkspaceBoundsChange])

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
    const dsaGraphState = dsaGraphStateRef.current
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

    if (enableViewportNavRef.current) {
      workspaceBoundsRef.current = createInitialWorkspaceBounds({
        width: initialWidth,
        height: initialHeight,
        viewportTransform: canvas.viewportTransform,
      })
      onWorkspaceBoundsChangeRef.current?.(workspaceBoundsRef.current)
    }

    onCanvasReadyRef.current?.({
      getWorkspaceBounds: () => workspaceBoundsRef.current,
      getSnapshot: () => {
        if (!fabricRef.current || isSerializingRef.current) {
          return null
        }
        isSerializingRef.current = true
        try {
          return serializeCanvasState(fabricRef.current)
        } catch (err) {
          onCanvasErrorRef.current?.(err, 'snapshot')
          return null
        } finally {
          isSerializingRef.current = false
        }
      },
      isEditingText: () => Boolean(fabricRef.current?.getActiveObject()?.isEditing),
      loadSnapshot: async (canvasData) => {
        isRestoringRef.current = true
        try {
          await restoreCanvasState(fabricRef.current, canvasData, () => {
            syncAllSmartConnectors(fabricRef.current)
            applyBrushSettings(
              fabricRef.current,
              brushSettingsRef.current,
              brushes,
            )
            if (enableViewportNavRef.current && fabricRef.current) {
              const base = createInitialWorkspaceBounds({
                width: fabricRef.current.getWidth(),
                height: fabricRef.current.getHeight(),
                viewportTransform: fabricRef.current.viewportTransform,
              })
              const rects = fabricRef.current
                .getObjects()
                .filter((o) => o && !o.inkspacePreview)
                .map((o) => o.getBoundingRect())
              workspaceBoundsRef.current = computeBoundsFromObjects(rects, base)
              onWorkspaceBoundsChangeRef.current?.(workspaceBoundsRef.current)
            }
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
      cutSelected: () => {
        isSuppressingHistoryRef.current = true
        try {
          return (
            clipboardRef.current?.cutFromCanvas(fabricRef.current, () => {
              onSelectionChangeRef.current?.(null)
              onCanvasModifiedRef.current?.({ commitHistory: true })
            }) ?? false
          )
        } finally {
          isSuppressingHistoryRef.current = false
        }
      },
      pasteFromClipboard: async () => {
        if (!clipboardRef.current?.hasContent()) return []
        onActivateSelectToolRef.current?.()
        isSuppressingHistoryRef.current = true
        try {
          return await clipboardRef.current.pasteToCanvas(fabricRef.current, {
            mode: enableViewportNavRef.current ? 'canvas' : 'notebook',
            onModified: () => onCanvasModifiedRef.current?.({ commitHistory: true }),
            onSelectionSynced: (obj) =>
              onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
          })
        } finally {
          isSuppressingHistoryRef.current = false
        }
      },
      duplicateSelected: async () => {
        onActivateSelectToolRef.current?.()
        isSuppressingHistoryRef.current = true
        try {
          return (
            (await clipboardRef.current?.duplicateOnCanvas(fabricRef.current, {
              mode: enableViewportNavRef.current ? 'canvas' : 'notebook',
              onModified: () => onCanvasModifiedRef.current?.({ commitHistory: true }),
              onSelectionSynced: (obj) =>
                onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
            })) ?? []
          )
        } finally {
          isSuppressingHistoryRef.current = false
        }
      },
      insertImageFile: async (file, options = {}) => {
        if (!insertImagesRef.current) return []
        return insertImagesRef.current([file], options)
      },
      insertOrUpdateCodeBlock: async (data, { replaceActive = false } = {}) => {
        const c = fabricRef.current
        if (!c) return null
        const active = c.getActiveObject()
        const isReplacing =
          replaceActive && active?.inkspaceType === 'code-block'

        let left = 80
        let top = 80
        if (isReplacing) {
          left = active.left
          top = active.top
        } else if (enableViewportNavRef.current) {
          const vpt = c.viewportTransform ?? [1, 0, 0, 1, 0, 0]
          const z = c.getZoom() || 1
          const anchor = lastPointerScenePointRef.current
          left = anchor ? anchor.x : (-vpt[4] + c.getWidth() / 2) / z - 180
          top = anchor ? anchor.y : (-vpt[5] + c.getHeight() / 2) / z - 100
        } else {
          const boundW = logicalSizeRef.current?.width ?? c.getWidth()
          const boundH = logicalSizeRef.current?.height ?? c.getHeight()
          left = Math.max(24, Math.min(boundW - 340, 48))
          top = Math.max(24, Math.min(boundH - 220, 64))
        }

        const blockObj = await createCodeBlockObject({
          ...data,
          left,
          top,
          maxWidth: enableViewportNavRef.current
            ? 680
            : Math.max(280, (logicalSizeRef.current?.width ?? c.getWidth()) - 64),
        })

        isSuppressingHistoryRef.current = true
        try {
          if (isReplacing) {
            blockObj.set({
              scaleX: active.scaleX ?? 1,
              scaleY: active.scaleY ?? 1,
              angle: active.angle ?? 0,
            })
            c.remove(active)
          }
          c.add(blockObj)
          blockObj.setCoords?.()
          c.setActiveObject(blockObj)
          c.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onActivateSelectToolRef.current?.()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(blockObj))
        onCanvasModifiedRef.current?.({ commitHistory: true })
        return blockObj
      },
      insertLibraryShape: (shapeId) => {
        const c = fabricRef.current
        if (!c) return null
        let left = 200
        let top = 200
        if (enableViewportNavRef.current) {
          const vpt = c.viewportTransform ?? [1, 0, 0, 1, 0, 0]
          const z = c.getZoom() || 1
          const anchor = lastPointerScenePointRef.current
          left = anchor ? anchor.x : (-vpt[4] + c.getWidth() / 2) / z
          top = anchor ? anchor.y : (-vpt[5] + c.getHeight() / 2) / z
        } else {
          const boundW = logicalSizeRef.current?.width ?? c.getWidth()
          const boundH = logicalSizeRef.current?.height ?? c.getHeight()
          const anchor = lastPointerScenePointRef.current
          left = anchor ? Math.max(80, Math.min(boundW - 80, anchor.x)) : boundW / 2
          top = anchor ? Math.max(60, Math.min(boundH - 60, anchor.y)) : boundH / 2
        }

        const shapeObj = createLibraryShapeObject(shapeId, {
          left,
          top,
          canvasBgColor: canvasBgColorRef.current,
        })
        if (!shapeObj) return null

        isSuppressingHistoryRef.current = true
        try {
          c.add(shapeObj)
          shapeObj.setCoords?.()
          c.setActiveObject(shapeObj)
          c.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onActivateSelectToolRef.current?.()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(shapeObj))
        onCanvasModifiedRef.current?.({ commitHistory: true })
        return shapeObj
      },
      updateSelectedLibraryShape: (patch = {}) => {
        const c = fabricRef.current
        const active = c?.getActiveObject()
        if (!c || !active) return false

        isSuppressingHistoryRef.current = true
        try {
          if (active.inkspaceType === 'library-shape' && 'shapeLabel' in patch) {
            active.shapeLabel = String(patch.shapeLabel ?? '')
            const children = active.getObjects?.() ?? []
            const textChild = children.find((o) => o.type === 'text')
            if (textChild) {
              textChild.set('text', active.shapeLabel)
            }
            active.setCoords?.()
          } else if (active.inkspaceType === 'uml-class') {
            const children = active.getObjects?.() ?? []
            const texts = children.filter((o) => o.type === 'text')
            if ('umlClassName' in patch) {
              active.umlClassName = String(patch.umlClassName ?? '')
              active.shapeLabel = active.umlClassName
              texts[0]?.set('text', active.umlClassName)
            }
            if ('umlAttributes' in patch) {
              active.umlAttributes = String(patch.umlAttributes ?? '')
              texts[1]?.set('text', active.umlAttributes)
            }
            if ('umlMethods' in patch) {
              active.umlMethods = String(patch.umlMethods ?? '')
              texts[2]?.set('text', active.umlMethods)
            }
            active.setCoords?.()
          } else if (isSmartConnector(active)) {
            const shapesById = new Map(
              c.getObjects().filter((o) => o?.shapeId).map((o) => [o.shapeId, o]),
            )
            const nextConn = createSmartConnectorObject({
              connectorId: active.connectorId,
              fromShape: shapesById.get(active.fromShapeId) ?? null,
              toShape: shapesById.get(active.toShapeId) ?? null,
              fromAnchor: active.fromAnchor ?? 'auto',
              toAnchor: active.toAnchor ?? 'auto',
              connectorStyle: patch.connectorStyle ?? active.connectorStyle ?? 'straight',
              arrowStart: patch.arrowStart ?? active.arrowStart ?? 'none',
              arrowEnd: patch.arrowEnd ?? active.arrowEnd ?? 'arrow',
              dashed: 'dashed' in patch ? Boolean(patch.dashed) : Boolean(active.dashed),
              label: 'connectorLabel' in patch ? patch.connectorLabel : (active.connectorLabel ?? ''),
              strokeColor: active.stroke ?? '#94A3B8',
              strokeWidth: active.strokeWidth ?? 2,
            })
            c.remove(active)
            c.add(nextConn)
            c.setActiveObject(nextConn)
          }
          c.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onSelectionChangeRef.current?.(getSelectedObjectSummary(c.getActiveObject()))
        onCanvasModifiedRef.current?.({ commitHistory: true })
        return true
      },
      runDsaAction: (action, payload = {}) => {
        const c = fabricRef.current
        if (!c) return { ok: false }
        const active = c.getActiveObject()

        if (action === 'set-connect-mode') {
          dsaGraphStateRef.current.connectMode = Boolean(payload.enabled)
          dsaGraphStateRef.current.pendingFromNode = null
          return { ok: true }
        }

        isSuppressingHistoryRef.current = true
        let committed = false
        try {
          if (action === 'add-tree-child' && isDsaNode(active)) {
            const res = addBinaryTreeChild(c, active, payload.side, payload)
            if (!res.created) {
              onClipboardNoticeRef.current?.({ type: 'warning', message: res.reason })
              return { ok: false, reason: res.reason }
            }
            c.setActiveObject(res.node)
            committed = true
          } else if (action === 'apply-tree-layout' && active?.diagramId) {
            applyBinaryTreeLayout(c, active.diagramId, payload.direction, payload)
            committed = true
          } else if (action === 'apply-graph-layout') {
            const targetDiagramId =
              active?.diagramId ?? dsaGraphStateRef.current.diagramId
            if (targetDiagramId) {
              applyGraphLayout(c, targetDiagramId, payload.layoutType)
              committed = true
            }
          } else if (action === 'insert-list-node' && isDsaNode(active)) {
            const count = getDiagramNodes(c, active.diagramId).length
            const created = insertLinkedListNodeAfter(c, active, {
              label: payload.label ?? String((count + 1) * 10),
            })
            if (created) {
              c.setActiveObject(created)
              committed = true
            }
          } else if (action === 'toggle-list-mode' && active?.diagramId) {
            rebuildLinkedListConnectors(c, active.diagramId, payload.listMode)
            committed = true
          } else if (action === 'apply-list-layout' && active?.diagramId) {
            applyLinkedListLayout(c, active.diagramId, payload.spacing)
            committed = true
          } else if (action === 'update-node-label' && isDsaNode(active)) {
            updateDsaNodeLabel(c, active, payload.label)
            committed = true
          } else if (action === 'toggle-graph-directed') {
            const targetDiagramId =
              active?.diagramId ?? dsaGraphStateRef.current.diagramId
            dsaGraphStateRef.current.directed = Boolean(payload.directed)
            if (targetDiagramId) {
              for (const edge of getDiagramEdges(c, targetDiagramId)) {
                edge.directed = Boolean(payload.directed)
              }
              syncAllDiagramEdges(c, targetDiagramId)
              committed = true
            }
          } else if (
            action === 'update-edge-weight' &&
            active?.inkspaceType === 'dsa-edge'
          ) {
            active.weight = String(payload.weight ?? '')
            active.showWeight = payload.showWeight !== false
            syncAllDiagramEdges(c, active.diagramId)
            committed = true
          } else if (action === 'duplicate-diagram' && active?.diagramId) {
            const dupes = duplicateDsaDiagram(c, active.diagramId)
            if (dupes.length > 0) {
              c.setActiveObject(dupes[0])
              committed = true
            }
          } else if (action === 'select-diagram' && active?.diagramId) {
            const members = selectEntireDsaDiagram(c, active.diagramId)
            if (members.length > 0) {
              onActivateSelectToolRef.current?.()
            }
          }
          c.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }

        if (committed) {
          onSelectionChangeRef.current?.(getSelectedObjectSummary(c.getActiveObject()))
          onCanvasModifiedRef.current?.({ commitHistory: true })
        }
        return { ok: committed }
      },
      groupSelected: () => {
        const c = fabricRef.current
        if (!c) return null
        isSuppressingHistoryRef.current = true
        let group = null
        try {
          group = groupSelectedObjects(c)
        } catch (err) {
          onCanvasErrorRef.current?.(err, 'group')
          return null
        } finally {
          isSuppressingHistoryRef.current = false
        }
        if (group) {
          onSelectionChangeRef.current?.(getSelectedObjectSummary(group))
          onCanvasModifiedRef.current?.({ commitHistory: true })
        }
        return group
      },
      ungroupSelected: () => {
        const c = fabricRef.current
        if (!c) return []
        isSuppressingHistoryRef.current = true
        let items = []
        try {
          items = ungroupSelectedObject(c)
        } catch (err) {
          onCanvasErrorRef.current?.(err, 'ungroup')
          return []
        } finally {
          isSuppressingHistoryRef.current = false
        }
        if (items.length > 0) {
          onSelectionChangeRef.current?.(getSelectedObjectSummary(c.getActiveObject()))
          onCanvasModifiedRef.current?.({ commitHistory: true })
        }
        return items
      },
      selectAll: () => {
        const c = fabricRef.current
        if (!c) return []
        onActivateSelectToolRef.current?.()
        const objs = selectAllObjects(c)
        onSelectionChangeRef.current?.(getSelectedObjectSummary(c.getActiveObject()))
        return objs
      },
      alignSelected: (alignment) => {
        const c = fabricRef.current
        if (!c) return false
        isSuppressingHistoryRef.current = true
        let ok = false
        try {
          ok = alignSelectedObjects(c, alignment)
        } finally {
          isSuppressingHistoryRef.current = false
        }
        if (ok) {
          onSelectionChangeRef.current?.(getSelectedObjectSummary(c.getActiveObject()))
          onCanvasModifiedRef.current?.({ commitHistory: true })
        }
        return ok
      },
      applyBulkOpacity: (opacityPercent) => {
        const c = fabricRef.current
        const active = c?.getActiveObject()
        if (!c || !active) return false
        const val = Math.max(0.1, Math.min(1, Number(opacityPercent) / 100))
        if (active.type === 'activeselection' && typeof active.getObjects === 'function') {
          for (const m of active.getObjects()) {
            m.set('opacity', val)
          }
        } else {
          active.set('opacity', val)
        }
        c.requestRenderAll()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(active))
        onCanvasModifiedRef.current?.({ commitHistory: true })
        return true
      },
    })

    const notifyModified = (event, { commitHistory = true } = {}) => {
      if (isRestoringRef.current || event?.target?.inkspacePreview) {
        return
      }
      const shouldCommit = commitHistory && !isSuppressingHistoryRef.current
      onCanvasModifiedRef.current?.({ commitHistory: shouldCommit })
    }

    const expandWorkspaceForRect = (target) => {
      if (
        !enableViewportNavRef.current ||
        !autoExpandEnabledRef.current ||
        !workspaceBoundsRef.current ||
        !target ||
        target.inkspacePreview ||
        typeof target.getBoundingRect !== 'function'
      ) {
        return
      }
      const res = expandBoundsForRect(
        workspaceBoundsRef.current,
        target.getBoundingRect(),
      )
      if (res.expanded) {
        workspaceBoundsRef.current = res.bounds
        onWorkspaceBoundsChangeRef.current?.(res.bounds)
      }
    }

    const handleObjectAdded = (event) => {
      if (
        isRestoringRef.current ||
        isSuppressingHistoryRef.current ||
        event?.target?.inkspacePreview ||
        event?.target?._isPendingInitialTextEdit ||
        canvas.isDrawingMode
      ) {
        return
      }
      expandWorkspaceForRect(event?.target)
      onCanvasModifiedRef.current?.({ commitHistory: true })
    }

    const handlePathCreated = (event) => {
      if (shapeAssistPreviewRafRef.current) {
        window.cancelAnimationFrame(shapeAssistPreviewRafRef.current)
        shapeAssistPreviewRafRef.current = null
      }
      const replacement =
        shapeAssistControllerRef.current?.consumeForPathCreated(
          event?.path,
          brushSettingsRef.current,
        )

      if (replacement?.vectorObj && event?.path) {
        const vectorObj = replacement.vectorObj
        isSuppressingHistoryRef.current = true
        try {
          canvas.remove(event.path)
          canvas.add(vectorObj)
          vectorObj.setCoords?.()
          canvas.clearContext(canvas.contextTop)
          canvas.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        expandWorkspaceForRect(vectorObj)
        notifyModified({ target: vectorObj }, { commitHistory: true })
        return
      }

      if (event?.path) {
        markObjectErasable(event.path)
        event.path.set({ selectable: false, evented: false })
        expandWorkspaceForRect(event.path)
      }
      notifyModified(event, { commitHistory: true })
    }

    const syncSelection = () => {
      onSelectionChangeRef.current?.(
        getSelectedObjectSummary(canvas.getActiveObject()),
      )
    }

    const renderSnapGuides = (guides) => {
      const ctx = canvas.contextTop
      if (!ctx) return
      canvas.clearContext(ctx)
      if (!guides || guides.length === 0) return
      const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0]
      ctx.save()
      ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5])
      ctx.strokeStyle = '#71D6A3'
      ctx.lineWidth = 1 / Math.max(0.1, canvas.getZoom())
      ctx.setLineDash([4 / Math.max(0.1, canvas.getZoom()), 4 / Math.max(0.1, canvas.getZoom())])
      for (const g of guides) {
        ctx.beginPath()
        if (g.axis === 'x') {
          ctx.moveTo(g.pos, -10000)
          ctx.lineTo(g.pos, 10000)
        } else {
          ctx.moveTo(-10000, g.pos)
          ctx.lineTo(10000, g.pos)
        }
        ctx.stroke()
      }
      ctx.restore()
    }

    const handleObjectMoving = (event) => {
      if (isRestoringRef.current || !event?.target) {
        return
      }
      const target = event.target
      const snapCfg = snappingSettingsRef.current
      if (snapCfg?.snapToGrid || snapCfg?.smartGuides) {
        const movingSet = new Set(
          target.type === 'activeselection' && typeof target.getObjects === 'function'
            ? target.getObjects()
            : [target],
        )
        const otherBoundsList = canvas
          .getObjects()
          .filter((o) => o && o !== target && !movingSet.has(o) && !o.inkspacePreview)
          .map((o) => o.getBoundingRect())

        const { dx, dy, guides } = computeSnappedDelta({
          targetBounds: target.getBoundingRect(),
          otherBoundsList,
          settings: snapCfg,
          zoom: canvas.getZoom(),
          bypassSnap: Boolean(event.e?.altKey),
        })
        if (dx !== 0 || dy !== 0) {
          target.set({
            left: (target.left ?? 0) + dx,
            top: (target.top ?? 0) + dy,
          })
          target.setCoords?.()
        }
        renderSnapGuides(guides)
      }

      if (isDsaNode(target)) {
        isSuppressingHistoryRef.current = true
        try {
          syncDiagramEdgesForNode(canvas, target)
        } finally {
          isSuppressingHistoryRef.current = false
        }
      }
      if (target?.shapeId) {
        isSuppressingHistoryRef.current = true
        try {
          syncSmartConnectorsForShape(canvas, target)
        } finally {
          isSuppressingHistoryRef.current = false
        }
      }
    }

    const handleObjectModified = (event) => {
      if (
        isRestoringRef.current ||
        isHandlingObjectModifiedRef.current ||
        event?.target?.inkspacePreview
      ) {
        return
      }
      isHandlingObjectModifiedRef.current = true
      try {
        canvas.clearContext(canvas.contextTop)
        if (isDsaNode(event?.target)) {
          isSuppressingHistoryRef.current = true
          try {
            syncDiagramEdgesForNode(canvas, event.target)
          } finally {
            isSuppressingHistoryRef.current = false
          }
        }
        if (event?.target?.shapeId) {
          isSuppressingHistoryRef.current = true
          try {
            syncSmartConnectorsForShape(canvas, event.target)
          } finally {
            isSuppressingHistoryRef.current = false
          }
        }
        syncSelection()
        expandWorkspaceForRect(event?.target)
        notifyModified(event, { commitHistory: true })
      } catch (err) {
        onCanvasErrorRef.current?.(err, 'object:modified')
      } finally {
        isHandlingObjectModifiedRef.current = false
      }
    }

    const handleMouseDblClick = (opt) => {
      const target = opt?.target
      if (target?.inkspaceType === 'code-block') {
        onEditCodeBlockRef.current?.(getSelectedObjectSummary(target))
      }
    }

    const handleObjectRemoved = (event) => {
      syncSelection()
      notifyModified(event, { commitHistory: true })
    }

    const handleEditingEntered = (event) => {
      const target = event?.target
      if (!target) {
        return
      }
      editingTextSessionRef.current = {
        target,
        initialText: target.text ?? '',
      }
    }

    const handleTextChanged = (event) => {
      notifyModified(event, { commitHistory: false })
    }

    const handleEditingExited = (event) => {
      const target = event?.target
      const session = editingTextSessionRef.current
      editingTextSessionRef.current = null

      if (target && isEmptyTextObject(target)) {
        const wasPendingNew = Boolean(target._isPendingInitialTextEdit)
        delete target._isPendingInitialTextEdit
        isSuppressingHistoryRef.current = true
        try {
          canvas.remove(target)
          canvas.discardActiveObject()
          canvas.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onSelectionChangeRef.current?.(null)
        if (!wasPendingNew) {
          onCanvasModifiedRef.current?.({ commitHistory: true })
        }
        return
      }

      const wasPendingNew = Boolean(target?._isPendingInitialTextEdit)
      if (target) {
        delete target._isPendingInitialTextEdit
      }
      const textChanged =
        wasPendingNew ||
        (session?.target === target &&
          session.initialText !== (target?.text ?? ''))

      syncSelection()
      if (textChanged) {
        notifyModified(event, { commitHistory: true })
      }
    }

    const stopEdgeScroll = () => {
      const edge = edgeScrollStateRef.current
      if (edge.rafId !== null) {
        window.cancelAnimationFrame(edge.rafId)
        edge.rafId = null
      }
      edge.viewportPt = null
      edge.pointerSnapshot = null
      edge.lastExtendedScenePt = null
    }

    const redrawActiveBrushPreview = (brush) => {
      if (!brush) return
      if (
        typeof brush._isVariablePressureStroke === 'function' &&
        brush._isVariablePressureStroke() &&
        typeof brush._renderVariablePressurePreview === 'function'
      ) {
        brush._renderVariablePressurePreview()
        return
      }
      if (typeof brush._render === 'function') {
        canvas.clearContext(canvas.contextTop)
        brush._render()
      }
    }

    const stepEdgeScroll = () => {
      const edge = edgeScrollStateRef.current
      edge.rafId = null
      if (
        !enableViewportNavRef.current ||
        !autoExpandEnabledRef.current ||
        !edge.viewportPt ||
        !edge.pointerSnapshot ||
        isSpacePanningRef.current ||
        brushSettingsRef.current?.activeTool === 'pan'
      ) {
        stopEdgeScroll()
        return
      }
      const isActivelyDrawing =
        Boolean(canvas.isDrawingMode && canvas._isCurrentlyDrawing) ||
        Boolean((edge.pointerSnapshot.buttons ?? 0) > 0 && isShapeTool(brushSettingsRef.current?.activeTool))

      if (!isActivelyDrawing) {
        stopEdgeScroll()
        return
      }

      const delta = computeEdgeScrollDelta(edge.viewportPt, {
        width: canvas.getWidth(),
        height: canvas.getHeight(),
      })
      if (!delta.active) {
        stopEdgeScroll()
        return
      }

      const nextVpt = applyRelativePan(canvas.viewportTransform, delta.dx, delta.dy)
      canvas.setViewportTransform(nextVpt)
      emitViewportState(canvas, onViewportChangeRef.current)

      const snapshot = edge.pointerSnapshot
      const scenePt = canvas.getScenePoint(snapshot)
      if (scenePt && Number.isFinite(scenePt.x) && Number.isFinite(scenePt.y)) {
        lastPointerScenePointRef.current = { x: scenePt.x, y: scenePt.y }
        if (workspaceBoundsRef.current) {
          const res = expandBoundsForPoint(workspaceBoundsRef.current, scenePt)
          if (res.expanded) {
            workspaceBoundsRef.current = res.bounds
            onWorkspaceBoundsChangeRef.current?.(res.bounds)
          }
        }
        if (
          canvas.isDrawingMode &&
          canvas._isCurrentlyDrawing &&
          canvas.freeDrawingBrush
        ) {
          const now =
            typeof performance !== 'undefined' ? performance.now() : Date.now()
          const isNativeIdle = now - edge.lastNativeMoveAt >= 28
          const minStep = 4 / Math.max(0.1, canvas.getZoom())
          const prevExt = edge.lastExtendedScenePt
          const movedEnough =
            !prevExt ||
            Math.hypot(scenePt.x - prevExt.x, scenePt.y - prevExt.y) >= minStep

          if (
            isNativeIdle &&
            movedEnough &&
            typeof canvas.freeDrawingBrush.onMouseMove === 'function'
          ) {
            edge.lastExtendedScenePt = { x: scenePt.x, y: scenePt.y }
            canvas.freeDrawingBrush.onMouseMove(scenePt, {
              e: snapshot,
              pointer: scenePt,
            })
          } else {
            redrawActiveBrushPreview(canvas.freeDrawingBrush)
          }
        }
      }

      canvas.requestRenderAll()
      edge.rafId = window.requestAnimationFrame(stepEdgeScroll)
    }

    const startEdgeScrollIfNeeded = (vpPt, nativeEvent) => {
      const edge = edgeScrollStateRef.current
      if (
        !enableViewportNavRef.current ||
        !autoExpandEnabledRef.current ||
        isSpacePanningRef.current ||
        brushSettingsRef.current?.activeTool === 'pan' ||
        !vpPt ||
        !nativeEvent
      ) {
        stopEdgeScroll()
        return
      }
      const isActivelyDrawing =
        Boolean(canvas.isDrawingMode && canvas._isCurrentlyDrawing) ||
        Boolean((nativeEvent.buttons ?? 0) > 0 && isShapeTool(brushSettingsRef.current?.activeTool))

      if (!isActivelyDrawing) {
        stopEdgeScroll()
        return
      }

      const delta = computeEdgeScrollDelta(vpPt, {
        width: canvas.getWidth(),
        height: canvas.getHeight(),
      })
      if (!delta.active) {
        stopEdgeScroll()
        return
      }

      edge.viewportPt = { x: vpPt.x, y: vpPt.y }
      edge.pointerSnapshot = {
        clientX: nativeEvent.clientX,
        clientY: nativeEvent.clientY,
        pointerType: nativeEvent.pointerType,
        pointerId: nativeEvent.pointerId,
        pressure: nativeEvent.pressure,
        tiltX: nativeEvent.tiltX,
        tiltY: nativeEvent.tiltY,
        buttons: nativeEvent.buttons ?? 1,
      }
      if (edge.rafId === null) {
        edge.rafId = window.requestAnimationFrame(stepEdgeScroll)
      }
    }

    const handlePointerTrack = (opt) => {
      if (!opt?.e) return
      const pt = canvas.getScenePoint(opt.e)
      if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        lastPointerScenePointRef.current = { x: pt.x, y: pt.y }
        edgeScrollStateRef.current.lastNativeMoveAt =
          typeof performance !== 'undefined' ? performance.now() : Date.now()
        edgeScrollStateRef.current.lastExtendedScenePt = { x: pt.x, y: pt.y }
        if (
          enableViewportNavRef.current &&
          autoExpandEnabledRef.current &&
          workspaceBoundsRef.current &&
          !isSpacePanningRef.current &&
          brushSettingsRef.current?.activeTool !== 'pan' &&
          (canvas.isDrawingMode ||
            canvas._isCurrentlyDrawing ||
            (opt.e.buttons ?? 0) > 0)
        ) {
          const res = expandBoundsForPoint(workspaceBoundsRef.current, pt)
          if (res.expanded) {
            workspaceBoundsRef.current = res.bounds
            onWorkspaceBoundsChangeRef.current?.(res.bounds)
          }
          const vpPt = canvas.getViewportPoint(opt.e)
          startEdgeScrollIfNeeded(vpPt, opt.e)
        } else {
          stopEdgeScroll()
        }
      }
    }

    const clearActiveTransform = (event) => {
      if (!canvas._currentTransform) {
        return
      }
      if (typeof canvas.endCurrentTransform === 'function') {
        canvas.endCurrentTransform(event)
      } else {
        canvas._currentTransform = null
      }
    }

    const handlePointerCancelOrBlur = (event) => {
      stopEdgeScroll()
      palmGuardRef.current?.reset()
      if (barrelOverrideRef.current) {
        barrelOverrideRef.current = null
        applyBrushSettings(canvas, brushSettingsRef.current, brushes)
      }
      if (canvas._currentTransform) {
        clearActiveTransform(event)
        canvas.requestRenderAll()
      }
      if (canvas._isCurrentlyDrawing) {
        canvas._isCurrentlyDrawing = false
        canvas.clearContext(canvas.contextTop)
      }
    }

    const handleSafePointerMove = (event) => {
      if (
        canvas._currentTransform &&
        event.pointerType !== 'touch' &&
        event.buttons === 0
      ) {
        clearActiveTransform(event)
        canvas.requestRenderAll()
      }
    }

    if (!palmGuardRef.current) {
      palmGuardRef.current = createPalmRejectionGuard()
    }

    const handleUpperPointerCapture = (event) => {
      if (palmGuardRef.current?.shouldIgnoreEvent(event)) {
        event.stopImmediatePropagation()
        event.preventDefault()
        return
      }

      const telemetry = extractStylusTelemetry(event)
      const now = Date.now()
      const last = lastTelemetryEmitRef.current
      if (
        onStylusTelemetryRef.current &&
        (telemetry.pointerType !== last.pointerType ||
          telemetry.hasPressure !== last.hasPressure ||
          now - last.time > 140)
      ) {
        lastTelemetryEmitRef.current = {
          time: now,
          pointerType: telemetry.pointerType,
          hasPressure: telemetry.hasPressure,
        }
        onStylusTelemetryRef.current({
          pointerType: telemetry.pointerType,
          hasPressure: telemetry.hasPressure,
          lastPressure: telemetry.pressure,
          tiltX: telemetry.tiltX,
          tiltY: telemetry.tiltY,
        })
      }

      const barrelAction =
        brushSettingsRef.current?.stylusSettings?.barrelButtonAction
      if (
        telemetry.isPen &&
        barrelAction &&
        barrelAction !== 'none'
      ) {
        if (event.type === 'pointerdown' && isBarrelButtonPressed(event)) {
          barrelOverrideRef.current = barrelAction
          if (barrelAction === 'eraser') {
            applyBrushSettings(
              canvas,
              { ...brushSettingsRef.current, activeTool: 'eraser' },
              brushes,
            )
          } else if (barrelAction === 'pan') {
            isSpacePanningRef.current = true
            applyBrushSettings(
              canvas,
              { ...brushSettingsRef.current, activeTool: 'pan' },
              brushes,
            )
          }
        } else if (
          (event.type === 'pointerup' || event.type === 'pointercancel') &&
          barrelOverrideRef.current
        ) {
          barrelOverrideRef.current = null
          isSpacePanningRef.current = false
          applyBrushSettings(canvas, brushSettingsRef.current, brushes)
        }
      }
    }

    const upperCanvasEl = canvas.upperCanvasEl
    upperCanvasEl?.addEventListener('pointerdown', handleUpperPointerCapture, true)
    upperCanvasEl?.addEventListener('pointermove', handleUpperPointerCapture, true)
    upperCanvasEl?.addEventListener('pointerup', handleUpperPointerCapture, true)
    upperCanvasEl?.addEventListener('pointercancel', handleUpperPointerCapture, true)
    upperCanvasEl?.addEventListener('lostpointercapture', handleUpperPointerCapture, true)
    upperCanvasEl?.addEventListener('pointercancel', handlePointerCancelOrBlur)
    upperCanvasEl?.addEventListener('lostpointercapture', handlePointerCancelOrBlur)
    window.addEventListener('pointermove', handleSafePointerMove, true)
    window.addEventListener('blur', handlePointerCancelOrBlur)

    canvas.on('mouse:move', handlePointerTrack)
    canvas.on('mouse:down', handlePointerTrack)
    canvas.on('mouse:up', stopEdgeScroll)
    canvas.on('path:created', handlePathCreated)
    canvas.on('object:added', handleObjectAdded)
    canvas.on('selection:created', syncSelection)
    canvas.on('selection:updated', syncSelection)
    canvas.on('selection:cleared', syncSelection)
    canvas.on('object:moving', handleObjectMoving)
    canvas.on('object:modified', handleObjectModified)
    canvas.on('mouse:dblclick', handleMouseDblClick)
    canvas.on('object:removed', handleObjectRemoved)
    canvas.on('editing:entered', handleEditingEntered)
    canvas.on('text:changed', handleTextChanged)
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
      upperCanvasEl?.removeEventListener('pointerdown', handleUpperPointerCapture, true)
      upperCanvasEl?.removeEventListener('pointermove', handleUpperPointerCapture, true)
      upperCanvasEl?.removeEventListener('pointerup', handleUpperPointerCapture, true)
      upperCanvasEl?.removeEventListener('pointercancel', handleUpperPointerCapture, true)
      upperCanvasEl?.removeEventListener('lostpointercapture', handleUpperPointerCapture, true)
      upperCanvasEl?.removeEventListener('pointercancel', handlePointerCancelOrBlur)
      upperCanvasEl?.removeEventListener('lostpointercapture', handlePointerCancelOrBlur)
      window.removeEventListener('pointermove', handleSafePointerMove, true)
      window.removeEventListener('blur', handlePointerCancelOrBlur)
      stopEdgeScroll()
      canvas.off('mouse:move', handlePointerTrack)
      canvas.off('mouse:down', handlePointerTrack)
      canvas.off('mouse:up', stopEdgeScroll)
      canvas.off('path:created', handlePathCreated)
      canvas.off('object:added', handleObjectAdded)
      canvas.off('selection:created', syncSelection)
      canvas.off('selection:updated', syncSelection)
      canvas.off('selection:cleared', syncSelection)
      canvas.off('object:moving', handleObjectMoving)
      canvas.off('object:modified', handleObjectModified)
      canvas.off('mouse:dblclick', handleMouseDblClick)
      canvas.off('object:removed', handleObjectRemoved)
      canvas.off('editing:entered', handleEditingEntered)
      canvas.off('text:changed', handleTextChanged)
      canvas.off('editing:exited', handleEditingExited)

      palmGuardRef.current?.reset()
      dsaGraphState.pendingFromNode = null
      barrelOverrideRef.current = null

      if (brushes.eraserBrush) {
        brushes.eraserBrush.dispose()
        brushes.eraserBrush = null
      }
      brushes.pencilBrush = null

      onCanvasReadyRef.current?.(null)

      if (fabricRef.current) {
        fabricRef.current.off?.()
        fabricRef.current.clear?.()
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

          isSuppressingHistoryRef.current = true
          try {
            canvas.add(imgObj)
            imgObj.setCoords?.()
            inserted.push(imgObj)
          } finally {
            isSuppressingHistoryRef.current = false
          }
        } catch (error) {
          onClipboardNoticeRef.current?.({
            type: 'error',
            message: error?.message || 'Failed to insert image.',
          })
        }
      }

      if (inserted.length > 0) {
        const lastInserted = inserted[inserted.length - 1]
        resetPanInteractionRef.current?.()
        if (canvas._currentTransform) {
          if (typeof canvas.endCurrentTransform === 'function') {
            canvas.endCurrentTransform()
          } else {
            canvas._currentTransform = null
          }
        }
        if (canvas._isCurrentlyDrawing) {
          canvas._isCurrentlyDrawing = false
        }
        canvas.isDrawingMode = false
        canvas.selection = false
        canvas.defaultCursor = 'default'
        canvas.hoverCursor = 'move'
        onActivateSelectToolRef.current?.()
        canvas.setActiveObject(lastInserted)
        lastInserted.setCoords?.()
        canvas.requestRenderAll()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(lastInserted))
        onCanvasModifiedRef.current?.({ commitHistory: true })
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
      isSuppressingHistoryRef.current = true
      eraserBrush
        .commit(event.detail)
        .then(() => {
          canvas.requestRenderAll()
        })
        .finally(() => {
          isSuppressingHistoryRef.current = false
          onCanvasModifiedRef.current?.({ commitHistory: true })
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
        panRafId = null
      }
      pendingDx = 0
      pendingDy = 0
      const shouldBeGrab =
        isSpacePanningRef.current ||
        brushSettingsRef.current?.activeTool === 'pan'
      const nextCursor = shouldBeGrab ? 'grab' : 'default'
      canvas.defaultCursor = nextCursor
      canvas.hoverCursor = nextCursor
      canvas.setCursor?.(nextCursor)
    }

    resetPanInteractionRef.current = () => {
      isSpacePanningRef.current = false
      stopPanDrag()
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

    const handleWindowBlur = () => {
      stopPanDrag()
      endSpacePan()
    }

    container.addEventListener('wheel', handleWheel, { passive: false })
    canvas.on('mouse:down', handleMouseDown)
    canvas.on('mouse:move', handleMouseMove)
    canvas.on('mouse:up', stopPanDrag)
    window.addEventListener('mouseup', stopPanDrag)
    window.addEventListener('pointerup', stopPanDrag)
    window.addEventListener('pointercancel', stopPanDrag)
    window.addEventListener('keydown', handleSpaceKeyDown)
    window.addEventListener('keyup', handleSpaceKeyUp)
    window.addEventListener('blur', handleWindowBlur)

    return () => {
      resetPanInteractionRef.current = null
      stopPanDrag()
      isSpacePanningRef.current = false
      container.removeEventListener('wheel', handleWheel)
      canvas.off('mouse:down', handleMouseDown)
      canvas.off('mouse:move', handleMouseMove)
      canvas.off('mouse:up', stopPanDrag)
      window.removeEventListener('mouseup', stopPanDrag)
      window.removeEventListener('pointerup', stopPanDrag)
      window.removeEventListener('pointercancel', stopPanDrag)
      window.removeEventListener('keydown', handleSpaceKeyDown)
      window.removeEventListener('keyup', handleSpaceKeyUp)
      window.removeEventListener('blur', handleWindowBlur)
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

      obj._isPendingInitialTextEdit = true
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

  // Interactive click-to-place & connect for DSA Diagram builders (Graph, Binary Tree, Linked List)
  useEffect(() => {
    const canvas = fabricRef.current
    if (
      !canvas ||
      !activeTool ||
      !['dsa-graph', 'dsa-tree', 'dsa-list'].includes(activeTool)
    ) {
      return undefined
    }

    const handleDsaMouseDown = (opt) => {
      if (isSpacePanningRef.current || !opt?.e) {
        return
      }
      const rawPoint = canvas.getScenePoint(opt.e)
      const pt = enableViewportNavigation
        ? { x: rawPoint.x, y: rawPoint.y }
        : clampPointToCanvas(
            rawPoint,
            Math.max(40, (logicalSizeRef.current?.width ?? canvas.getWidth()) - 40),
            Math.max(40, (logicalSizeRef.current?.height ?? canvas.getHeight()) - 40),
          )

      const hitNode = isDsaNode(opt.target) ? opt.target : null

      if (activeTool === 'dsa-graph') {
        if (hitNode && dsaGraphStateRef.current.connectMode) {
          const pending = dsaGraphStateRef.current.pendingFromNode
          if (!pending) {
            dsaGraphStateRef.current.pendingFromNode = hitNode
            canvas.setActiveObject(hitNode)
            canvas.requestRenderAll()
            return
          }
          if (pending.nodeId !== hitNode.nodeId) {
            isSuppressingHistoryRef.current = true
            try {
              const edge = createDsaEdgeObject({
                diagramId: pending.diagramId,
                diagramKind: 'graph',
                fromNode: pending,
                toNode: hitNode,
                directed: dsaGraphStateRef.current.directed,
                showWeight: dsaGraphStateRef.current.showWeight,
              })
              canvas.add(edge)
              if (typeof canvas.sendObjectToBack === 'function') {
                canvas.sendObjectToBack(edge)
              }
              canvas.setActiveObject(edge)
              canvas.requestRenderAll()
            } finally {
              isSuppressingHistoryRef.current = false
            }
            dsaGraphStateRef.current.pendingFromNode = null
            onSelectionChangeRef.current?.(getSelectedObjectSummary(canvas.getActiveObject()))
            onCanvasModifiedRef.current?.({ commitHistory: true })
          }
          return
        }

        if (!hitNode) {
          const diagramId =
            dsaGraphStateRef.current.diagramId ?? createDsaId('graph')
          dsaGraphStateRef.current.diagramId = diagramId
          const count = getDiagramNodes(canvas, diagramId).length
          isSuppressingHistoryRef.current = true
          let node
          try {
            node = createDsaNodeObject({
              diagramId,
              diagramKind: 'graph',
              label: String(count),
              x: pt.x,
              y: pt.y,
            })
            canvas.add(node)
            canvas.setActiveObject(node)
            canvas.requestRenderAll()
          } finally {
            isSuppressingHistoryRef.current = false
          }
          onSelectionChangeRef.current?.(getSelectedObjectSummary(node))
          onCanvasModifiedRef.current?.({ commitHistory: true })
        }
        return
      }

      if (activeTool === 'dsa-tree' && !hitNode) {
        const diagramId = createDsaId('tree')
        isSuppressingHistoryRef.current = true
        let root
        try {
          root = createDsaNodeObject({
            diagramId,
            diagramKind: 'tree',
            label: '1',
            x: pt.x,
            y: pt.y,
          })
          canvas.add(root)
          canvas.setActiveObject(root)
          canvas.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onActivateSelectToolRef.current?.()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(root))
        onCanvasModifiedRef.current?.({ commitHistory: true })
        return
      }

      if (activeTool === 'dsa-list' && !hitNode) {
        isSuppressingHistoryRef.current = true
        let created
        try {
          created = createLinkedListDiagram(canvas, {
            values: ['10', '20', '30'],
            x: pt.x,
            y: pt.y,
          })
          if (created.nodes[0]) {
            canvas.setActiveObject(created.nodes[0])
          }
          canvas.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onActivateSelectToolRef.current?.()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(created.nodes[0]))
        onCanvasModifiedRef.current?.({ commitHistory: true })
      }
    }

    canvas.on('mouse:down', handleDsaMouseDown)
    return () => {
      canvas.off('mouse:down', handleDsaMouseDown)
    }
  }, [activeTool, enableViewportNavigation])

  // Freeform Lasso selection tool (draws temporary polygon on contextTop, never serialized)
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas || activeTool !== 'lasso') {
      return undefined
    }

    let lassoPoints = null

    const drawLassoOverlay = (pts) => {
      const ctx = canvas.contextTop
      if (!ctx) return
      canvas.clearContext(ctx)
      if (!pts || pts.length < 2) return
      const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0]
      const z = Math.max(0.1, canvas.getZoom())
      ctx.save()
      ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5])
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i += 1) {
        ctx.lineTo(pts[i].x, pts[i].y)
      }
      ctx.closePath()
      ctx.fillStyle = 'rgba(113, 214, 163, 0.12)'
      ctx.fill()
      ctx.strokeStyle = '#71D6A3'
      ctx.lineWidth = 1.5 / z
      ctx.setLineDash([5 / z, 4 / z])
      ctx.stroke()
      ctx.restore()
    }

    const handleLassoDown = (opt) => {
      if (isSpacePanningRef.current || !opt?.e) return
      const pt = canvas.getScenePoint(opt.e)
      lassoPoints = [{ x: pt.x, y: pt.y }]
      drawLassoOverlay(lassoPoints)
    }

    const handleLassoMove = (opt) => {
      if (!lassoPoints || isSpacePanningRef.current || !opt?.e) return
      const pt = canvas.getScenePoint(opt.e)
      lassoPoints.push({ x: pt.x, y: pt.y })
      drawLassoOverlay(lassoPoints)
    }

    const handleLassoUp = () => {
      if (!lassoPoints) return
      const pts = lassoPoints
      lassoPoints = null
      canvas.clearContext(canvas.contextTop)
      try {
        const selected = selectObjectsInLasso(canvas, pts)
        if (selected.length > 0) {
          onActivateSelectToolRef.current?.()
        }
        onSelectionChangeRef.current?.(getSelectedObjectSummary(canvas.getActiveObject()))
      } catch (err) {
        onCanvasErrorRef.current?.(err, 'lasso')
      }
    }

    canvas.on('mouse:down', handleLassoDown)
    canvas.on('mouse:move', handleLassoMove)
    canvas.on('mouse:up', handleLassoUp)

    return () => {
      lassoPoints = null
      canvas.clearContext(canvas.contextTop)
      canvas.off('mouse:down', handleLassoDown)
      canvas.off('mouse:move', handleLassoMove)
      canvas.off('mouse:up', handleLassoUp)
    }
  }, [activeTool])

  // Smart Shape Assist draw-and-hold gesture (Pen / Pencil / Highlighter)
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas) {
      return undefined
    }

    const drawRecognizedPreview = (recognized) => {
      if (shapeAssistPreviewRafRef.current) {
        window.cancelAnimationFrame(shapeAssistPreviewRafRef.current)
      }
      shapeAssistPreviewRafRef.current = window.requestAnimationFrame(() => {
        shapeAssistPreviewRafRef.current = null
        const ctx = canvas.contextTop
        if (!ctx || !recognized) return
        const vpt = canvas.viewportTransform ?? [1, 0, 0, 1, 0, 0]
        const z = Math.max(0.1, canvas.getZoom())
        ctx.save()
        ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5])
        ctx.strokeStyle = '#71D6A3'
        ctx.lineWidth = 2.5 / z
        ctx.setLineDash([6 / z, 4 / z])
        ctx.beginPath()
        if (recognized.type === 'line' || recognized.type === 'arrow') {
          ctx.moveTo(recognized.start.x, recognized.start.y)
          ctx.lineTo(recognized.end.x, recognized.end.y)
        } else if (recognized.type === 'circle') {
          ctx.arc(recognized.cx, recognized.cy, recognized.radius, 0, Math.PI * 2)
        } else if (recognized.type === 'ellipse') {
          ctx.ellipse(
            recognized.cx,
            recognized.cy,
            recognized.rx,
            recognized.ry,
            0,
            0,
            Math.PI * 2,
          )
        } else {
          ctx.rect(
            recognized.left,
            recognized.top,
            recognized.width,
            recognized.height,
          )
        }
        ctx.stroke()
        ctx.restore()
      })
    }

    const clearPreview = () => {
      if (shapeAssistPreviewRafRef.current) {
        window.cancelAnimationFrame(shapeAssistPreviewRafRef.current)
        shapeAssistPreviewRafRef.current = null
      }
      canvas.clearContext(canvas.contextTop)
    }

    const controller = createShapeAssistController({
      onPreview: drawRecognizedPreview,
      onClearPreview: clearPreview,
    })
    controller.setEnabled(Boolean(shapeAssistEnabled && isDrawingTool(activeTool)))
    shapeAssistControllerRef.current = controller

    if (!shapeAssistEnabled || !isDrawingTool(activeTool)) {
      return () => {
        controller.cancel()
        if (shapeAssistControllerRef.current === controller) {
          shapeAssistControllerRef.current = null
        }
      }
    }

    const onDown = (opt) => {
      if (!opt?.e) return
      const pt = canvas.getScenePoint(opt.e)
      controller.onPointerDown(pt)
    }

    const onMove = (opt) => {
      if (!opt?.e) return
      const pt = canvas.getScenePoint(opt.e)
      controller.onPointerMove(pt, canvas.getZoom())
    }

    const onUp = () => {
      controller.onPointerUp()
    }

    const onCancel = () => {
      controller.cancel()
    }

    const upperEl = canvas.upperCanvasEl
    canvas.on('mouse:down', onDown)
    canvas.on('mouse:move', onMove)
    canvas.on('mouse:up', onUp)
    upperEl?.addEventListener('pointercancel', onCancel)
    upperEl?.addEventListener('lostpointercapture', onCancel)
    window.addEventListener('blur', onCancel)

    return () => {
      controller.cancel()
      if (shapeAssistControllerRef.current === controller) {
        shapeAssistControllerRef.current = null
      }
      canvas.off('mouse:down', onDown)
      canvas.off('mouse:move', onMove)
      canvas.off('mouse:up', onUp)
      upperEl?.removeEventListener('pointercancel', onCancel)
      upperEl?.removeEventListener('lostpointercapture', onCancel)
      window.removeEventListener('blur', onCancel)
    }
  }, [activeTool, shapeAssistEnabled])

  // Interactive Smart Connector tool (click source shape -> click target shape)
  useEffect(() => {
    const canvas = fabricRef.current
    if (!canvas || activeTool !== 'smart-connect') {
      smartConnectFromRef.current = null
      return undefined
    }

    const onConnectClick = (opt) => {
      const target = opt?.target
      if (!target?.shapeId) return
      if (!smartConnectFromRef.current) {
        smartConnectFromRef.current = target
        canvas.setActiveObject(target)
        canvas.requestRenderAll()
        return
      }
      if (smartConnectFromRef.current.shapeId !== target.shapeId) {
        isSuppressingHistoryRef.current = true
        let conn
        try {
          conn = createSmartConnectorObject({
            fromShape: smartConnectFromRef.current,
            toShape: target,
            strokeColor: canvasBgColorRef.current === '#FFFFFF' ? '#334155' : '#94A3B8',
          })
          canvas.add(conn)
          canvas.sendObjectToBack?.(conn)
          canvas.setActiveObject(conn)
          canvas.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        smartConnectFromRef.current = null
        onActivateSelectToolRef.current?.()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(conn))
        onCanvasModifiedRef.current?.({ commitHistory: true })
      }
    }

    canvas.on('mouse:down', onConnectClick)
    return () => {
      smartConnectFromRef.current = null
      canvas.off('mouse:down', onConnectClick)
    }
  }, [activeTool])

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
        if (key === 'a') {
          event.preventDefault()
          onActivateSelectToolRef.current?.()
          selectAllObjects(canvas)
          onSelectionChangeRef.current?.(getSelectedObjectSummary(canvas.getActiveObject()))
          return
        }
        if (key === 'g' && !event.shiftKey) {
          event.preventDefault()
          isSuppressingHistoryRef.current = true
          let grouped = null
          try {
            grouped = groupSelectedObjects(canvas)
          } finally {
            isSuppressingHistoryRef.current = false
          }
          if (grouped) {
            onSelectionChangeRef.current?.(getSelectedObjectSummary(grouped))
            onCanvasModifiedRef.current?.({ commitHistory: true })
          }
          return
        }
        if (key === 'g' && event.shiftKey) {
          event.preventDefault()
          isSuppressingHistoryRef.current = true
          let ungrouped = []
          try {
            ungrouped = ungroupSelectedObject(canvas)
          } finally {
            isSuppressingHistoryRef.current = false
          }
          if (ungrouped.length > 0) {
            onSelectionChangeRef.current?.(getSelectedObjectSummary(canvas.getActiveObject()))
            onCanvasModifiedRef.current?.({ commitHistory: true })
          }
          return
        }
        if (key === 'd' && active && clipboardRef.current) {
          event.preventDefault()
          onActivateSelectToolRef.current?.()
          isSuppressingHistoryRef.current = true
          Promise.resolve(
            clipboardRef.current.duplicateOnCanvas(canvas, {
              mode: enableViewportNavigation ? 'canvas' : 'notebook',
              onModified: () => onCanvasModifiedRef.current?.({ commitHistory: true }),
              onSelectionSynced: (obj) =>
                onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
            }),
          ).finally(() => {
            isSuppressingHistoryRef.current = false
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
        isSuppressingHistoryRef.current = true
        try {
          if (
            active.type === 'activeselection' &&
            typeof active.getObjects === 'function'
          ) {
            const members = active.getObjects().slice()
            canvas.discardActiveObject()
            for (const m of members) {
              if (isDsaNode(m)) {
                deleteDsaNodeAndConnectedEdges(canvas, m)
              } else {
                canvas.remove(m)
              }
            }
          } else if (isDsaNode(active)) {
            deleteDsaNodeAndConnectedEdges(canvas, active)
          } else {
            canvas.remove(active)
          }
          canvas.discardActiveObject()
          canvas.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onSelectionChangeRef.current?.(null)
        onCanvasModifiedRef.current?.({ commitHistory: true })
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
      isSuppressingHistoryRef.current = true
      let cut = false
      try {
        cut = clipboardRef.current.cutFromCanvas(canvas, () => {
          onSelectionChangeRef.current?.(null)
          onCanvasModifiedRef.current?.({ commitHistory: true })
        })
      } finally {
        isSuppressingHistoryRef.current = false
      }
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
        isSuppressingHistoryRef.current = true
        Promise.resolve(
          clipboardRef.current.pastePayload(canvas, internalPayload, {
            mode,
            onModified: () => onCanvasModifiedRef.current?.({ commitHistory: true }),
            onSelectionSynced: (obj) =>
              onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
          }),
        ).finally(() => {
          isSuppressingHistoryRef.current = false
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

        isSuppressingHistoryRef.current = true
        try {
          canvas.add(pastedObj)
          pastedObj.setCoords?.()
          canvas.setActiveObject(pastedObj)
          canvas.requestRenderAll()
        } finally {
          isSuppressingHistoryRef.current = false
        }
        onActivateSelectToolRef.current?.()
        onSelectionChangeRef.current?.(getSelectedObjectSummary(pastedObj))
        onCanvasModifiedRef.current?.({ commitHistory: true })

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
        isSuppressingHistoryRef.current = true
        Promise.resolve(
          clipboardRef.current.pasteToCanvas(canvas, {
            mode,
            onModified: () => onCanvasModifiedRef.current?.({ commitHistory: true }),
            onSelectionSynced: (obj) =>
              onSelectionChangeRef.current?.(getSelectedObjectSummary(obj)),
          }),
        ).finally(() => {
          isSuppressingHistoryRef.current = false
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
      isSuppressingHistoryRef.current = true
      try {
        if (isDsaNode(active)) {
          deleteDsaNodeAndConnectedEdges(canvas, active)
        } else {
          canvas.remove(active)
        }
        canvas.discardActiveObject()
        canvas.requestRenderAll()
      } finally {
        isSuppressingHistoryRef.current = false
      }
      onSelectionChangeRef.current?.(null)
      onCanvasModifiedRef.current?.({ commitHistory: true })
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
      onCanvasModifiedRef.current?.({ commitHistory: true })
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
        activeTool ? 'touch-none' : '',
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
