import { Canvas, PencilBrush } from 'fabric'

export const DEFAULT_PEN_COLOR = '#171717'
export const DEFAULT_PEN_WIDTH = 3

/**
 * Initializes a Fabric.js Canvas instance configured for freehand pen drawing.
 */
export function createFabricCanvas(canvasElement, options = {}) {
  if (!canvasElement) {
    throw new Error('Cannot initialize Fabric canvas without a canvas element.')
  }

  const {
    width = 800,
    height = 600,
    isDrawingMode = false,
    penColor = DEFAULT_PEN_COLOR,
    penWidth = DEFAULT_PEN_WIDTH,
  } = options

  const canvas = new Canvas(canvasElement, {
    width,
    height,
    isDrawingMode,
    selection: false,
    renderOnAddRemove: true,
    backgroundColor: 'transparent',
  })

  const brush = new PencilBrush(canvas)
  brush.color = penColor
  brush.width = penWidth
  brush.strokeLineCap = 'round'
  brush.strokeLineJoin = 'round'

  canvas.freeDrawingBrush = brush
  canvas.freeDrawingCursor = 'crosshair'
  canvas.defaultCursor = isDrawingMode ? 'crosshair' : 'default'

  return canvas
}
