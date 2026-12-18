export const PDF_LIMITS = {
  maxFileSizeBytes: 100 * 1024 * 1024, // 100 MB
  maxPages: 300,
}

export const PDF_FILE_ACCEPT = 'application/pdf,.pdf'

/**
 * Validates a selected PDF File before reading and parsing.
 */
export function validatePdfFile(file) {
  if (!file || typeof file !== 'object') {
    return { valid: false, error: 'No PDF file was selected.' }
  }

  const mime = typeof file.type === 'string' ? file.type.toLowerCase() : ''
  const name = typeof file.name === 'string' ? file.name.toLowerCase() : ''
  const isPdfMime = mime === 'application/pdf' || mime === 'application/x-pdf'
  const isPdfExt = name.endsWith('.pdf')

  if (!isPdfMime && !isPdfExt) {
    return {
      valid: false,
      error: 'Unsupported file format. Please select a valid .pdf document.',
    }
  }

  const size = Number(file.size)
  if (!Number.isFinite(size) || size <= 0) {
    return { valid: false, error: 'The selected PDF file is empty.' }
  }

  if (size > PDF_LIMITS.maxFileSizeBytes) {
    const maxMb = Math.round(PDF_LIMITS.maxFileSizeBytes / (1024 * 1024))
    return {
      valid: false,
      error: `PDF file exceeds the ${maxMb} MB maximum import limit.`,
    }
  }

  return { valid: true, error: null }
}

/**
 * Validates parsed PDF page count against the centralized maximum page limit.
 */
export function validatePdfPageCount(numPages) {
  if (!Number.isFinite(numPages) || numPages < 1) {
    return {
      valid: false,
      error: 'This PDF document contains no readable pages.',
    }
  }
  if (numPages > PDF_LIMITS.maxPages) {
    return {
      valid: false,
      error: `PDF has ${numPages} pages, exceeding the ${PDF_LIMITS.maxPages}-page limit.`,
    }
  }
  return { valid: true, error: null }
}

/**
 * Checks browser storage quota before importing a large PDF when supported.
 */
export async function checkStorageQuotaForPdf(fileSizeBytes) {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.estimate === 'function'
    ) {
      const est = await navigator.storage.estimate()
      if (
        typeof est?.quota === 'number' &&
        typeof est?.usage === 'number' &&
        est.quota > 0
      ) {
        const remaining = est.quota - est.usage
        if (fileSizeBytes * 1.15 > remaining) {
          return {
            ok: false,
            error:
              'Not enough local browser storage (IndexedDB quota) to import this PDF. Free space or delete unused boards.',
          }
        }
      }
    }
  } catch {
    // Ignore unsupported storage estimate API
  }
  return { ok: true, error: null }
}

/**
 * Maps PDF.js / file errors into clear user-facing messages.
 */
export function formatPdfError(error) {
  if (!error) {
    return 'Failed to load PDF document.'
  }
  const name = error.name || ''
  const msg = error.message || ''

  if (
    name === 'PasswordException' ||
    msg.toLowerCase().includes('password') ||
    msg.toLowerCase().includes('encrypted')
  ) {
    return 'This PDF is password-protected or encrypted. Unlock it before importing.'
  }

  if (
    name === 'InvalidPDFException' ||
    msg.toLowerCase().includes('invalid pdf')
  ) {
    return 'The selected file is corrupted or not a valid PDF document.'
  }

  return msg || 'Failed to load PDF document.'
}

/**
 * Computes responsive PDF zoom for Fit Page or Fit Width modes.
 */
export function computePdfFitZoom({
  pageWidth = 595.28,
  pageHeight = 841.89,
  workspaceWidth = 0,
  workspaceHeight = 0,
  fitMode = 'fit-page',
  padding = 56,
} = {}) {
  const pw = Math.max(1, Number(pageWidth) || 595.28)
  const ph = Math.max(1, Number(pageHeight) || 841.89)
  const ww = Number(workspaceWidth)
  const wh = Number(workspaceHeight)

  if (!Number.isFinite(ww) || !Number.isFinite(wh) || ww <= 0 || wh <= 0) {
    return 1.15
  }

  const availW = Math.max(120, ww - padding)
  const availH = Math.max(120, wh - padding)

  const rawZoom =
    fitMode === 'fit-width'
      ? availW / pw
      : Math.min(availW / pw, availH / ph)

  return Math.max(0.35, Math.min(3.0, Number(rawZoom.toFixed(3))))
}
