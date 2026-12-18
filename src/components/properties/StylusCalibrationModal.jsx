import { useRef, useState } from 'react'
import { RotateCcw, X } from 'lucide-react'
import {
  extractStylusTelemetry,
  mapPressureToWidth,
  PRESSURE_CURVES,
} from '../../canvas/tools/stylusHelper.js'

const CURVE_OPTIONS = [
  { id: PRESSURE_CURVES.SOFT, label: 'Soft' },
  { id: PRESSURE_CURVES.NATURAL, label: 'Natural' },
  { id: PRESSURE_CURVES.FIRM, label: 'Firm' },
]

/**
 * Isolated scratchpad modal for testing stylus pressure curves without modifying
 * the active board, Undo stack, or IndexedDB state.
 */
export function StylusCalibrationModal({
  stylusSettings,
  baseThickness = 6,
  onStylusSettingsChange,
  onClose,
}) {
  const canvasRef = useRef(null)
  const drawingRef = useRef(null)
  const [liveStats, setLiveStats] = useState({
    pointerType: 'mouse',
    pressure: null,
    width: baseThickness,
  })

  function clearPad() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    ctx?.clearRect(0, 0, canvas.width, canvas.height)
  }

  function getLocalPoint(event) {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    }
  }

  function handlePointerDown(event) {
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const pt = getLocalPoint(event)
    const telemetry = extractStylusTelemetry(event)
    const width = telemetry.isPen
      ? mapPressureToWidth(telemetry.pressure, stylusSettings, baseThickness, telemetry)
      : baseThickness
    drawingRef.current = { pointerId: event.pointerId, lastPt: pt, lastWidth: width }
    setLiveStats({
      pointerType: telemetry.pointerType,
      pressure: telemetry.pressure,
      width,
    })
  }

  function handlePointerMove(event) {
    const active = drawingRef.current
    if (!active || active.pointerId !== event.pointerId) {
      return
    }
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return

    const pt = getLocalPoint(event)
    const telemetry = extractStylusTelemetry(event)
    const width = telemetry.isPen
      ? mapPressureToWidth(telemetry.pressure, stylusSettings, baseThickness, telemetry)
      : baseThickness

    ctx.strokeStyle = '#71D6A3'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = (active.lastWidth + width) / 2
    ctx.beginPath()
    ctx.moveTo(active.lastPt.x, active.lastPt.y)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()

    active.lastPt = pt
    active.lastWidth = width
    setLiveStats({
      pointerType: telemetry.pointerType,
      pressure: telemetry.pressure,
      width,
    })
  }

  function handlePointerEnd(event) {
    if (drawingRef.current?.pointerId === event.pointerId) {
      drawingRef.current = null
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tablet input calibration"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-primary)] p-4 shadow-[var(--shadow-md)]">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Stylus Test &amp; Calibration
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              Test strokes here are temporary and do not affect your board.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calibration"
            className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={400}
          height={180}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="h-44 w-full touch-none rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[#14171A] cursor-crosshair"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
            <span className="rounded bg-[var(--color-surface-secondary)] px-2 py-0.5 font-medium capitalize">
              {liveStats.pointerType}
            </span>
            <span className="font-mono text-[var(--color-text-muted)]">
              Pressure:{' '}
              {liveStats.pressure !== null
                ? `${Math.round(liveStats.pressure * 100)}%`
                : 'N/A'}
            </span>
            <span className="font-mono text-[var(--color-text-muted)]">
              Width: {liveStats.width} px
            </span>
          </div>

          <button
            type="button"
            onClick={clearPad}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] px-2 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] pt-3">
          <div className="flex items-center gap-1">
            {CURVE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onStylusSettingsChange({ pressureCurve: opt.id })}
                className={[
                  'rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium transition-colors',
                  stylusSettings.pressureCurve === opt.id
                    ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                    : 'border-[var(--color-border-default)] bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-[var(--radius-md)] bg-[var(--color-accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
