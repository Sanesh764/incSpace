import assert from 'node:assert/strict'
import test from 'node:test'
import { createStickyNoteObject, createTextObject } from '../tools/annotationBuilder.js'
import { createInternalClipboard } from './clipboardManager.js'

function setupFabricDomShim() {
  globalThis.window = globalThis
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)

  const createMockElement = (tag = 'div') => {
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      classList: { add: () => {}, remove: () => {} },
      setAttribute: () => {},
      getAttribute: () => null,
      hasAttribute: () => false,
      removeAttribute: () => {},
      appendChild: (c) => {
        c.parentNode = el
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
    createElement: createMockElement,
    documentElement: { style: {}, clientLeft: 0, clientTop: 0 },
  }

  return createMockElement
}

function attachSelectionSupport(staticCanvas) {
  let active = null
  staticCanvas.setActiveObject = (obj) => {
    active = obj
  }
  staticCanvas.getActiveObject = () => active
  staticCanvas.discardActiveObject = () => {
    active = null
  }
  return staticCanvas
}

test('clipboardManager handles copy without selection, repeated independent pastes, and cross-page paste', async () => {
  const mkEl = setupFabricDomShim()
  const { StaticCanvas } = await import('fabric')

  const page1 = attachSelectionSupport(
    new StaticCanvas(mkEl('canvas'), { width: 640, height: 905 }),
  )
  const page2 = attachSelectionSupport(
    new StaticCanvas(mkEl('canvas'), { width: 640, height: 905 }),
  )

  const clipboard = createInternalClipboard()

  // Copy without selection
  assert.equal(clipboard.copyFromCanvas(page1), false)
  assert.equal(clipboard.hasContent(), false)

  // Add Textbox on Page 1 and copy it
  const text = createTextObject({ x: 50, y: 50 })
  text.set('text', 'Original Note')
  page1.add(text)
  page1.setActiveObject(text)

  assert.equal(clipboard.copyFromCanvas(page1), true)
  assert.equal(clipboard.hasContent(), true)

  // Paste 5 times onto Page 2 (cross-page!)
  let modifiedCount = 0
  for (let i = 0; i < 5; i++) {
    const pasted = await clipboard.pasteToCanvas(page2, {
      mode: 'notebook',
      onModified: () => {
        modifiedCount += 1
      },
    })
    assert.equal(pasted.length, 1)
    assert.equal(pasted[0].text, 'Original Note')
    assert.equal(pasted[0].inkspaceType, 'text')
    assert.equal(pasted[0].editable, true)
  }

  assert.equal(modifiedCount, 5)
  assert.equal(page2.getObjects().length, 5)

  // Mutate first pasted copy; original on Page 1 and other copies stay intact
  page2.getObjects()[0].set('text', 'Edited Copy 1')
  assert.equal(text.text, 'Original Note')
  assert.equal(page2.getObjects()[1].text, 'Original Note')

  await page1.dispose()
  await page2.dispose()
})

test('clipboardManager supports cut, duplicate without overwriting clipboard, and Erase2D ClippingGroup', async () => {
  const mkEl = setupFabricDomShim()
  const [{ StaticCanvas, Path }, { ClippingGroup }] = await Promise.all([
    import('fabric'),
    import('@erase2d/fabric'),
  ])

  const canvas = attachSelectionSupport(
    new StaticCanvas(mkEl('canvas'), { width: 640, height: 905 }),
  )
  const clipboard = createInternalClipboard()

  // Seed clipboard with a sticky note
  const sticky = createStickyNoteObject({ x: 20, y: 20 })
  sticky.set('text', 'Clipboard Sticky')
  canvas.add(sticky)
  canvas.setActiveObject(sticky)
  clipboard.copyFromCanvas(canvas)

  // Add partially erased stroke and duplicate it (should NOT overwrite clipboard!)
  const stroke = new Path('M 10 10 L 100 100', {
    stroke: '#171717',
    strokeWidth: 4,
    fill: '',
    erasable: true,
  })
  stroke.clipPath = new ClippingGroup(
    [new Path('M 40 40 L 60 60', { stroke: '#000', strokeWidth: 20 })],
    { inverted: true },
  )
  canvas.add(stroke)
  canvas.setActiveObject(stroke)

  let dupModified = 0
  const duped = await clipboard.duplicateOnCanvas(canvas, {
    mode: 'notebook',
    onModified: () => {
      dupModified += 1
    },
  })
  assert.equal(dupModified, 1)
  assert.equal(duped.length, 1)
  assert.equal(duped[0].erasable, true)
  assert.equal(duped[0].clipPath?.type, 'clipping')
  assert.equal(duped[0].clipPath?.inverted, true)
  // Clipboard still holds the sticky note
  assert.equal(clipboard.getEntry().objects[0].inkspaceType, 'sticky-note')

  // Cut the duplicated stroke
  let cutModified = 0
  canvas.setActiveObject(duped[0])
  const cutOk = clipboard.cutFromCanvas(canvas, () => {
    cutModified += 1
  })
  assert.equal(cutOk, true)
  assert.equal(cutModified, 1)
  assert.equal(canvas.getObjects().length, 2)
  assert.equal(clipboard.getEntry().objects[0].erasable, true)

  await canvas.dispose()
})
