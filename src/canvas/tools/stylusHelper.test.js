import test from 'node:test'
import assert from 'node:assert/strict'
import { Path, util } from 'fabric'
import {
  applyPressureCurve,
  createPalmRejectionGuard,
  DEFAULT_STYLUS_SETTINGS,
  extractCoalescedPointerEvents,
  extractStylusTelemetry,
  isBarrelButtonPressed,
  mapPressureToWidth,
  normalizeStylusSettings,
  PRESSURE_CURVES,
  smoothPointerPoints,
} from './stylusHelper.js'
import { buildVariableWidthOutlineSvg } from './PressurePenBrush.js'
import { CUSTOM_SERIALIZATION_PROPS } from '../engine/canvasSnapshot.js'
import { createHistoryManager } from '../history/historyManager.js'

test('extractStylusTelemetry detects pen, mouse fallback, tilt, and missing pressure', () => {
  const pen = extractStylusTelemetry({
    pointerType: 'pen',
    pointerId: 7,
    pressure: 0.72,
    tiltX: 15,
    tiltY: -20,
    buttons: 1,
    button: 0,
  })
  assert.equal(pen.isPen, true)
  assert.equal(pen.isMouse, false)
  assert.equal(pen.hasPressure, true)
  assert.equal(pen.pressure, 0.72)
  assert.equal(pen.tiltX, 15)
  assert.equal(pen.tiltY, -20)

  const mouse = extractStylusTelemetry({ pointerType: 'mouse', pressure: 0.5 })
  assert.equal(mouse.isMouse, true)
  assert.equal(mouse.isPen, false)
  assert.equal(mouse.hasPressure, false)
  assert.equal(mouse.pressure, null)

  const noPressurePen = extractStylusTelemetry({ pointerType: 'pen', pressure: NaN })
  assert.equal(noPressurePen.isPen, true)
  assert.equal(noPressurePen.hasPressure, false)
  assert.equal(noPressurePen.pressure, null)
})

test('pressure curves and mapPressureToWidth respect Soft/Natural/Firm, min/max, and tilt', () => {
  const soft = applyPressureCurve(0.25, PRESSURE_CURVES.SOFT, 1)
  const natural = applyPressureCurve(0.25, PRESSURE_CURVES.NATURAL, 1)
  const firm = applyPressureCurve(0.25, PRESSURE_CURVES.FIRM, 1)
  assert.ok(soft > natural)
  assert.ok(natural > firm)

  const settings = normalizeStylusSettings({
    pressureEnabled: true,
    pressureCurve: PRESSURE_CURVES.NATURAL,
    minWidth: 1,
    maxWidth: 10,
  })
  assert.equal(mapPressureToWidth(0, settings, 10), 1)
  assert.equal(mapPressureToWidth(1, settings, 10), 10)
  assert.equal(mapPressureToWidth(null, settings, 4), 4)
  assert.equal(
    mapPressureToWidth(0.2, { ...settings, pressureEnabled: false }, 5),
    5,
  )

  const tilted = mapPressureToWidth(0.5, settings, 10, { tiltX: 45, tiltY: 0 })
  const upright = mapPressureToWidth(0.5, settings, 10, { tiltX: 0, tiltY: 0 })
  assert.ok(tilted > upright)
})

test('extractCoalescedPointerEvents deduplicates identical samples and falls back safely', () => {
  const raw = {
    clientX: 10,
    clientY: 20,
    pressure: 0.5,
    getCoalescedEvents: () => [
      { clientX: 10, clientY: 20, pressure: 0.5 },
      { clientX: 10, clientY: 20, pressure: 0.5 },
      { clientX: 14, clientY: 24, pressure: 0.6 },
    ],
  }
  const list = extractCoalescedPointerEvents(raw)
  assert.equal(list.length, 2)
  assert.equal(list[1].clientX, 14)

  const fallback = extractCoalescedPointerEvents({ clientX: 5, clientY: 6 })
  assert.equal(fallback.length, 1)
})

test('smoothPointerPoints reduces jitter while preserving endpoints', () => {
  const pts = [
    { x: 0, y: 0, width: 2 },
    { x: 10, y: 12, width: 3 },
    { x: 20, y: 0, width: 4 },
  ]
  const smoothed = smoothPointerPoints(pts, 0.5)
  assert.equal(smoothed.length, 3)
  assert.deepEqual(smoothed[0], pts[0])
  assert.deepEqual(smoothed[2], pts[2])
  assert.ok(smoothed[1].y < 12)
})

test('createPalmRejectionGuard prioritizes active pen, blocks palm touch, and resets on cancel', () => {
  const guard = createPalmRejectionGuard({ graceMs: 250 })

  // Touch works when pen is inactive
  assert.equal(
    guard.shouldIgnoreEvent({ type: 'pointerdown', pointerType: 'touch', pointerId: 2 }, 1000),
    false,
  )

  // Pen activates
  assert.equal(
    guard.shouldIgnoreEvent({ type: 'pointerdown', pointerType: 'pen', pointerId: 5 }, 2000),
    false,
  )
  assert.equal(guard.isPenActive(), true)

  // Touch & emulated mouse ignored during active pen
  assert.equal(
    guard.shouldIgnoreEvent({ type: 'pointerdown', pointerType: 'touch', pointerId: 3 }, 2050),
    true,
  )
  assert.equal(
    guard.shouldIgnoreEvent({ type: 'pointermove', pointerType: 'mouse', pointerId: 1 }, 2060),
    true,
  )

  // Pen lifts -> grace window blocks immediate palm touch, then allows after graceMs
  guard.shouldIgnoreEvent({ type: 'pointerup', pointerType: 'pen', pointerId: 5 }, 2100)
  assert.equal(guard.isPenActive(), false)
  assert.equal(
    guard.shouldIgnoreEvent({ type: 'pointerdown', pointerType: 'touch', pointerId: 4 }, 2200),
    true,
  )
  assert.equal(
    guard.shouldIgnoreEvent({ type: 'pointerdown', pointerType: 'touch', pointerId: 4 }, 2400),
    false,
  )

  // pointercancel clears active pen immediately
  guard.shouldIgnoreEvent({ type: 'pointerdown', pointerType: 'pen', pointerId: 6 }, 3000)
  guard.shouldIgnoreEvent({ type: 'pointercancel', pointerType: 'pen', pointerId: 6 }, 3010)
  assert.equal(guard.isPenActive(), false)
})

test('isBarrelButtonPressed detects Windows Ink / secondary pen buttons only for pen', () => {
  assert.equal(isBarrelButtonPressed({ pointerType: 'pen', buttons: 32, button: 0 }), true)
  assert.equal(isBarrelButtonPressed({ pointerType: 'pen', buttons: 2, button: 2 }), true)
  assert.equal(isBarrelButtonPressed({ pointerType: 'pen', buttons: 1, button: 0 }), false)
  assert.equal(isBarrelButtonPressed({ pointerType: 'mouse', buttons: 2, button: 2 }), false)
})

test('variable-width pressure stroke serializes as Fabric Path and supports Undo/Redo', async () => {
  const svg = buildVariableWidthOutlineSvg([
    { x: 10, y: 10, width: 2 },
    { x: 40, y: 20, width: 5 },
    { x: 80, y: 15, width: 8 },
  ])
  assert.ok(svg && svg.startsWith('M ') && svg.endsWith('Z'))

  const path = new Path(svg, {
    fill: '#171717',
    stroke: null,
    erasable: true,
    inkspaceType: 'pen-stroke',
  })

  const history = createHistoryManager()
  history.initScope('page-1', {
    canvasData: { version: '7.4.0', objects: [] },
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    orientation: 'portrait',
    editOperations: null,
  })
  history.record('page-1', {
    canvasData: {
      version: '7.4.0',
      objects: [path.toObject(CUSTOM_SERIALIZATION_PROPS)],
    },
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    orientation: 'portrait',
    editOperations: null,
  })

  const undone = history.undo('page-1')
  assert.equal(undone.state.canvasData.objects.length, 0)

  const redone = history.redo('page-1')
  const restored = await util.enlivenObjects(redone.state.canvasData.objects)
  assert.equal(restored.length, 1)
  assert.equal(restored[0].inkspaceType, 'pen-stroke')
  assert.equal(restored[0].erasable, true)
  assert.equal(DEFAULT_STYLUS_SETTINGS.pressureEnabled, true)
})
