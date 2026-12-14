import { page, browser } from './view.mjs'
import assert from 'node:assert/strict'
try {
  const result = await page.evaluate(async () => {
    const { save, readProject, proposals, checkProposal } =
      await import('/src/project.ts')
    const { room } = await import('/src/catalog.ts')
    const root = await navigator.storage.getDirectory(),
      s = room('测试', 'L')
    const f = 'assets/test.jpg'
    s.sources.push({ file: f, kind: 'photo' })
    await save(root, {
      scenes: [s],
      current: 0,
      files: { [f]: new Blob(['image']) },
    })
    const skill = await (
      await root.getDirectoryHandle('skills')
    ).getDirectoryHandle('snap2space')
    for (const [dir, key] of [
      ['scripts', 'recipe.mjs'],
      ['scripts', 'pano_views.py'],
      ['scripts', 'validate.mjs'],
      ['scripts', 'doors.mjs'],
      ['scripts', 'furniture.mjs'],
      ['references', 'bench.json'],
      ['references', 'catalog.json'],
      ['references', 'scene.schema.json'],
    ]) {
      const f = await (
        await (await skill.getDirectoryHandle(dir)).getFileHandle(key)
      ).getFile()
      if (!f.size) throw Error('Missing ' + key)
    }
    const p = await readProject(root)
    const dir = await (
      await (
        await (
          await root.getDirectoryHandle('rooms')
        ).getDirectoryHandle(s.roomId)
      ).getDirectoryHandle('A')
    ).getDirectoryHandle('proposals')
    const prop = {
      baseRevision: 1,
      scene: s,
      summary: 'test',
      addressedNoteIds: [],
    }
    const w = await (
      await dir.getFileHandle('test.json', { create: true })
    ).createWritable()
    await w.write(JSON.stringify(prop))
    await w.close()
    const proposal = await proposals(root, s)
    let rejected = false
    try {
      checkProposal(prop, { ...s, revision: 2 })
    } catch {
      rejected = true
    }
    return [
      p.scenes[0].name,
      await p.files[f].text(),
      proposal.summary,
      rejected,
    ]
  })
  assert.deepEqual(result, ['测试', 'image', 'test', true])
  console.log('Directory round trip and revision check PASS')
} finally {
  await browser.close()
}
