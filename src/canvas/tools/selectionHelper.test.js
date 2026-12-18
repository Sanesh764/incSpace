import assert from 'node:assert/strict'
import test from 'node:test'
import { createPastedTextObject } from '../clipboard/externalClipboardHelper.js'
import { createStickyNoteObject, createTextObject } from './annotationBuilder.js'
import {
  isEditableEventTarget,
  shouldBypassCanvasClipboard,
} from './selectionHelper.js'

function setupFabricDomShim() {
  globalThis.window = globalThis
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)

  const bodyChildren = []
  const createMockElement = (tag = 'div') => {
    const attrs = {}
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      value: '',
      selectionStart: 0,
      selectionEnd: 0,
      classList: { add: () => {}, remove: () => {} },
      setAttribute: (k, v) => {
        attrs[k] = v
        if (k === 'data-fabric') {
          el.dataset.fabric = v
        }
      },
      getAttribute: (k) => attrs[k] ?? null,
      hasAttribute: (k) => k in attrs,
      removeAttribute: (k) => {
        delete attrs[k]
      },
      focus: () => {},
      appendChild: (c) => {
        c.parentNode = el
        bodyChildren.push(c)
        return c
      },
      removeChild: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      getContext: () => ({
        canvas: el,
        save: () => {},
        restore: () => {},
        scale: () => {},
        translate: () => {},
        transform: () => {},
        setTransform: () => {},
        clearRect: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        arc: () => {},
        rect: () => {},
        clip: () => {},
        fill: () => {},
        stroke: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        drawImage: () => {},
        fillText: () => {},
        strokeText: () => {},
        measureText: (t) => ({ width: (t || '').length * 8 }),
      }),
    }
    return el
  }

  globalThis.document = {
    body: createMockElement('body'),
    createElement: createMockElement,
    documentElement: { style: {}, clientLeft: 0, clientTop: 0 },
  }

  return createMockElement
}

test('isEditableEventTarget detects form controls, contentEditable, and Fabric hiddenTextarea', () => {
  assert.equal(isEditableEventTarget({ tagName: 'INPUT' }), true)
  assert.equal(isEditableEventTarget({ tagName: 'TEXTAREA' }), true)
  assert.equal(isEditableEventTarget({ tagName: 'SELECT' }), true)
  assert.equal(isEditableEventTarget({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(
    isEditableEventTarget({ tagName: 'DIV', dataset: { fabric: 'textarea' } }),
    true,
  )
  assert.equal(isEditableEventTarget({ tagName: 'CANVAS' }), false)
  assert.equal(isEditableEventTarget(null), false)
})

test('shouldBypassCanvasClipboard bypasses canvas clipboard during Fabric text editing and allows object clipboard otherwise', () => {
  const editingCanvas = {
    getActiveObject: () => ({ isEditing: true }),
  }
  const selectCanvas = {
    getActiveObject: () => ({ isEditing: false }),
  }

  assert.equal(
    shouldBypassCanvasClipboard({ target: { tagName: 'CANVAS' } }, editingCanvas),
    true,
  )
  assert.equal(
    shouldBypassCanvasClipboard(
      { target: { tagName: 'TEXTAREA', dataset: { fabric: 'textarea' } } },
      selectCanvas,
    ),
    true,
  )
  assert.equal(
    shouldBypassCanvasClipboard({ target: { tagName: 'CANVAS' } }, selectCanvas),
    false,
  )
})

test('Fabric Textbox, Sticky Note, and Pasted Text support native word/range selection and selectAll in editing mode', () => {
  setupFabricDomShim()

  const textObj = createTextObject({ x: 10, y: 20 })
  textObj.set({ text: 'Hello Sanesh, welcome to InkSpace!' })

  const stickyObj = createStickyNoteObject({ x: 30, y: 40 })
  stickyObj.set({ text: 'Line 1\nLine 2' })

  const pastedObj = createPastedTextObject('const x = 42;', { left: 50, top: 60 })

  for (const obj of [textObj, stickyObj, pastedObj]) {
    obj.enterEditing()
    assert.equal(obj.isEditing, true)
    assert.equal(
      shouldBypassCanvasClipboard(
        { target: obj.hiddenTextarea },
        { getActiveObject: () => obj },
      ),
      true,
    )

    obj.selectionStart = 0
    obj.selectionEnd = 5
    obj._updateTextarea()
    assert.equal(obj.getSelectedText(), obj.text.slice(0, 5))
    assert.equal(obj.hiddenTextarea.selectionStart, 0)
    assert.equal(obj.hiddenTextarea.selectionEnd, 5)

    obj.selectAll()
    assert.equal(obj.getSelectedText(), obj.text)
    assert.equal(obj.hiddenTextarea.selectionEnd, obj.text.length)

    obj.exitEditing()
    assert.equal(obj.isEditing, false)
    assert.equal(
      shouldBypassCanvasClipboard(
        { target: { tagName: 'CANVAS' } },
        { getActiveObject: () => obj },
      ),
      false,
    )
  }
})
