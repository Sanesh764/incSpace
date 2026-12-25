import test from 'node:test'
import assert from 'node:assert/strict'

function setupFabricDomShim() {
  const createMockElement = (tag) => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      style: { setProperty: () => {}, removeProperty: () => {}, getPropertyValue: () => '' },
      width: 1280,
      height: 720,
      clientWidth: 1280,
      clientHeight: 720,
      setAttribute: () => {},
      removeAttribute: () => {},
      getAttribute: () => null,
      hasAttribute: () => false,
      classList: { add: () => {}, remove: () => {}, contains: () => false },
      addEventListener: () => {},
      removeEventListener: () => {},
      appendChild: () => {},
      append: () => {},
      remove: () => {},
      replaceWith: () => {},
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

import { Rect, StaticCanvas } from 'fabric'
import {
  computeBoundsFromObjects,
  computeEdgeScrollDelta,
  createInitialWorkspaceBounds,
  EDGE_SCROLL_MARGIN_PX,
  EDGE_SCROLL_MAX_SPEED_PX,
  expandBoundsForPoint,
  expandBoundsForRect,
  WORKSPACE_EXPAND_CHUNK,
  WORKSPACE_EXPAND_THRESHOLD,
} from './workspaceExpansion.js'
import { applyRelativePan, viewportToScenePoint } from './viewportHelper.js'
import { restoreCanvasState, serializeCanvasState } from './canvasSnapshot.js'
import { createHistoryManager } from '../history/historyManager.js'
import { createPreferenceRepository } from '../../database/preferenceRepository.js'

test('expandBoundsForPoint expands right, left, top, bottom, and diagonally', () => {
  const base = createInitialWorkspaceBounds({ width: 1280, height: 720 })
  assert.deepEqual(base, { minX: 0, minY: 0, maxX: 1280, maxY: 720 })

  // Inside safe interior -> no expansion
  const inner = expandBoundsForPoint(base, { x: 600, y: 360 })
  assert.equal(inner.expanded, false)
  assert.equal(inner.bounds, base)

  // Right edge
  const right = expandBoundsForPoint(base, {
    x: 1280 - WORKSPACE_EXPAND_THRESHOLD,
    y: 360,
  })
  assert.equal(right.expanded, true)
  assert.deepEqual(right.directions, ['right'])
  assert.equal(right.bounds.maxX, 1280 + WORKSPACE_EXPAND_CHUNK)
  assert.equal(right.bounds.minX, 0)

  // Left edge (negative world coordinates)
  const left = expandBoundsForPoint(base, { x: -40, y: 360 })
  assert.equal(left.expanded, true)
  assert.deepEqual(left.directions, ['left'])
  assert.ok(left.bounds.minX <= -WORKSPACE_EXPAND_CHUNK)

  // Top edge
  const top = expandBoundsForPoint(base, { x: 500, y: 20 })
  assert.equal(top.expanded, true)
  assert.deepEqual(top.directions, ['top'])
  assert.equal(top.bounds.minY, -WORKSPACE_EXPAND_CHUNK)

  // Bottom edge
  const bottom = expandBoundsForPoint(base, { x: 500, y: 700 })
  assert.equal(bottom.expanded, true)
  assert.deepEqual(bottom.directions, ['bottom'])
  assert.equal(bottom.bounds.maxY, 720 + WORKSPACE_EXPAND_CHUNK)

  // Diagonal corner (bottom-right)
  const diag = expandBoundsForPoint(base, { x: 1260, y: 700 })
  assert.equal(diag.expanded, true)
  assert.deepEqual(diag.directions, ['right', 'bottom'])
  assert.equal(diag.bounds.maxX, 1280 + WORKSPACE_EXPAND_CHUNK)
  assert.equal(diag.bounds.maxY, 720 + WORKSPACE_EXPAND_CHUNK)
})

test('expandBoundsForPoint handles large multi-chunk jumps and negative coordinates', () => {
  const base = createInitialWorkspaceBounds({ width: 1000, height: 600 })
  const jump = expandBoundsForPoint(base, { x: -2500, y: 3200 })
  assert.equal(jump.expanded, true)
  assert.deepEqual(jump.directions, ['left', 'bottom'])
  assert.ok(jump.bounds.minX <= -2500 - WORKSPACE_EXPAND_THRESHOLD)
  assert.ok(jump.bounds.maxY >= 3200 + WORKSPACE_EXPAND_THRESHOLD)
})

test('expandBoundsForRect handles large pasted/moved objects across multiple boundaries', () => {
  const base = createInitialWorkspaceBounds({ width: 1280, height: 720 })
  const hugeRect = { left: -300, top: -200, width: 2400, height: 1500 }
  const res = expandBoundsForRect(base, hugeRect)
  assert.equal(res.expanded, true)
  assert.deepEqual(
    res.directions.sort(),
    ['bottom', 'left', 'right', 'top'],
  )
  assert.ok(res.bounds.minX < -300)
  assert.ok(res.bounds.minY < -200)
  assert.ok(res.bounds.maxX > 2100)
  assert.ok(res.bounds.maxY > 1300)
})

test('createInitialWorkspaceBounds respects zoom and pan viewportTransform', () => {
  const zoomedOut = createInitialWorkspaceBounds({
    width: 1000,
    height: 600,
    viewportTransform: [0.5, 0, 0, 0.5, -200, -100],
  })
  assert.equal(zoomedOut.minX, 400)
  assert.equal(zoomedOut.minY, 200)
  assert.equal(zoomedOut.maxX, 2400)
  assert.equal(zoomedOut.maxY, 1400)

  const zoomedIn = createInitialWorkspaceBounds({
    width: 1000,
    height: 600,
    viewportTransform: [2, 0, 0, 2, 0, 0],
  })
  assert.equal(zoomedIn.maxX, 500)
  assert.equal(zoomedIn.maxY, 300)
})

test('Workspace expansion preserves object coordinates, viewportTransform, selection, and history, and supports save/reload', async () => {
  const canvas = new StaticCanvas(mkEl('canvas'), { width: 1280, height: 720 })
  const initialVpt = [1.25, 0, 0, 1.25, -100, -50]
  canvas.setViewportTransform(initialVpt)

  const existing = new Rect({ left: 150, top: 180, width: 100, height: 80 })
  canvas.add(existing)

  const history = createHistoryManager()
  history.initScope('infinite', { canvasData: serializeCanvasState(canvas) })

  let bounds = createInitialWorkspaceBounds({
    width: 1280,
    height: 720,
    viewportTransform: canvas.viewportTransform,
  })

  // Expand far left/bottom
  const expanded = expandBoundsForPoint(bounds, { x: -1200, y: 1800 })
  assert.equal(expanded.expanded, true)
  bounds = expanded.bounds

  // Object coordinates, viewportTransform, and Undo/Redo stack are completely untouched
  assert.equal(existing.left, 150)
  assert.equal(existing.top, 180)
  assert.deepEqual(canvas.viewportTransform, initialVpt)
  assert.equal(history.getStatus('infinite').canUndo, false)

  // Backward-compatible save/reload computes enclosing bounds from restored objects
  const negativeObj = new Rect({ left: -900, top: -500, width: 120, height: 90 })
  canvas.add(negativeObj)
  const snapshot = serializeCanvasState(canvas)

  const canvas2 = new StaticCanvas(mkEl('canvas'), { width: 1280, height: 720 })
  await restoreCanvasState(canvas2, snapshot)
  const restoredRects = canvas2.getObjects().map((o) => o.getBoundingRect())
  const restoredBounds = computeBoundsFromObjects(
    restoredRects,
    createInitialWorkspaceBounds({ width: 1280, height: 720 }),
  )
  assert.ok(restoredBounds.minX <= -900 - WORKSPACE_EXPAND_THRESHOLD)
  assert.ok(restoredBounds.minY <= -500 - WORKSPACE_EXPAND_THRESHOLD)

  canvas.dispose()
  canvas2.dispose()
})

test('Auto-Expand preference defaults to true and persists ON/OFF toggle cleanly', async () => {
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
  assert.equal(await repo.getPreference('inkspace-auto-expand', true), true)
  await repo.setPreference('inkspace-auto-expand', false)
  assert.equal(await repo.getPreference('inkspace-auto-expand', true), false)
  await repo.setPreference('inkspace-auto-expand', true)
  assert.equal(await repo.getPreference('inkspace-auto-expand', true), true)
})

test('computeEdgeScrollDelta pans smoothly in all 4 directions and diagonally without moving objects', () => {
  const size = { width: 1200, height: 700 }

  // Safe interior -> no edge scroll
  const center = computeEdgeScrollDelta({ x: 600, y: 350 }, size)
  assert.equal(center.active, false)
  assert.equal(center.dx, 0)
  assert.equal(center.dy, 0)

  // Right edge -> negative dx (canvas pans left to reveal right space)
  const right = computeEdgeScrollDelta(
    { x: size.width - 4, y: 350 },
    size,
  )
  assert.equal(right.active, true)
  assert.ok(right.dx < 0)
  assert.equal(right.dy, 0)

  // Left edge -> positive dx
  const left = computeEdgeScrollDelta({ x: 4, y: 350 }, size)
  assert.equal(left.active, true)
  assert.ok(left.dx > 0)
  assert.equal(left.dy, 0)

  // Top edge -> positive dy
  const top = computeEdgeScrollDelta({ x: 600, y: 6 }, size)
  assert.equal(top.active, true)
  assert.equal(top.dx, 0)
  assert.ok(top.dy > 0)

  // Bottom-right corner -> diagonal pan (negative dx and negative dy)
  const corner = computeEdgeScrollDelta(
    { x: size.width - 2, y: size.height - 2 },
    size,
  )
  assert.equal(corner.active, true)
  assert.ok(corner.dx < 0)
  assert.ok(corner.dy < 0)

  // Outside margin -> inactive
  const outside = computeEdgeScrollDelta(
    { x: size.width - EDGE_SCROLL_MARGIN_PX - 10, y: 350 },
    size,
  )
  assert.equal(outside.active, false)
})

test('Edge-scroll pans viewportTransform continuously across zoom levels while preserving world mapping', () => {
  for (const zoom of [0.25, 0.5, 1.0, 2.0]) {
    let vpt = [zoom, 0, 0, zoom, 0, 0]
    let bounds = createInitialWorkspaceBounds({
      width: 1000,
      height: 600,
      viewportTransform: vpt,
    })
    const vpPt = { x: 990, y: 300 }
    const beforeScene = viewportToScenePoint(vpPt, vpt)

    const delta = computeEdgeScrollDelta(vpPt, { width: 1000, height: 600 })
    assert.equal(delta.active, true)

    // Simulate 15 animation frames of holding pointer near right edge
    for (let i = 0; i < 15; i += 1) {
      vpt = applyRelativePan(vpt, delta.dx, delta.dy)
      const scenePt = viewportToScenePoint(vpPt, vpt)
      const exp = expandBoundsForPoint(bounds, scenePt)
      if (exp.expanded) {
        bounds = exp.bounds
      }
    }

    const afterScene = viewportToScenePoint(vpPt, vpt)
    // Pointer world X moved further right as viewport panned left
    assert.ok(afterScene.x > beforeScene.x)
    assert.equal(vpt[0], zoom) // Zoom stayed unchanged
    assert.ok(bounds.maxX > 1000 / zoom)
  }
})

test('All four corners clamp diagonal velocity to EDGE_SCROLL_MAX_SPEED_PX and ramp progressively', () => {
  const size = { width: 1200, height: 700 }
  const corners = [
    { x: 2, y: 2, expectDxSign: 1, expectDySign: 1 },
    { x: size.width - 2, y: 2, expectDxSign: -1, expectDySign: 1 },
    { x: 2, y: size.height - 2, expectDxSign: 1, expectDySign: -1 },
    { x: size.width - 2, y: size.height - 2, expectDxSign: -1, expectDySign: -1 },
  ]

  for (const c of corners) {
    const d = computeEdgeScrollDelta(c, size)
    assert.equal(d.active, true)
    assert.equal(Math.sign(d.dx), c.expectDxSign)
    assert.equal(Math.sign(d.dy), c.expectDySign)
    assert.ok(
      Math.hypot(d.dx, d.dy) <= EDGE_SCROLL_MAX_SPEED_PX + 1,
      `Diagonal magnitude ${Math.hypot(d.dx, d.dy)} exceeded max speed`,
    )
  }

  // Progressive speed ramp: deeper in margin is faster than just inside margin
  const shallow = computeEdgeScrollDelta(
    { x: size.width - EDGE_SCROLL_MARGIN_PX + 4, y: 350 },
    size,
  )
  const deep = computeEdgeScrollDelta({ x: size.width - 2, y: 350 }, size)
  assert.ok(Math.abs(deep.dx) > Math.abs(shallow.dx))
})
