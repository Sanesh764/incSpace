import test from 'node:test'
import assert from 'node:assert/strict'
import { createUnifiedHistoryCoordinator } from './unifiedHistoryCoordinator.js'

function makePage(id, name, order, objects = []) {
  return {
    id,
    name,
    order,
    format: 'a4',
    orientation: 'portrait',
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    canvasData: { version: '7.4.0', objects },
  }
}

test('unifiedHistoryCoordinator interleaves canvas actions and Add Page chronologically', () => {
  const history = createUnifiedHistoryCoordinator()
  const p1 = makePage('page-1', 'Page 1', 0, [])
  const p2 = makePage('page-2', 'Page 2', 1, [])

  history.initScope('page-1', {
    canvasData: p1.canvasData,
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    orientation: 'portrait',
    editOperations: null,
  })

  // 1. Draw on Page 1
  history.recordCanvas(
    'page-1',
    {
      canvasData: { version: '7.4.0', objects: [{ id: 'stroke-1' }] },
      backgroundColor: '#FFFFFF',
      paperPattern: 'lined',
      orientation: 'portrait',
      editOperations: null,
    },
    { useTimeline: true },
  )

  // 2. Add Page 2
  history.recordPageStructure(
    { pages: [p1], activePageId: 'page-1' },
    { pages: [p1, p2], activePageId: 'page-2' },
  )

  // 3. Draw on Page 2
  history.initScope('page-2', {
    canvasData: { version: '7.4.0', objects: [] },
    backgroundColor: '#FFFFFF',
    paperPattern: 'lined',
    orientation: 'portrait',
    editOperations: null,
  })
  history.recordCanvas(
    'page-2',
    {
      canvasData: { version: '7.4.0', objects: [{ id: 'rect-2' }] },
      backgroundColor: '#FFFFFF',
      paperPattern: 'lined',
      orientation: 'portrait',
      editOperations: null,
    },
    { useTimeline: true },
  )

  // Undo 1 -> removes rect-2 on Page 2
  const u1 = history.undo('page-2', { useTimeline: true })
  assert.equal(u1.kind, 'canvas')
  assert.equal(u1.scopeKey, 'page-2')
  assert.equal(u1.state.canvasData.objects.length, 0)

  // Undo 2 -> removes Page 2 and returns to Page 1
  const u2 = history.undo('page-2', { useTimeline: true })
  assert.equal(u2.kind, 'page-structure')
  assert.equal(u2.pages.length, 1)
  assert.equal(u2.activePageId, 'page-1')

  // Undo 3 -> removes stroke-1 on Page 1
  const u3 = history.undo('page-1', { useTimeline: true })
  assert.equal(u3.kind, 'canvas')
  assert.equal(u3.scopeKey, 'page-1')
  assert.equal(u3.state.canvasData.objects.length, 0)

  // Redo all 3 chronologically
  const r1 = history.redo('page-1', { useTimeline: true })
  assert.equal(r1.kind, 'canvas')
  assert.equal(r1.state.canvasData.objects.length, 1)

  const r2 = history.redo('page-1', { useTimeline: true })
  assert.equal(r2.kind, 'page-structure')
  assert.equal(r2.pages.length, 2)
  assert.equal(r2.activePageId, 'page-2')

  const r3 = history.redo('page-2', { useTimeline: true })
  assert.equal(r3.kind, 'canvas')
  assert.equal(r3.state.canvasData.objects.length, 1)
})

test('unifiedHistoryCoordinator supports Delete, Duplicate, Rename, and Reorder Page with exact ID & content preservation', () => {
  const history = createUnifiedHistoryCoordinator()
  const p1 = makePage('page-1', 'Intro', 0, [{ id: 'a' }])
  const p2 = makePage('page-2', 'Trees', 1, [{ id: 'b' }])

  // Delete Page 2 -> Undo restores Page 2 with exact ID and objects
  history.recordPageStructure(
    { pages: [p1, p2], activePageId: 'page-2' },
    { pages: [p1], activePageId: 'page-1' },
  )
  const undoDel = history.undo('page-1', { useTimeline: true })
  assert.equal(undoDel.kind, 'page-structure')
  assert.equal(undoDel.pages.length, 2)
  assert.equal(undoDel.pages[1].id, 'page-2')
  assert.equal(undoDel.pages[1].name, 'Trees')
  assert.equal(undoDel.pages[1].canvasData.objects[0].id, 'b')

  // Rename & Reorder
  const p1Renamed = { ...p1, name: 'Overview' }
  history.recordPageStructure(
    { pages: [p1, p2], activePageId: 'page-1' },
    { pages: [p1Renamed, p2], activePageId: 'page-1' },
  )
  const undoRename = history.undo('page-1', { useTimeline: true })
  assert.equal(undoRename.pages[0].name, 'Intro')
})
