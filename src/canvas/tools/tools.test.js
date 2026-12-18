import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_ERASER_WIDTH,
  MAX_ERASER_WIDTH,
  MIN_ERASER_WIDTH,
  clampEraserWidth,
} from './eraserAdapter.js'
import {
  getSelectedObjectSummary,
  isEditableEventTarget,
} from './selectionHelper.js'

test('clampEraserWidth clamps values to [5, 80] and handles invalid input', () => {
  assert.equal(clampEraserWidth(2), MIN_ERASER_WIDTH)
  assert.equal(clampEraserWidth(120), MAX_ERASER_WIDTH)
  assert.equal(clampEraserWidth(25.4), 25)
  assert.equal(clampEraserWidth('not-a-number'), DEFAULT_ERASER_WIDTH)
})

test('getSelectedObjectSummary extracts serializable object metadata', () => {
  assert.equal(getSelectedObjectSummary(null), null)

  const summary = getSelectedObjectSummary({
    type: 'path',
    left: 12.6,
    top: 44.2,
    getScaledWidth: () => 100.4,
    getScaledHeight: () => 50.8,
    angle: 14.7,
    stroke: 'rgba(23, 23, 23, 1)',
    strokeWidth: 3,
  })

  assert.deepEqual(summary, {
    type: 'path',
    left: 13,
    top: 44,
    width: 100,
    height: 51,
    angle: 15,
    isTextLike: false,
    stroke: 'rgba(23, 23, 23, 1)',
    strokeColor: '#171717',
    strokeOpacity: 100,
    strokeWidth: 3,
    supportsFill: false,
    fillEnabled: false,
    fillColor: '#4F63D2',
    fillOpacity: 25,
  })

  const rectSummary = getSelectedObjectSummary({
    type: 'rect',
    left: 10,
    top: 20,
    width: 80,
    height: 40,
    angle: 0,
    stroke: 'rgba(229, 57, 53, 0.8)',
    strokeWidth: 2,
    fill: 'rgba(79, 99, 210, 0.25)',
  })

  assert.deepEqual(rectSummary, {
    type: 'rect',
    left: 10,
    top: 20,
    width: 80,
    height: 40,
    angle: 0,
    isTextLike: false,
    stroke: 'rgba(229, 57, 53, 0.8)',
    strokeColor: '#E53935',
    strokeOpacity: 80,
    strokeWidth: 2,
    supportsFill: true,
    fillEnabled: true,
    fillColor: '#4F63D2',
    fillOpacity: 25,
  })

  const stickySummary = getSelectedObjectSummary({
    inkspaceType: 'sticky-note',
    left: 30,
    top: 50,
    width: 220,
    height: 80,
    angle: 0,
    fill: '#171717',
    backgroundColor: '#FFF1B8',
    fontSize: 16,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    fontStyle: 'normal',
    underline: false,
    textAlign: 'center',
  })

  assert.equal(stickySummary.type, 'sticky-note')
  assert.equal(stickySummary.isTextLike, true)
  assert.equal(stickySummary.backgroundColor, '#FFF1B8')
  assert.equal(stickySummary.fontWeight, 'bold')
  assert.equal(stickySummary.textAlign, 'center')
})

test('isEditableEventTarget detects inputs, textareas, selects, and contentEditable', () => {
  assert.equal(isEditableEventTarget({ tagName: 'INPUT' }), true)
  assert.equal(isEditableEventTarget({ tagName: 'textarea' }), true)
  assert.equal(isEditableEventTarget({ tagName: 'SELECT' }), true)
  assert.equal(isEditableEventTarget({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(isEditableEventTarget({ tagName: 'CANVAS', isContentEditable: false }), false)
  assert.equal(isEditableEventTarget(null), false)
})
