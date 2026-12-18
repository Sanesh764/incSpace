import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_APP_THEME,
  THEME_STORAGE_KEY,
  applyTheme,
  getInitialTheme,
  isValidTheme,
} from './theme.js'

test('isValidTheme validates light, warm, and dark themes', () => {
  assert.equal(isValidTheme('light'), true)
  assert.equal(isValidTheme('warm'), true)
  assert.equal(isValidTheme('dark'), true)
  assert.equal(isValidTheme('midnight'), false)
  assert.equal(isValidTheme(null), false)
})

test('getInitialTheme reads valid saved theme and falls back to warm', () => {
  const mockStorage = {
    data: { [THEME_STORAGE_KEY]: 'dark' },
    getItem(k) {
      return this.data[k] ?? null
    },
  }
  assert.equal(getInitialTheme(mockStorage), 'dark')

  mockStorage.data[THEME_STORAGE_KEY] = 'invalid'
  assert.equal(getInitialTheme(mockStorage), DEFAULT_APP_THEME)
})

test('applyTheme sets data-theme attribute and persists theme', () => {
  let attr = null
  const saved = {}
  const mockDoc = {
    documentElement: {
      setAttribute: (_name, value) => {
        attr = value
      },
    },
  }
  const mockStorage = {
    setItem: (k, v) => {
      saved[k] = v
    },
  }

  const applied = applyTheme('light', mockDoc, mockStorage)
  assert.equal(applied, 'light')
  assert.equal(attr, 'light')
  assert.equal(saved[THEME_STORAGE_KEY], 'light')
})
