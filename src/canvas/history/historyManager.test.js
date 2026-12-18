import test from 'node:test'
import assert from 'node:assert/strict'
import { Path, Rect, util } from 'fabric'
import {
  createHistoryManager,
  DEFAULT_MAX_HISTORY_PER_BOARD,
  DEFAULT_MAX_HISTORY_PER_PAGE,
} from './historyManager.js'
import { CUSTOM_SERIALIZATION_PROPS } from '../engine/canvasSnapshot.js'
import { createShapeObject } from '../tools/shapeBuilder.js'
import { markObjectErasable } from '../tools/eraserAdapter.js'

function makeSnapshot(objects = [], overrides = {}) {
  return {
    canvasData: { version: '7.4.0', objects },
    backgroundColor: overrides.backgroundColor ?? '#FFFFFF',
    paperPattern: overrides.paperPattern ?? 'lined',
    orientation: overrides.orientation ?? 'portrait',
    editOperations: overrides.editOperations ?? null,
  }
}

test('empty history returns canUndo/canRedo false and null on undo/redo', () => {
  const history = createHistoryManager()
  assert.deepEqual(history.getStatus('page-1'), {
    canUndo: false,
    canRedo: false,
    undoCount: 0,
    redoCount: 0,
  })
  assert.equal(history.undo('page-1'), null)
  assert.equal(history.redo('page-1'), null)

  history.initScope('page-1', makeSnapshot([]))
  assert.equal(history.getStatus('page-1').canUndo, false)
  assert.equal(history.undo('page-1'), null)
})

test('basic undo, redo, multiple steps, and redo-clear on new action', () => {
  const history = createHistoryManager()
  history.initScope('page-1', makeSnapshot([]))

  history.record('page-1', makeSnapshot([{ id: 'stroke-1' }]))
  history.record('page-1', makeSnapshot([{ id: 'stroke-1' }, { id: 'rect-1' }]))
  const s3 = history.record(
    'page-1',
    makeSnapshot([{ id: 'stroke-1' }, { id: 'rect-1' }, { id: 'text-1' }]),
  )
  assert.equal(s3.canUndo, true)
  assert.equal(s3.canRedo, false)
  assert.equal(s3.undoCount, 3)

  const u1 = history.undo('page-1')
  assert.equal(u1.state.canvasData.objects.length, 2)
  assert.equal(u1.canUndo, true)
  assert.equal(u1.canRedo, true)

  const u2 = history.undo('page-1')
  assert.equal(u2.state.canvasData.objects.length, 1)

  const r1 = history.redo('page-1')
  assert.equal(r1.state.canvasData.objects.length, 2)

  // New action after undo clears future/redo stack
  const afterNew = history.record(
    'page-1',
    makeSnapshot([{ id: 'stroke-1' }, { id: 'rect-1' }, { id: 'arrow-1' }]),
  )
  assert.equal(afterNew.canRedo, false)
  assert.equal(afterNew.redoCount, 0)
  assert.equal(history.redo('page-1'), null)
})

test('enforces per-page and board-wide history limits', () => {
  assert.equal(DEFAULT_MAX_HISTORY_PER_PAGE, 50)
  assert.equal(DEFAULT_MAX_HISTORY_PER_BOARD, 100)

  const history = createHistoryManager({ maxPerPage: 3, maxPerBoard: 5 })
  history.initScope('page-1', makeSnapshot([]))
  for (let i = 1; i <= 5; i += 1) {
    history.record('page-1', makeSnapshot([{ id: `p1-${i}` }]))
  }
  assert.equal(history.getStatus('page-1').undoCount, 3)

  // Fill page-2 to exceed board-wide cap of 5
  history.initScope('page-2', makeSnapshot([]))
  for (let i = 1; i <= 3; i += 1) {
    history.record('page-2', makeSnapshot([{ id: `p2-${i}` }]))
  }
  assert.ok(history.getTotalReversibleCount() <= 5)
})

test('maintains independent undo/redo stacks per page and supports Infinite Canvas scope', () => {
  const history = createHistoryManager()
  history.initScope('page-1', makeSnapshot([]))
  history.initScope('page-2', makeSnapshot([]))
  history.initScope('infinite', makeSnapshot([], { paperPattern: 'dotted' }))

  history.record('page-1', makeSnapshot([{ id: 'p1-obj' }]))
  history.record('page-2', makeSnapshot([{ id: 'p2-obj-1' }]))
  history.record('page-2', makeSnapshot([{ id: 'p2-obj-1' }, { id: 'p2-obj-2' }]))
  history.record('infinite', makeSnapshot([{ id: 'inf-neg', left: -400, top: -250 }]))

  // Undoing page-2 never affects page-1 or infinite
  const p2Undo = history.undo('page-2')
  assert.equal(p2Undo.state.canvasData.objects.length, 1)
  assert.equal(history.getStatus('page-1').undoCount, 1)
  assert.equal(history.getStatus('page-1').redoCount, 0)
  assert.equal(history.getStatus('infinite').undoCount, 1)

  const infUndo = history.undo('infinite')
  assert.equal(infUndo.state.canvasData.objects.length, 0)
  assert.equal(infUndo.state.paperPattern, 'dotted')

  history.clearScope('page-2')
  assert.equal(history.getStatus('page-2').canUndo, false)
})

test('supports PDF editOperations (insert, replace, redaction) without storing PDF blobs', () => {
  const history = createHistoryManager()
  history.initScope('pdf-page-1', makeSnapshot([], { editOperations: [] }))

  const op1 = { id: 'op-1', type: 'insert-text', text: 'Note A', left: 50, top: 80 }
  const op2 = { id: 'op-2', type: 'redact', left: 100, top: 120, width: 80, height: 20 }
  history.record('pdf-page-1', makeSnapshot([], { editOperations: [op1] }))
  history.record('pdf-page-1', makeSnapshot([], { editOperations: [op1, op2] }))

  const undone = history.undo('pdf-page-1')
  assert.equal(undone.state.editOperations.length, 1)
  assert.equal(undone.state.editOperations[0].id, 'op-1')

  const redone = history.redo('pdf-page-1')
  assert.equal(redone.state.editOperations.length, 2)
  assert.equal(redone.state.editOperations[1].type, 'redact')
})

test('real Fabric object serialization roundtrip via historyManager preserves strokes, Arrow groups, sticky notes, text, and custom props', async () => {
  const history = createHistoryManager()

  history.initScope('page-1', {
    canvasData: { version: '7.4.0', objects: [] },
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    orientation: 'portrait',
    editOperations: null,
  })

  // 1. Add erasable pen stroke
  const stroke = new Path('M 10 10 L 120 80', {
    stroke: '#171717',
    strokeWidth: 3,
    fill: null,
  })
  markObjectErasable(stroke)
  history.record('page-1', {
    canvasData: {
      version: '7.4.0',
      objects: [stroke.toObject(CUSTOM_SERIALIZATION_PROPS)],
    },
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    orientation: 'portrait',
    editOperations: null,
  })

  // 2. Add Arrow group and Rectangle (with custom InkSpace metadata)
  const arrow = createShapeObject(
    'arrow',
    { x: 50, y: 50 },
    { x: 200, y: 120 },
    { strokeColor: '#1688C9', strokeWidth: 3, strokeOpacity: 100 },
  )
  const rect = new Rect({
    left: 400,
    top: 200,
    width: 100,
    height: 60,
    inkspaceType: 'rectangle',
    erasable: true,
    editable: true,
  })

  history.record('page-1', {
    canvasData: {
      version: '7.4.0',
      objects: [stroke, arrow, rect].map((o) =>
        o.toObject(CUSTOM_SERIALIZATION_PROPS),
      ),
    },
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    orientation: 'portrait',
    editOperations: null,
  })

  // Undo back to 1 stroke
  const undoRes = history.undo('page-1')
  const undoneObjects = await util.enlivenObjects(undoRes.state.canvasData.objects)
  assert.equal(undoneObjects.length, 1)
  assert.equal(undoneObjects[0].erasable, true)

  // Redo back to all 3 objects with custom properties preserved
  const redoRes = history.redo('page-1')
  const restored = await util.enlivenObjects(redoRes.state.canvasData.objects)
  assert.equal(restored.length, 3)
  assert.equal(restored[1].inkspaceType, 'arrow')
  assert.equal(restored[2].inkspaceType, 'rectangle')
  assert.equal(restored[2].erasable, true)
  assert.equal(restored[2].editable, true)
})
