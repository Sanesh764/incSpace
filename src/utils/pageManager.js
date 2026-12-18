let fallbackCounter = 0

export const BOARD_MODES = {
  NOTEBOOK: 'notebook',
  FULLSCREEN_NOTEBOOK: 'fullscreen-notebook',
  CANVAS: 'canvas',
  PDF: 'pdf',
}

export function isPagedNotebookMode(mode) {
  return (
    mode === BOARD_MODES.NOTEBOOK ||
    mode === BOARD_MODES.FULLSCREEN_NOTEBOOK
  )
}

export const PAGE_FORMATS = {
  A4: 'a4',
  FULLSCREEN: 'fullscreen',
}

export const DEFAULT_FULLSCREEN_LOGICAL_SIZE = {
  width: 1280,
  height: 720,
}

/**
 * Normalizes a page format, treating legacy pages without a format field as 'a4'.
 */
export function getPageFormat(page) {
  return page?.format === PAGE_FORMATS.FULLSCREEN
    ? PAGE_FORMATS.FULLSCREEN
    : PAGE_FORMATS.A4
}

/**
 * Computes normalized, aspect-ratio-preserving logical dimensions for a Full Screen page
 * based on the available drawing workspace dimensions at creation time.
 */
export function computeFullScreenLogicalSize(containerWidth, containerHeight) {
  const w = Number(containerWidth)
  const h = Number(containerHeight)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { ...DEFAULT_FULLSCREEN_LOGICAL_SIZE }
  }
  const logicalWidth = 1280
  const rawHeight = Math.round(logicalWidth * (h / w))
  const logicalHeight = Math.min(1600, Math.max(480, rawHeight))
  return { width: logicalWidth, height: logicalHeight }
}

/**
 * Generates a unique, serializable page identifier.
 */
export function createPageId() {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return `page-${globalThis.crypto.randomUUID()}`
  }
  fallbackCounter += 1
  return `page-${Date.now()}-${fallbackCounter}`
}

/**
 * Creates a plain serializable Notebook page object.
 */
export function createPage({
  id = createPageId(),
  name = 'Page 1',
  order = 0,
  format = PAGE_FORMATS.A4,
  orientation = 'portrait',
  logicalWidth = null,
  logicalHeight = null,
  backgroundColor = '#151515',
  paperPattern = 'lined',
  canvasData = null,
} = {}) {
  const normalizedFormat =
    format === PAGE_FORMATS.FULLSCREEN
      ? PAGE_FORMATS.FULLSCREEN
      : PAGE_FORMATS.A4

  const base = {
    id,
    name,
    order,
    format: normalizedFormat,
    orientation,
    backgroundColor,
    paperPattern,
    canvasData,
  }

  if (normalizedFormat === PAGE_FORMATS.FULLSCREEN) {
    const validW = Number(logicalWidth)
    const validH = Number(logicalHeight)
    base.logicalWidth =
      Number.isFinite(validW) && validW > 0
        ? Math.round(validW)
        : DEFAULT_FULLSCREEN_LOGICAL_SIZE.width
    base.logicalHeight =
      Number.isFinite(validH) && validH > 0
        ? Math.round(validH)
        : DEFAULT_FULLSCREEN_LOGICAL_SIZE.height
  }

  return base
}

/**
 * Normalizes page order indices (0..n-1).
 */
export function recalculatePageOrder(pages) {
  return pages.map((page, index) =>
    page.order === index ? page : { ...page, order: index },
  )
}

function cloneCanvasData(canvasData) {
  if (!canvasData) {
    return null
  }
  return JSON.parse(JSON.stringify(canvasData))
}

/**
 * Adds a new blank page at the end of the notebook.
 */
export function addPageToList(pages, options = {}) {
  const nextNumber = pages.length + 1
  const newPage = createPage({
    name: options.name ?? `Page ${nextNumber}`,
    order: pages.length,
    format: options.format ?? PAGE_FORMATS.A4,
    orientation: options.orientation ?? 'portrait',
    logicalWidth: options.logicalWidth ?? null,
    logicalHeight: options.logicalHeight ?? null,
    backgroundColor: options.backgroundColor ?? '#151515',
    paperPattern: options.paperPattern ?? 'lined',
    canvasData: null,
  })

  return {
    pages: recalculatePageOrder([...pages, newPage]),
    newPage,
  }
}

/**
 * Deletes a page if more than one page exists, returning the next sensible active page ID.
 */
export function deletePageFromList(pages, pageId) {
  if (pages.length <= 1) {
    return {
      pages,
      nextActiveId: pages[0]?.id ?? null,
      deleted: false,
    }
  }

  const index = pages.findIndex((page) => page.id === pageId)
  if (index === -1) {
    return {
      pages,
      nextActiveId: pages[0]?.id ?? null,
      deleted: false,
    }
  }

  const filtered = pages.filter((page) => page.id !== pageId)
  const reordered = recalculatePageOrder(filtered)
  const nextIndex = Math.min(index, reordered.length - 1)

  return {
    pages: reordered,
    nextActiveId: reordered[nextIndex]?.id ?? null,
    deleted: true,
  }
}

/**
 * Duplicates a page (including a deep copy of its canvasData) right after the original.
 */
export function duplicatePageInList(pages, pageId) {
  const index = pages.findIndex((page) => page.id === pageId)
  if (index === -1) {
    return { pages, newPage: null }
  }

  const source = pages[index]
  const newPage = createPage({
    name: `${source.name} (Copy)`,
    order: index + 1,
    format: getPageFormat(source),
    orientation: source.orientation,
    logicalWidth: source.logicalWidth ?? null,
    logicalHeight: source.logicalHeight ?? null,
    backgroundColor: source.backgroundColor,
    paperPattern: source.paperPattern,
    canvasData: cloneCanvasData(source.canvasData),
  })

  const nextPages = [
    ...pages.slice(0, index + 1),
    newPage,
    ...pages.slice(index + 1),
  ]

  return {
    pages: recalculatePageOrder(nextPages),
    newPage,
  }
}

/**
 * Renames a page, ignoring empty or whitespace-only names.
 */
export function renamePageInList(pages, pageId, nextName) {
  if (typeof nextName !== 'string') {
    return pages
  }
  const trimmed = nextName.trim()
  if (!trimmed) {
    return pages
  }
  return pages.map((page) =>
    page.id === pageId ? { ...page, name: trimmed } : page,
  )
}

/**
 * Moves a page earlier ('up') or later ('down') in the page list.
 */
export function movePageInList(pages, pageId, direction) {
  const index = pages.findIndex((page) => page.id === pageId)
  if (index === -1) {
    return pages
  }

  const targetIndex = direction === 'up' ? index - 1 : index + 1
  if (targetIndex < 0 || targetIndex >= pages.length) {
    return pages
  }

  const copy = [...pages]
  const [moved] = copy.splice(index, 1)
  copy.splice(targetIndex, 0, moved)

  return recalculatePageOrder(copy)
}

/**
 * Updates metadata or canvasData for a specific page ID.
 */
export function updatePageInList(pages, pageId, patch) {
  return pages.map((page) =>
    page.id === pageId ? { ...page, ...patch } : page,
  )
}
