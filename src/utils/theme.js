export const APP_THEMES = ['light', 'warm', 'dark']
export const DEFAULT_APP_THEME = 'warm'
export const THEME_STORAGE_KEY = 'inkspace-theme'

const VALID_THEME_SET = new Set(APP_THEMES)

/**
 * Returns true if the given theme ID is one of the supported application themes.
 */
export function isValidTheme(theme) {
  return typeof theme === 'string' && VALID_THEME_SET.has(theme)
}

/**
 * Reads the persisted application theme or returns the default ('warm').
 */
export function getInitialTheme(storage) {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
    const saved = store?.getItem(THEME_STORAGE_KEY)
    if (isValidTheme(saved)) {
      return saved
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_APP_THEME
}

/**
 * Applies the selected application theme to the document root and persists it.
 */
export function applyTheme(theme, doc, storage) {
  const safeTheme = isValidTheme(theme) ? theme : DEFAULT_APP_THEME
  const targetDoc =
    doc ?? (typeof document !== 'undefined' ? document : null)
  targetDoc?.documentElement?.setAttribute('data-theme', safeTheme)

  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null)
    store?.setItem(THEME_STORAGE_KEY, safeTheme)
  } catch {
    // Ignore storage access errors
  }

  return safeTheme
}
