let fallbackCounter = 0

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
  orientation = 'portrait',
  backgroundColor = '#ffffff',
  paperPattern = 'lined',
  canvasData = null,
} = {}) {
  return {
    id,
    name,
    order,
    orientation,
    backgroundColor,
    paperPattern,
    canvasData,
  }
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
    orientation: options.orientation ?? 'portrait',
    backgroundColor: options.backgroundColor ?? '#ffffff',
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
    orientation: source.orientation,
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
