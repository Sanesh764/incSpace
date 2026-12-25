import 'pdfjs-dist/web/pdf_viewer.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Trash2, X } from 'lucide-react'
import { FabricCanvasSurface } from '../../canvas/engine/FabricCanvasSurface.jsx'
import {
  extractPageTextData,
  renderPdfPageToCanvas,
  renderPdfTextLayer,
} from '../../canvas/pdf/pdfEngine.js'

/**
 * Dual-layer PDF workspace:
 * - Layer 1: Read-only PDF.js canvas + selectable TextLayer (Read & Select / Replace Text)
 * - Edit Layer: Non-destructive PDF edit operations (insert-text, replace-text, redact)
 * - Layer 2: Transparent Fabric.js annotation canvas aligned to exact PDF page dimensions & zoom
 */
export function PdfWorkspace({
  pdfDoc,
  page,
  pdfZoom = 1.15,
  pdfMode = 'read',
  editTool = 'insert-text',
  editFontSize = 14,
  editColor = '#171717',
  searchMatchesOnPage = [],
  activeMatchOnPage = null,
  onSelectableTextStatus,
  onEditOperationsChange,
  onWorkspaceResize,
  pendingReplaceDraft = null,
  onConfirmReplaceDraft,
  onCancelReplaceDraft,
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
}) {
  const workspaceRef = useRef(null)
  const pdfCanvasRef = useRef(null)
  const textLayerRef = useRef(null)
  const editLayerRef = useRef(null)
  const onWorkspaceResizeRef = useRef(onWorkspaceResize)

  const [redactDrag, setRedactDrag] = useState(null)
  const [editingOpId, setEditingOpId] = useState(null)
  const [draftOpText, setDraftOpText] = useState('')

  useEffect(() => {
    onWorkspaceResizeRef.current = onWorkspaceResize
  }, [onWorkspaceResize])

  useEffect(() => {
    const el = workspaceRef.current
    if (!el || typeof ResizeObserver === 'undefined') {
      return undefined
    }
    const report = (w, h) => {
      onWorkspaceResizeRef.current?.({
        width: Math.max(1, Math.floor(w)),
        height: Math.max(1, Math.floor(h)),
      })
    }
    const rect = el.getBoundingClientRect()
    report(rect.width, rect.height)

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      report(entry.contentRect.width, entry.contentRect.height)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const pageWidth = Number(page?.width) > 0 ? page.width : 595.28
  const pageHeight = Number(page?.height) > 0 ? page.height : 841.89
  const displayWidth = Math.max(1, Math.floor(pageWidth * pdfZoom))
  const displayHeight = Math.max(1, Math.floor(pageHeight * pdfZoom))
  const editOperations = Array.isArray(page?.editOperations)
    ? page.editOperations
    : []

  const logicalSize = useMemo(
    () => ({ width: pageWidth, height: pageHeight }),
    [pageWidth, pageHeight],
  )

  const pageId = page?.id
  const pageIndex = page?.pageIndex ?? 0

  // Render PDF page & selectable text layer with cancellation on page/zoom change
  useEffect(() => {
    if (!pdfDoc || !pageId || !pdfCanvasRef.current) {
      return undefined
    }

    let cancelled = false
    let activeRenderTask = null
    let activeTextLayer = null
    let renderedPdfPage = null
    const pdfCanvasEl = pdfCanvasRef.current

    async function render() {
      try {
        const pdfPage = await pdfDoc.getPage(pageIndex + 1)
        renderedPdfPage = pdfPage
        if (cancelled) return

        const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
        const rendered = await renderPdfPageToCanvas(pdfPage, pdfCanvasRef.current, {
          scale: pdfZoom,
          dpr,
        })
        if (!rendered) return
        activeRenderTask = rendered.renderTask
        await rendered.promise
        if (cancelled) return

        const textData = await extractPageTextData(pdfPage)
        if (cancelled) return
        onSelectableTextStatus?.(textData.hasSelectableText)

        if (textLayerRef.current && textData.textContent) {
          activeTextLayer = await renderPdfTextLayer(
            pdfPage,
            textLayerRef.current,
            textData.textContent,
            pdfZoom,
          )
        }

        // Pre-warm adjacent next page metadata in background without retaining full canvas
        if (!cancelled && pageIndex + 2 <= pdfDoc.numPages) {
          pdfDoc.getPage(pageIndex + 2).catch(() => {})
        }
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          onClipboardNotice?.({
            type: 'error',
            message: err?.message || 'Failed to render PDF page.',
          })
        }
      }
    }

    render()

    return () => {
      cancelled = true
      try {
        activeRenderTask?.cancel()
      } catch {
        // Ignore already completed render task
      }
      try {
        activeTextLayer?.cancel?.()
      } catch {
        // Ignore text layer cancel errors
      }
      renderedPdfPage?.cleanup?.()
      if (pdfCanvasEl) {
        pdfCanvasEl.width = 0
        pdfCanvasEl.height = 0
      }
    }
  }, [pdfDoc, pageId, pageIndex, pdfZoom, onSelectableTextStatus, onClipboardNotice])

  function toLogicalCoords(clientX, clientY) {
    const rect = editLayerRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: Math.max(0, Math.min(pageWidth, (clientX - rect.left) / pdfZoom)),
      y: Math.max(0, Math.min(pageHeight, (clientY - rect.top) / pdfZoom)),
    }
  }

  function handleEditLayerPointerDown(event) {
    if (pdfMode !== 'edit') return
    if (event.target !== editLayerRef.current) return

    const pt = toLogicalCoords(event.clientX, event.clientY)

    if (editTool === 'insert-text') {
      const id = `edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      const newOp = {
        id,
        type: 'insert-text',
        left: pt.x,
        top: pt.y,
        text: 'New PDF text',
        fontSize: editFontSize,
        color: editColor,
        textAlign: 'left',
      }
      onEditOperationsChange?.([...editOperations, newOp])
      setEditingOpId(id)
      setDraftOpText('New PDF text')
      return
    }

    if (editTool === 'redact') {
      setRedactDrag({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y })
    }
  }

  function handleEditLayerPointerMove(event) {
    if (!redactDrag) return
    const pt = toLogicalCoords(event.clientX, event.clientY)
    setRedactDrag((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null))
  }

  function handleEditLayerPointerUp() {
    if (!redactDrag) return
    const left = Math.min(redactDrag.startX, redactDrag.curX)
    const top = Math.min(redactDrag.startY, redactDrag.curY)
    const width = Math.abs(redactDrag.curX - redactDrag.startX)
    const height = Math.abs(redactDrag.curY - redactDrag.startY)
    setRedactDrag(null)

    if (width >= 8 && height >= 8) {
      const newOp = {
        id: `redact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'redact',
        left,
        top,
        width,
        height,
        fillColor: '#FFFFFF',
      }
      onEditOperationsChange?.([...editOperations, newOp])
    }
  }

  function removeEditOp(id) {
    onEditOperationsChange?.(editOperations.filter((op) => op.id !== id))
    if (editingOpId === id) {
      setEditingOpId(null)
    }
  }

  function commitEditOpText(id) {
    const updated = editOperations.map((op) =>
      op.id === id
        ? op.type === 'replace-text'
          ? { ...op, newText: draftOpText }
          : { ...op, text: draftOpText }
        : op,
    )
    onEditOperationsChange?.(updated)
    setEditingOpId(null)
  }

  const isTextLayerInteractive =
    pdfMode === 'read' || (pdfMode === 'edit' && editTool === 'replace-text')

  return (
    <div
      ref={workspaceRef}
      className="flex flex-1 items-start justify-center overflow-auto bg-[var(--color-bg-canvas)] p-6 sm:p-7"
    >
      <div
        role="region"
        aria-label={`PDF ${page?.name || 'Page 1'}`}
        className="relative my-auto shrink-0 overflow-hidden rounded-[2px] border border-black/20 bg-white shadow-[var(--shadow-md)]"
        style={{
          width: `${displayWidth}px`,
          height: `${displayHeight}px`,
        }}
      >
        {/* Layer 1: Read-only PDF.js canvas background (never altered by app theme) */}
        <canvas
          ref={pdfCanvasRef}
          className="pointer-events-none block bg-white"
        />

        {/* Search match highlights */}
        {searchMatchesOnPage.map((m, idx) => {
          const isCurrent =
            activeMatchOnPage &&
            activeMatchOnPage.itemIndex === m.itemIndex &&
            activeMatchOnPage.matchIndex === m.matchIndex
          return (
            <div
              key={`${m.itemIndex}-${m.matchIndex}-${idx}`}
              aria-hidden="true"
              className={[
                'pointer-events-none absolute rounded-[2px]',
                isCurrent
                  ? 'bg-amber-400/55 ring-2 ring-amber-500'
                  : 'bg-yellow-300/40',
              ].join(' ')}
              style={{
                left: `${m.bbox.left * pdfZoom}px`,
                top: `${m.bbox.top * pdfZoom}px`,
                width: `${m.bbox.width * pdfZoom}px`,
                height: `${m.bbox.height * pdfZoom}px`,
              }}
            />
          )
        })}

        {/* PDF.js Selectable Text Layer (active in Read & Select and Replace Text modes) */}
        <div
          ref={textLayerRef}
          className={[
            'textLayer absolute inset-0 z-10',
            isTextLayerInteractive
              ? 'pointer-events-auto select-text'
              : 'pointer-events-none select-none',
          ].join(' ')}
        />

        {/* Mode C: PDF Edit Operations Overlay (insert-text, replace-text, redact) */}
        <div
          ref={editLayerRef}
          onMouseDown={handleEditLayerPointerDown}
          onMouseMove={handleEditLayerPointerMove}
          onMouseUp={handleEditLayerPointerUp}
          className={[
            'absolute inset-0 z-20',
            pdfMode === 'edit' && editTool !== 'replace-text'
              ? 'pointer-events-auto cursor-crosshair'
              : 'pointer-events-none',
          ].join(' ')}
        >
          {editOperations.map((op) => {
            if (op.type === 'redact') {
              return (
                <div
                  key={op.id}
                  style={{
                    left: `${op.left * pdfZoom}px`,
                    top: `${op.top * pdfZoom}px`,
                    width: `${op.width * pdfZoom}px`,
                    height: `${op.height * pdfZoom}px`,
                    backgroundColor: op.fillColor || '#FFFFFF',
                  }}
                  title="Redacted area (page flattened on export)"
                  className="pointer-events-auto absolute border border-dashed border-red-500/70"
                >
                  {pdfMode === 'edit' && (
                    <button
                      type="button"
                      onClick={() => removeEditOp(op.id)}
                      aria-label="Remove redaction"
                      className="absolute -top-2.5 -right-2.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white shadow"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )
            }

            const displayText =
              op.type === 'replace-text' ? op.newText : op.text
            const isEditingThis = editingOpId === op.id

            return (
              <div
                key={op.id}
                style={{
                  left: `${op.left * pdfZoom}px`,
                  top: `${op.top * pdfZoom}px`,
                  minWidth: op.width ? `${op.width * pdfZoom}px` : undefined,
                  minHeight: op.height ? `${op.height * pdfZoom}px` : undefined,
                  backgroundColor:
                    op.type === 'replace-text'
                      ? op.backgroundColor || '#FFFFFF'
                      : 'transparent',
                  color: op.color || '#171717',
                  fontSize: `${(op.fontSize || 14) * pdfZoom}px`,
                  lineHeight: 1.25,
                }}
                onDoubleClick={() => {
                  if (pdfMode === 'edit') {
                    setEditingOpId(op.id)
                    setDraftOpText(displayText ?? '')
                  }
                }}
                className={[
                  'absolute whitespace-pre-wrap',
                  pdfMode === 'edit'
                    ? 'pointer-events-auto rounded border border-dashed border-[var(--color-accent-primary)] px-1'
                    : 'pointer-events-none',
                ].join(' ')}
              >
                {isEditingThis ? (
                  <div className="flex items-start gap-1 bg-white p-1 text-neutral-900 shadow-md">
                    <textarea
                      value={draftOpText}
                      onChange={(e) => setDraftOpText(e.target.value)}
                      autoFocus
                      rows={2}
                      className="min-w-[140px] rounded border border-neutral-300 px-1 py-0.5 text-xs text-neutral-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => commitEditOpText(op.id)}
                      aria-label="Apply text edit"
                      className="rounded bg-emerald-600 p-1 text-white"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeEditOp(op.id)}
                      aria-label="Delete text edit"
                      className="rounded bg-red-600 p-1 text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <span>{displayText}</span>
                )}
              </div>
            )
          })}

          {redactDrag && (
            <div
              style={{
                left: `${Math.min(redactDrag.startX, redactDrag.curX) * pdfZoom}px`,
                top: `${Math.min(redactDrag.startY, redactDrag.curY) * pdfZoom}px`,
                width: `${Math.abs(redactDrag.curX - redactDrag.startX) * pdfZoom}px`,
                height: `${Math.abs(redactDrag.curY - redactDrag.startY) * pdfZoom}px`,
              }}
              className="pointer-events-none absolute border-2 border-dashed border-red-500 bg-red-500/15"
            />
          )}
        </div>

        {/* Inline replacement modal when replacing selected PDF text */}
        {pendingReplaceDraft && (
          <div className="pointer-events-auto absolute top-3 right-3 z-40 w-72 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-3 text-xs shadow-[var(--shadow-md)]">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold text-[var(--color-text-primary)]">
                Replace Selected PDF Text
              </span>
              <button
                type="button"
                onClick={onCancelReplaceDraft}
                aria-label="Cancel text replacement"
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mb-2 text-[11px] text-[var(--color-text-muted)]">
              Visual replacement: this page will be flattened on export so the covered original text is removed.
            </p>
            <textarea
              value={pendingReplaceDraft.newText}
              onChange={(e) =>
                onConfirmReplaceDraft?.({
                  ...pendingReplaceDraft,
                  newText: e.target.value,
                  apply: false,
                })
              }
              rows={3}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] p-1.5 text-xs text-[var(--color-text-primary)] focus:outline-none"
            />
            <div className="mt-2 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={onCancelReplaceDraft}
                className="rounded-[var(--radius-sm)] border border-[var(--color-border-default)] px-2.5 py-1 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  onConfirmReplaceDraft?.({
                    ...pendingReplaceDraft,
                    apply: true,
                  })
                }
                className="rounded-[var(--radius-sm)] bg-[var(--color-accent-primary)] px-2.5 py-1 font-medium text-[var(--color-accent-contrast)]"
              >
                Apply
              </button>
            </div>
          </div>
        )}

        {/* Layer 2: Dedicated absolute overlay wrapper for Fabric.js annotation canvas */}
        <div
          className={[
            'absolute inset-0 z-30',
            pdfMode === 'annotate'
              ? 'pointer-events-auto touch-none'
              : 'pointer-events-none',
          ].join(' ')}
        >
          <FabricCanvasSurface
            brushSettings={brushSettings}
            onSelectionChange={onSelectionChange}
            deleteSignal={deleteSignal}
            selectedStyleUpdate={selectedStyleUpdate}
            onCanvasReady={onCanvasReady}
            onCanvasModified={onCanvasModified}
            clipboard={clipboard}
            onActivateSelectTool={onActivateSelectTool}
            canvasBgColor="#FFFFFF"
            onClipboardNotice={onClipboardNotice}
            onStylusTelemetry={onStylusTelemetry}
            onEditCodeBlock={onEditCodeBlock}
            snappingSettings={snappingSettings}
            shapeAssistEnabled={shapeAssistEnabled}
            onCanvasError={onCanvasError}
            logicalSize={logicalSize}
          />
        </div>
      </div>
    </div>
  )
}
