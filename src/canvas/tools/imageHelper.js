import { FabricImage } from 'fabric'

export const IMAGE_LIMITS = {
  maxFileSizeBytes: 15 * 1024 * 1024, // 15 MB
  maxPixels: 20_000_000, // 20 megapixels
  maxSimultaneousFiles: 5,
  notebookMarginPx: 24,
  infiniteInitialMaxDimPx: 720,
}

export const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
])

export const IMAGE_FILE_ACCEPT = 'image/png,image/jpeg,image/webp'

/**
 * Validates a browser File/Blob before decoding.
 */
export function validateImageFile(file) {
  if (!file || typeof file !== 'object') {
    return { valid: false, error: 'No image file was provided.' }
  }

  const mimeType = typeof file.type === 'string' ? file.type.toLowerCase() : ''
  if (!SUPPORTED_IMAGE_MIME_TYPES.has(mimeType)) {
    if (mimeType === 'image/svg+xml') {
      return {
        valid: false,
        error: 'SVG files cannot be inserted as images for security reasons. Use PNG, JPG, or WebP.',
      }
    }
    return {
      valid: false,
      error: `Unsupported image format${mimeType ? ` (${mimeType})` : ''}. Supported formats: PNG, JPG, WebP.`,
    }
  }

  const size = Number(file.size)
  if (!Number.isFinite(size) || size <= 0) {
    return { valid: false, error: 'The selected image file is empty.' }
  }

  if (size > IMAGE_LIMITS.maxFileSizeBytes) {
    const maxMb = Math.round(IMAGE_LIMITS.maxFileSizeBytes / (1024 * 1024))
    return {
      valid: false,
      error: `Image exceeds the ${maxMb} MB file size limit.`,
    }
  }

  return { valid: true, error: null }
}

/**
 * Validates decoded image dimensions against the megapixel safeguard.
 */
export function validateDecodedImageDimensions(width, height) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return {
      valid: false,
      error: 'The image could not be decoded or has invalid dimensions.',
    }
  }

  if (width * height > IMAGE_LIMITS.maxPixels) {
    const maxMp = Math.round(IMAGE_LIMITS.maxPixels / 1_000_000)
    return {
      valid: false,
      error: `Image resolution exceeds the ${maxMp} megapixel limit.`,
    }
  }

  return { valid: true, error: null }
}

/**
 * Computes aspect-ratio-preserving scale and scene coordinates for an inserted image.
 */
export function computeImagePlacement({
  naturalWidth,
  naturalHeight,
  mode = 'notebook',
  canvasWidth = 640,
  canvasHeight = 905,
  zoom = 1,
  viewportTransform = [1, 0, 0, 1, 0, 0],
  pointerScenePoint = null,
  offsetIndex = 0,
} = {}) {
  const safeNatW = Math.max(1, Number(naturalWidth) || 1)
  const safeNatH = Math.max(1, Number(naturalHeight) || 1)
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1
  const safeW = Math.max(1, Number(canvasWidth) || 640)
  const safeH = Math.max(1, Number(canvasHeight) || 905)
  const vpt = Array.isArray(viewportTransform)
    ? viewportTransform
    : [safeZoom, 0, 0, safeZoom, 0, 0]

  const hasPointer =
    pointerScenePoint &&
    Number.isFinite(pointerScenePoint.x) &&
    Number.isFinite(pointerScenePoint.y)

  if (mode === 'canvas') {
    const maxInitial = IMAGE_LIMITS.infiniteInitialMaxDimPx
    const scale = Math.min(1, maxInitial / Math.max(safeNatW, safeNatH))
    const displayW = safeNatW * scale
    const displayH = safeNatH * scale

    let centerX
    let centerY
    if (hasPointer) {
      centerX = pointerScenePoint.x
      centerY = pointerScenePoint.y
    } else {
      const tx = Number.isFinite(vpt[4]) ? vpt[4] : 0
      const ty = Number.isFinite(vpt[5]) ? vpt[5] : 0
      centerX = (-tx + safeW / 2) / safeZoom
      centerY = (-ty + safeH / 2) / safeZoom
    }

    const offset = (20 / safeZoom) * Math.max(0, offsetIndex)
    return {
      left: centerX - displayW / 2 + offset,
      top: centerY - displayH / 2 + offset,
      scaleX: scale,
      scaleY: scale,
    }
  }

  const margin = IMAGE_LIMITS.notebookMarginPx
  const availW = Math.max(40, safeW - margin * 2)
  const availH = Math.max(40, safeH - margin * 2)
  const scale = Math.min(1, availW / safeNatW, availH / safeNatH)
  const displayW = safeNatW * scale
  const displayH = safeNatH * scale

  const pointerInNotebook =
    hasPointer &&
    pointerScenePoint.x >= 0 &&
    pointerScenePoint.x <= safeW &&
    pointerScenePoint.y >= 0 &&
    pointerScenePoint.y <= safeH

  const centerX = pointerInNotebook ? pointerScenePoint.x : safeW / 2
  const centerY = pointerInNotebook ? pointerScenePoint.y : safeH / 2
  const offset = 20 * Math.max(0, offsetIndex)

  const maxLeft = Math.max(margin, safeW - displayW - margin)
  const maxTop = Math.max(margin, safeH - displayH - margin)

  return {
    left: Math.min(Math.max(margin, centerX - displayW / 2 + offset), maxLeft),
    top: Math.min(Math.max(margin, centerY - displayH / 2 + offset), maxTop),
    scaleX: scale,
    scaleY: scale,
  }
}

/**
 * Extracts supported image Files from ClipboardEvent.clipboardData.items.
 */
export function extractClipboardImageFiles(clipboardData) {
  const items = clipboardData?.items
  if (!items || typeof items.length !== 'number') {
    return { images: [], hasUnsupportedImage: false, unsupportedType: null }
  }

  const images = []
  let hasUnsupportedImage = false
  let unsupportedType = null

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]
    const type = typeof item?.type === 'string' ? item.type.toLowerCase() : ''
    if (!type.startsWith('image/')) {
      continue
    }

    if (!SUPPORTED_IMAGE_MIME_TYPES.has(type)) {
      hasUnsupportedImage = true
      unsupportedType = type
      continue
    }

    const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null
    if (file) {
      images.push(file)
    }
  }

  return { images, hasUnsupportedImage, unsupportedType }
}

/**
 * Extracts files from a drag-and-drop DataTransfer object.
 */
export function extractDroppedImageFiles(dataTransfer) {
  const fileList = dataTransfer?.files
  if (!fileList || typeof fileList.length !== 'number') {
    return []
  }
  const files = []
  for (let i = 0; i < fileList.length; i += 1) {
    if (fileList[i]) {
      files.push(fileList[i])
    }
  }
  return files
}

/**
 * Reads a File/Blob into a self-contained data URL for Fabric & IndexedDB persistence.
 */
export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result)
      } else {
        reject(new Error('Failed to read image file as a data URL.'))
      }
    }
    reader.onerror = () => {
      reject(new Error('Failed to read the selected image file.'))
    }
    reader.readAsDataURL(file)
  })
}

/**
 * Decodes a data URL into an HTMLImageElement and validates its pixel dimensions.
 */
export function decodeImageElement(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => {
      const width = img.naturalWidth || img.width
      const height = img.naturalHeight || img.height
      img.onload = null
      img.onerror = null
      const check = validateDecodedImageDimensions(width, height)
      if (!check.valid) {
        reject(new Error(check.error))
        return
      }
      resolve({ element: img, width, height })
    }
    img.onerror = () => {
      img.onload = null
      img.onerror = null
      reject(new Error('The image file appears corrupted or cannot be decoded.'))
    }
    img.src = dataUrl
  })
}

/**
 * Builds a configured FabricImage object with aspect-ratio-preserving controls
 * and erasable: false protection.
 */
export function createFabricImageFromElement(element, placement) {
  const imgObj = new FabricImage(element, {
    left: placement.left,
    top: placement.top,
    scaleX: placement.scaleX,
    scaleY: placement.scaleY,
    selectable: true,
    evented: true,
    erasable: false,
    inkspaceType: 'image',
    lockScalingFlip: true,
  })

  // Hide side/middle stretch handles so corner resizing preserves aspect ratio
  imgObj.setControlsVisibility?.({
    mt: false,
    mb: false,
    ml: false,
    mr: false,
  })

  return imgObj
}

/**
 * Validates, reads, decodes, and creates a FabricImage ready to add to the canvas.
 */
export async function loadValidatedFabricImage(file, getPlacement) {
  const fileCheck = validateImageFile(file)
  if (!fileCheck.valid) {
    throw new Error(fileCheck.error)
  }

  const dataUrl = await readFileAsDataUrl(file)
  const { element, width, height } = await decodeImageElement(dataUrl)
  const placement = getPlacement({ naturalWidth: width, naturalHeight: height })
  return createFabricImageFromElement(element, placement)
}
