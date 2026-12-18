import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clampPointToCanvas,
  computeArrowAngle,
  computeBoxGeometry,
  computeCircleGeometry,
  isShapeLargeEnough,
  isShapeTool,
} from './shapeBuilder.js'

test('isShapeTool identifies supported shape tools', () => {
  assert.equal(isShapeTool('rectangle'), true)
  assert.equal(isShapeTool('circle'), true)
  assert.equal(isShapeTool('triangle'), true)
  assert.equal(isShapeTool('line'), true)
  assert.equal(isShapeTool('arrow'), true)
  assert.equal(isShapeTool('pen'), false)
  assert.equal(isShapeTool('select'), false)
})

test('clampPointToCanvas keeps coordinates within canvas bounds', () => {
  assert.deepEqual(clampPointToCanvas({ x: -15, y: 250 }, 500, 400), {
    x: 0,
    y: 250,
  })
  assert.deepEqual(clampPointToCanvas({ x: 620, y: 450 }, 500, 400), {
    x: 500,
    y: 400,
  })
})

test('computeBoxGeometry normalizes reverse drags', () => {
  assert.deepEqual(
    computeBoxGeometry({ x: 120, y: 90 }, { x: 40, y: 20 }),
    { left: 40, top: 20, width: 80, height: 70 },
  )
})

test('computeCircleGeometry maintains equal width and height', () => {
  assert.deepEqual(
    computeCircleGeometry({ x: 100, y: 100 }, { x: 160, y: 130 }),
    { left: 100, top: 100, radius: 30, diameter: 60 },
  )
  assert.deepEqual(
    computeCircleGeometry({ x: 100, y: 100 }, { x: 60, y: 80 }),
    { left: 60, top: 60, radius: 20, diameter: 40 },
  )
})

test('computeArrowAngle aligns arrowhead in all directions', () => {
  assert.equal(computeArrowAngle({ x: 0, y: 0 }, { x: 10, y: 0 }), 90)
  assert.equal(computeArrowAngle({ x: 0, y: 0 }, { x: 0, y: 10 }), 180)
  assert.equal(computeArrowAngle({ x: 0, y: 0 }, { x: -10, y: 0 }), 270)
  assert.equal(computeArrowAngle({ x: 0, y: 0 }, { x: 0, y: -10 }), 0)
})

test('isShapeLargeEnough ignores accidental clicks and tiny shapes', () => {
  assert.equal(isShapeLargeEnough('rectangle', { x: 10, y: 10 }, { x: 11, y: 11 }), false)
  assert.equal(isShapeLargeEnough('rectangle', { x: 10, y: 10 }, { x: 40, y: 30 }), true)
  assert.equal(isShapeLargeEnough('line', { x: 10, y: 10 }, { x: 12, y: 10 }), false)
  assert.equal(isShapeLargeEnough('line', { x: 10, y: 10 }, { x: 20, y: 10 }), true)
})
