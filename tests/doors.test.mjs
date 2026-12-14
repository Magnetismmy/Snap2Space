import test from 'node:test'
import assert from 'node:assert/strict'
import { room, item } from '../src/catalog.ts'
import { validate, doorIssues, place, locks } from '../src/core.ts'
import { zones, blocks, doorSpec } from '../skills/snap2space/scripts/doors.mjs'
function sample() {
  const s = room('Entry')
  s.openings = [
    {
      id: 'entry',
      wallId: 'w0',
      kind: 'door',
      centerM: 4,
      widthM: 1,
      heightM: 2.1,
      sillM: 0,
    },
  ]
  return s
}
test('legacy defaults, swing sectors and latch side', () => {
  const s = validate(sample()),
    door = s.openings[0]
  assert.equal(doorSpec(door).type, 'single')
  const point = (x, z) => ({
    ...item('chair', x, z, 36),
    sizeWHD: [0.05, 0.8, 0.05],
  })
  const blocked = (i) => blocks(zones(s)[0], i)
  assert(blocked(point(3.57, 0.93)))
  assert(!blocked(point(4.43, 0.93)))
  door.angleDeg = 90
  assert(blocked(point(3.57, 0.93)))
  door.hinge = 'right'
  assert(!blocked(point(3.57, 0.93)))
  assert(blocked(point(4.43, 0.93)))
  door.swing = 'out'
  assert(!blocked(point(4.43, 0.93)))
  assert(blocked(point(4, 0.5)))
  door.doorType = 'passage'
  assert.equal(doorSpec(door).leaves.length, 0)
  door.clearanceM = 1.1
  assert(blocked(point(4, 1)))
  const overhead = point(4, 0.3)
  overhead.baseM = 2.2
  assert(!blocked(overhead))
})
test('double door sweep, furniture rotation, CLI and editor shared clearance', () => {
  const s = sample(),
    o = s.openings[0]
  o.widthM = 1.9
  o.clearanceM = 0.3
  assert.equal(doorSpec(o).leaves.length, 2)
  const chair = item('chair', 4, 1.06, 45)
  chair.sizeWHD = [1, 0.8, 0.17]
  assert(blocks(zones(s)[0], chair))
  chair.yawDeg = 0
  assert(!blocks(zones(s)[0], chair))
  o.clearanceM = 1.7
  s.room.walls[2].startXZ[1] = s.room.walls[3].startXZ[1] = 2.1
  assert(place(s, chair))
  assert(!blocks(zones(s)[0], chair))
})
test('conflicts, locks, validation and serialization', () => {
  const s = sample()
  s.items = [item('lounge', 4, 0.56)]
  assert(doorIssues(s)[0].blocked)
  const o = s.openings[0]
  o.angleDeg = 64
  o.doorFinish = 'walnut'
  o.locked = true
  const copy = validate(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(copy, s)
  copy.openings[0].angleDeg = 90
  assert.throws(() => locks(s, copy))
  o.angleDeg = 91
  assert.throws(() => validate(s))
  o.angleDeg = 0
  o.kind = 'window'
  assert.throws(() => validate(s))
})
test('two doors swinging into the same corner are flagged', () => {
  const s = sample()
  s.openings[0].centerM = 0.6
  s.openings.push({
    ...s.openings[0],
    id: 'second',
    wallId: 'w3',
    centerM: 5.4,
  })
  assert(doorIssues(s).every((i) => i.other))
})

test('sliding and roller openings always reserve approach without a swing', () => {
  for (const doorType of ['sliding', 'roller']) {
    const s = sample(),
      o = s.openings[0]
    Object.assign(o, { doorType, openPercent: 100, slideTo: 'right' })
    validate(s)
    const zone = zones(s)[0]
    assert.equal(zone.arcs.length, 0)
    assert(blocks(zone, item('chair', 4, 0.42)))
    assert(!blocks(zone, item('chair', 4, 1.1)))
    o.openPercent = 101
    assert.throws(() => validate(s))
  }
})
