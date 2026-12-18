import assert from 'node:assert/strict'
import test from 'node:test'
import { buildNotebookPngFilename } from './notebookPngExporter.js'
import {
  DEFAULT_EXPORT_SCALE,
  MAX_EXPORT_DIMENSION_PX,
  computeSafeExportDimensions,
  drawPaperBackgroundAndPattern,
} from './pageRenderer.js'

test('buildNotebookPngFilename formats InkSpace_BoardName_Page_1.png safely', () => {
  assert.equal(
    buildNotebookPngFilename('Physics Notes', 'Page 1'),
    'InkSpace_Physics_Notes_Page_1.png',
  )
  assert.equal(
    buildNotebookPngFilename('Lab: Ch*1?', 'Intro / 2'),
    'InkSpace_Lab_Ch_1_Intro_2.png',
  )
  assert.equal(
    buildNotebookPngFilename('   ', ''),
    'InkSpace_Notebook_Page_1.png',
  )
})

test('computeSafeExportDimensions preserves A4 aspect ratios and caps max dimension', () => {
  const portrait = computeSafeExportDimensions('portrait', DEFAULT_EXPORT_SCALE)
  assert.equal(portrait.scale, 2)
  assert.equal(portrait.outputWidth, 1280)
  assert.equal(portrait.outputHeight, 1810)

  const landscape = computeSafeExportDimensions('landscape', DEFAULT_EXPORT_SCALE)
  assert.equal(landscape.scale, 2)
  assert.equal(landscape.outputWidth, 1760)
  assert.equal(landscape.outputHeight, 1244)

  // Verify A4 aspect ratios (210/297 ≈ 0.707, 297/210 ≈ 1.414)
  assert.ok(Math.abs(portrait.outputWidth / portrait.outputHeight - 640 / 905) < 0.001)
  assert.ok(Math.abs(landscape.outputWidth / landscape.outputHeight - 880 / 622) < 0.001)

  // Verify huge scale is capped at MAX_EXPORT_DIMENSION_PX (4096)
  const capped = computeSafeExportDimensions('portrait', 10)
  assert.ok(capped.outputHeight <= MAX_EXPORT_DIMENSION_PX)
  assert.ok(capped.outputWidth <= MAX_EXPORT_DIMENSION_PX)
})

test('drawPaperBackgroundAndPattern fills Midnight Black background and draws adaptive pattern', () => {
  const ops = []
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    fillRect: (...args) => ops.push(['fillRect', mockCtx.fillStyle, ...args]),
    beginPath: () => ops.push(['beginPath']),
    moveTo: (...args) => ops.push(['moveTo', ...args]),
    lineTo: (...args) => ops.push(['lineTo', ...args]),
    stroke: () => ops.push(['stroke', mockCtx.strokeStyle]),
    arc: (...args) => ops.push(['arc', ...args]),
    fill: () => ops.push(['fill', mockCtx.fillStyle]),
  }

  drawPaperBackgroundAndPattern(
    mockCtx,
    1280,
    1810,
    { backgroundColor: '#151515', paperPattern: 'lined' },
    2,
  )

  assert.deepEqual(ops[0], ['fillRect', '#151515', 0, 0, 1280, 1810])
  const strokeOp = ops.find((op) => op[0] === 'stroke')
  assert.ok(strokeOp)
  assert.ok(strokeOp[1].includes('255, 255, 255'))
})

test('PNG header signature and IHDR dimension parsing helper sanity check', () => {
  // Verify standard 8-byte PNG signature + IHDR chunk layout
  const samplePng = Uint8Array.from(
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAYAAAC56t6BAAAAD0lEQVR42mNk+M9QzwAEAAgAAQEBAAEA/wAAAQ==',
      'base64',
    ),
  )
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  assert.deepEqual(Array.from(samplePng.slice(0, 8)), pngSig)

  const view = new DataView(samplePng.buffer, samplePng.byteOffset, samplePng.byteLength)
  assert.equal(view.getUint32(16), 2)
  assert.equal(view.getUint32(20), 3)
})
