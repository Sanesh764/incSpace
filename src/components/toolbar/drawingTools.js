import {
  ArrowUpRight,
  Circle,
  Code2,
  Eraser,
  GitBranch,
  GitFork,
  Hand,
  Highlighter,
  Image,
  Lasso,
  LayoutTemplate,
  List,
  Minus,
  MousePointer2,
  Network,
  PenTool,
  Pencil,
  Shapes,
  Square,
  StickyNote,
  Triangle,
  Type,
} from 'lucide-react'

export const ANNOTATION_SUB_TOOLS = [
  { id: 'sticky', label: 'Sticky Note', icon: StickyNote },
  { id: 'block', label: 'Colored Block', icon: LayoutTemplate },
  { id: 'code-block', label: 'Code Block', icon: Code2 },
]

export const BASIC_SHAPE_SUB_TOOLS = [
  { id: 'rectangle', label: 'Rectangle', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'triangle', label: 'Triangle', icon: Triangle },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
]

export const DSA_SUB_TOOLS = [
  { id: 'dsa-graph', label: 'Graph Builder', icon: GitFork },
  { id: 'dsa-tree', label: 'Binary Tree Builder', icon: GitBranch },
  { id: 'dsa-list', label: 'Linked List Builder', icon: List },
]

export const TOOL_RAIL_SECTIONS = {
  navigation: [
    { id: 'select', label: 'Select', icon: MousePointer2, enabled: true },
    { id: 'lasso', label: 'Lasso Select', icon: Lasso, enabled: true },
    {
      id: 'pan',
      label: 'Pan (or Space + Drag)',
      icon: Hand,
      enabled: true,
      disabledReason: 'Pan is available in Infinite Canvas mode',
    },
  ],
  drawing: [
    { id: 'pen', label: 'Pen', icon: PenTool, enabled: true },
    { id: 'pencil', label: 'Pencil', icon: Pencil, enabled: true },
    { id: 'highlighter', label: 'Highlighter', icon: Highlighter, enabled: true },
    { id: 'eraser', label: 'Eraser', icon: Eraser, enabled: true },
  ],
  annotation: [
    { id: 'text', label: 'Text', icon: Type, enabled: true },
    {
      id: 'annotation-menu',
      label: 'Notes & Code Blocks',
      icon: StickyNote,
      enabled: true,
      submenu: ANNOTATION_SUB_TOOLS,
    },
  ],
  diagrams: [
    {
      id: 'basic-shapes-menu',
      label: 'Basic Shapes',
      icon: Square,
      enabled: true,
      submenu: BASIC_SHAPE_SUB_TOOLS,
    },
    {
      id: 'shapes-library',
      label: 'Shape Library',
      icon: Shapes,
      enabled: true,
    },
    {
      id: 'dsa-diagrams',
      label: 'DSA Diagrams',
      icon: Network,
      enabled: true,
      submenu: DSA_SUB_TOOLS,
    },
  ],
  media: [
    { id: 'image', label: 'Insert Image', icon: Image, enabled: true },
  ],
}

/**
 * Flat list preserved for backward compatibility with existing consumers/tests.
 */
export const DRAWING_TOOLS = [
  { id: 'select', label: 'Select', icon: MousePointer2, group: 'navigate', enabled: true },
  { id: 'lasso', label: 'Lasso Select', icon: Lasso, group: 'navigate', enabled: true },
  { id: 'pan', label: 'Pan', icon: Hand, group: 'navigate', enabled: true },
  { id: 'pen', label: 'Pen', icon: PenTool, group: 'draw', enabled: true },
  { id: 'pencil', label: 'Pencil', icon: Pencil, group: 'draw', enabled: true },
  { id: 'highlighter', label: 'Highlighter', icon: Highlighter, group: 'draw', enabled: true },
  { id: 'eraser', label: 'Eraser', icon: Eraser, group: 'draw', enabled: true },
  { id: 'text', label: 'Text', icon: Type, group: 'insert', enabled: true },
  { id: 'sticky', label: 'Sticky Note', icon: StickyNote, group: 'insert', enabled: true },
  { id: 'block', label: 'Colored Block', icon: LayoutTemplate, group: 'insert', enabled: true },
  { id: 'code-block', label: 'Code Block', icon: Code2, group: 'insert', enabled: true },
  { id: 'dsa-diagrams', label: 'DSA Diagrams', icon: Network, group: 'insert', enabled: true },
  { id: 'shapes-library', label: 'Shape Library', icon: Shapes, group: 'shapes', enabled: true },
  { id: 'rectangle', label: 'Rectangle', icon: Square, group: 'shapes', enabled: true },
  { id: 'circle', label: 'Circle', icon: Circle, group: 'shapes', enabled: true },
  { id: 'triangle', label: 'Triangle', icon: Triangle, group: 'shapes', enabled: true },
  { id: 'line', label: 'Line', icon: Minus, group: 'shapes', enabled: true },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight, group: 'shapes', enabled: true },
  { id: 'image', label: 'Insert Image', icon: Image, group: 'insert', enabled: true },
]
