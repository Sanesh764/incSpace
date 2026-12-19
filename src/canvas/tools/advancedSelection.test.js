import test from 'node:test'
import assert from 'node:assert/strict'
import { ActiveSelection, Group, Rect } from 'fabric'
import {
  alignSelectedObjects,
  computeSnappedDelta,
  groupSelectedObjects,
  isPointInPolygon,
  selectAllObjects,
  selectEntireDsaDiagram,
  selectObjectsInLasso,
  ungroupSelectedObject,
} from './advancedSelection.js'

function createMockInteractiveCanvas(initialObjects = []) {
  const objects = [...initialObjects]
  let active = null
  return {
    getObjects: () => objects,
    getActiveObject: () => active,
    setActiveObject: (obj) => {
      active = obj
    },
    discardActiveObject: () => {
      if (active && typeof active.removeAll === 'function') {
        active.removeAll()
      }
      active = null
    },
    add: (...items) => {
      for (const item of items) {
        if (item) objects.push(item)
      }
    },
    remove: (item) => {
      const idx = objects.indexOf(item)
      if (idx >= 0) objects.splice(idx, 1)
    },
    fire: () => {},
    requestRenderAll: () => {},
  }
}

test('isPointInPolygon and selectObjectsInLasso select only enclosed objects', () => {
  const poly = [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
    { x: 200, y: 200 },
    { x: 0, y: 200 },
  ]
  assert.equal(isPointInPolygon({ x: 50, y: 50 }, poly), true)
  assert.equal(isPointInPolygon({ x: 350, y: 350 }, poly), false)

  const inside1 = new Rect({ left: 40, top: 40, width: 30, height: 30 })
  const inside2 = new Rect({ left: 100, top: 100, width: 30, height: 30 })
  const outside = new Rect({ left: 400, top: 400, width: 30, height: 30 })
  const canvas = createMockInteractiveCanvas([inside1, inside2, outside])

  const selected = selectObjectsInLasso(canvas, poly)
  assert.equal(selected.length, 2)
  assert.ok(canvas.getActiveObject() instanceof ActiveSelection)
  assert.equal(canvas.getActiveObject().getObjects().length, 2)
})

test('selectAllObjects and selectEntireDsaDiagram select matching diagram members only', () => {
  const n1 = new Rect({ left: 10, top: 10, width: 40, height: 40, diagramId: 'g-1', inkspaceType: 'dsa-node' })
  const e1 = new Rect({ left: 30, top: 10, width: 40, height: 10, diagramId: 'g-1', inkspaceType: 'dsa-edge' })
  const other = new Rect({ left: 200, top: 200, width: 40, height: 40, diagramId: 'g-2', inkspaceType: 'dsa-node' })
  const canvas = createMockInteractiveCanvas([n1, e1, other])

  const diagramMembers = selectEntireDsaDiagram(canvas, 'g-1')
  assert.equal(diagramMembers.length, 2)
  assert.equal(canvas.getActiveObject().getObjects().length, 2)

  const all = selectAllObjects(canvas)
  assert.equal(all.length, 3)
  assert.equal(canvas.getActiveObject().getObjects().length, 3)
})

test('groupSelectedObjects and ungroupSelectedObject preserve objects and protect atomic groups', () => {
  const r1 = new Rect({ left: 10, top: 10, width: 50, height: 50, inkspaceType: 'rectangle' })
  const r2 = new Rect({ left: 100, top: 80, width: 50, height: 50, inkspaceType: 'rectangle' })
  const canvas = createMockInteractiveCanvas([r1, r2])

  canvas.setActiveObject(new ActiveSelection([r1, r2], { canvas }))
  const grouped = groupSelectedObjects(canvas)
  assert.ok(grouped)
  assert.equal(grouped.inkspaceType, 'user-group')
  assert.equal(canvas.getObjects().length, 1)

  const ungrouped = ungroupSelectedObject(canvas)
  assert.equal(ungrouped.length, 2)
  assert.equal(canvas.getObjects().length, 2)

  // Atomic code-block group cannot be ungrouped accidentally
  const codeBlockGroup = new Group([new Rect({ left: 0, top: 0, width: 20, height: 20 })], {
    inkspaceType: 'code-block',
  })
  canvas.add(codeBlockGroup)
  canvas.setActiveObject(codeBlockGroup)
  assert.deepEqual(ungroupSelectedObject(canvas), [])
})

test('alignSelectedObjects aligns and distributes objects relative to selection bounds', () => {
  const a = new Rect({ left: 20, top: 10, width: 40, height: 40, originX: 'left', originY: 'top' })
  const b = new Rect({ left: 80, top: 60, width: 40, height: 40, originX: 'left', originY: 'top' })
  const c = new Rect({ left: 200, top: 140, width: 40, height: 40, originX: 'left', originY: 'top' })
  const canvas = createMockInteractiveCanvas([a, b, c])

  canvas.setActiveObject(new ActiveSelection([a, b, c], { canvas }))
  assert.equal(alignSelectedObjects(canvas, 'left'), true)
  canvas.discardActiveObject()
  assert.equal(a.left, 20)
  assert.equal(b.left, 20)
  assert.equal(c.left, 20)

  canvas.setActiveObject(new ActiveSelection([a, b, c], { canvas }))
  assert.equal(alignSelectedObjects(canvas, 'top'), true)
  canvas.discardActiveObject()
  assert.equal(a.top, 10)
  assert.equal(b.top, 10)
  assert.equal(c.top, 10)

  a.set({ left: 0 })
  b.set({ left: 30 })
  c.set({ left: 200 })
  canvas.setActiveObject(new ActiveSelection([a, b, c], { canvas }))
  assert.equal(alignSelectedObjects(canvas, 'distribute-h'), true)
  canvas.discardActiveObject()
  assert.equal(b.left, 100)
})

test('computeSnappedDelta supports grid snapping, smart guides, negative coords, and Alt bypass', () => {
  // Grid snap on negative Infinite Canvas coordinates
  const gridSnap = computeSnappedDelta({
    targetBounds: { left: -197, top: 43, width: 50, height: 50 },
    otherBoundsList: [],
    settings: { snapToGrid: true, smartGuides: false, gridSize: 20, tolerance: 8 },
    zoom: 1,
  })
  assert.equal(gridSnap.dx, -3)
  assert.equal(gridSnap.dy, -3)

  // Smart alignment guide snap to another object's center/edge
  const guideSnap = computeSnappedDelta({
    targetBounds: { left: 103, top: 50, width: 40, height: 40 },
    otherBoundsList: [{ left: 100, top: 200, width: 40, height: 40 }],
    settings: { snapToGrid: false, smartGuides: true, gridSize: 20, tolerance: 8 },
    zoom: 1,
  })
  assert.equal(guideSnap.dx, -3)
  assert.equal(guideSnap.guides.length, 1)
  assert.equal(guideSnap.guides[0].axis, 'x')

  // Alt-key bypass disables snapping
  const bypassed = computeSnappedDelta({
    targetBounds: { left: 103, top: 50, width: 40, height: 40 },
    otherBoundsList: [{ left: 100, top: 200, width: 40, height: 40 }],
    settings: { snapToGrid: true, smartGuides: true, gridSize: 20, tolerance: 8 },
    bypassSnap: true,
  })
  assert.equal(bypassed.dx, 0)
  assert.equal(bypassed.dy, 0)
  assert.deepEqual(bypassed.guides, [])
})
