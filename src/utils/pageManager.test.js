import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PAGE_FORMATS,
  addPageToList,
  computeFullScreenLogicalSize,
  createPage,
  deletePageFromList,
  duplicatePageInList,
  getPageFormat,
  movePageInList,
  renamePageInList,
  updatePageInList,
} from './pageManager.js'

test('createPage produces unique IDs and serializable defaults', () => {
  const p1 = createPage()
  const p2 = createPage({ name: 'Page 2', order: 1 })
  assert.notEqual(p1.id, p2.id)
  assert.equal(p1.orientation, 'portrait')
  assert.equal(p1.backgroundColor, '#151515')
  assert.equal(p1.paperPattern, 'lined')
  assert.equal(p1.canvasData, null)
})

test('addPageToList creates a blank page with incremented order', () => {
  const initial = [createPage({ id: 'p1', name: 'Page 1', order: 0 })]
  const { pages, newPage } = addPageToList(initial)
  assert.equal(pages.length, 2)
  assert.equal(newPage.name, 'Page 2')
  assert.equal(newPage.order, 1)
  assert.equal(newPage.canvasData, null)
})

test('deletePageFromList prevents deleting the last remaining page', () => {
  const single = [createPage({ id: 'p1' })]
  const res = deletePageFromList(single, 'p1')
  assert.equal(res.deleted, false)
  assert.equal(res.pages.length, 1)
  assert.equal(res.nextActiveId, 'p1')
})

test('deletePageFromList removes page, recalculates order, and picks next page', () => {
  const pages = [
    createPage({ id: 'p1', order: 0 }),
    createPage({ id: 'p2', order: 1 }),
    createPage({ id: 'p3', order: 2 }),
  ]
  const res = deletePageFromList(pages, 'p2')
  assert.equal(res.deleted, true)
  assert.deepEqual(
    res.pages.map((p) => [p.id, p.order]),
    [
      ['p1', 0],
      ['p3', 1],
    ],
  )
  assert.equal(res.nextActiveId, 'p3')
})

test('duplicatePageInList deep-clones canvasData and inserts after original', () => {
  const pages = [
    createPage({
      id: 'p1',
      name: 'Notes',
      order: 0,
      orientation: 'landscape',
      backgroundColor: '#fcf9f2',
      paperPattern: 'grid',
      canvasData: { version: '7.4.0', objects: [{ type: 'path', stroke: '#171717' }] },
    }),
  ]
  const { pages: next, newPage } = duplicatePageInList(pages, 'p1')
  assert.equal(next.length, 2)
  assert.equal(newPage.order, 1)
  assert.equal(newPage.name, 'Notes (Copy)')
  assert.equal(newPage.orientation, 'landscape')
  assert.equal(newPage.paperPattern, 'grid')

  // Mutating duplicate's canvasData must not affect original
  newPage.canvasData.objects[0].stroke = '#E53935'
  assert.equal(pages[0].canvasData.objects[0].stroke, '#171717')
})

test('renamePageInList ignores empty names and trims valid names', () => {
  const pages = [createPage({ id: 'p1', name: 'Page 1' })]
  assert.equal(renamePageInList(pages, 'p1', '   ')[0].name, 'Page 1')
  assert.equal(renamePageInList(pages, 'p1', '  Lecture 1  ')[0].name, 'Lecture 1')
})

test('movePageInList reorders pages up and down without losing data', () => {
  const pages = [
    createPage({ id: 'p1', order: 0 }),
    createPage({ id: 'p2', order: 1 }),
    createPage({ id: 'p3', order: 2 }),
  ]
  const movedUp = movePageInList(pages, 'p2', 'up')
  assert.deepEqual(
    movedUp.map((p) => [p.id, p.order]),
    [
      ['p2', 0],
      ['p1', 1],
      ['p3', 2],
    ],
  )
  const movedDown = movePageInList(movedUp, 'p2', 'down')
  assert.deepEqual(
    movedDown.map((p) => p.id),
    ['p1', 'p2', 'p3'],
  )
})

test('updatePageInList updates only the targeted page', () => {
  const pages = [
    createPage({ id: 'p1', paperPattern: 'lined' }),
    createPage({ id: 'p2', paperPattern: 'lined' }),
  ]
  const updated = updatePageInList(pages, 'p2', { paperPattern: 'dotted' })
  assert.equal(updated[0].paperPattern, 'lined')
  assert.equal(updated[1].paperPattern, 'dotted')
})

test('Full Screen page creation, legacy A4 fallback, and duplication preserve format and logical dimensions', () => {
  assert.equal(getPageFormat({ id: 'legacy-1' }), PAGE_FORMATS.A4)
  assert.equal(
    getPageFormat({ id: 'fs-1', format: PAGE_FORMATS.FULLSCREEN }),
    PAGE_FORMATS.FULLSCREEN,
  )

  const size = computeFullScreenLogicalSize(1000, 625)
  assert.deepEqual(size, { width: 1280, height: 800 })

  const p1 = createPage({ id: 'p1', name: 'Page 1' })
  const { pages, newPage } = addPageToList([p1], {
    format: PAGE_FORMATS.FULLSCREEN,
    logicalWidth: size.width,
    logicalHeight: size.height,
  })
  assert.equal(pages.length, 2)
  assert.equal(newPage.format, PAGE_FORMATS.FULLSCREEN)
  assert.equal(newPage.logicalWidth, 1280)
  assert.equal(newPage.logicalHeight, 800)

  const dup = duplicatePageInList(pages, newPage.id)
  assert.equal(dup.newPage.format, PAGE_FORMATS.FULLSCREEN)
  assert.equal(dup.newPage.logicalWidth, 1280)
  assert.equal(dup.newPage.logicalHeight, 800)
})
