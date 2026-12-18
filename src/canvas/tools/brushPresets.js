import { hexToRgba } from '../../utils/color.js'
import { PressurePenBrush } from './PressurePenBrush.js'
import { DEFAULT_STYLUS_SETTINGS } from './stylusHelper.js'
import {
  clampEraserWidth,
  createEraserBrush,
  createEraserCursor,
  markCanvasObjectsErasable,
} from './eraserAdapter.js'
import { isBlockTool, isTextPlacementTool } from './annotationBuilder.js'
import { isShapeTool } from './shapeBuilder.js'

export const DRAWING_TOOL_DEFAULTS = {
  pen: {
    label: 'Pen',
    color: '#171717',
    thickness: 3,
    opacity: 100,
  },
  pencil: {
    label: 'Pencil',
    color: '#52525B',
    thickness: 2,
    opacity: 75,
  },
  highlighter: {
    label: 'Highlighter',
    color: '#FACC15',
    thickness: 18,
    opacity: 35,
  },
}

export const PRESET_COLORS = [
  '#171717',
  '#FFFFFF',
  '#E53935',
  '#E87532',
  '#E5B72D',
  '#27864A',
  '#1688C9',
  '#2854B8',
  '#8055B5',
  '#D94C91',
  '#795548',
  '#718096',
  '#F06292',
  '#00A896',
  '#7C83FD',
  '#B8860B',
]

export const HIGHLIGHTER_PRESETS = [
  { name: 'Yellow', value: '#FACC15' },
  { name: 'Cyan', value: '#22D3EE' },
  { name: 'Green', value: '#4ADE80' },
  { name: 'Pink', value: '#F472B6' },
  { name: 'Blue', value: '#60A5FA' },
  { name: 'Purple', value: '#C084FC' },
]

export function isDrawingTool(toolId) {
  return Boolean(toolId && DRAWING_TOOL_DEFAULTS[toolId])
}

function setObjectsInteractive(canvas, interactive) {
  for (const obj of canvas.getObjects()) {
    obj.set({
      selectable: interactive,
      evented: interactive,
    })
  }
}

/**
 * Synchronizes a Fabric.js Canvas's active interaction mode, brush, and object
 * selectability with the current InkSpace tool settings.
 */
export function applyBrushSettings(canvas, toolState, brushRefs = {}) {
  if (!canvas) {
    return
  }

  const {
    activeTool,
    color,
    thickness,
    opacity,
    eraserWidth,
    stylusSettings = DEFAULT_STYLUS_SETTINGS,
  } = toolState ?? {}

  // Never carry a stale Fabric transform or drawing gesture across tool changes
  if (canvas._currentTransform) {
    if (typeof canvas.endCurrentTransform === 'function') {
      canvas.endCurrentTransform()
    } else {
      canvas._currentTransform = null
    }
  }
  if (canvas._isCurrentlyDrawing) {
    canvas._isCurrentlyDrawing = false
  }

  if (activeTool === 'select') {
    canvas.isDrawingMode = false
    canvas.selection = true
    canvas.defaultCursor = 'default'
    canvas.hoverCursor = 'move'
    setObjectsInteractive(canvas, true)
    canvas.requestRenderAll()
    return
  }

  if (activeTool === 'lasso') {
    canvas.discardActiveObject()
    canvas.isDrawingMode = false
    canvas.selection = false
    canvas.defaultCursor = 'crosshair'
    canvas.hoverCursor = 'crosshair'
    setObjectsInteractive(canvas, false)
    canvas.requestRenderAll()
    return
  }

  // Exit any active text editing before switching away from Select
  const activeObj = canvas.getActiveObject()
  if (activeObj?.isEditing && typeof activeObj.exitEditing === 'function') {
    activeObj.exitEditing()
  }

  // All non-select modes clear active selection and lock objects from dragging
  canvas.discardActiveObject()
  canvas.selection = false
  setObjectsInteractive(canvas, false)

  if (activeTool === 'eraser') {
    markCanvasObjectsErasable(canvas)

    const width = clampEraserWidth(eraserWidth)
    if (!brushRefs.eraserBrush) {
      brushRefs.eraserBrush = createEraserBrush(canvas, width)
    } else {
      brushRefs.eraserBrush.width = width
    }

    const cursor = createEraserCursor(width)
    canvas.freeDrawingBrush = brushRefs.eraserBrush
    canvas.isDrawingMode = true
    canvas.freeDrawingCursor = cursor
    canvas.defaultCursor = cursor
    canvas.requestRenderAll()
    return
  }

  if (activeTool === 'pan') {
    canvas.isDrawingMode = false
    canvas.defaultCursor = 'grab'
    canvas.hoverCursor = 'grab'
    canvas.requestRenderAll()
    return
  }

  if (isDrawingTool(activeTool)) {
    if (!brushRefs.pencilBrush || !(brushRefs.pencilBrush instanceof PressurePenBrush)) {
      brushRefs.pencilBrush = new PressurePenBrush(canvas, stylusSettings)
    }

    const brush = brushRefs.pencilBrush
    brush.setStylusSettings?.({
      ...stylusSettings,
      pressureEnabled:
        activeTool === 'highlighter' ? false : stylusSettings.pressureEnabled,
    })
    brush.color = hexToRgba(color, opacity)
    brush.width = Number(thickness) || 1
    brush.strokeLineCap = 'round'
    brush.strokeLineJoin = 'round'

    canvas.freeDrawingBrush = brush
    canvas.isDrawingMode = true
    canvas.freeDrawingCursor = 'crosshair'
    canvas.defaultCursor = 'crosshair'
    canvas.requestRenderAll()
    return
  }

  if (isShapeTool(activeTool) || isBlockTool(activeTool)) {
    canvas.isDrawingMode = false
    canvas.defaultCursor = 'crosshair'
    canvas.hoverCursor = 'crosshair'
    canvas.requestRenderAll()
    return
  }

  if (isTextPlacementTool(activeTool)) {
    canvas.isDrawingMode = false
    canvas.defaultCursor = activeTool === 'text' ? 'text' : 'crosshair'
    canvas.hoverCursor = activeTool === 'text' ? 'text' : 'crosshair'
    canvas.requestRenderAll()
    return
  }

  // View mode (no active tool)
  canvas.isDrawingMode = false
  canvas.defaultCursor = 'default'
  canvas.hoverCursor = 'default'
  canvas.requestRenderAll()
}
