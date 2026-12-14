import test from 'node:test'
import assert from 'node:assert/strict'
import {
  placed,
  placement,
  conflict,
  dock,
  walkArea,
  bridges,
} from '../src/layout.ts'
import { exhibit, exhibits, protectedScene } from '../src/showcase.ts'
import { room } from '../src/catalog.ts'
import { validate } from '../src/core.ts'
test('Showcases are valid and protect only A', () => {
  for (const key of Object.keys(exhibits)) {
    const s = validate(exhibit(key))
    assert(protectedScene(s))
    assert(!protectedScene({ ...s, variantId: 'B' }))
  }
  assert(!protectedScene(room('个人房间')))
})
test('join two plans at doors, prevent crossing solid wall, keep sources intact', () => {
  const a = exhibit('hotel'),
    b = exhibit('gallery'),
    src = [a, b],
    before = structuredClone(src)
  const pa = placement(a),
    pb = dock(placed(src, [pa])[0], b, 1, 0)
  const pair = placed(src, [pa, pb])
  assert.equal(conflict(pair), '')
  assert.equal(bridges(pair).length, 1)
  const canWalk = walkArea(pair)
  for (let j = 0; j < 700; j++) assert(canWalk([0, 4 + j / 100]))
  assert(!canWalk([1.8, 5.15]))
  assert.equal(bridges(placed(src, [pa, { ...pb, x: 0.2 }])).length, 0)
  assert(conflict(placed(src, [pa, placement(b)])))
  assert.deepEqual(src, before)
})
test('rotation and concave rooms keep independent dimensions', () => {
  const s = room('L', 'L')
  const layout = [{ ...placement(s, 4, 3), angle: 90 }]
  assert.deepEqual(placed([s], layout)[0].room.walls[0].startXZ, [1, 7])
  assert.throws(() => placed([], layout))
})
