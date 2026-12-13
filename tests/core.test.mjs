import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calibrate,
  validate,
  edges,
  stats,
  place,
  locks,
  moveWall,
  inside,
  fits,
} from '../src/core.ts'
import { room, item } from '../src/catalog.ts'
import salon from '../docs/salon.json' with { type: 'json' }
test('sample net areas', () => {
  const s = validate(structuredClone(salon)),
    b = stats(s)
  assert.equal(b.area, 40)
  assert.equal(b.wall, 73.24)
  calibrate(s, 2)
  validate(s)
  assert.equal(stats(s).area, 160)
})
test('openings outside or overlapping are rejected', () => {
  const s = structuredClone(salon)
  s.openings[0].centerM = 5
  assert.throws(() => validate(s), /重叠/)
  s.openings[0].centerM = 0.01
  assert.throws(() => validate(s), /超出/)
  s.openings[0].widthM = -1
  assert.throws(() => validate(s), /格式/)
})
test('concave room and rotated furniture', () => {
  const s = validate(room('L', 'L'))
  assert(!inside([6, 5], edges(s)))
  assert(inside([4, 5], edges(s)))
  assert(!fits(item('sofa', 5, 4, 45), edges(s)))
  const i = item('sofa')
  assert(place(s, i))
  s.items.push(i)
  validate(s)
})
test('wall movement, locks and malformed input', () => {
  const s = room('open'),
    t = structuredClone(s)
  moveWall(t, 0, -1)
  validate(t)
  assert.equal(stats(t).area, 56)
  s.room.walls[0].locked = true
  assert.throws(() => locks(s, t))
  t.room.walls[0].startXZ = [7, 8]
  assert.throws(() => validate(t))
})
test('demo, file paths and IDs', () => {
  const s = validate(room('salon', 'demo'))
  s.sources.push({ file: '../a.jpg', kind: 'photo' })
  assert.throws(() => validate(s))
  s.sources = []
  s.items.push(s.items[0])
  assert.throws(() => validate(s))
})
