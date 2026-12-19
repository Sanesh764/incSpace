import { Circle, FabricText, Group, Line, Path, Polygon, Triangle } from 'fabric'

let connectorCounter = 0
export function createConnectorId() {
  connectorCounter += 1
  return `conn-${Date.now().toString(36)}-${connectorCounter}`
}

export function isSmartConnector(obj) {
  return obj?.inkspaceType === 'smart-connector'
}

export function getShapeBounds(obj) {
  if (!obj) return { left: 0, top: 0, width: 80, height: 40 }
  if (typeof obj.getBoundingRect === 'function') {
    return obj.getBoundingRect()
  }
  const w = (obj.width ?? 80) * (obj.scaleX ?? 1)
  const h = (obj.height ?? 40) * (obj.scaleY ?? 1)
  return { left: obj.left ?? 0, top: obj.top ?? 0, width: w, height: h }
}

/**
 * Computes top, bottom, left, and right anchor points for any Fabric shape.
 */
export function getShapeConnectionPoints(obj) {
  const b = getShapeBounds(obj)
  return {
    top: { x: b.left + b.width / 2, y: b.top },
    bottom: { x: b.left + b.width / 2, y: b.top + b.height },
    left: { x: b.left, y: b.top + b.height / 2 },
    right: { x: b.left + b.width, y: b.top + b.height / 2 },
  }
}

function resolveAnchorPair(fromShape, toShape, fromAnchor = 'auto', toAnchor = 'auto') {
  const fromPts = getShapeConnectionPoints(fromShape)
  const toPts = getShapeConnectionPoints(toShape)

  if (fromAnchor !== 'auto' && toAnchor !== 'auto' && fromPts[fromAnchor] && toPts[toAnchor]) {
    return {
      start: fromPts[fromAnchor],
      end: toPts[toAnchor],
      resolvedFrom: fromAnchor,
      resolvedTo: toAnchor,
    }
  }

  let best = null
  const keys = ['top', 'right', 'bottom', 'left']
  for (const fk of fromAnchor === 'auto' ? keys : [fromAnchor]) {
    for (const tk of toAnchor === 'auto' ? keys : [toAnchor]) {
      const p1 = fromPts[fk]
      const p2 = toPts[tk]
      if (!p1 || !p2) continue
      const d = Math.hypot(p2.x - p1.x, p2.y - p1.y)
      if (!best || d < best.dist) {
        best = { dist: d, start: p1, end: p2, resolvedFrom: fk, resolvedTo: tk }
      }
    }
  }
  return best ?? {
    start: fromPts.right,
    end: toPts.left,
    resolvedFrom: 'right',
    resolvedTo: 'left',
  }
}

function buildEndpointMarker(kind, tip, angleDeg, strokeColor, strokeWidth) {
  const size = Math.max(10, strokeWidth * 4.2)
  if (!kind || kind === 'none') return null

  if (kind === 'arrow') {
    return new Triangle({
      left: tip.x,
      top: tip.y,
      width: size,
      height: size,
      fill: strokeColor,
      originX: 'center',
      originY: 'center',
      angle: angleDeg + 90,
      selectable: false,
      evented: false,
    })
  }

  if (kind === 'hollow-triangle') {
    return new Triangle({
      left: tip.x,
      top: tip.y,
      width: size * 1.15,
      height: size * 1.15,
      fill: '#FFFFFF',
      stroke: strokeColor,
      strokeWidth: Math.max(1.5, strokeWidth),
      originX: 'center',
      originY: 'center',
      angle: angleDeg + 90,
      selectable: false,
      evented: false,
    })
  }

  if (kind === 'hollow-diamond' || kind === 'filled-diamond') {
    const r = size * 0.65
    return new Polygon(
      [
        { x: 0, y: -r },
        { x: r * 0.75, y: 0 },
        { x: 0, y: r },
        { x: -r * 0.75, y: 0 },
      ],
      {
        left: tip.x,
        top: tip.y,
        originX: 'center',
        originY: 'center',
        fill: kind === 'filled-diamond' ? strokeColor : '#FFFFFF',
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth),
        angle: angleDeg + 90,
        selectable: false,
        evented: false,
      },
    )
  }

  if (kind === 'crows-foot-one') {
    const rad = (angleDeg * Math.PI) / 180
    const nx = -Math.sin(rad) * (size * 0.55)
    const ny = Math.cos(rad) * (size * 0.55)
    const backX = tip.x - Math.cos(rad) * 6
    const backY = tip.y - Math.sin(rad) * 6
    return new Line([backX - nx, backY - ny, backX + nx, backY + ny], {
      stroke: strokeColor,
      strokeWidth: Math.max(1.5, strokeWidth),
      selectable: false,
      evented: false,
    })
  }

  if (kind === 'crows-foot-many') {
    const rad = (angleDeg * Math.PI) / 180
    const nx = -Math.sin(rad) * (size * 0.6)
    const ny = Math.cos(rad) * (size * 0.6)
    const bx = tip.x - Math.cos(rad) * (size * 0.85)
    const by = tip.y - Math.sin(rad) * (size * 0.85)
    return new Path(
      `M ${bx} ${by} L ${tip.x - nx} ${tip.y - ny} M ${bx} ${by} L ${tip.x + nx} ${tip.y + ny} M ${bx} ${by} L ${tip.x} ${tip.y}`,
      {
        stroke: strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth),
        fill: null,
        selectable: false,
        evented: false,
      },
    )
  }

  return new Circle({
    left: tip.x,
    top: tip.y,
    radius: 3,
    fill: strokeColor,
    originX: 'center',
    originY: 'center',
    selectable: false,
    evented: false,
  })
}

/**
 * Creates a smart connector attaching two shapes (or standalone endpoints).
 */
export function createSmartConnectorObject({
  connectorId = createConnectorId(),
  fromShape = null,
  toShape = null,
  fromPoint = null,
  toPoint = null,
  fromAnchor = 'auto',
  toAnchor = 'auto',
  connectorStyle = 'straight', // 'straight' | 'elbow' | 'curved'
  arrowStart = 'none',
  arrowEnd = 'arrow',
  dashed = false,
  label = '',
  strokeColor = '#94A3B8',
  strokeWidth = 2,
} = {}) {
  const resolved =
    fromShape && toShape
      ? resolveAnchorPair(fromShape, toShape, fromAnchor, toAnchor)
      : {
          start: fromPoint ?? { x: 100, y: 100 },
          end: toPoint ?? { x: 260, y: 100 },
          resolvedFrom: fromAnchor,
          resolvedTo: toAnchor,
        }

  const { start, end } = resolved
  const items = []
  const dashArray = dashed ? [6, 5] : null

  let startAngle = (Math.atan2(start.y - end.y, start.x - end.x) * 180) / Math.PI
  let endAngle = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI
  let labelPos = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 - 12 }

  if (connectorStyle === 'elbow') {
    const midX = (start.x + end.x) / 2
    const pathData = `M ${start.x} ${start.y} L ${midX} ${start.y} L ${midX} ${end.y} L ${end.x} ${end.y}`
    items.push(
      new Path(pathData, {
        stroke: strokeColor,
        strokeWidth,
        fill: null,
        strokeDashArray: dashArray,
        selectable: false,
        evented: false,
      }),
    )
    endAngle = end.x >= midX ? 0 : 180
    startAngle = start.x >= midX ? 0 : 180
    labelPos = { x: midX, y: (start.y + end.y) / 2 - 12 }
  } else if (connectorStyle === 'curved') {
    const cx = (start.x + end.x) / 2
    const cy = Math.min(start.y, end.y) - Math.max(30, Math.abs(end.x - start.x) * 0.22)
    const pathData = `M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`
    items.push(
      new Path(pathData, {
        stroke: strokeColor,
        strokeWidth,
        fill: null,
        strokeDashArray: dashArray,
        selectable: false,
        evented: false,
      }),
    )
    endAngle = (Math.atan2(end.y - cy, end.x - cx) * 180) / Math.PI
    startAngle = (Math.atan2(start.y - cy, start.x - cx) * 180) / Math.PI
    labelPos = { x: cx, y: (start.y + end.y) / 4 + cy / 2 - 10 }
  } else {
    items.push(
      new Line([start.x, start.y, end.x, end.y], {
        stroke: strokeColor,
        strokeWidth,
        strokeLineCap: 'round',
        strokeDashArray: dashArray,
        selectable: false,
        evented: false,
      }),
    )
  }

  const startMarker = buildEndpointMarker(arrowStart, start, startAngle, strokeColor, strokeWidth)
  if (startMarker) items.push(startMarker)
  const endMarker = buildEndpointMarker(arrowEnd, end, endAngle, strokeColor, strokeWidth)
  if (endMarker) items.push(endMarker)

  const trimmedLabel = String(label ?? '').trim()
  if (trimmedLabel) {
    items.push(
      new FabricText(trimmedLabel, {
        left: labelPos.x,
        top: labelPos.y,
        originX: 'center',
        originY: 'center',
        fontSize: 12,
        fontWeight: '600',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fill: '#E6EDF3',
        backgroundColor: '#1B2028',
        selectable: false,
        evented: false,
      }),
    )
  }

  const group = new Group(items, {
    selectable: true,
    evented: true,
    hasControls: Boolean(!fromShape && !toShape),
    lockMovementX: Boolean(fromShape && toShape),
    lockMovementY: Boolean(fromShape && toShape),
    erasable: false,
    inkspaceType: 'smart-connector',
    connectorId,
    fromShapeId: fromShape?.shapeId ?? null,
    toShapeId: toShape?.shapeId ?? null,
    fromAnchor,
    toAnchor,
    connectorStyle,
    arrowStart,
    arrowEnd,
    dashed: Boolean(dashed),
    connectorLabel: trimmedLabel,
    stroke: strokeColor,
    strokeWidth,
  })
  group.setCoords?.()
  return group
}

/**
 * Recalculates all smart connectors attached to `shapeObj` when moved, resized, or rotated.
 */
export function syncSmartConnectorsForShape(canvas, shapeObj) {
  if (!canvas || !shapeObj?.shapeId) return
  const shapesById = new Map()
  for (const obj of canvas.getObjects()) {
    if (obj?.shapeId) shapesById.set(obj.shapeId, obj)
  }

  const attached = canvas
    .getObjects()
    .filter(
      (o) =>
        isSmartConnector(o) &&
        (o.fromShapeId === shapeObj.shapeId || o.toShapeId === shapeObj.shapeId),
    )

  for (const conn of attached) {
    const fromShape = shapesById.get(conn.fromShapeId)
    const toShape = shapesById.get(conn.toShapeId)
    if (!fromShape || !toShape) continue
    const replacement = createSmartConnectorObject({
      connectorId: conn.connectorId,
      fromShape,
      toShape,
      fromAnchor: conn.fromAnchor ?? 'auto',
      toAnchor: conn.toAnchor ?? 'auto',
      connectorStyle: conn.connectorStyle ?? 'straight',
      arrowStart: conn.arrowStart ?? 'none',
      arrowEnd: conn.arrowEnd ?? 'arrow',
      dashed: Boolean(conn.dashed),
      label: conn.connectorLabel ?? '',
      strokeColor: conn.stroke ?? '#94A3B8',
      strokeWidth: conn.strokeWidth ?? 2,
    })
    canvas.remove(conn)
    canvas.add(replacement)
    canvas.sendObjectToBack?.(replacement)
  }
}

export function syncAllSmartConnectors(canvas) {
  if (!canvas) return
  const connectors = canvas.getObjects().filter(isSmartConnector)
  const shapesById = new Map()
  for (const obj of canvas.getObjects()) {
    if (obj?.shapeId) shapesById.set(obj.shapeId, obj)
  }

  for (const conn of connectors) {
    if (!conn.fromShapeId || !conn.toShapeId) continue
    const fromShape = shapesById.get(conn.fromShapeId)
    const toShape = shapesById.get(conn.toShapeId)
    if (!fromShape || !toShape) continue
    const replacement = createSmartConnectorObject({
      connectorId: conn.connectorId,
      fromShape,
      toShape,
      fromAnchor: conn.fromAnchor ?? 'auto',
      toAnchor: conn.toAnchor ?? 'auto',
      connectorStyle: conn.connectorStyle ?? 'straight',
      arrowStart: conn.arrowStart ?? 'none',
      arrowEnd: conn.arrowEnd ?? 'arrow',
      dashed: Boolean(conn.dashed),
      label: conn.connectorLabel ?? '',
      strokeColor: conn.stroke ?? '#94A3B8',
      strokeWidth: conn.strokeWidth ?? 2,
    })
    canvas.remove(conn)
    canvas.add(replacement)
    canvas.sendObjectToBack?.(replacement)
  }
}
