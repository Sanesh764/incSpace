export const PRESSURE_CURVES = {
  SOFT: 'soft',
  NATURAL: 'natural',
  FIRM: 'firm',
}

export const BARREL_BUTTON_ACTIONS = {
  NONE: 'none',
  ERASER: 'eraser',
  PAN: 'pan',
}

export const DEFAULT_STYLUS_SETTINGS = {
  pressureEnabled: true,
  pressureCurve: PRESSURE_CURVES.NATURAL,
  minWidth: 1,
  maxWidth: 12,
  smoothing: 0.45,
  sensitivity: 1.0,
  barrelButtonAction: BARREL_BUTTON_ACTIONS.NONE,
}

/**
 * Normalizes and clamps stylus configuration values.
 */
export function normalizeStylusSettings(settings = {}) {
  const minW = Math.max(0.5, Math.min(20, Number(settings.minWidth) || 1))
  const maxW = Math.max(minW, Math.min(40, Number(settings.maxWidth) || 12))
  const smoothing = Math.max(
    0,
    Math.min(1, Number.isFinite(Number(settings.smoothing)) ? Number(settings.smoothing) : 0.45),
  )
  const sensitivity = Math.max(
    0.5,
    Math.min(1.5, Number.isFinite(Number(settings.sensitivity)) ? Number(settings.sensitivity) : 1.0),
  )
  const curve = Object.values(PRESSURE_CURVES).includes(settings.pressureCurve)
    ? settings.pressureCurve
    : PRESSURE_CURVES.NATURAL
  const barrel = Object.values(BARREL_BUTTON_ACTIONS).includes(settings.barrelButtonAction)
    ? settings.barrelButtonAction
    : BARREL_BUTTON_ACTIONS.NONE

  return {
    pressureEnabled: settings.pressureEnabled !== false,
    pressureCurve: curve,
    minWidth: minW,
    maxWidth: maxW,
    smoothing,
    sensitivity,
    barrelButtonAction: barrel,
  }
}

/**
 * Extracts normalized stylus/pointer telemetry from a browser PointerEvent.
 */
export function extractStylusTelemetry(event) {
  if (!event || typeof event !== 'object') {
    return {
      pointerType: 'mouse',
      pointerId: null,
      isPen: false,
      isMouse: true,
      isTouch: false,
      pressure: null,
      hasPressure: false,
      tiltX: 0,
      tiltY: 0,
      twist: 0,
      buttons: 0,
      button: 0,
    }
  }

  const pointerType =
    typeof event.pointerType === 'string' && event.pointerType
      ? event.pointerType
      : 'mouse'
  const isPen = pointerType === 'pen'
  const isTouch = pointerType === 'touch'
  const isMouse = !isPen && !isTouch

  const rawPressure = event.pressure
  const hasPressure =
    isPen &&
    typeof rawPressure === 'number' &&
    Number.isFinite(rawPressure) &&
    rawPressure >= 0 &&
    rawPressure <= 1

  return {
    pointerType,
    pointerId: event.pointerId ?? null,
    isPen,
    isMouse,
    isTouch,
    pressure: hasPressure ? rawPressure : null,
    hasPressure,
    tiltX: Number.isFinite(event.tiltX) ? event.tiltX : 0,
    tiltY: Number.isFinite(event.tiltY) ? event.tiltY : 0,
    twist: Number.isFinite(event.twist) ? event.twist : 0,
    buttons: Number.isFinite(event.buttons) ? event.buttons : 0,
    button: Number.isFinite(event.button) ? event.button : 0,
  }
}

/**
 * Detects whether a stylus barrel button (secondary / Windows Ink eraser bit 32 / button 2 or 5)
 * is currently pressed.
 */
export function isBarrelButtonPressed(event) {
  if (!event || event.pointerType !== 'pen') {
    return false
  }
  const buttons = Number(event.buttons) || 0
  const button = Number(event.button)
  return (
    (buttons & 32) !== 0 ||
    (buttons & 2) !== 0 ||
    button === 5 ||
    button === 2
  )
}

/**
 * Applies a response curve and sensitivity multiplier to a normalized [0..1] pressure value.
 */
export function applyPressureCurve(
  pressure,
  curve = PRESSURE_CURVES.NATURAL,
  sensitivity = 1.0,
) {
  if (typeof pressure !== 'number' || !Number.isFinite(pressure)) {
    return 0.5
  }
  const clamped = Math.max(0, Math.min(1, pressure * sensitivity))
  switch (curve) {
    case PRESSURE_CURVES.SOFT:
      return Math.pow(clamped, 0.65)
    case PRESSURE_CURVES.FIRM:
      return Math.pow(clamped, 1.55)
    case PRESSURE_CURVES.NATURAL:
    default:
      return clamped
  }
}

/**
 * Maps stylus pressure (and optional tilt) to a stroke width in pixels.
 * Falls back to baseThickness for mouse or disabled pressure.
 */
export function mapPressureToWidth(
  pressure,
  settings = DEFAULT_STYLUS_SETTINGS,
  baseThickness = 3,
  tilt = null,
) {
  const normalized = normalizeStylusSettings(settings)
  if (
    !normalized.pressureEnabled ||
    typeof pressure !== 'number' ||
    !Number.isFinite(pressure)
  ) {
    return Math.max(0.5, Number(baseThickness) || 1)
  }

  const curved = applyPressureCurve(
    pressure,
    normalized.pressureCurve,
    normalized.sensitivity,
  )
  const effectiveMax = Math.max(
    normalized.minWidth,
    Math.min(normalized.maxWidth, Math.max(normalized.minWidth, Number(baseThickness) || normalized.maxWidth)),
  )
  let width =
    normalized.minWidth + (effectiveMax - normalized.minWidth) * curved

  if (tilt && (Number.isFinite(tilt.tiltX) || Number.isFinite(tilt.tiltY))) {
    const tiltMag = Math.hypot(tilt.tiltX || 0, tilt.tiltY || 0)
    if (tiltMag > 25) {
      const tiltBoost = 1 + Math.min(0.25, ((tiltMag - 25) / 65) * 0.25)
      width *= tiltBoost
    }
  }

  return Math.max(0.5, Math.min(40, Number(width.toFixed(2))))
}

/**
 * Extracts deduplicated coalesced pointer samples from a PointerEvent when supported.
 */
export function extractCoalescedPointerEvents(event) {
  if (!event) {
    return []
  }
  const rawList =
    typeof event.getCoalescedEvents === 'function'
      ? event.getCoalescedEvents()
      : null
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return [event]
  }

  const deduped = []
  let prev = null
  for (const sample of rawList) {
    if (!sample) continue
    if (
      prev &&
      sample.clientX === prev.clientX &&
      sample.clientY === prev.clientY &&
      sample.pressure === prev.pressure
    ) {
      continue
    }
    deduped.push(sample)
    prev = sample
  }

  return deduped.length > 0 ? deduped : [event]
}

/**
 * Applies lightweight endpoint-preserving smoothing to a sequence of { x, y, ... } points.
 */
export function smoothPointerPoints(points, smoothingFactor = 0.45) {
  if (!Array.isArray(points) || points.length <= 2) {
    return points ?? []
  }
  const alpha = Math.max(0, Math.min(0.75, Number(smoothingFactor) * 0.6))
  if (alpha <= 0.01) {
    return points
  }

  const result = [points[0]]
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = points[i - 1]
    const curr = points[i]
    const next = points[i + 1]
    const avgX = (prev.x + next.x) * 0.5
    const avgY = (prev.y + next.y) * 0.5
    result.push({
      ...curr,
      x: curr.x * (1 - alpha) + avgX * alpha,
      y: curr.y * (1 - alpha) + avgY * alpha,
    })
  }
  result.push(points[points.length - 1])
  return result
}

/**
 * Creates a palm-rejection policy state machine that prioritizes active stylus input
 * and suppresses unintended touch contacts during and immediately after pen strokes.
 */
export function createPalmRejectionGuard({ graceMs = 250 } = {}) {
  let activePenPointerId = null
  let lastPenActivityMs = -Infinity

  return {
    shouldIgnoreEvent(event, now = Date.now()) {
      if (!event) {
        return false
      }
      const type = event.type || ''
      const pointerType = event.pointerType || 'mouse'
      const pointerId = event.pointerId ?? null

      if (pointerType === 'pen') {
        if (type === 'pointerdown' || type === 'pointermove') {
          activePenPointerId = pointerId
          lastPenActivityMs = now
        } else if (
          type === 'pointerup' ||
          type === 'pointercancel' ||
          type === 'lostpointercapture'
        ) {
          if (activePenPointerId === pointerId) {
            activePenPointerId = null
          }
          lastPenActivityMs = now
        }
        return false
      }

      if (pointerType === 'touch') {
        if (activePenPointerId !== null) {
          return true
        }
        if (now - lastPenActivityMs < graceMs) {
          return true
        }
        return false
      }

      // Suppress emulated mouse events while a real pen contact is active
      if (pointerType === 'mouse' && activePenPointerId !== null) {
        return true
      }

      return false
    },
    reset() {
      activePenPointerId = null
      lastPenActivityMs = -Infinity
    },
    isPenActive() {
      return activePenPointerId !== null
    },
  }
}
