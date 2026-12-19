import { Circle, Ellipse, FabricText, Group, Line, Path, Polygon, Rect, Triangle } from 'fabric'
import { getShapeItemById } from './shapeLibraryCatalog.js'
import { createSmartConnectorObject } from './smartConnector.js'

let shapeIdCounter = 0
export function createShapeId() {
  shapeIdCounter += 1
  return `shape-${Date.now().toString(36)}-${shapeIdCounter}`
}

const CATEGORY_DEFAULT_PALETTE = {
  basic: { fill: '#FFFFFF', stroke: '#334155', text: '#0F172A' },
  flowchart: { fill: '#F8FAFC', stroke: '#1E293B', text: '#0F172A' },
  architecture: { fill: '#EEF2FF', stroke: '#4F46E5', text: '#1E1B4B' },
  dsa: { fill: '#ECFDF5', stroke: '#059669', text: '#064E3B' },
  database: { fill: '#F3E8FF', stroke: '#7C3AED', text: '#2E1065' },
  uml: { fill: '#F8FAFC', stroke: '#475569', text: '#0F172A' },
}

function regularPolygonPoints(sides, radius, offsetAngle = -Math.PI / 2) {
  const pts = []
  for (let i = 0; i < sides; i += 1) {
    const a = offsetAngle + (2 * Math.PI * i) / sides
    pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius })
  }
  return pts
}

function starPoints(outerR = 44, innerR = 20, points = 5) {
  const pts = []
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR
    const a = -Math.PI / 2 + (Math.PI * i) / points
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r })
  }
  return pts
}

function buildGeometryObjects(shapeDef, palette) {
  const id = shapeDef.id
  const w = 136
  const h = 68
  const base = {
    originX: 'center',
    originY: 'center',
    fill: palette.fill,
    stroke: palette.stroke,
    strokeWidth: 2,
    selectable: false,
    evented: false,
  }

  // UML Class (3-section editable component)
  if (shapeDef.kind === 'uml-class') {
    const cw = 180
    const ch = 128
    const className = shapeDef.defaultLabel || 'ClassName'
    const attrs = '- id: int\n- name: String'
    const methods = '+ getDetails()\n+ update()'
    return {
      objects: [
        new Rect({ ...base, left: 0, top: 0, width: cw, height: ch, rx: 4, ry: 4 }),
        new Line([-cw / 2, -24, cw / 2, -24], { ...base, fill: null }),
        new Line([-cw / 2, 24, cw / 2, 24], { ...base, fill: null }),
        new FabricText(className, {
          left: 0,
          top: -44,
          originX: 'center',
          originY: 'center',
          fontSize: 13,
          fontWeight: '700',
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          fill: palette.text,
          selectable: false,
          evented: false,
        }),
        new FabricText(attrs, {
          left: -cw / 2 + 10,
          top: -16,
          originX: 'left',
          originY: 'top',
          fontSize: 11,
          fontFamily: 'ui-monospace, monospace',
          fill: palette.text,
          selectable: false,
          evented: false,
        }),
        new FabricText(methods, {
          left: -cw / 2 + 10,
          top: 32,
          originX: 'left',
          originY: 'top',
          fontSize: 11,
          fontFamily: 'ui-monospace, monospace',
          fill: palette.text,
          selectable: false,
          evented: false,
        }),
      ],
      umlData: { umlClassName: className, umlAttributes: attrs, umlMethods: methods },
    }
  }

  // Cylinders (Database / Stored Data)
  if (id === 'flow-database' || id === 'arch-database' || id === 'er-cylinder') {
    return {
      objects: [
        new Path(`M -52 -24 L -52 24 A 52 14 0 0 0 52 24 L 52 -24 Z`, { ...base }),
        new Ellipse({ ...base, left: 0, top: -24, rx: 52, ry: 14 }),
      ],
      labelOffsetY: 6,
    }
  }

  // Diamonds (Decision / Relationship)
  if (id === 'basic-diamond' || id === 'flow-decision' || id === 'er-relationship' || id === 'er-identifying-rel') {
    const items = [
      new Polygon(
        [
          { x: 0, y: -42 },
          { x: 64, y: 0 },
          { x: 0, y: 42 },
          { x: -64, y: 0 },
        ],
        { ...base, left: 0, top: 0 },
      ),
    ]
    if (id === 'er-identifying-rel') {
      items.push(
        new Polygon(
          [
            { x: 0, y: -34 },
            { x: 52, y: 0 },
            { x: 0, y: 34 },
            { x: -52, y: 0 },
          ],
          { ...base, left: 0, top: 0, fill: 'transparent' },
        ),
      )
    }
    return { objects: items }
  }

  // Circles & Ovals (On-Page Connector, Tree/Graph Nodes, ER Attributes, Use Case)
  if (
    id === 'basic-circle' ||
    id === 'flow-on-page' ||
    id.startsWith('dsa-tree') ||
    id.startsWith('dsa-bst') ||
    id.startsWith('dsa-leaf') ||
    id.startsWith('dsa-min') ||
    id.startsWith('dsa-max') ||
    id.startsWith('dsa-trie') ||
    id === 'dsa-graph-vertex' ||
    id === 'dsa-circular-queue'
  ) {
    return { objects: [new Circle({ ...base, left: 0, top: 0, radius: 34 })] }
  }

  if (
    id === 'basic-ellipse' ||
    id === 'uml-usecase' ||
    id.startsWith('er-attribute') ||
    id === 'er-pk' ||
    id === 'er-fk' ||
    id === 'er-composite' ||
    id === 'er-multivalued' ||
    id === 'er-derived'
  ) {
    const items = [
      new Ellipse({
        ...base,
        left: 0,
        top: 0,
        rx: 66,
        ry: 30,
        strokeDashArray: id === 'er-derived' ? [6, 4] : null,
      }),
    ]
    if (id === 'er-multivalued') {
      items.push(new Ellipse({ ...base, left: 0, top: 0, rx: 58, ry: 23, fill: 'transparent' }))
    }
    return { objects: items }
  }

  // Cloud / Internet
  if (id === 'arch-cloud' || id === 'arch-internet') {
    return {
      objects: [
        new Path(
          'M -42 20 C -62 20 -66 -4 -46 -10 C -42 -32 -10 -36 4 -20 C 20 -34 50 -24 48 -4 C 66 0 62 20 42 20 Z',
          { ...base, left: 0, top: 0 },
        ),
      ],
    }
  }

  // Actor (stick figure)
  if (id === 'arch-user' || id === 'uml-actor') {
    return {
      objects: [
        new Circle({ ...base, left: 0, top: -26, radius: 12 }),
        new Line([0, -14, 0, 14], { ...base, fill: null }),
        new Line([-18, -2, 18, -2], { ...base, fill: null }),
        new Line([0, 14, -14, 34], { ...base, fill: null }),
        new Line([0, 14, 14, 34], { ...base, fill: null }),
      ],
      labelOffsetY: 48,
    }
  }

  // Polygons
  if (id === 'basic-triangle' || id === 'flow-merge') {
    return { objects: [new Triangle({ ...base, left: 0, top: 0, width: 84, height: 74 })] }
  }
  if (id === 'flow-extract') {
    return { objects: [new Triangle({ ...base, left: 0, top: 0, width: 84, height: 74, angle: 180 })] }
  }
  if (id === 'basic-right-triangle') {
    return {
      objects: [new Polygon([{ x: -40, y: -35 }, { x: -40, y: 35 }, { x: 40, y: 35 }], { ...base })],
    }
  }
  if (id === 'basic-pentagon' || id === 'flow-off-page') {
    return { objects: [new Polygon(regularPolygonPoints(5, 42), { ...base })] }
  }
  if (id === 'basic-hexagon' || id === 'flow-preparation') {
    return { objects: [new Polygon(regularPolygonPoints(6, 46, 0), { ...base })] }
  }
  if (id === 'basic-octagon') {
    return { objects: [new Polygon(regularPolygonPoints(8, 44, Math.PI / 8), { ...base })] }
  }
  if (id === 'basic-star') {
    return { objects: [new Polygon(starPoints(44, 19, 5), { ...base })] }
  }
  if (id === 'basic-parallelogram' || id === 'flow-io') {
    return {
      objects: [
        new Polygon(
          [
            { x: -50, y: -30 },
            { x: 68, y: -30 },
            { x: 50, y: 30 },
            { x: -68, y: 30 },
          ],
          { ...base },
        ),
      ],
    }
  }
  if (id === 'basic-trapezoid' || id === 'flow-manual-input') {
    return {
      objects: [
        new Polygon(
          [
            { x: -48, y: -28 },
            { x: 48, y: -28 },
            { x: 68, y: 28 },
            { x: -68, y: 28 },
          ],
          { ...base },
        ),
      ],
    }
  }

  // Document (wavy bottom)
  if (id === 'flow-document' || id === 'flow-multi-doc') {
    return {
      objects: [
        new Path('M -64 -32 L 64 -32 L 64 22 Q 32 36 0 22 Q -32 8 -64 24 Z', { ...base }),
      ],
    }
  }

  // Speech bubble / Callout
  if (id === 'basic-speech-bubble' || id === 'basic-callout') {
    return {
      objects: [
        new Path('M -64 -30 L 64 -30 L 64 18 L 10 18 L -14 38 L -8 18 L -64 18 Z', { ...base }),
      ],
    }
  }

  // Terminator / Pill
  if (id === 'flow-terminator' || id === 'flow-delay') {
    return {
      objects: [new Rect({ ...base, left: 0, top: 0, width: w, height: 54, rx: 27, ry: 27 })],
    }
  }

  // Square / Matrix Grid / Matrix Cell
  if (id === 'basic-square' || id === 'dsa-array-cell' || id === 'dsa-matrix-cell') {
    return {
      objects: [new Rect({ ...base, left: 0, top: 0, width: 72, height: 72, rx: 6, ry: 6 })],
    }
  }
  if (id === 'dsa-matrix-grid') {
    const g = 96
    const step = 32
    return {
      objects: [
        new Rect({ ...base, left: 0, top: 0, width: g, height: g }),
        new Line([-g / 2 + step, -g / 2, -g / 2 + step, g / 2], { ...base, fill: null }),
        new Line([g / 2 - step, -g / 2, g / 2 - step, g / 2], { ...base, fill: null }),
        new Line([-g / 2, -g / 2 + step, g / 2, -g / 2 + step], { ...base, fill: null }),
        new Line([-g / 2, g / 2 - step, g / 2, g / 2 - step], { ...base, fill: null }),
      ],
      labelOffsetY: g / 2 + 16,
    }
  }

  // Weak Entity (double rectangle) or Subroutine (side bars)
  if (id === 'er-weak-entity') {
    return {
      objects: [
        new Rect({ ...base, left: 0, top: 0, width: w, height: h }),
        new Rect({ ...base, left: 0, top: 0, width: w - 10, height: h - 10, fill: 'transparent' }),
      ],
    }
  }
  if (id === 'flow-subroutine') {
    return {
      objects: [
        new Rect({ ...base, left: 0, top: 0, width: w, height: h }),
        new Line([-w / 2 + 14, -h / 2, -w / 2 + 14, h / 2], { ...base, fill: null }),
        new Line([w / 2 - 14, -h / 2, w / 2 - 14, h / 2], { ...base, fill: null }),
      ],
    }
  }

  // Default rounded/sharp box for Architecture, DSA Stack/Queue/Linked Node, Package, Component, etc.
  const isRounded = id !== 'basic-rect' && id !== 'er-entity'
  return {
    objects: [
      new Rect({
        ...base,
        left: 0,
        top: 0,
        width: w + 12,
        height: h,
        rx: isRounded ? 8 : 0,
        ry: isRounded ? 8 : 0,
      }),
    ],
  }
}

/**
 * Instantiates a Fabric.js object for any entry in SHAPE_LIBRARY_ITEMS.
 */
export function createLibraryShapeObject(
  shapeIdOrDef,
  { left = 200, top = 200, canvasBgColor = '#FFFFFF' } = {},
) {
  const shapeDef =
    typeof shapeIdOrDef === 'string'
      ? getShapeItemById(shapeIdOrDef)
      : shapeIdOrDef
  if (!shapeDef) return null

  if (shapeDef.kind === 'connector-preset') {
    return createSmartConnectorObject({
      fromPoint: { x: left - 80, y: top },
      toPoint: { x: left + 80, y: top },
      ...shapeDef.connectorPreset,
      strokeColor: canvasBgColor === '#FFFFFF' ? '#334155' : '#94A3B8',
    })
  }

  const palette =
    CATEGORY_DEFAULT_PALETTE[shapeDef.category] ?? CATEGORY_DEFAULT_PALETTE.basic
  const built = buildGeometryObjects(shapeDef, palette)

  if (shapeDef.kind === 'uml-class') {
    const group = new Group(built.objects, {
      left,
      top,
      originX: 'center',
      originY: 'center',
      selectable: true,
      evented: true,
      erasable: false,
      lockScalingFlip: true,
      inkspaceType: 'uml-class',
      shapeId: createShapeId(),
      shapeCategory: shapeDef.category,
      shapeKind: shapeDef.id,
      shapeLabel: built.umlData.umlClassName,
      ...built.umlData,
    })
    group.setCoords?.()
    return group
  }

  const labelStr = shapeDef.defaultLabel ?? ''
  const items = [...built.objects]
  if (labelStr) {
    items.push(
      new FabricText(labelStr, {
        left: 0,
        top: built.labelOffsetY ?? 0,
        originX: 'center',
        originY: 'center',
        fontSize: 13,
        fontWeight: '600',
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fill: palette.text,
        selectable: false,
        evented: false,
      }),
    )
  }

  const group = new Group(items, {
    left,
    top,
    originX: 'center',
    originY: 'center',
    selectable: true,
    evented: true,
    erasable: false,
    lockScalingFlip: true,
    inkspaceType: 'library-shape',
    shapeId: createShapeId(),
    shapeCategory: shapeDef.category,
    shapeKind: shapeDef.id,
    shapeLabel: labelStr,
  })
  group.setCoords?.()
  return group
}
