import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { validate, locks, overlap } from '../src/core.ts'
import { room, presets } from '../src/catalog.ts'
import { measure } from '../skills/snap2space/scripts/recipe.mjs'
import catalog from '../skills/snap2space/references/catalog.json' with { type: 'json' }
import bench from '../skills/snap2space/references/bench.json' with { type: 'json' }
test('agent gets precise field errors and computed dimensions', () => {
  assert.deepEqual(measure(bench), [1.24, 0.45, 0.46])
  for (const [field, value, pattern] of [
    ['material', 'wooden', /parts\[0\].material/],
    ['size', [100, 35, 42], /米制/],
    ['radius', 0.8, /radius/],
    ['shape', 'cube', /shape/],
    ['typo', true, /typo/],
  ]) {
    const r = structuredClone(bench)
    r.parts[0][field] = value
    assert.throws(() => measure(r), pattern)
  }
})
test('CLI proposes without changing source, browser can validate and protect locks', () => {
  fs.mkdirSync('.test-results', { recursive: true })
  const cwd = fs.mkdtempSync('.test-results/mock-')
  const scene = room('test', 'demo')
  const folder = path.join(cwd, 'rooms', scene.roomId, 'A')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(
    path.join(cwd, 'project.json'),
    JSON.stringify({ current: 0, scenes: [scene] }),
  )
  const raw = JSON.stringify(scene),
    base = path.join(folder, 'scene.json')
  fs.writeFileSync(base, raw)
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [
        path.resolve('skills/snap2space/scripts/furniture.mjs'),
        path.resolve('skills/snap2space/references/bench.json'),
        '--propose',
      ],
      { cwd, encoding: 'utf8' },
    ),
  )
  const candidate = JSON.parse(fs.readFileSync(path.join(cwd, result.target)))
  assert.equal(fs.readFileSync(base, 'utf8'), raw)
  assert.equal(candidate.baseRevision, scene.revision)
  const locked = JSON.stringify({ ...scene, sceneLocked: true })
  fs.writeFileSync(base, locked)
  const proposals = path.join(folder, 'proposals')
  const before = fs.readdirSync(proposals)
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        [
          path.resolve('skills/snap2space/scripts/furniture.mjs'),
          path.resolve('skills/snap2space/references/bench.json'),
          '--propose',
        ],
        { cwd, stdio: 'pipe' },
      ),
    (e) => JSON.parse(e.stderr).error.includes('场景已锁定'),
  )
  assert.deepEqual(fs.readdirSync(proposals), before)
  assert.equal(fs.readFileSync(base, 'utf8'), locked)
  const s = validate(candidate.scene),
    i = s.items.at(-1)
  assert(!scene.items.some((o) => overlap(o, i)))
  i.locked = true
  const copy = structuredClone(s)
  copy.recipes[0].parts[0].material = 'steel'
  assert.throws(() => locks(s, copy), /锁定/)
  s.recipes = []
  assert.throws(() => validate(s), /配方/)
})
test('optional lighting stays backward compatible and bounded', () => {
  const s = validate(room('test'))
  s.lighting = { day: 0, lamps: 85, kelvin: 3000, exposure: 100 }
  validate(s)
  s.lighting.kelvin = 0
  assert.throws(() => validate(s))
})

test('agent catalog matches every built-in furniture preset', () => {
  assert.deepEqual(Object.keys(catalog).sort(), Object.keys(presets).sort())
  for (const [id, [name, , sizeWHD]] of Object.entries(presets)) {
    const spec = catalog[id]
    assert.equal(spec.name, name)
    assert.deepEqual(spec.sizeWHD, sizeWHD)
    if (spec.front === null) continue
    assert.equal(spec.front, '+Z')
    assert.ok(spec.frontDescription && spec.frontClearanceM > 0)
    assert.equal(typeof spec.backToWall, 'boolean')
  }
})
test('shared fixtures use the published sizes and mount in an empty room', async () => {
  const { fixture } = await import('../src/sharedFixtures.ts')
  const { item } = await import('../src/catalog.ts')
  const { place } = await import('../src/core.ts')
  for (const id of [
    'guestChair',
    'sinkUnit',
    'basinUnit',
    'frostScreen',
    'bambooBlind',
    'spotTrack',
    'extractor',
    'oakStool',
    'slatBench',
    'towelRail',
    'dressingTable',
    'displayCase',
  ]) {
    const s = room('common')
    const i = item(id)
    assert.deepEqual(measure(fixture(id)), i.sizeWHD)
    assert.equal(place(s, i), true)
    if (id === 'spotTrack')
      assert(Math.abs(i.baseM + i.sizeWHD[1] - s.room.heightM) < 1e-9)
    if (['extractor', 'basinUnit', 'bambooBlind', 'towelRail'].includes(id)) {
      assert(i.baseM > 0)
      assert(Math.abs(i.positionXZ[1] - i.sizeWHD[2] / 2) < 0.01)
    }
    s.items.push(i)
    validate(s)
    assert(fs.existsSync('public/thumbs/' + id + '.webp'))
  }
})
test('bathroom ceramics and flush light use the correct mounting planes', async () => {
  const { item } = await import('../src/catalog.ts')
  const { place } = await import('../src/core.ts')
  const s = room('bathroom')
  for (const key of ['toilet', 'squatPan', 'ceilingDisc']) {
    const i = item(key)
    assert(place(s, i))
    assert.deepEqual(i.sizeWHD, presets[key][2])
    if (key === 'ceilingDisc') {
      assert(Math.abs(i.baseM + i.sizeWHD[1] - s.room.heightM) < 1e-6)
    } else {
      assert.equal(i.baseM, 0)
      if (key === 'toilet')
        assert(Math.abs(i.positionXZ[1] - i.sizeWHD[2] / 2) < 0.01)
    }
    assert(fs.existsSync('public/thumbs/' + key + '.webp'))
    s.items.push(i)
    validate(s)
  }
})
