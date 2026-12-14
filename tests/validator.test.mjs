import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { bundleValidator, entry } from '../tools/bundle-validator.mjs'
import { room, item } from '../src/catalog.ts'

test('standalone validator reports wall gaps, door conflicts and stale revisions', () => {
  fs.mkdirSync('.test-results', { recursive: true })
  const cwd = fs.mkdtempSync('.test-results/standalone-')
  const dir = 'rooms/sample/A'
  const file = dir + '/proposals/test.json'
  fs.mkdirSync(cwd + '/' + dir + '/proposals', { recursive: true })
  fs.mkdirSync(cwd + '/skills/snap2space/scripts', { recursive: true })
  fs.writeFileSync(cwd + '/' + entry, bundleValidator())
  const scene = room('test')
  scene.roomId = 'sample'
  const { roomId, variantId, revision } = scene
  fs.writeFileSync(
    cwd + '/project.json',
    JSON.stringify({ current: 0, scenes: [{ roomId, variantId, revision }] }),
  )
  fs.writeFileSync(cwd + '/' + dir + '/scene.json', JSON.stringify(scene))
  scene.openings = [5, 2].map((centerM) => ({
    kind: 'window',
    id: 'win' + centerM,
    centerM,
    wallId: 'w0',
    sillM: 1,
    widthM: 1,
    heightM: 1,
  }))
  scene.openings.push({
    kind: 'door',
    id: 'door1',
    wallId: 'w2',
    centerM: 4,
    sillM: 0,
    widthM: 1,
    heightM: 2,
  })
  scene.items.push(item('chair', 4, 5.65))
  const run = (baseRevision) => {
    fs.writeFileSync(
      cwd + '/' + file,
      JSON.stringify({
        baseRevision,
        summary: '测试',
        addressedNoteIds: [],
        scene,
      }),
    )
    const r = spawnSync(process.execPath, [entry, file], {
      cwd,
      encoding: 'utf8',
    })
    assert.equal(r.stderr, '')
    return JSON.parse(r.stdout)
  }
  const result = run(1)
  assert.ok(result.ok)
  assert.deepEqual(result.walls[0].gapsM, [1.5, 2, 2.5])
  assert.match(result.warnings.join(), /door1/)
  assert.match(result.walls[2].near.join(), /chair/)
  assert.equal(run(0).ok, false)
})
