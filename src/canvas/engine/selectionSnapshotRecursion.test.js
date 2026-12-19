import test from 'node:test'
import assert from 'node:assert/strict'

function setupFabricDomShim() {
  const createMockElement = (tag) => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      style: { setProperty: () => {}, removeProperty: () => {}, getPropertyValue: () => '' },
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

import { ActiveSelection, Canvas, Group, Rect, StaticCanvas } from 'fabric'
import {
  restoreCanvasState,
  serializeCanvasState,
} from './canvasSnapshot.js'
import {
  groupSelectedObjects,
  selectAllObjects,
  selectObjectsInLasso,
  ungroupSelectedObject,
} from '../tools/advancedSelection.js'
import { createHistoryManager } from '../history/historyManager.js'

function createInteractiveStaticCanvas(width = 800, height = 600) {
  const canvas = new StaticCanvas(mkEl('canvas'), { width, height })
  canvas._realizeGroupTransformOnObject =
    Canvas.prototype._realizeGroupTransformOnObject
  canvas._toObject = Canvas.prototype._toObject
  canvas.setActiveObject = (obj) => {
    canvas._activeObject = obj
    return true
  }
  canvas.getActiveObject = () => canvas._activeObject ?? null
  canvas.discardActiveObject = (e) => {
    const prev = canvas._activeObject
    if (!prev) return false
    canvas.fire('before:selection:cleared', { e, deselected: [prev] })
    if (typeof prev.onDeselect === 'function') {
      prev.onDeselect({ e })
    }
    canvas._activeObject = undefined
    canvas.fire('selection:cleared', { e, deselected: [prev] })
    return true
  }
  return canvas
}

test('serializeCanvasState preserves single and multi-object ActiveSelection without calling discardActiveObject', () => {
  const canvas = createInteractiveStaticCanvas(800, 600)
  const r1 = new Rect({ left: 50, top: 60, width: 80, height: 50, fill: '#fff' })
  const r2 = new Rect({ left: 200, top: 180, width: 90, height: 70, fill: '#ccc' })
  canvas.add(r1, r2)

  let discardCalls = 0
  const origDiscard = canvas.discardActiveObject.bind(canvas)
  canvas.discardActiveObject = (...args) => {
    discardCalls += 1
    return origDiscard(...args)
  }

  // Single selection
  canvas.setActiveObject(r1)
  const snap1 = serializeCanvasState(canvas)
  assert.equal(discardCalls, 0)
  assert.equal(canvas.getActiveObject(), r1)
  assert.equal(snap1.objects.length, 2)

  // Multi-selection ActiveSelection
  const multi = new ActiveSelection([r1, r2], { canvas })
  canvas.setActiveObject(multi)
  // Move the ActiveSelection so members have transformed world coords
  multi.set({ left: multi.left + 40, top: multi.top + 30 })
  multi.setCoords()

  const snap2 = serializeCanvasState(canvas)
  assert.equal(discardCalls, 0)
  assert.ok(canvas.getActiveObject() instanceof ActiveSelection)
  assert.equal(canvas.getActiveObject().getObjects().length, 2)
  assert.equal(snap2.objects.length, 2)
  assert.ok(
    snap2.objects.every((o) => String(o.type).toLowerCase() !== 'activeselection'),
  )
  // World coordinates reflect the +40/+30 ActiveSelection move
  assert.ok(Math.abs(snap2.objects[0].left - 90) < 1)
  assert.ok(Math.abs(snap2.objects[0].top - 90) < 1)

  canvas.dispose()
})

test('Regression: snapshot inside object:modified & selection:cleared never triggers ActiveSelection recursion', () => {
  const canvas = createInteractiveStaticCanvas(800, 600)
  const r1 = new Rect({ left: 40, top: 40, width: 60, height: 60 })
  const r2 = new Rect({ left: 160, top: 140, width: 60, height: 60 })
  canvas.add(r1, r2)

  const multi = new ActiveSelection([r1, r2], { canvas })
  canvas.setActiveObject(multi)

  let snapshotCount = 0
  canvas.on('object:modified', () => {
    snapshotCount += 1
    assert.ok(snapshotCount < 5, 'Should not recurse infinitely')
    serializeCanvasState(canvas)
  })
  canvas.on('selection:cleared', () => {
    snapshotCount += 1
    assert.ok(snapshotCount < 5, 'Should not recurse infinitely')
    serializeCanvasState(canvas)
  })

  // Previously this caused: object:modified -> serializeCanvasState -> discardActiveObject -> onDeselect -> removeAll -> object:modified...
  canvas.fire('object:modified', { target: multi })
  assert.equal(snapshotCount, 1)
  assert.ok(canvas.getActiveObject() instanceof ActiveSelection)

  canvas.dispose()
})

test('Nested serializeCanvasState calls return null and release reentrancy guard even on throw', () => {
  const canvas = new StaticCanvas(mkEl('canvas'), { width: 600, height: 400 })
  const origToObject = canvas.toObject.bind(canvas)

  let nestedResult = 'not-called'
  canvas.toObject = (...args) => {
    nestedResult = serializeCanvasState(canvas)
    return origToObject(...args)
  }

  const outer = serializeCanvasState(canvas)
  assert.equal(nestedResult, null)
  assert.ok(outer && Array.isArray(outer.objects))

  // Throwing toObject must still release the WeakSet guard in finally
  canvas.toObject = () => {
    throw new Error('simulated serialization failure')
  }
  assert.throws(() => serializeCanvasState(canvas), /simulated serialization failure/)

  // Subsequent valid call succeeds
  canvas.toObject = origToObject
  const recovered = serializeCanvasState(canvas)
  assert.ok(recovered && Array.isArray(recovered.objects))

  canvas.dispose()
})

test('Lasso, Select All, Group/Ungroup, and Restore preserve objects without creating permanent ActiveSelection groups', async () => {
  const canvas = createInteractiveStaticCanvas(800, 600)
  const r1 = new Rect({ left: 60, top: 60, width: 50, height: 50 })
  const r2 = new Rect({ left: 150, top: 80, width: 50, height: 50 })
  canvas.add(r1, r2)

  // Lasso selection
  const selected = selectObjectsInLasso(canvas, [
    { x: 20, y: 20 },
    { x: 260, y: 20 },
    { x: 260, y: 200 },
    { x: 20, y: 200 },
  ])
  assert.equal(selected.length, 2)
  assert.ok(canvas.getActiveObject() instanceof ActiveSelection)

  const lassoSnap = serializeCanvasState(canvas)
  assert.equal(lassoSnap.objects.length, 2)

  // Group into permanent user group and serialize
  const group = groupSelectedObjects(canvas)
  assert.ok(group instanceof Group)
  const groupSnap = serializeCanvasState(canvas)
  assert.equal(groupSnap.objects.length, 1)
  assert.equal(groupSnap.objects[0].inkspaceType, 'user-group')

  // Ungroup and restore lasso snapshot
  const ungrouped = ungroupSelectedObject(canvas)
  assert.equal(ungrouped.length, 2)

  await restoreCanvasState(canvas, lassoSnap)
  assert.equal(canvas.getObjects().length, 2)

  // Select All + Undo/Redo after multi-selection move
  const all = selectAllObjects(canvas)
  assert.equal(all.length, 2)
  const history = createHistoryManager()
  history.initScope('page-1', { canvasData: serializeCanvasState(canvas) })

  const active = canvas.getActiveObject()
  active.set({ left: active.left + 50 })
  active.setCoords()
  history.record('page-1', { canvasData: serializeCanvasState(canvas) })

  const undone = history.undo('page-1')
  assert.ok(Math.abs(undone.state.canvasData.objects[0].left - 60) < 1)
  const redone = history.redo('page-1')
  assert.ok(Math.abs(redone.state.canvasData.objects[0].left - 110) < 1)

  canvas.dispose()
})

test('History manager preserves previous valid state when snapshot capture returns null', () => {
  const history = createHistoryManager()
  const initial = { version: '7.4.0', objects: [{ type: 'rect', left: 10 }] }
  history.initScope('page-1', { canvasData: initial })
  assert.equal(history.getStatus('page-1').canUndo, false)

  // If a snapshot fails (returns null) and is not recorded, previous valid state remains intact
  const prev = history.undo('page-1')
  assert.equal(prev, null)
  assert.equal(history.getStatus('page-1').canUndo, false)
})
