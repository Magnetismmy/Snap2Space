import test from 'node:test'
import assert from 'node:assert/strict'
import { room, item } from '../src/catalog.ts'
import { facingIssues, frontSpec } from '../src/facing.ts'
test('facing follows all four walls and ignores non-directional or imported items', () => {
  const s = room('test')
  for (const [x, z, a] of [
    [4, 0.3, 180],
    [7.7, 3, 90],
    [4, 5.7, 0],
    [0.3, 3, 270],
  ]) {
    const i = item('cabinet', x, z, a)
    s.items = [i]
    assert.match(facingIssues(s).join(), /正面朝墙/)
    i.yawDeg -= 180
    assert.deepEqual(facingIssues(s), [])
  }
  assert.equal(frontSpec(item('rug')), undefined)
  assert.equal(
    frontSpec({ ...item('chair'), model: 'assets/external.glb' }),
    undefined,
  )
  s.items = [item('espresso', 4, 5.72)]
  assert.match(facingIssues(s).join(), /咖啡机/)
  s.openings = [
    {
      wallId: 'w2',
      kind: 'door',
      doorType: 'passage',
      widthM: 1,
      centerM: 4,
      heightM: 2,
    },
  ]
  assert.deepEqual(facingIssues(s), [])
})
test('seat facing checks allow a matching table or mirror in front', () => {
  for (const [seat, target] of [
    ['sofa', 'tea'],
    ['chair', 'table'],
    ['barberChair', 'mirror'],
  ]) {
    const s = room('test')
    s.items = [item(seat, 4, 3, 175), item(target, 4, 4.2)]
    assert.match(facingIssues(s).join(), /背向附近/)
    s.items.push(item(target, 4, 1.5))
    assert.deepEqual(facingIssues(s), [])
  }
})
