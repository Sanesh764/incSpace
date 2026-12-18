import assert from 'node:assert/strict'
import test from 'node:test'
import { PDFDocument } from 'pdf-lib'
import {
  A4_LANDSCAPE_POINTS,
  A4_PORTRAIT_POINTS,
  buildPdfDocumentFromRenderedPages,
  collectLatestNotebookPages,
  getA4PdfDimensions,
  getPdfDimensionsForPage,
  sanitizePdfFilename,
} from './pdfExportHelper.js'

// Minimal valid 1x1 transparent PNG bytes
const SAMPLE_PNG_BYTES = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  ),
)

test('getA4PdfDimensions returns exact A4 portrait and landscape point sizes', () => {
  assert.deepEqual(getA4PdfDimensions('portrait'), A4_PORTRAIT_POINTS)
  assert.deepEqual(getA4PdfDimensions('landscape'), A4_LANDSCAPE_POINTS)
  assert.deepEqual(getA4PdfDimensions(undefined), A4_PORTRAIT_POINTS)
})

test('sanitizePdfFilename removes invalid filename characters and ensures .pdf', () => {
  assert.equal(sanitizePdfFilename('Physics: Notes / Ch*1?'), 'Physics- Notes - Ch-1-.pdf')
  assert.equal(sanitizePdfFilename('Lecture.pdf'), 'Lecture.pdf')
  assert.equal(sanitizePdfFilename('   '), 'InkSpace-Notebook.pdf')
})

test('collectLatestNotebookPages orders pages and injects live unsaved active snapshot', () => {
  const pages = [
    { id: 'p2', order: 1, canvasData: { objects: [{ text: 'old p2' }] } },
    { id: 'p1', order: 0, canvasData: { objects: [{ text: 'saved p1' }] } },
  ]
  const liveSnapshot = { objects: [{ text: 'unsaved live p1' }] }

  const result = collectLatestNotebookPages(pages, 'p1', liveSnapshot)
  assert.deepEqual(
    result.map((p) => p.id),
    ['p1', 'p2'],
  )
  assert.equal(result[0].canvasData.objects[0].text, 'unsaved live p1')
  assert.equal(result[1].canvasData.objects[0].text, 'old p2')
  // Original state array must remain untouched
  assert.equal(pages[1].canvasData.objects[0].text, 'saved p1')
})

test('buildPdfDocumentFromRenderedPages generates a valid multi-page A4 PDF with mixed orientations', async () => {
  const pdfBytes = await buildPdfDocumentFromRenderedPages([
    { name: 'Page 1', orientation: 'portrait', pngBytes: SAMPLE_PNG_BYTES },
    { name: 'Page 2', orientation: 'landscape', pngBytes: SAMPLE_PNG_BYTES },
    { name: 'Page 3', orientation: 'portrait', pngBytes: SAMPLE_PNG_BYTES },
  ])

  assert.ok(pdfBytes instanceof Uint8Array)
  assert.ok(pdfBytes.length > 0)

  const parsed = await PDFDocument.load(pdfBytes)
  assert.equal(parsed.getPageCount(), 3)

  const p0 = parsed.getPage(0).getSize()
  const p1 = parsed.getPage(1).getSize()
  const p2 = parsed.getPage(2).getSize()

  assert.ok(Math.abs(p0.width - 595.28) < 0.01)
  assert.ok(Math.abs(p0.height - 841.89) < 0.01)
  assert.ok(Math.abs(p1.width - 841.89) < 0.01)
  assert.ok(Math.abs(p1.height - 595.28) < 0.01)
  assert.ok(Math.abs(p2.width - 595.28) < 0.01)
  assert.ok(Math.abs(p2.height - 841.89) < 0.01)
})

test('buildPdfDocumentFromRenderedPages throws on empty notebook', async () => {
  await assert.rejects(
    () => buildPdfDocumentFromRenderedPages([]),
    /no pages/i,
  )
})

test('getPdfDimensionsForPage preserves aspect ratio for Full Screen pages alongside A4 pages', async () => {
  const fsDims = getPdfDimensionsForPage({
    format: 'fullscreen',
    logicalWidth: 1280,
    logicalHeight: 720,
  })
  assert.equal(fsDims.width, 841.89)
  assert.ok(Math.abs(fsDims.width / fsDims.height - 1280 / 720) < 0.01)

  const pdfBytes = await buildPdfDocumentFromRenderedPages([
    { name: 'A4 Page', format: 'a4', orientation: 'portrait', pngBytes: SAMPLE_PNG_BYTES },
    { name: 'FS Page', format: 'fullscreen', logicalWidth: 1280, logicalHeight: 720, pngBytes: SAMPLE_PNG_BYTES },
  ])
  const doc = await PDFDocument.load(pdfBytes)
  assert.equal(doc.getPageCount(), 2)
  assert.equal(Math.round(doc.getPage(0).getSize().width), 595)
  assert.equal(Math.round(doc.getPage(1).getSize().width), 842)
  assert.equal(Math.round(doc.getPage(1).getSize().height), 474)
})
