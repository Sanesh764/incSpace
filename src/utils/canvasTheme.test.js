import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CANVAS_BG_PRESETS,
  DARK_CANVAS_PRESETS,
  LIGHT_CANVAS_PRESETS,
  getAdaptiveToolDefaults,
  getCanvasPatternColors,
  isDarkCanvasColor,
} from './canvasTheme.js'
import { isValidHex } from './color.js'

test('all canvas background presets are valid hex colors', () => {
  assert.equal(LIGHT_CANVAS_PRESETS.length, 6)
  assert.equal(DARK_CANVAS_PRESETS.length, 4)
  for (const preset of CANVAS_BG_PRESETS) {
    assert.equal(isValidHex(preset.value), true)
  }
})

test('isDarkCanvasColor distinguishes light and dark writing canvases', () => {
  for (const preset of LIGHT_CANVAS_PRESETS) {
    assert.equal(isDarkCanvasColor(preset.value), false, preset.name)
  }
  for (const preset of DARK_CANVAS_PRESETS) {
    assert.equal(isDarkCanvasColor(preset.value), true, preset.name)
  }
})

test('getCanvasPatternColors returns light patterns for dark canvases and dark patterns for light canvases', () => {
  const light = getCanvasPatternColors('#FFFFFF')
  assert.equal(light.isDark, false)
  assert.ok(light.lineColor.includes('100, 110, 125'))

  const dark = getCanvasPatternColors('#151515')
  assert.equal(dark.isDark, true)
  assert.ok(dark.lineColor.includes('255, 255, 255'))
})

test('getAdaptiveToolDefaults provides readable defaults on Midnight Black', () => {
  const darkDefaults = getAdaptiveToolDefaults('#151515')
  assert.equal(darkDefaults.penColor, '#FFFFFF')
  assert.equal(darkDefaults.pencilColor, '#D4D4D8')
  assert.equal(darkDefaults.textColor, '#FFFFFF')
  assert.equal(darkDefaults.shapeStrokeColor, '#FFFFFF')

  const lightDefaults = getAdaptiveToolDefaults('#FFFFFF')
  assert.equal(lightDefaults.penColor, '#171717')
  assert.equal(lightDefaults.pencilColor, '#52525B')
})
