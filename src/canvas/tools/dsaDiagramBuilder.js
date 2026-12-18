import { FabricText, Group, Line, Rect, Circle, Triangle } from 'fabric'

export const DEFAULT_DSA_STYLE = {
  nodeFill: '#1E2430',
  nodeStroke: '#71D6A3',
  nodeStrokeWidth: 2,
  textColor: '#F5F5F5',
  textSize: 15,
  nodeSize: 48,
  edgeColor: '#94A3B8',
  edgeThickness: 2,
  directed: true,
  showWeight: true,
  listMode: 'singly',
}

let idCounter = 0
export function createDsaId(prefix = 'dsa') {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`
}

export function isDsaNode(obj) {
  return obj?.inkspaceType === 'dsa-node'
}

export function isDsaEdge(obj) {
  return obj?.inkspaceType === 'dsa-edge'
}

export function getDiagramNodes(canvas, diagramId) {
  if (!canvas || !diagramId) return []
  return canvas
    .getObjects()
    .filter((o) => isDsaNode(o) && o.diagramId === diagramId)
}

export function getDiagramEdges(canvas, diagramId) {
  if (!canvas || !diagramId) return []
  return canvas
    .getObjects()
    .filter((o) => isDsaEdge(o) && o.diagramId === diagramId)
}

/**
 * Computes the center point of a DSA node in scene coordinates.
 */
export function getNodeCenter(node) {
  if (!node) return { x: 0, y: 0 }
  if (typeof node.getCenterPoint === 'function') {
    const pt = node.getCenterPoint()
    return { x: pt.x, y: pt.y }
  }
  return { x: Number(node.left) || 0, y: Number(node.top) || 0 }
}

function computeBoundaryPoint(fromPt, toPt, nodeObj) {
  const dx = toPt.x - fromPt.x
  const dy = toPt.y - fromPt.y
  const dist = Math.hypot(dx, dy)
  if (dist < 1e-4) {
    return { x: fromPt.x, y: fromPt.y }
  }
  const ux = dx / dist
  const uy = dy / dist
  const halfW =
    ((typeof nodeObj?.getScaledWidth === 'function'
      ? nodeObj.getScaledWidth()
      : nodeObj?.nodeSize) || 48) / 2
  const halfH =
    ((typeof nodeObj?.getScaledHeight === 'function'
      ? nodeObj.getScaledHeight()
      : nodeObj?.nodeSize) || 48) / 2

  if (nodeObj?.diagramKind === 'linked-list') {
    const tx = Math.abs(ux) > 1e-4 ? halfW / Math.abs(ux) : Infinity
    const ty = Math.abs(uy) > 1e-4 ? halfH / Math.abs(uy) : Infinity
    const t = Math.min(tx, ty) + 2
    return { x: fromPt.x + ux * t, y: fromPt.y + uy * t }
  }

  const r = Math.max(halfW, halfH) + 2
  return { x: fromPt.x + ux * r, y: fromPt.y + uy * r }
}

/**
 * Creates a Fabric Group representing a Graph, Binary Tree, or Linked List node.
 */
export function createDsaNodeObject({
  diagramId,
  diagramKind = 'graph',
  nodeId = createDsaId('node'),
  label = '1',
  x = 200,
  y = 200,
  style = {},
  treeParentId = null,
  treeSide = null,
  listNextId = null,
  listPrevId = null,
  listMode = 'singly',
} = {}) {
  const s = { ...DEFAULT_DSA_STYLE, ...style }
  const size = Math.max(32, Math.min(96, Number(s.nodeSize) || 48))
  const isList = diagramKind === 'linked-list'
  const width = isList ? Math.max(64, size * 1.45) : size
  const height = isList ? Math.max(40, size * 0.85) : size

  const shape = isList
    ? new Rect({
        left: 0,
        top: 0,
        width,
        height,
        rx: 8,
        ry: 8,
        originX: 'center',
        originY: 'center',
        fill: s.nodeFill,
        stroke: s.nodeStroke,
        strokeWidth: s.nodeStrokeWidth,
        selectable: false,
        evented: false,
      })
    : new Circle({
        left: 0,
        top: 0,
        radius: size / 2,
        originX: 'center',
        originY: 'center',
        fill: s.nodeFill,
        stroke: s.nodeStroke,
        strokeWidth: s.nodeStrokeWidth,
        selectable: false,
        evented: false,
      })

  const textObj = new FabricText(String(label), {
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    fontSize: s.textSize,
    fontWeight: '600',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fill: s.textColor,
    selectable: false,
    evented: false,
  })

  const group = new Group([shape, textObj], {
    left: x,
    top: y,
    originX: 'center',
    originY: 'center',
    selectable: true,
    evented: true,
    hasControls: false,
    erasable: false,
    inkspaceType: 'dsa-node',
    diagramId,
    diagramKind,
    nodeId,
    nodeLabel: String(label),
    nodeFill: s.nodeFill,
    nodeStroke: s.nodeStroke,
    nodeStrokeWidth: s.nodeStrokeWidth,
    textColor: s.textColor,
    textSize: s.textSize,
    nodeSize: size,
    treeParentId,
    treeSide,
    listNextId,
    listPrevId,
    listMode,
  })

  group.setCoords?.()
  return group
}

/**
 * Creates a Fabric Group representing a connected edge (line + optional arrowhead + optional weight)
 * between two DSA nodes.
 */
export function createDsaEdgeObject({
  diagramId,
  diagramKind = 'graph',
  edgeId = createDsaId('edge'),
  fromNode,
  toNode,
  directed = true,
  weight = '',
  showWeight = true,
  edgeRole = 'edge',
  style = {},
} = {}) {
  const s = { ...DEFAULT_DSA_STYLE, ...style }
  const c1 = getNodeCenter(fromNode)
  const c2 = getNodeCenter(toNode)
  const start = computeBoundaryPoint(c1, c2, fromNode)
  const end = computeBoundaryPoint(c2, c1, toNode)

  const dx = end.x - start.x
  const dy = end.y - start.y
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI
  const headSize = Math.max(9, s.edgeThickness * 3.8)

  const lineEnd = directed
    ? {
        x: end.x - Math.cos((angleDeg * Math.PI) / 180) * (headSize * 0.65),
        y: end.y - Math.sin((angleDeg * Math.PI) / 180) * (headSize * 0.65),
      }
    : end

  const items = [
    new Line([start.x, start.y, lineEnd.x, lineEnd.y], {
      stroke: s.edgeColor,
      strokeWidth: s.edgeThickness,
      strokeLineCap: 'round',
      selectable: false,
      evented: false,
    }),
  ]

  if (directed) {
    items.push(
      new Triangle({
        left: end.x,
        top: end.y,
        width: headSize,
        height: headSize,
        fill: s.edgeColor,
        originX: 'center',
        originY: 'center',
        angle: angleDeg + 90,
        selectable: false,
        evented: false,
      }),
    )
  }

  const weightStr = String(weight ?? '').trim()
  if (showWeight && weightStr.length > 0) {
    const mx = (start.x + end.x) / 2
    const my = (start.y + end.y) / 2 - 12
    items.push(
      new FabricText(weightStr, {
        left: mx,
        top: my,
        originX: 'center',
        originY: 'center',
        fontSize: 12,
        fontWeight: '600',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fill: '#FACC15',
        backgroundColor: '#15181F',
        selectable: false,
        evented: false,
      }),
    )
  }

  const group = new Group(items, {
    selectable: true,
    evented: true,
    hasControls: false,
    lockMovementX: true,
    lockMovementY: true,
    erasable: false,
    inkspaceType: 'dsa-edge',
    diagramId,
    diagramKind,
    edgeId,
    fromNodeId: fromNode.nodeId,
    toNodeId: toNode.nodeId,
    directed: Boolean(directed),
    weight: weightStr,
    showWeight: Boolean(showWeight),
    edgeRole,
    edgeColor: s.edgeColor,
    edgeThickness: s.edgeThickness,
  })

  group.setCoords?.()
  return group
}

/**
 * Rebuilds all connected edges for a moved or updated DSA node without creating extra history steps.
 */
export function syncDiagramEdgesForNode(canvas, node) {
  if (!canvas || !isDsaNode(node)) {
    return
  }
  const nodesById = new Map(
    getDiagramNodes(canvas, node.diagramId).map((n) => [n.nodeId, n]),
  )
  const edges = getDiagramEdges(canvas, node.diagramId).filter(
    (e) => e.fromNodeId === node.nodeId || e.toNodeId === node.nodeId,
  )

  for (const edge of edges) {
    const fromNode = nodesById.get(edge.fromNodeId)
    const toNode = nodesById.get(edge.toNodeId)
    if (!fromNode || !toNode) continue
    const replacement = createDsaEdgeObject({
      diagramId: edge.diagramId,
      diagramKind: edge.diagramKind,
      edgeId: edge.edgeId,
      fromNode,
      toNode,
      directed: edge.directed,
      weight: edge.weight,
      showWeight: edge.showWeight,
      edgeRole: edge.edgeRole,
      style: {
        edgeColor: edge.edgeColor,
        edgeThickness: edge.edgeThickness,
      },
    })
    const idx = canvas.getObjects().indexOf(edge)
    canvas.remove(edge)
    if (idx >= 0 && typeof canvas.insertAt === 'function') {
      canvas.insertAt(idx, replacement)
    } else {
      canvas.add(replacement)
    }
    if (typeof canvas.sendObjectToBack === 'function') {
      canvas.sendObjectToBack(replacement)
    }
  }
}

export function syncAllDiagramEdges(canvas, diagramId) {
  const nodes = getDiagramNodes(canvas, diagramId)
  const seenEdges = new Set()
  const nodesById = new Map(nodes.map((n) => [n.nodeId, n]))
  const edges = getDiagramEdges(canvas, diagramId)

  for (const edge of edges) {
    if (seenEdges.has(edge.edgeId)) continue
    seenEdges.add(edge.edgeId)
    const fromNode = nodesById.get(edge.fromNodeId)
    const toNode = nodesById.get(edge.toNodeId)
    if (!fromNode || !toNode) continue
    const replacement = createDsaEdgeObject({
      diagramId: edge.diagramId,
      diagramKind: edge.diagramKind,
      edgeId: edge.edgeId,
      fromNode,
      toNode,
      directed: edge.directed,
      weight: edge.weight,
      showWeight: edge.showWeight,
      edgeRole: edge.edgeRole,
      style: {
        edgeColor: edge.edgeColor,
        edgeThickness: edge.edgeThickness,
      },
    })
    canvas.remove(edge)
    canvas.add(replacement)
    if (typeof canvas.sendObjectToBack === 'function') {
      canvas.sendObjectToBack(replacement)
    }
  }
}

/**
 * Adds a Binary Tree child ('left' or 'right') to parentNode, enforcing max 1 left & 1 right child.
 */
export function addBinaryTreeChild(
  canvas,
  parentNode,
  side,
  { label = null, style = {} } = {},
) {
  if (!canvas || !isDsaNode(parentNode) || parentNode.diagramKind !== 'tree') {
    return { created: false, reason: 'Select a Binary Tree node first.' }
  }
  const existing = getDiagramNodes(canvas, parentNode.diagramId).find(
    (n) => n.treeParentId === parentNode.nodeId && n.treeSide === side,
  )
  if (existing) {
    return {
      created: false,
      reason: `This node already has a ${side} child.`,
    }
  }

  const center = getNodeCenter(parentNode)
  const dx = side === 'left' ? -80 : 80
  const dy = 90
  const count = getDiagramNodes(canvas, parentNode.diagramId).length
  const child = createDsaNodeObject({
    diagramId: parentNode.diagramId,
    diagramKind: 'tree',
    label: label ?? String(count + 1),
    x: center.x + dx,
    y: center.y + dy,
    style: {
      nodeFill: parentNode.nodeFill,
      nodeStroke: parentNode.nodeStroke,
      nodeStrokeWidth: parentNode.nodeStrokeWidth,
      textColor: parentNode.textColor,
      textSize: parentNode.textSize,
      nodeSize: parentNode.nodeSize,
      ...style,
    },
    treeParentId: parentNode.nodeId,
    treeSide: side,
  })
  const edge = createDsaEdgeObject({
    diagramId: parentNode.diagramId,
    diagramKind: 'tree',
    fromNode: parentNode,
    toNode: child,
    directed: true,
    edgeRole: side,
    style,
  })
  canvas.add(edge, child)
  if (typeof canvas.sendObjectToBack === 'function') {
    canvas.sendObjectToBack(edge)
  }
  return { created: true, node: child, edge }
}

/**
 * Applies clean non-overlapping Binary Tree auto-layout (vertical or horizontal).
 */
export function applyBinaryTreeLayout(
  canvas,
  diagramId,
  direction = 'vertical',
  { nodeSpacing = 76, levelSpacing = 96 } = {},
) {
  const nodes = getDiagramNodes(canvas, diagramId)
  if (nodes.length === 0) return

  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  const childrenMap = new Map()
  let root = nodes.find((n) => !n.treeParentId || !byId.has(n.treeParentId)) ?? nodes[0]

  for (const n of nodes) {
    if (n.treeParentId && byId.has(n.treeParentId)) {
      const entry = childrenMap.get(n.treeParentId) ?? { left: null, right: null }
      if (n.treeSide === 'left') entry.left = n
      else entry.right = n
      childrenMap.set(n.treeParentId, entry)
    }
  }

  const rootCenter = getNodeCenter(root)
  let orderIndex = 0
  const coords = new Map()

  function assignInorder(node, depth) {
    if (!node) return
    const kids = childrenMap.get(node.nodeId)
    assignInorder(kids?.left, depth + 1)
    coords.set(node.nodeId, { idx: orderIndex, depth })
    orderIndex += 1
    assignInorder(kids?.right, depth + 1)
  }

  assignInorder(root, 0)
  const rootCoord = coords.get(root.nodeId) ?? { idx: 0, depth: 0 }

  for (const n of nodes) {
    const c = coords.get(n.nodeId) ?? { idx: 0, depth: 0 }
    const offsetPrimary = (c.idx - rootCoord.idx) * nodeSpacing
    const offsetDepth = c.depth * levelSpacing
    const nextX =
      direction === 'horizontal'
        ? rootCenter.x + offsetDepth
        : rootCenter.x + offsetPrimary
    const nextY =
      direction === 'horizontal'
        ? rootCenter.y + offsetPrimary
        : rootCenter.y + offsetDepth
    n.set({ left: nextX, top: nextY })
    n.setCoords?.()
  }

  syncAllDiagramEdges(canvas, diagramId)
}

/**
 * Applies Graph layout ('horizontal', 'vertical', or 'circular') around the diagram centroid.
 */
export function applyGraphLayout(canvas, diagramId, layoutType = 'circular') {
  const nodes = getDiagramNodes(canvas, diagramId)
  if (nodes.length === 0) return

  const centers = nodes.map(getNodeCenter)
  const avgX = centers.reduce((s, p) => s + p.x, 0) / nodes.length
  const avgY = centers.reduce((s, p) => s + p.y, 0) / nodes.length

  if (layoutType === 'horizontal') {
    const step = 110
    const startX = avgX - ((nodes.length - 1) * step) / 2
    nodes.forEach((n, idx) => {
      n.set({ left: startX + idx * step, top: avgY })
      n.setCoords?.()
    })
  } else if (layoutType === 'vertical') {
    const step = 96
    const startY = avgY - ((nodes.length - 1) * step) / 2
    nodes.forEach((n, idx) => {
      n.set({ left: avgX, top: startY + idx * step })
      n.setCoords?.()
    })
  } else {
    const radius = Math.max(90, nodes.length * 24)
    nodes.forEach((n, idx) => {
      const angle = (2 * Math.PI * idx) / nodes.length - Math.PI / 2
      n.set({
        left: avgX + Math.cos(angle) * radius,
        top: avgY + Math.sin(angle) * radius,
      })
      n.setCoords?.()
    })
  }

  syncAllDiagramEdges(canvas, diagramId)
}

/**
 * Creates a Linked List (singly or doubly) with nodes and directional connectors.
 */
export function createLinkedListDiagram(
  canvas,
  {
    values = ['10', '20', '30'],
    x = 180,
    y = 220,
    listMode = 'singly',
    spacing = 120,
    style = {},
  } = {},
) {
  const diagramId = createDsaId('list')
  const createdNodes = []

  for (let i = 0; i < values.length; i += 1) {
    const node = createDsaNodeObject({
      diagramId,
      diagramKind: 'linked-list',
      label: values[i],
      x: x + i * spacing,
      y,
      listMode,
      style,
    })
    createdNodes.push(node)
  }

  for (let i = 0; i < createdNodes.length; i += 1) {
    createdNodes[i].listPrevId = i > 0 ? createdNodes[i - 1].nodeId : null
    createdNodes[i].listNextId =
      i < createdNodes.length - 1 ? createdNodes[i + 1].nodeId : null
  }

  const createdEdges = []
  for (let i = 0; i < createdNodes.length - 1; i += 1) {
    const edge = createDsaEdgeObject({
      diagramId,
      diagramKind: 'linked-list',
      fromNode: createdNodes[i],
      toNode: createdNodes[i + 1],
      directed: true,
      edgeRole: 'next',
      style,
    })
    createdEdges.push(edge)
    if (listMode === 'doubly') {
      const backEdge = createDsaEdgeObject({
        diagramId,
        diagramKind: 'linked-list',
        fromNode: createdNodes[i + 1],
        toNode: createdNodes[i],
        directed: true,
        edgeRole: 'prev',
        style,
      })
      createdEdges.push(backEdge)
    }
  }

  canvas.add(...createdEdges, ...createdNodes)
  return { diagramId, nodes: createdNodes, edges: createdEdges }
}

/**
 * Inserts a new Linked List node immediately after `afterNode` and updates connectors.
 */
export function insertLinkedListNodeAfter(
  canvas,
  afterNode,
  { label = '99', style = {} } = {},
) {
  if (!canvas || !isDsaNode(afterNode) || afterNode.diagramKind !== 'linked-list') {
    return null
  }
  const nodes = getDiagramNodes(canvas, afterNode.diagramId)
  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  const oldNext = afterNode.listNextId ? byId.get(afterNode.listNextId) : null

  const center = getNodeCenter(afterNode)
  const newNode = createDsaNodeObject({
    diagramId: afterNode.diagramId,
    diagramKind: 'linked-list',
    label,
    x: center.x + 120,
    y: center.y,
    listMode: afterNode.listMode ?? 'singly',
    listPrevId: afterNode.nodeId,
    listNextId: oldNext ? oldNext.nodeId : null,
    style: {
      nodeFill: afterNode.nodeFill,
      nodeStroke: afterNode.nodeStroke,
      nodeStrokeWidth: afterNode.nodeStrokeWidth,
      textColor: afterNode.textColor,
      textSize: afterNode.textSize,
      nodeSize: afterNode.nodeSize,
      ...style,
    },
  })

  afterNode.listNextId = newNode.nodeId
  if (oldNext) {
    oldNext.listPrevId = newNode.nodeId
  }

  canvas.add(newNode)
  applyLinkedListLayout(canvas, afterNode.diagramId)
  return newNode
}

export function rebuildLinkedListConnectors(
  canvas,
  diagramId,
  listMode = 'singly',
) {
  const nodes = getDiagramNodes(canvas, diagramId)
  const existingEdges = getDiagramEdges(canvas, diagramId)
  for (const e of existingEdges) {
    canvas.remove(e)
  }

  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  for (const node of nodes) {
    node.listMode = listMode
    if (node.listNextId && byId.has(node.listNextId)) {
      const nextNode = byId.get(node.listNextId)
      const fwd = createDsaEdgeObject({
        diagramId,
        diagramKind: 'linked-list',
        fromNode: node,
        toNode: nextNode,
        directed: true,
        edgeRole: 'next',
      })
      canvas.add(fwd)
      if (typeof canvas.sendObjectToBack === 'function') {
        canvas.sendObjectToBack(fwd)
      }
      if (listMode === 'doubly') {
        const back = createDsaEdgeObject({
          diagramId,
          diagramKind: 'linked-list',
          fromNode: nextNode,
          toNode: node,
          directed: true,
          edgeRole: 'prev',
        })
        canvas.add(back)
        if (typeof canvas.sendObjectToBack === 'function') {
          canvas.sendObjectToBack(back)
        }
      }
    }
  }
}

export function applyLinkedListLayout(canvas, diagramId, spacing = 120) {
  const nodes = getDiagramNodes(canvas, diagramId)
  if (nodes.length === 0) return

  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  let head = nodes.find((n) => !n.listPrevId || !byId.has(n.listPrevId)) ?? nodes[0]
  const ordered = []
  const visited = new Set()
  while (head && !visited.has(head.nodeId)) {
    visited.add(head.nodeId)
    ordered.push(head)
    head = head.listNextId ? byId.get(head.listNextId) : null
  }
  for (const n of nodes) {
    if (!visited.has(n.nodeId)) {
      ordered.push(n)
    }
  }

  const origin = getNodeCenter(ordered[0])
  ordered.forEach((n, idx) => {
    n.set({ left: origin.x + idx * spacing, top: origin.y })
    n.setCoords?.()
  })
  rebuildLinkedListConnectors(canvas, diagramId, ordered[0]?.listMode ?? 'singly')
}

/**
 * Deletes a DSA node and all connected edges cleanly (relinking Linked List neighbors).
 */
export function deleteDsaNodeAndConnectedEdges(canvas, node) {
  if (!canvas || !isDsaNode(node)) return
  const edges = getDiagramEdges(canvas, node.diagramId).filter(
    (e) => e.fromNodeId === node.nodeId || e.toNodeId === node.nodeId,
  )
  for (const e of edges) {
    canvas.remove(e)
  }

  if (node.diagramKind === 'linked-list') {
    const nodes = getDiagramNodes(canvas, node.diagramId)
    const prevNode = nodes.find((n) => n.nodeId === node.listPrevId)
    const nextNode = nodes.find((n) => n.nodeId === node.listNextId)
    if (prevNode) prevNode.listNextId = nextNode ? nextNode.nodeId : null
    if (nextNode) nextNode.listPrevId = prevNode ? prevNode.nodeId : null
    canvas.remove(node)
    rebuildLinkedListConnectors(canvas, node.diagramId, node.listMode ?? 'singly')
    return
  }

  canvas.remove(node)
}

/**
 * Updates a DSA node's displayed text label in place.
 */
export function updateDsaNodeLabel(canvas, node, nextLabel) {
  if (!canvas || !isDsaNode(node)) return
  const labelStr = String(nextLabel ?? '').trim() || node.nodeLabel || '0'
  node.nodeLabel = labelStr
  const children = typeof node.getObjects === 'function' ? node.getObjects() : []
  const textChild = children.find((c) => c.type === 'text' || c.text !== undefined)
  if (textChild) {
    textChild.set('text', labelStr)
  }
  node.setCoords?.()
  canvas.requestRenderAll?.()
}

/**
 * Duplicates an entire DSA diagram with fresh diagramId and remapped node/edge IDs.
 */
export function duplicateDsaDiagram(canvas, sourceDiagramId, { offsetX = 40, offsetY = 40 } = {}) {
  const sourceNodes = getDiagramNodes(canvas, sourceDiagramId)
  if (sourceNodes.length === 0) return []

  const newDiagramId = createDsaId(sourceNodes[0].diagramKind || 'dsa')
  const nodeIdMap = new Map()
  for (const n of sourceNodes) {
    nodeIdMap.set(n.nodeId, createDsaId('node'))
  }

  const newNodes = sourceNodes.map((n) => {
    const center = getNodeCenter(n)
    return createDsaNodeObject({
      diagramId: newDiagramId,
      diagramKind: n.diagramKind,
      nodeId: nodeIdMap.get(n.nodeId),
      label: n.nodeLabel,
      x: center.x + offsetX,
      y: center.y + offsetY,
      style: {
        nodeFill: n.nodeFill,
        nodeStroke: n.nodeStroke,
        nodeStrokeWidth: n.nodeStrokeWidth,
        textColor: n.textColor,
        textSize: n.textSize,
        nodeSize: n.nodeSize,
      },
      treeParentId: n.treeParentId ? nodeIdMap.get(n.treeParentId) ?? null : null,
      treeSide: n.treeSide ?? null,
      listNextId: n.listNextId ? nodeIdMap.get(n.listNextId) ?? null : null,
      listPrevId: n.listPrevId ? nodeIdMap.get(n.listPrevId) ?? null : null,
      listMode: n.listMode ?? 'singly',
    })
  })

  const newNodeById = new Map(newNodes.map((n) => [n.nodeId, n]))
  const sourceEdges = getDiagramEdges(canvas, sourceDiagramId)
  const newEdges = []
  for (const e of sourceEdges) {
    const fromNode = newNodeById.get(nodeIdMap.get(e.fromNodeId))
    const toNode = newNodeById.get(nodeIdMap.get(e.toNodeId))
    if (!fromNode || !toNode) continue
    newEdges.push(
      createDsaEdgeObject({
        diagramId: newDiagramId,
        diagramKind: e.diagramKind,
        fromNode,
        toNode,
        directed: e.directed,
        weight: e.weight,
        showWeight: e.showWeight,
        edgeRole: e.edgeRole,
        style: {
          edgeColor: e.edgeColor,
          edgeThickness: e.edgeThickness,
        },
      }),
    )
  }

  canvas.add(...newEdges, ...newNodes)
  return [...newNodes, ...newEdges]
}
