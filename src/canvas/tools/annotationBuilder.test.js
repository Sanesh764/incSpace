import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_BLOCK_SETTINGS,
  DEFAULT_STICKY_SETTINGS,
  DEFAULT_TEXT_SETTINGS,
  isBlockLargeEnough,
  isBlockTool,
  isEmptyTextObject,
  isTextPlacementTool,
} from './annotationBuilder.js'

test('annotation tool predicates identify text, sticky, and block tools', () => {
  assert.equal(isTextPlacementTool('text'), true)
  assert.equal(isTextPlacementTool('sticky'), true)
  assert.equal(isTextPlacementTool('block'), false)
  assert.equal(isBlockTool('block'), true)
  assert.equal(isBlockTool('rectangle'), false)
})

test('isBlockLargeEnough enforces minimum block dimensions', () => {
  assert.equal(
    isBlockLargeEnough({ x: 10, y: 10 }, { x: 14, y: 14 }),
    false,
  )
  assert.equal(
    isBlockLargeEnough({ x: 10, y: 10 }, { x: 50, y: 30 }),
    true,
  )
})

test('isEmptyTextObject detects empty text and sticky-note objects', () => {
  assert.equal(
    isEmptyTextObject({ inkspaceType: 'text', text: '   ' }),
    true,
  )
  assert.equal(
    isEmptyTextObject({ inkspaceType: 'sticky-note', text: '' }),
    true,
  )
  assert.equal(
    isEmptyTextObject({ inkspaceType: 'text', text: 'Hello' }),
    false,
  )
  assert.equal(
    isEmptyTextObject({ inkspaceType: 'colored-block', text: '' }),
    false,
  )
})

test('default annotation settings match Phase 8 specifications', () => {
  assert.equal(DEFAULT_TEXT_SETTINGS.textColor, '#171717')
  assert.equal(DEFAULT_TEXT_SETTINGS.fontSize, 20)
  assert.equal(DEFAULT_STICKY_SETTINGS.backgroundColor, '#FFF1B8')
  assert.equal(DEFAULT_BLOCK_SETTINGS.fillColor, '#DCEEFF')
  assert.equal(DEFAULT_BLOCK_SETTINGS.borderWidth, 0)
  assert.equal(DEFAULT_BLOCK_SETTINGS.fillOpacity, 100)
})
