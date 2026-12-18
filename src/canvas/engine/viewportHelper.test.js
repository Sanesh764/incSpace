import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  applyRelativePan,
  clampZoom,
  computeFitViewportTransform,
  computeSteppedZoom,
  computeWheelZoom,
  formatZoomPercent,
  normalizePatternOffset,
  viewportToScenePoint,
} from './viewportHelper.js'

test('clampZoom enforces [0.1, 4.0] bounds and handles invalid values', () => {
  assert.equal(clampZoom(0.01), MIN_ZOOM)
  assert.equal(clampZoom(10), MAX_ZOOM)
  assert.equal(clampZoom(1.5), 1.5)
  assert.equal(clampZoom(NaN), DEFAULT_ZOOM)
})

test('computeSteppedZoom steps in and out within limits', () => {
  assert.ok(computeSteppedZoom(1.0, 'in') > 1.0)
  assert.ok(computeSteppedZoom(1.0, 'out') < 1.0)
  assert.equal(computeSteppedZoom(MAX_ZOOM, 'in'), MAX_ZOOM)
  assert.equal(computeSteppedZoom(MIN_ZOOM, 'out'), MIN_ZOOM)
})

test('computeWheelZoom zooms in on negative deltaY and out on positive deltaY', () => {
  assert.ok(computeWheelZoom(1.0, -100) > 1.0)
  assert.ok(computeWheelZoom(1.0, 100) < 1.0)
  assert.equal(computeWheelZoom(MAX_ZOOM, -5000), MAX_ZOOM)
  assert.equal(computeWheelZoom(MIN_ZOOM, 5000), MIN_ZOOM)
})

test('formatZoomPercent formats zoom as rounded integer percentage', () => {
  assert.equal(formatZoomPercent(1.0), 100)
  assert.equal(formatZoomPercent(0.354), 35)
  assert.equal(formatZoomPercent(4.0), 400)
})

test('applyRelativePan supports unbounded left, right, up, down, and diagonal panning', () => {
  let vpt = [1, 0, 0, 1, 0, 0]
  // Pan left (reveals space on the right)
  vpt = applyRelativePan(vpt, -5000, 0)
  assert.equal(vpt[4], -5000)
  // Pan up (reveals space below)
  vpt = applyRelativePan(vpt, 0, -4000)
  assert.equal(vpt[5], -4000)
  // Pan right and down diagonally beyond origin into positive translation
  vpt = applyRelativePan(vpt, 8000, 6500)
  assert.deepEqual(vpt, [1, 0, 0, 1, 3000, 2500])
})

test('viewportToScenePoint computes negative and distant scene coordinates after repeated panning', () => {
  // Panned right + down so origin moved to (1500, 1200) at 2x zoom
  let vpt = [2, 0, 0, 2, 0, 0]
  vpt = applyRelativePan(vpt, 1500, 1200)
  const negativeScene = viewportToScenePoint({ x: 100, y: 100 }, vpt)
  assert.deepEqual(negativeScene, { x: -700, y: -550 })

  // Panned far left + up so viewport reveals distant positive coordinates
  let farVpt = [1, 0, 0, 1, -12000, -9000]
  farVpt = applyRelativePan(farVpt, -3000, -1000)
  const distantScene = viewportToScenePoint({ x: 400, y: 300 }, farVpt)
  assert.deepEqual(distantScene, { x: 15400, y: 10300 })
})

test('normalizePatternOffset keeps large positive and negative offsets in [0, spacing)', () => {
  assert.equal(normalizePatternOffset(-50000, 22), 6)
  assert.equal(normalizePatternOffset(50000, 22), 16)
  assert.equal(normalizePatternOffset(0, 22), 0)
})

test('computeFitViewportTransform resets empty canvas to 100% at origin', () => {
  const result = computeFitViewportTransform([], 1000, 800)
  assert.equal(result.zoom, 1)
  assert.deepEqual(result.viewportTransform, [1, 0, 0, 1, 0, 0])
})

test('computeFitViewportTransform fits and centers distant negative and positive bounding boxes', () => {
  const result = computeFitViewportTransform(
    [
      { left: -2000, top: -1000, width: 200, height: 100 },
      { left: 2000, top: 1000, width: 200, height: 100 },
    ],
    1200,
    800,
    100,
  )

  // Union is [-2000, -1000] -> [2200, 1100] (4200x2100), available is 1000x600 -> zoom = min(1000/4200, 600/2100) = 1000/4200
  const expectedZoom = 1000 / 4200
  assert.ok(Math.abs(result.zoom - expectedZoom) < 1e-9)
  // Content center is (100, 50); viewport center is (600, 400)
  assert.ok(Math.abs(result.viewportTransform[4] - (600 - 100 * expectedZoom)) < 1e-9)
  assert.ok(Math.abs(result.viewportTransform[5] - (400 - 50 * expectedZoom)) < 1e-9)
})
