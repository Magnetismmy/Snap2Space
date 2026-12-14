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

test('placement rotates before scaling and respects tall and ceiling items', () => {
  const s = room('small')
  for (const w of s.room.walls) w.startXZ[0] /= 8
  const table = item('table')
  assert(place(s, table))
  assert.equal(table.yawDeg, 90)
  assert.deepEqual(table.sizeWHD, item('table').sizeWHD)
  const lamp = item('light')
  lamp.sizeWHD = [2, 1, 2]
  assert(place(s, lamp))
  assert.deepEqual(lamp.sizeWHD, [1, 0.5, 1])
  assert.equal(lamp.baseM, 2.65)
  const tall = item('shelf')
  tall.sizeWHD = [1, 6, 1]
  assert(place(s, tall))
  assert(tall.sizeWHD[1] <= s.room.heightM && tall.sizeWHD[1] > 3.1)
})
test('crowded room scales new furniture without mutating other items or presets', () => {
  const s = room('crowded')
  const blocker = item('cabinet', 3.75, 3)
  blocker.sizeWHD = [7.5, 2, 6]
  s.items.push(blocker)
  const before = JSON.stringify(s)
  const table = item('table')
  assert(place(s, table))
  assert.equal(JSON.stringify(s), before)
  assert(table.sizeWHD[0] > 0.88 && table.sizeWHD[0] < 0.93)
  assert(table.sizeWHD[2] <= 0.501 && table.positionXZ[0] >= 7.74)
  assert.deepEqual(item('table').sizeWHD, [1.6, 0.76, 0.88])
  s.items.push(table)
  s.sceneLocked = true
  validate(JSON.parse(JSON.stringify(s)))
})

test('panoramas keep off-frame corners, optional endpoints and user evidence', async () => {
  const { checkProposal } = await import('../src/proposal.ts')
  const s = room('panorama')
  s.sources.push({
    kind: 'panorama',
    file: 'assets/wide.jpeg',
    panorama: {
      rectangular: false,
      corners: [
        { x: -0.08 },
        { x: 0.12, top: -0.05, bottom: 1.08 },
        { x: 0.4 },
        { x: 0.5 },
        { x: 1.08 },
      ],
    },
  })
  validate(s)
  const proposal = {
    scene: structuredClone(s),
    baseRevision: s.revision,
    summary: 'test',
    addressedNoteIds: [],
  }
  checkProposal(proposal, s)
  proposal.scene.sources[0].panorama.corners.pop()
  assert.throws(() => checkProposal(proposal, s), /全景/)
  s.sources[0].panorama.corners[0].x = -0.09
  assert.throws(() => validate(s))
  s.sources[0].panorama.corners[0] = { x: 0.05, top: 0.9, bottom: 0.1 }
  assert.throws(() => validate(s), /墙角/)
})
