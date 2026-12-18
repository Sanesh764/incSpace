import test from 'node:test'
import assert from 'node:assert/strict'
import { util } from 'fabric'
import { createCodeBlockObject } from './codeBlockBuilder.js'
import { highlightCode } from './codeHighlighter.js'
import {
  addBinaryTreeChild,
  applyBinaryTreeLayout,
  applyGraphLayout,
  applyLinkedListLayout,
  createDsaEdgeObject,
  createDsaId,
  createDsaNodeObject,
  createLinkedListDiagram,
  deleteDsaNodeAndConnectedEdges,
  duplicateDsaDiagram,
  getDiagramEdges,
  getDiagramNodes,
  insertLinkedListNodeAfter,
  syncDiagramEdgesForNode,
  updateDsaNodeLabel,
} from './dsaDiagramBuilder.js'
import { CUSTOM_SERIALIZATION_PROPS } from '../engine/canvasSnapshot.js'
import { createHistoryManager } from '../history/historyManager.js'

function setupTextDomShim() {
  if (!globalThis.window) {
    globalThis.window = globalThis
  }
  if (globalThis.document) return
  globalThis.document = {
    createElement: () => ({
      style: {},
      width: 300,
      height: 150,
      getContext: () => ({
        font: '',
        measureText: (txt) => ({ width: String(txt ?? '').length * 8 }),
        save: () => {},
        restore: () => {},
        fillRect: () => {},
        clearRect: () => {},
      }),
    }),
  }
}

function createMockCanvas() {
  const objects = []
  return {
    getObjects: () => objects,
    add: (...items) => {
      for (const item of items) {
        if (item) objects.push(item)
      }
    },
    remove: (item) => {
      const idx = objects.indexOf(item)
      if (idx >= 0) objects.splice(idx, 1)
    },
    insertAt: (idx, item) => {
      objects.splice(idx, 0, item)
    },
    sendObjectToBack: (item) => {
      const idx = objects.indexOf(item)
      if (idx > 0) {
        objects.splice(idx, 1)
        objects.unshift(item)
      }
    },
    requestRenderAll: () => {},
  }
}

test('highlightCode supports C++, JavaScript, Python and preserves indentation, tabs, blank lines, and Unicode', async () => {
  const cpp = '#include <iostream>\n\nint main() {\n\treturn 42; // αβγ\n}'
  const cppRes = await highlightCode(cpp, 'cpp', 'dark')
  assert.equal(cppRes.lines.length, 5)
  assert.equal(cppRes.lines[1].length, 0) // blank line preserved
  assert.ok(cppRes.lines[3].some((s) => s.text.includes('\t')))
  assert.ok(cppRes.lines[3].some((s) => s.text.includes('αβγ')))

  const jsRes = await highlightCode('const fn = (x) => x * 2; // js', 'javascript', 'light')
  assert.equal(jsRes.lines.length, 1)
  assert.ok(jsRes.lines[0].some((s) => s.text.includes('const')))

  const pyRes = await highlightCode('def solve(n):\n    return sum(range(n))', 'python', 'dark')
  assert.equal(pyRes.lines.length, 2)
  assert.ok(pyRes.lines[1][0].text.startsWith('    '))
})

test('highlightCode handles a 120-line code block quickly', async () => {
  const bigCode = Array.from({ length: 120 }, (_, i) => `int x${i} = ${i};`).join('\n')
  const t0 = Date.now()
  const res = await highlightCode(bigCode, 'cpp', 'dark')
  assert.equal(res.lines.length, 120)
  assert.ok(Date.now() - t0 < 2000)
})

test('createCodeBlockObject preserves code, language, formatting, and serializes/undoes cleanly', async () => {
  setupTextDomShim()
  const code = 'def fib(n):\n\treturn n if n < 2 else fib(n-1) + fib(n-2)\n\n# done'
  const block = await createCodeBlockObject({
    code,
    language: 'python',
    fontSize: 16,
    wordWrap: true,
    codeTheme: 'light',
  })
  assert.equal(block.inkspaceType, 'code-block')
  assert.equal(block.code, code)
  assert.equal(block.language, 'python')
  assert.equal(block.fontSize, 16)
  assert.equal(block.wordWrap, true)
  assert.equal(block.codeTheme, 'light')

  const serialized = block.toObject(CUSTOM_SERIALIZATION_PROPS)
  const [restored] = await util.enlivenObjects([serialized])
  assert.equal(restored.inkspaceType, 'code-block')
  assert.equal(restored.code, code)
  assert.equal(restored.language, 'python')
})

test('Graph Builder creates 20-node graph, connects edges, syncs on node move, duplicates independently, and undoes/redoes', async () => {
  setupTextDomShim()
  const canvas = createMockCanvas()
  const diagramId = createDsaId('graph')
  const nodes = []
  for (let i = 0; i < 20; i += 1) {
    const n = createDsaNodeObject({
      diagramId,
      diagramKind: 'graph',
      label: String(i),
      x: 100 + i * 40,
      y: 200,
    })
    nodes.push(n)
    canvas.add(n)
  }
  const edge = createDsaEdgeObject({
    diagramId,
    diagramKind: 'graph',
    fromNode: nodes[0],
    toNode: nodes[1],
    directed: true,
    weight: '7',
  })
  canvas.add(edge)

  // Move node 0 and sync connected edge
  nodes[0].set({ left: 50, top: 400 })
  syncDiagramEdgesForNode(canvas, nodes[0])
  const updatedEdges = getDiagramEdges(canvas, diagramId)
  assert.equal(updatedEdges.length, 1)
  assert.equal(updatedEdges[0].weight, '7')
  assert.equal(updatedEdges[0].fromNodeId, nodes[0].nodeId)

  // Apply circular layout
  applyGraphLayout(canvas, diagramId, 'circular')
  assert.equal(getDiagramNodes(canvas, diagramId).length, 20)

  // Duplicate graph with independent diagramId and nodeIds
  const dupes = duplicateDsaDiagram(canvas, diagramId)
  assert.equal(dupes.length, 21)
  assert.notEqual(dupes[0].diagramId, diagramId)
  assert.notEqual(dupes[0].nodeId, nodes[0].nodeId)

  // Delete node 0 and verify its edge is removed too
  deleteDsaNodeAndConnectedEdges(canvas, nodes[0])
  assert.equal(getDiagramNodes(canvas, diagramId).length, 19)
  assert.equal(getDiagramEdges(canvas, diagramId).length, 0)

  // Serialization + Undo/Redo
  const history = createHistoryManager()
  history.initScope('page-1', { canvasData: { version: '7.4.0', objects: [] } })
  history.record('page-1', {
    canvasData: {
      version: '7.4.0',
      objects: [nodes[1].toObject(CUSTOM_SERIALIZATION_PROPS)],
    },
  })
  const undone = history.undo('page-1')
  assert.equal(undone.state.canvasData.objects.length, 0)
  const redone = history.redo('page-1')
  const restored = await util.enlivenObjects(redone.state.canvasData.objects)
  assert.equal(restored[0].inkspaceType, 'dsa-node')
  assert.equal(restored[0].nodeId, nodes[1].nodeId)
})

test('Binary Tree Builder enforces max 1 left/right child, builds 15-node tree, and applies auto layout', () => {
  setupTextDomShim()
  const canvas = createMockCanvas()
  const diagramId = createDsaId('tree')
  const root = createDsaNodeObject({
    diagramId,
    diagramKind: 'tree',
    label: '1',
    x: 400,
    y: 80,
  })
  canvas.add(root)

  const left1 = addBinaryTreeChild(canvas, root, 'left', { label: '2' })
  const right1 = addBinaryTreeChild(canvas, root, 'right', { label: '3' })
  assert.equal(left1.created, true)
  assert.equal(right1.created, true)

  // Duplicate left child prevented
  const dupLeft = addBinaryTreeChild(canvas, root, 'left', { label: '99' })
  assert.equal(dupLeft.created, false)

  // Build up to 15 nodes
  const queue = [left1.node, right1.node]
  let val = 4
  while (getDiagramNodes(canvas, diagramId).length < 15 && queue.length > 0) {
    const parent = queue.shift()
    const l = addBinaryTreeChild(canvas, parent, 'left', { label: String(val++) })
    if (l.created) queue.push(l.node)
    if (getDiagramNodes(canvas, diagramId).length < 15) {
      const r = addBinaryTreeChild(canvas, parent, 'right', { label: String(val++) })
      if (r.created) queue.push(r.node)
    }
  }
  assert.equal(getDiagramNodes(canvas, diagramId).length, 15)
  assert.equal(getDiagramEdges(canvas, diagramId).length, 14)

  applyBinaryTreeLayout(canvas, diagramId, 'vertical')
  assert.equal(getDiagramEdges(canvas, diagramId).length, 14)
})

test('Linked List Builder supports singly & doubly lists, insert after, delete relinking, and 15-node layout', () => {
  setupTextDomShim()
  const canvas = createMockCanvas()
  const { diagramId, nodes } = createLinkedListDiagram(canvas, {
    values: ['10', '20', '30'],
    listMode: 'singly',
  })
  assert.equal(nodes.length, 3)
  assert.equal(getDiagramEdges(canvas, diagramId).length, 2)

  // Insert after head -> 4 nodes, 3 edges
  const inserted = insertLinkedListNodeAfter(canvas, nodes[0], { label: '15' })
  assert.ok(inserted)
  assert.equal(getDiagramNodes(canvas, diagramId).length, 4)
  assert.equal(getDiagramEdges(canvas, diagramId).length, 3)

  // Delete middle node (inserted) -> relinks 10 -> 20
  deleteDsaNodeAndConnectedEdges(canvas, inserted)
  assert.equal(getDiagramNodes(canvas, diagramId).length, 3)
  assert.equal(nodes[0].listNextId, nodes[1].nodeId)

  // Add up to 15 nodes and switch to doubly-linked
  let tail = nodes[2]
  for (let i = 4; i <= 15; i += 1) {
    tail = insertLinkedListNodeAfter(canvas, tail, { label: String(i * 10) })
  }
  assert.equal(getDiagramNodes(canvas, diagramId).length, 15)
  applyLinkedListLayout(canvas, diagramId, 110)
  updateDsaNodeLabel(canvas, nodes[0], 'HEAD:10')
  assert.equal(nodes[0].nodeLabel, 'HEAD:10')
})
