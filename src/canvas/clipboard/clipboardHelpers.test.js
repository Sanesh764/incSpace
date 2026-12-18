import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PASTE_OFFSET_PX,
  cloneClipboardData,
  computePastePosition,
  serializeSelectionForClipboard,
} from './clipboardHelpers.js'

test('serializeSelectionForClipboard returns null when nothing is selected', () => {
  assert.equal(serializeSelectionForClipboard(null), null)
})

test('serializeSelectionForClipboard preserves custom properties and clones independently', () => {
  const mockObj = {
    type: 'textbox',
    toObject: (props) => {
      assert.ok(props.includes('inkspaceType'))
      assert.ok(props.includes('erasable'))
      assert.ok(props.includes('editable'))
      return {
        type: 'textbox',
        left: 40,
        top: 60,
        text: 'Original',
        inkspaceType: 'sticky-note',
        erasable: false,
        editable: true,
      }
    },
  }

  const entry = serializeSelectionForClipboard(mockObj)
  assert.equal(entry.objects.length, 1)
  assert.equal(entry.objects[0].inkspaceType, 'sticky-note')
  assert.equal(entry.objects[0].editable, true)

  const copy1 = cloneClipboardData(entry)
  copy1.objects[0].text = 'Mutated'
  assert.equal(entry.objects[0].text, 'Original')
})

test('computePastePosition offsets repeated pastes and clamps in Notebook Mode', () => {
  const p1 = computePastePosition(
    { left: 100, top: 100, width: 50, height: 50 },
    1,
    { mode: 'notebook', canvasWidth: 640, canvasHeight: 905 },
  )
  assert.deepEqual(p1, {
    left: 100 + PASTE_OFFSET_PX,
    top: 100 + PASTE_OFFSET_PX,
  })

  const p3 = computePastePosition(
    { left: 100, top: 100, width: 50, height: 50 },
    3,
    { mode: 'notebook', canvasWidth: 640, canvasHeight: 905 },
  )
  assert.deepEqual(p3, {
    left: 100 + PASTE_OFFSET_PX * 3,
    top: 100 + PASTE_OFFSET_PX * 3,
  })

  // Clamped near right/bottom edge of A4 page
  const clamped = computePastePosition(
    { left: 620, top: 880, width: 50, height: 50 },
    1,
    { mode: 'notebook', canvasWidth: 640, canvasHeight: 905 },
  )
  assert.equal(clamped.left, 590)
  assert.equal(clamped.top, 855)
})

test('computePastePosition scales offset by zoom and allows negative coords in Infinite Canvas Mode', () => {
  const p = computePastePosition(
    { left: -500, top: -300, width: 100, height: 100 },
    1,
    { mode: 'canvas', zoom: 2 },
  )
  assert.deepEqual(p, {
    left: -500 + PASTE_OFFSET_PX / 2,
    top: -300 + PASTE_OFFSET_PX / 2,
  })
})
