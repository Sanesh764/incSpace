import assert from 'node:assert/strict'
import test from 'node:test'
import {
  hexToRgba,
  isValidHex,
  normalizeHex,
  parseColorToHexAndOpacity,
} from './color.js'

test('normalizeHex normalizes 3- and 6-digit hex strings', () => {
  assert.equal(normalizeHex('#171717'), '#171717')
  assert.equal(normalizeHex('abc'), '#AABBCC')
  assert.equal(normalizeHex(' #27864a '), '#27864A')
  assert.equal(normalizeHex('#ZZZZZZ'), null)
  assert.equal(normalizeHex('12345'), null)
  assert.equal(normalizeHex(null), null)
})

test('isValidHex validates hex color strings', () => {
  assert.equal(isValidHex('#E53935'), true)
  assert.equal(isValidHex('#fff'), true)
  assert.equal(isValidHex('00A896'), true)
  assert.equal(isValidHex('#12'), false)
  assert.equal(isValidHex('red'), false)
})

test('hexToRgba converts hex and opacity percentage to rgba string', () => {
  assert.equal(hexToRgba('#171717', 100), 'rgba(23, 23, 23, 1)')
  assert.equal(hexToRgba('#FACC15', 35), 'rgba(250, 204, 21, 0.35)')
  assert.equal(hexToRgba('#52525B', 75), 'rgba(82, 82, 91, 0.75)')
  assert.equal(hexToRgba('#fff', 50), 'rgba(255, 255, 255, 0.5)')
  assert.equal(hexToRgba('#000000', 150), 'rgba(0, 0, 0, 1)')
  assert.equal(hexToRgba('#000000', -10), 'rgba(0, 0, 0, 0)')
})

test('parseColorToHexAndOpacity parses rgba and transparent values', () => {
  assert.deepEqual(parseColorToHexAndOpacity('rgba(79, 99, 210, 0.25)'), {
    hex: '#4F63D2',
    opacity: 25,
    isTransparent: false,
  })
  assert.deepEqual(parseColorToHexAndOpacity('transparent'), {
    hex: '#171717',
    opacity: 100,
    isTransparent: true,
  })
})
