import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBKeyRange, indexedDB } from 'fake-indexeddb'
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import { createDatabase } from '../../database/db.js'
import { createBoardService } from '../../services/boardService.js'
import { saveBoardManually } from '../../services/saveService.js'
import {
  extractPageTextData,
  loadPdfDocument,
  searchPdfDocument,
} from './pdfEngine.js'
import {
  PDF_LIMITS,
  computePdfFitZoom,
  formatPdfError,
  validatePdfFile,
  validatePdfPageCount,
} from './pdfValidation.js'

async function buildSamplePdfBytes({
  pages = [
    { width: 595.28, height: 841.89, text: 'Hello InkSpace PDF Reader!', rotate: 0 },
    { width: 841.89, height: 595.28, text: 'Second page landscape SecretCode123', rotate: 90 },
  ],
} = {}) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)

  for (const spec of pages) {
    const page = doc.addPage([spec.width, spec.height])
    if (spec.rotate) {
      page.setRotation(degrees(spec.rotate))
    }
    if (spec.text) {
      page.drawText(spec.text, {
        x: 50,
        y: spec.height - 80,
        size: 16,
        font,
        color: rgb(0.1, 0.1, 0.1),
      })
    }
  }

  return doc.save()
}

test('validatePdfFile and validatePdfPageCount enforce format, size, and page limits', () => {
  assert.equal(
    validatePdfFile({ name: 'notes.pdf', type: 'application/pdf', size: 2048 }).valid,
    true,
  )
  assert.equal(
    validatePdfFile({ name: 'image.png', type: 'image/png', size: 2048 }).valid,
    false,
  )
  assert.equal(
    validatePdfFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).valid,
    false,
  )
  assert.equal(
    validatePdfFile({
      name: 'huge.pdf',
      type: 'application/pdf',
      size: PDF_LIMITS.maxFileSizeBytes + 1,
    }).valid,
    false,
  )

  assert.equal(validatePdfPageCount(1).valid, true)
  assert.equal(validatePdfPageCount(0).valid, false)
  assert.equal(validatePdfPageCount(PDF_LIMITS.maxPages + 1).valid, false)
  assert.ok(
    formatPdfError({ name: 'PasswordException', message: 'Need password' }).includes(
      'password-protected',
    ),
  )
})

test('loadPdfDocument parses real single & multi-page PDFs, extracts text, detects scanned pages, and searches', async () => {
  const pdfBytes = await buildSamplePdfBytes({
    pages: [
      { width: 595.28, height: 841.89, text: 'Hello InkSpace PDF Reader!', rotate: 0 },
      { width: 841.89, height: 595.28, text: 'Landscape page with SecretToken', rotate: 0 },
      { width: 612, height: 792, text: '', rotate: 0 }, // Scanned / blank page without text
    ],
  })

  const loaded = await loadPdfDocument(pdfBytes)
  assert.equal(loaded.numPages, 3)
  assert.equal(Math.round(loaded.pageMetas[0].width), 595)
  assert.equal(Math.round(loaded.pageMetas[1].width), 842)

  const page1 = await loaded.pdfDoc.getPage(1)
  const text1 = await extractPageTextData(page1)
  assert.equal(text1.hasSelectableText, true)
  assert.ok(text1.fullText.includes('Hello InkSpace PDF Reader!'))

  const page3 = await loaded.pdfDoc.getPage(3)
  const text3 = await extractPageTextData(page3)
  assert.equal(text3.hasSelectableText, false)

  const searchRes = await searchPdfDocument(loaded.pdfDoc, 'SecretToken')
  assert.equal(searchRes.totalMatches, 1)
  assert.equal(searchRes.matches[0].pageIndex, 1)

  await loaded.pdfDoc.cleanup?.()
})

test('PDF board persists original Blob, per-page annotations, editOperations, and duplicates in Dexie', async () => {
  const pdfBytes = await buildSamplePdfBytes()
  const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' })

  const testDb = createDatabase(
    `InkSpacePdfBoardTest_${Date.now()}_${Math.random()}`,
    { indexedDB, IDBKeyRange },
  )
  const service = createBoardService(testDb)

  const created = await service.createPdfBoard({
    pdfBlob,
    filename: 'Lecture_Slides.pdf',
    totalPages: 2,
    pageMetas: [
      { width: 595.28, height: 841.89, rotation: 0 },
      { width: 595.28, height: 841.89, rotation: 90 },
    ],
  })

  assert.equal(created.board.mode, 'pdf')
  assert.equal(created.board.name, 'Lecture_Slides')
  assert.equal(created.pages.length, 2)
  assert.equal(created.pages[1].rotation, 90)
  assert.ok(created.pdfDocument.pdfBlob instanceof Blob)

  // Save manual editOperations & Fabric annotations on Page 1 without touching original pdfBlob
  const updatedPages = created.pages.map((p, idx) =>
    idx === 0
      ? {
          ...p,
          canvasData: { objects: [{ type: 'path', stroke: '#E53935' }] },
          editOperations: [
            { id: 'ed-1', type: 'insert-text', left: 50, top: 100, text: 'Added note' },
            { id: 'rd-1', type: 'redact', left: 40, top: 60, width: 120, height: 24 },
          ],
        }
      : p,
  )

  await saveBoardManually(
    created.board.id,
    {
      mode: 'pdf',
      title: 'Lecture_Slides Annotated',
      currentPageId: created.pages[1].id,
      pages: updatedPages,
    },
    service,
  )

  const reopened = await service.openBoard(created.board.id)
  assert.equal(reopened.board.name, 'Lecture_Slides Annotated')
  assert.equal(reopened.board.currentPageId, created.pages[1].id)
  assert.equal(reopened.pages[0].canvasData.objects.length, 1)
  assert.equal(reopened.pages[0].editOperations.length, 2)
  assert.equal(reopened.pdfDocument.filename, 'Lecture_Slides.pdf')

  const duplicated = await service.duplicateBoard(created.board.id)
  assert.equal(duplicated.mode, 'pdf')
  const reopenedCopy = await service.openBoard(duplicated.id)
  assert.equal(reopenedCopy.pages[0].editOperations.length, 2)
  assert.ok(reopenedCopy.pdfDocument.pdfBlob instanceof Blob)

  await service.deleteBoard(created.board.id)
  assert.equal(await testDb.pdfDocuments.get(created.board.id), undefined)

  await testDb.delete()
})

test('computePdfFitZoom computes Fit Page and Fit Width zooms accurately within bounds', () => {
  const fitPage = computePdfFitZoom({
    pageWidth: 600,
    pageHeight: 800,
    workspaceWidth: 1056,
    workspaceHeight: 856,
    fitMode: 'fit-page',
  })
  assert.equal(fitPage, 1)

  const fitWidth = computePdfFitZoom({
    pageWidth: 600,
    pageHeight: 800,
    workspaceWidth: 1256,
    workspaceHeight: 600,
    fitMode: 'fit-width',
  })
  assert.equal(fitWidth, 2)
})
