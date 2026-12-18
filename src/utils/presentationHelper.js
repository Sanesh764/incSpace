export const LASER_IDLE_TIMEOUT_MS = 1200

export const PRESENTATION_BACKGROUNDS = [
  { id: 'default', label: 'Default', color: null },
  { id: 'blackboard', label: 'Blackboard', color: '#111715' },
  { id: 'deep-green', label: 'Deep Green', color: '#18251F' },
]

export const CLASSROOM_INK_SWATCHES = [
  { name: 'Soft White', value: '#F8FAFC' },
  { name: 'Warm Yellow', value: '#FACC15' },
  { name: 'Mint Green', value: '#71D6A3' },
  { name: 'Soft Blue', value: '#60A5FA' },
  { name: 'Coral Red', value: '#F87171' },
  { name: 'Ink Black', value: '#171717' },
]

/**
 * Resolves the background color for Presentation Mode without mutating user page backgrounds.
 */
export function getPresentationBackdropColor(backdropId) {
  const found = PRESENTATION_BACKGROUNDS.find((item) => item.id === backdropId)
  return found?.color ?? null
}

/**
 * Requests browser fullscreen when supported, falling back silently if blocked/unavailable.
 */
export async function enterBrowserFullscreen(doc = typeof document !== 'undefined' ? document : null) {
  const root = doc?.documentElement
  if (!root || typeof root.requestFullscreen !== 'function') {
    return false
  }
  try {
    await root.requestFullscreen()
    return true
  } catch {
    return false
  }
}

/**
 * Exits browser fullscreen safely if currently active.
 */
export async function exitBrowserFullscreen(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !doc.fullscreenElement || typeof doc.exitFullscreen !== 'function') {
    return false
  }
  try {
    await doc.exitFullscreen()
    return true
  } catch {
    return false
  }
}

/**
 * Returns true if the keyboard event is the Presentation Mode toggle shortcut (Ctrl+Shift+P / Cmd+Shift+P).
 */
export function isPresentationShortcut(event) {
  if (!event || !(event.ctrlKey || event.metaKey) || !event.shiftKey || event.altKey) {
    return false
  }
  return typeof event.key === 'string' && event.key.toLowerCase() === 'p'
}
