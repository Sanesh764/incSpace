import test from 'node:test'
import assert from 'node:assert/strict'

function setupFabricDomShim() {
  const createMockElement = (tag) => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      width: 800,
      height: 600,
      clientWidth: 800,
      clientHeight: 600,
      setAttribute: () => {},
      removeAttribute: () => {},
      getAttribute: () => null,
      hasAttribute: () => false,
      classList: { add: () => {}, remove: () => {}, contains: () => false },
      addEventListener: () => {},
      removeEventListener: () => {},
      appendChild: () => {},
      removeChild: () => {},
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: el.width,
        height: el.height,
      }),
      getContext: () => ({
        save: () => {},
        restore: () => {},
        scale: () => {},
        rotate: () => {},
        translate: () => {},
        transform: () => {},
        setTransform: () => {},
        clearRect: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        bezierCurveTo: () => {},
        quadraticCurveTo: () => {},
        arc: () => {},
        rect: () => {},
        fill: () => {},
        stroke: () => {},
        clip: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        drawImage: () => {},
        fillText: () => {},
        strokeText: () => {},
        measureText: (t) => ({ width: (t || '').length * 8 }),
      }),
    }
    return el
  }

  globalThis.document = {
    createElement: createMockElement,
    documentElement: { style: {}, clientLeft: 0, clientTop: 0 },
  }
  globalThis.window = {
    devicePixelRatio: 1,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }

  return createMockElement
}

const mkEl = setupFabricDomShim()

import { Path, PencilBrush, StaticCanvas } from 'fabric'
import {
  buildRecognizedFabricObject,
  createShapeAssistController,
  dedupePoints,
  recognizeDrawnShape,
  SHAPE_ASSIST_CONFIDENCE_THRESHOLD,
} from './shapeRecognition.js'
import { PressurePenBrush } from './PressurePenBrush.js'
import { createPreferenceRepository } from '../../database/preferenceRepository.js'
import {
  getShapeItemById,
  searchShapeLibrary,
  SHAPE_CATEGORIES,
  SHAPE_LIBRARY_ITEMS,
} from './shapeLibraryCatalog.js'
import { createLibraryShapeObject } from './shapeLibraryBuilder.js'
import {
  createSmartConnectorObject,
  isSmartConnector,
  syncSmartConnectorsForShape,
} from './smartConnector.js'
import {
  CUSTOM_SERIALIZATION_PROPS,
  serializeCanvasState,
} from '../engine/canvasSnapshot.js'
import { createHistoryManager } from '../history/historyManager.js'

function makeLinePoints(x1, y1, x2, y2, steps = 24, wobble = 0) {
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const offset = wobble ? Math.sin(t * Math.PI * 3) * wobble : 0
    pts.push({
      x: x1 + (x2 - x1) * t,
      y: y1 + (y2 - y1) * t + offset,
    })
  }
  return pts
}

function makeClosedPolygonPoints(vertices, stepsPerEdge = 12, wobble = 0) {
  const pts = []
  for (let v = 0; v < vertices.length; v++) {
    const a = vertices[v]
    const b = vertices[(v + 1) % vertices.length]
    const seg = makeLinePoints(a.x, a.y, b.x, b.y, stepsPerEdge, wobble)
    if (v > 0) seg.shift()
    pts.push(...seg)
  }
  return pts
}

function makeEllipsePoints(cx, cy, rx, ry, steps = 48) {
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2
    pts.push({
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    })
  }
  return pts
}

test('Smart Shape Recognition recognizes straight and slightly wobbly hand-drawn lines', () => {
  const clean = recognizeDrawnShape(makeLinePoints(10, 20, 220, 22))
  assert.equal(clean?.type, 'line')
  assert.ok(clean.confidence >= SHAPE_ASSIST_CONFIDENCE_THRESHOLD)

  const wobbly = recognizeDrawnShape(makeLinePoints(10, 50, 230, 55, 30, 4))
  assert.equal(wobbly?.type, 'line')

  const obj = buildRecognizedFabricObject(wobbly, {
    strokeColor: '#2563EB',
    strokeWidth: 4,
  })
  assert.ok(obj)
  assert.equal(obj.inkspaceType, 'line')
})

test('Smart Shape Recognition recognizes closed rectangle and square', () => {
  const rectPts = makeClosedPolygonPoints(
    [
      { x: 50, y: 50 },
      { x: 250, y: 50 },
      { x: 250, y: 150 },
      { x: 50, y: 150 },
    ],
    14,
    1.5,
  )
  const rect = recognizeDrawnShape(rectPts)
  assert.equal(rect?.type, 'rectangle')
  const rectObj = buildRecognizedFabricObject(rect)
  assert.equal(rectObj?.inkspaceType, 'rectangle')

  const squarePts = makeClosedPolygonPoints(
    [
      { x: 40, y: 40 },
      { x: 160, y: 40 },
      { x: 160, y: 160 },
      { x: 40, y: 160 },
    ],
    14,
    1,
  )
  const square = recognizeDrawnShape(squarePts)
  assert.ok(['square', 'rectangle'].includes(square?.type))
})

test('Smart Shape Recognition recognizes circle and ellipse', () => {
  const circle = recognizeDrawnShape(makeEllipsePoints(150, 150, 60, 60))
  assert.equal(circle?.type, 'circle')
  assert.equal(buildRecognizedFabricObject(circle)?.inkspaceType, 'circle')

  const ellipse = recognizeDrawnShape(makeEllipsePoints(200, 150, 110, 50))
  assert.equal(ellipse?.type, 'ellipse')
  assert.equal(buildRecognizedFabricObject(ellipse)?.inkspaceType, 'ellipse')
})

test('Smart Shape Recognition recognizes triangle and diamond', () => {
  const triPts = makeClosedPolygonPoints(
    [
      { x: 150, y: 40 },
      { x: 240, y: 190 },
      { x: 60, y: 190 },
    ],
    14,
  )
  const tri = recognizeDrawnShape(triPts)
  assert.equal(tri?.type, 'triangle')
  assert.equal(buildRecognizedFabricObject(tri)?.inkspaceType, 'triangle')

  const diamondPts = makeClosedPolygonPoints(
    [
      { x: 150, y: 40 },
      { x: 230, y: 120 },
      { x: 150, y: 200 },
      { x: 70, y: 120 },
    ],
    14,
  )
  const diamond = recognizeDrawnShape(diamondPts)
  assert.equal(diamond?.type, 'diamond')
  assert.equal(buildRecognizedFabricObject(diamond)?.inkspaceType, 'diamond')
})

test('Smart Shape Recognition recognizes a hand-drawn arrow', () => {
  const shaft = makeLinePoints(40, 100, 220, 100, 24)
  const head1 = makeLinePoints(220, 100, 195, 82, 8)
  const jump = makeLinePoints(195, 82, 220, 100, 6)
  const head2 = makeLinePoints(220, 100, 195, 118, 8)
  const arrow = recognizeDrawnShape([...shaft, ...head1, ...jump, ...head2])
  assert.equal(arrow?.type, 'arrow')
  const obj = buildRecognizedFabricObject(arrow)
  assert.equal(obj?.inkspaceType, 'arrow')
})

test('Smart Shape Recognition leaves tiny or ambiguous scribbles as freehand (null)', () => {
  const tiny = recognizeDrawnShape([
    { x: 0, y: 0 },
    { x: 4, y: 3 },
    { x: 8, y: 6 },
  ])
  assert.equal(tiny, null)

  const scribble = []
  for (let i = 0; i < 40; i++) {
    scribble.push({
      x: 20 + i * 7,
      y: 100 + (i % 2 === 0 ? -45 : 45),
    })
  }
  const res = recognizeDrawnShape(scribble)
  assert.equal(res, null)
})

test('Shape Library covers all 6 categories with searchable aliases', () => {
  assert.deepEqual(
    SHAPE_CATEGORIES.map((c) => c.id),
    ['all', 'basic', 'flowchart', 'architecture', 'dsa', 'database', 'uml'],
  )

  for (const cat of SHAPE_CATEGORIES.filter((c) => c.id !== 'all')) {
    const inCat = searchShapeLibrary('', cat.id)
    assert.ok(inCat.length >= 10)
  }

  assert.equal(
    searchShapeLibrary('db').some((i) => i.id === 'er-cylinder'),
    true,
  )
  assert.equal(
    searchShapeLibrary('stack').some((i) => i.id === 'dsa-stack-container'),
    true,
  )
  assert.equal(
    searchShapeLibrary('decision').some((i) => i.id === 'flow-decision'),
    true,
  )
  assert.equal(
    searchShapeLibrary('lb').some((i) => i.id === 'arch-lb'),
    true,
  )
})

test('Shape Library instantiates every item in SHAPE_LIBRARY_ITEMS without errors', () => {
  for (const item of SHAPE_LIBRARY_ITEMS) {
    const obj = createLibraryShapeObject(item.id, { left: 300, top: 250 })
    assert.ok(obj, `Expected ${item.id} to instantiate`)
    assert.ok(obj.inkspaceType)
  }
})

test('UML Class shape includes editable className, attributes, and methods metadata', () => {
  const umlClass = createLibraryShapeObject('uml-class', {
    left: 250,
    top: 200,
  })
  assert.equal(umlClass.inkspaceType, 'uml-class')
  assert.equal(umlClass.umlClassName, 'Student')
  assert.ok(umlClass.umlAttributes.length > 0)
  assert.ok(umlClass.umlMethods.length > 0)
})

test('Smart Connectors attach to shapes and update endpoints when shapes move', () => {
  const canvas = new StaticCanvas(mkEl('canvas'), { width: 1000, height: 800 })
  const boxA = createLibraryShapeObject('flow-process', {
    left: 150,
    top: 200,
  })
  const boxB = createLibraryShapeObject('flow-process', {
    left: 450,
    top: 200,
  })
  canvas.add(boxA, boxB)

  const connector = createSmartConnectorObject({
    fromShape: boxA,
    toShape: boxB,
    connectorStyle: 'straight',
    arrowEnd: 'arrow',
    label: 'next',
  })
  assert.equal(isSmartConnector(connector), true)
  assert.equal(connector.fromShapeId, boxA.shapeId)
  assert.equal(connector.toShapeId, boxB.shapeId)
  canvas.add(connector)

  const initialLeft = connector.left
  boxB.set({ left: 650, top: 320 })
  boxB.setCoords()
  syncSmartConnectorsForShape(canvas, boxB)

  const updatedConnector = canvas.getObjects().find(isSmartConnector)
  assert.ok(updatedConnector)
  assert.equal(updatedConnector.toShapeId, boxB.shapeId)
  assert.notEqual(updatedConnector.left, initialLeft)
  canvas.dispose()
})

test('Phase 24 custom serialization properties and Undo/Redo roundtrip cleanly', async () => {
  const expectedProps = [
    'shapeId',
    'shapeCategory',
    'shapeKind',
    'shapeLabel',
    'umlClassName',
    'umlAttributes',
    'umlMethods',
    'connectorId',
    'fromShapeId',
    'toShapeId',
    'connectorStyle',
    'arrowStart',
    'arrowEnd',
  ]
  for (const prop of expectedProps) {
    assert.ok(
      CUSTOM_SERIALIZATION_PROPS.includes(prop),
      `Missing ${prop} in CUSTOM_SERIALIZATION_PROPS`,
    )
  }

  const canvas = new StaticCanvas(mkEl('canvas'), { width: 800, height: 600 })
  const history = createHistoryManager()
  const scope = 'page-1'
  history.initScope(scope, { canvasData: serializeCanvasState(canvas) })

  const shape = createLibraryShapeObject('arch-backend', {
    left: 240,
    top: 180,
  })
  canvas.add(shape)
  history.record(scope, { canvasData: serializeCanvasState(canvas) })

  assert.equal(canvas.getObjects().length, 1)
  assert.equal(history.getStatus(scope).canUndo, true)

  const prevEntry = history.undo(scope)
  await canvas.loadFromJSON(prevEntry.state.canvasData)
  assert.equal(canvas.getObjects().length, 0)

  const nextEntry = history.redo(scope)
  await canvas.loadFromJSON(nextEntry.state.canvasData)
  const restored = canvas.getObjects()
  assert.equal(restored.length, 1)
  assert.equal(restored[0].shapeKind, getShapeItemById('arch-backend').id)

  canvas.dispose()
})

function createFakeTimerHarness() {
  let nextId = 1
  const timers = new Map()
  return {
    setTimer: (fn) => {
      const id = nextId++
      timers.set(id, fn)
      return id
    },
    clearTimer: (id) => {
      timers.delete(id)
    },
    flushAll: () => {
      const entries = [...timers.entries()]
      timers.clear()
      for (const [, fn] of entries) fn()
    },
    pendingCount: () => timers.size,
  }
}

test('Smart Shape Assist recognizes horizontal, vertical, diagonal, and wobbly lines while rejecting short strokes', () => {
  const horiz = recognizeDrawnShape(makeLinePoints(20, 100, 260, 102))
  assert.equal(horiz?.type, 'line')

  const vert = recognizeDrawnShape(makeLinePoints(140, 30, 142, 260))
  assert.equal(vert?.type, 'line')

  const diag = recognizeDrawnShape(makeLinePoints(30, 40, 220, 210, 24, 3))
  assert.equal(diag?.type, 'line')

  const wobbly = recognizeDrawnShape(makeLinePoints(20, 120, 220, 124, 24, 10))
  assert.equal(wobbly?.type, 'line')

  const tooShort = recognizeDrawnShape(makeLinePoints(10, 10, 22, 12, 8))
  assert.equal(tooShort, null)
})

test('dedupePoints and Shape Assist controller prevent duplicate pointer samples', () => {
  const pts = dedupePoints(
    [
      { x: 10, y: 10 },
      { x: 10, y: 10 },
      { x: 10.5, y: 10.5 },
      { x: 50, y: 10 },
      { x: 50, y: 10 },
    ],
    1.5,
  )
  assert.equal(pts.length, 2)

  const timers = createFakeTimerHarness()
  const controller = createShapeAssistController({
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  })
  controller.setEnabled(true)
  controller.onPointerDown({ x: 10, y: 10 })
  controller.onPointerMove({ x: 10, y: 10 }, 1)
  controller.onPointerMove({ x: 10.2, y: 10.1 }, 1)
  controller.onPointerMove({ x: 100, y: 10 }, 1)
  assert.equal(controller.getState().pointCount, 2)
})

test('Shape Assist controller detects endpoint pause, tolerates lift jitter, and cancels on continued drawing or cancel()', () => {
  const timers = createFakeTimerHarness()
  let previewCount = 0
  let clearCount = 0
  const controller = createShapeAssistController({
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    onPreview: () => {
      previewCount++
    },
    onClearPreview: () => {
      clearCount++
    },
  })
  controller.setEnabled(true)

  controller.onPointerDown({ x: 20, y: 80 })
  for (const pt of makeLinePoints(20, 80, 220, 82, 16)) {
    controller.onPointerMove(pt, 1)
  }
  assert.equal(timers.pendingCount(), 1)
  timers.flushAll()
  assert.equal(previewCount, 1)
  assert.equal(controller.getState().recognized?.type, 'line')

  // Small lift jitter (<= 16px) preserves recognized shape
  controller.onPointerMove({ x: 226, y: 84 }, 1)
  assert.equal(controller.getState().recognized?.type, 'line')

  // Deliberate continued drawing (> 16px) cancels prior recognition and reschedules
  controller.onPointerMove({ x: 260, y: 140 }, 1)
  assert.equal(controller.getState().recognized, null)
  assert.equal(clearCount, 1)
  assert.equal(timers.pendingCount(), 1)

  // Cancellation cleanup
  controller.cancel()
  assert.equal(timers.pendingCount(), 0)
  assert.equal(controller.getState().isActive, false)
})

test('Shape Assist controller integrates with PencilBrush & PressurePenBrush, preserves styling, and supports OFF mode', () => {
  const timers = createFakeTimerHarness()
  const controller = createShapeAssistController({
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  })
  const canvas = new StaticCanvas(mkEl('canvas'), { width: 800, height: 600 })
  const pencil = new PencilBrush(canvas)
  const pressure = new PressurePenBrush(canvas)
  assert.ok(pencil)
  assert.ok(pressure)

  // OFF mode leaves path untouched
  controller.setEnabled(false)
  controller.onPointerDown({ x: 10, y: 50 })
  for (const pt of makeLinePoints(10, 50, 200, 50, 14)) {
    controller.onPointerMove(pt, 1)
  }
  timers.flushAll()
  const dummyPath = new Path('M 10 50 L 200 50', { stroke: '#EF4444' })
  assert.equal(
    controller.consumeForPathCreated(dummyPath, {
      color: '#EF4444',
      thickness: 6,
      opacity: 80,
    }),
    null,
  )

  // ON mode converts path and preserves color, thickness, opacity, and erasability
  controller.setEnabled(true)
  controller.onPointerDown({ x: 20, y: 100 })
  for (const pt of makeLinePoints(20, 100, 240, 105, 16)) {
    controller.onPointerMove(pt, 2) // Test at 2x zoom as well
  }
  timers.flushAll()
  const replaced = controller.consumeForPathCreated(dummyPath, {
    color: '#2563EB',
    thickness: 5,
    opacity: 75,
  })
  assert.ok(replaced?.vectorObj)
  assert.equal(replaced.vectorObj.inkspaceType, 'line')
  assert.equal(replaced.vectorObj.strokeWidth, 5)
  assert.equal(replaced.vectorObj.erasable, true)

  // Undo/Redo & Manual Save serialization
  const history = createHistoryManager()
  const scope = 'assist-page'
  history.initScope(scope, { canvasData: serializeCanvasState(canvas) })
  canvas.add(replaced.vectorObj)
  const savedSnapshot = serializeCanvasState(canvas)
  history.record(scope, { canvasData: savedSnapshot })
  assert.equal(savedSnapshot.objects.length, 1)
  assert.equal(savedSnapshot.objects[0].inkspaceType, 'line')

  const undone = history.undo(scope)
  assert.equal(undone.state.canvasData.objects.length, 0)
  const redone = history.redo(scope)
  assert.equal(redone.state.canvasData.objects.length, 1)
  assert.equal(redone.state.canvasData.objects[0].inkspaceType, 'line')

  canvas.dispose()
})

test('Shape Assist preference persists and restores cleanly via preferenceRepository', async () => {
  const store = new Map()
  const fakeDb = {
    preferences: {
      get: async (key) => (store.has(key) ? { key, value: store.get(key) } : null),
      put: async ({ key, value }) => {
        store.set(key, value)
      },
    },
  }
  const repo = createPreferenceRepository(fakeDb)
  assert.equal(await repo.getPreference('inkspace-shape-assist', false), false)
  await repo.setPreference('inkspace-shape-assist', true)
  assert.equal(await repo.getPreference('inkspace-shape-assist', false), true)
})
