const HEX_3_REGEX = /^#?([0-9a-fA-F]{3})$/
const HEX_6_REGEX = /^#?([0-9a-fA-F]{6})$/

/**
 * Normalizes a 3- or 6-digit hex color string to uppercase #RRGGBB, or null if invalid.
 */
export function normalizeHex(value) {
  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()
  const match6 = HEX_6_REGEX.exec(trimmed)
  if (match6) {
    return `#${match6[1].toUpperCase()}`
  }

  const match3 = HEX_3_REGEX.exec(trimmed)
  if (match3) {
    const [r, g, b] = match3[1]
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase()
  }

  return null
}

/**
 * Returns true if the input is a valid 3- or 6-digit hex color string.
 */
export function isValidHex(value) {
  return normalizeHex(value) !== null
}

/**
 * Converts a hex color string and 0-100 opacity percentage into an RGBA CSS string.
 */
export function hexToRgba(hex, opacityPercent = 100) {
  const normalized = normalizeHex(hex) ?? '#171717'
  const r = parseInt(normalized.slice(1, 3), 16)
  const g = parseInt(normalized.slice(3, 5), 16)
  const b = parseInt(normalized.slice(5, 7), 16)

  const clampedOpacity = Math.min(100, Math.max(0, Number(opacityPercent) || 0))
  const alpha = Math.round((clampedOpacity / 100) * 100) / 100

  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

const RGBA_REGEX =
  /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i

function toHexByte(n) {
  return Math.min(255, Math.max(0, Number(n) || 0))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase()
}

/**
 * Parses an rgb/rgba/hex color string into { hex, opacity } (opacity 0-100).
 */
export function parseColorToHexAndOpacity(value, fallbackHex = '#171717') {
  if (typeof value !== 'string' || value === 'transparent') {
    return { hex: fallbackHex, opacity: 100, isTransparent: value === 'transparent' }
  }

  const normalized = normalizeHex(value)
  if (normalized) {
    return { hex: normalized, opacity: 100, isTransparent: false }
  }

  const match = RGBA_REGEX.exec(value.trim())
  if (!match) {
    return { hex: fallbackHex, opacity: 100, isTransparent: false }
  }

  const hex = `#${toHexByte(match[1])}${toHexByte(match[2])}${toHexByte(match[3])}`
  const alpha = match[4] !== undefined ? Number(match[4]) : 1
  const opacity = Math.min(100, Math.max(0, Math.round(alpha * 100)))

  return { hex, opacity, isTransparent: alpha === 0 }
}
