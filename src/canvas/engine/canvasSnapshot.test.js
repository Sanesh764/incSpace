import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CUSTOM_SERIALIZATION_PROPS,
  restoreCanvasState,
  serializeCanvasState,
} from './canvasSnapshot.js'

test('CUSTOM_SERIALIZATION_PROPS preserves inkspaceType, erasable, and editable', () => {
  assert.ok(CUSTOM_SERIALIZATION_PROPS.includes('inkspaceType'))
  assert.ok(CUSTOM_SERIALIZATION_PROPS.includes('erasable'))
  assert.ok(CUSTOM_SERIALIZATION_PROPS.includes('editable'))
  assert.ok(CUSTOM_SERIALIZATION_PROPS.includes('code'))
  assert.ok(CUSTOM_SERIALIZATION_PROPS.includes('diagramId'))
})

test('serializeCanvasState exits active text editing and includes custom props', () => {
  let exited = false
  let discarded = false
  let capturedProps = null

  const mockCanvas = {
    getActiveObject: () => ({
      isEditing: true,
      exitEditing: () => {
        exited = true
      },
    }),
    discardActiveObject: () => {
      discarded = true
    },
    toObject: (props) => {
      capturedProps = props
      return { objects: [{ type: 'textbox', inkspaceType: 'sticky-note' }] }
    },
  }

  const snapshot = serializeCanvasState(mockCanvas)
  assert.equal(exited, true)
  assert.equal(discarded, false)
  assert.deepEqual(capturedProps, CUSTOM_SERIALIZATION_PROPS)
  assert.equal(snapshot.objects[0].inkspaceType, 'sticky-note')
})

test('restoreCanvasState clears empty pages and loads non-empty JSON', async () => {
  let cleared = false
  let loaded = null
  let afterRestored = 0

  const mockCanvas = {
    backgroundColor: '#fff',
    clear: () => {
      cleared = true
    },
    loadFromJSON: async (data) => {
      loaded = data
    },
    requestRenderAll: () => {},
  }

  await restoreCanvasState(mockCanvas, null, () => {
    afterRestored += 1
  })
  assert.equal(cleared, true)
  assert.equal(mockCanvas.backgroundColor, 'transparent')
  assert.equal(afterRestored, 1)

  const sampleData = { objects: [{ type: 'rect', inkspaceType: 'colored-block' }] }
  await restoreCanvasState(mockCanvas, sampleData, () => {
    afterRestored += 1
  })
  assert.deepEqual(loaded, sampleData)
  assert.equal(afterRestored, 2)
})
