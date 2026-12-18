import { normalizeHex } from './color.js'

export const LIGHT_CANVAS_PRESETS = [
  { name: 'Classic White', value: '#FFFFFF' },
  { name: 'Warm Ivory', value: '#F5F0E6' },
  { name: 'Soft Cream', value: '#F3EADD' },
  { name: 'Soft Sage', value: '#E7EFE5' },
  { name: 'Blue Grey', value: '#E8EDF0' },
  { name: 'Light Beige', value: '#F1E7D6' },
]

export const DARK_CANVAS_PRESETS = [
  { name: 'Midnight Black', value: '#151515' },
  { name: 'Pure Black', value: '#000000' },
  { name: 'Dark Slate', value: '#252B35' },
  { name: 'Dark Sage', value: '#202D29' },
]

export const CANVAS_BG_PRESETS = [
  ...LIGHT_CANVAS_PRESETS,
  ...DARK_CANVAS_PRESETS,
]

export const PAPER_PATTERNS = [
  { id: 'plain', label: 'Plain' },
  { id: 'lined', label: 'Lined' },
  { id: 'grid', label: 'Grid' },
  { id: 'dotted', label: 'Dotted' },
]

function linearizeChannel(channel8Bit) {
  const c = channel8Bit / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/**
 * Computes WCAG relative luminance [0, 1] for a hex color.
 */
export function getRelativeLuminance(hex) {
  const normalized = normalizeHex(hex) ?? '#FFFFFF'
  const r = parseInt(normalized.slice(1, 3), 16)
  const g = parseInt(normalized.slice(3, 5), 16)
  const b = parseInt(normalized.slice(5, 7), 16)

  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  )
}

/**
 * Returns true if a canvas background hex color is dark and needs light ink/patterns.
 */
export function isDarkCanvasColor(hex) {
  return getRelativeLuminance(hex) < 0.35
}

/**
 * Returns subtle pattern and metadata label colors adapted to light or dark canvases.
 */
export function getCanvasPatternColors(bgColor) {
  if (isDarkCanvasColor(bgColor)) {
    return {
      isDark: true,
      lineColor: 'rgba(255, 255, 255, 0.13)',
      dotColor: 'rgba(255, 255, 255, 0.24)',
      labelColor: 'rgba(255, 255, 255, 0.48)',
    }
  }

  return {
    isDark: false,
    lineColor: 'rgba(100, 110, 125, 0.18)',
    dotColor: 'rgba(100, 110, 125, 0.28)',
    labelColor: 'rgba(100, 110, 125, 0.65)',
  }
}

/**
 * Returns default ink colors appropriate for light vs dark writing canvases.
 */
export function getAdaptiveToolDefaults(bgColor) {
  const dark = isDarkCanvasColor(bgColor)
  return {
    penColor: dark ? '#FFFFFF' : '#171717',
    pencilColor: dark ? '#D4D4D8' : '#52525B',
    textColor: dark ? '#FFFFFF' : '#171717',
    shapeStrokeColor: dark ? '#FFFFFF' : '#171717',
  }
}
