import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { posix } from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'
const server = await createServer({
  server: { port: 5317, host: '127.0.0.1', open: false },
})
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--no-proxy-server',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
const p = await browser.newPage({ viewport: { width: 1360, height: 870 } })
p.setDefaultTimeout(12000)
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
const calls = []
await p.route('**/__snap2space/active', (r) => {
  calls.push(r.request().postDataJSON())
  return r.fulfill({ status: 204 })
})
await p.addInitScript(() => {
  window.showDirectoryPicker = async () =>
    (await navigator.storage.getDirectory()).getDirectoryHandle('mockProject', {
      create: true,
    })
})
const btn = (name) => p.getByRole('button', { name, exact: true }).first()
const click = (name) => btn(name).click()
const pic = {
  name: '东厅.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    await p.evaluate(() => {
      const el = document.createElement('canvas')
      el.width = 1440
      el.height = 360
      const g = el.getContext('2d')
      g.fillStyle = '#bdb8aa'
      g.fillRect(0, 0, 1440, 360)
      return el.toDataURL().split(',')[1]
    }),
    'base64',
  ),
}
const upload = async (files) => {
  const w = p.waitForEvent('filechooser')
  await click('点击选择或拖入图片')
  await (await w).setFiles(files)
}
const read = () =>
  p.evaluate(async () => {
    const { cache } = await import('/src/project.ts')
    return (await cache()).scenes
  })
fs.mkdirSync('.test-results', { recursive: true })
try {
  await p.goto(server.resolvedUrls.local[0], { timeout: 45000 })
  await p.locator('.project').click()
  await click('批量建房 · 一图一间')
  await click('全景照片')
  const originalRooms = (await read()).length
  await upload([pic, { ...pic, name: '西厅.png' }])
  await click('取消导入')
  assert.equal((await read()).length, originalRooms)
  await upload([pic, { ...pic, name: '西厅.png' }])
  const frame = p.locator('.panoFrame')
  await p.locator('.panoFrame img').evaluate((im) => im.decode())
  await p.waitForFunction(
    () =>
      document.querySelector('.panoBoard').getBoundingClientRect().width /
        document.querySelector('.panoBoard').getBoundingClientRect().height >
      3.9,
  )
  const box = await frame.boundingBox()

  const point = (u, v) => [box.x + box.width * u, box.y + box.height * v]
  for (const u of [-0.04, 0.14, 0.36, 0.52, 0.7, 1.04])
    await p.mouse.click(...point(u, 0.45))
  assert.equal(await p.locator('.panoMark').count(), 6)
  const move = async (i, part, x, y) => {
    const el = p
        .locator('.panoMark')
        .nth(i)
        .locator('[data-part=' + part + ']'),
      r = await el.boundingBox()
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
    await p.mouse.down()
    await p.mouse.move(...point(x, y), { steps: 4 })
    await p.mouse.up()
  }
  await move(2, 'x', 0.41, 0.5)
  await move(2, 'top', 0.41, -0.04)
  await move(2, 'bottom', 0.41, 0.85)
  await p.screenshot({ path: '.test-results/pano-dialog.jpg' })
  await click('下一张')
  await p.locator('.panoFrame img').evaluate((im) => im.decode())
  assert.equal(await p.locator('.panoMark').count(), 0)
  await frame.click()
  await click('上一张')
  assert.equal(await p.locator('.panoMark').count(), 6)
  assert.equal((await read()).length, originalRooms)
  await click('确认创建 2 间')
  await btn('标注墙角 · 6').waitFor()
  await p.keyboard.press('Escape')
  await p.locator('.project').click()
  await click('复制为独立房间')
  await p.locator('.project').filter({ hasText: '副本' }).waitFor()
  await p.locator('.project').click()
  await click('选择工程目录')
  await click('另存当前工程')
  await p.locator('.saved').filter({ hasText: '已同步目录' }).waitFor()
  const all = await read()
  const [a, b, c] = all.slice(-3)
  assert.equal(b.sources[0].panorama.corners.length, 1)
  assert.equal(a.sources.length, 1)
  assert.equal(b.sources.length, 1)
  assert.notEqual(a.roomId, c.roomId)
  assert.deepEqual(a.sources, c.sources)
  const { corners } = c.sources[0].panorama
  assert.equal(corners.length, 6)
  assert.ok(corners[0].x < 0 && corners[5].x > 1)
  assert.ok(
    corners[2].x > 0.39 && corners[2].top < 0 && corners[2].bottom < 0.9,
  )
  const base = 'skills/snap2space/'
  const guides = [
    base + 'SKILL.md',
    ...fs
      .readdirSync(base + 'references')
      .filter((name) => name.endsWith('.md'))
      .map((name) => base + 'references/' + name),
  ]
  const roundtrip = await p.evaluate(async (paths) => {
    const { cache, packed, readProject } = await import('/src/project.ts')
    const zip = new File([await packed(await cache())], 'test.zip')
    const q = await readProject(zip)
    const root = await window.showDirectoryPicker()
    const docs = {}
    for (const path of paths) {
      const parts = path.split('/')
      const name = parts.pop()
      let dir = root
      for (const part of parts) dir = await dir.getDirectoryHandle(part)
      docs[path] = await (
        await (await dir.getFileHandle(name)).getFile()
      ).text()
    }
    return {
      scene: q.scenes[q.current],
      docs,
      zip: Array.from(new Uint8Array(await zip.arrayBuffer())),
    }
  }, guides)
  assert.deepEqual(roundtrip.scene, c)
  const files = unzipSync(Uint8Array.from(roundtrip.zip))
  for (const path of guides) {
    const expected = fs.readFileSync(path, 'utf8')
    assert.equal(roundtrip.docs[path], expected, 'Directory ' + path)
    assert.equal(strFromU8(files[path]), expected, 'ZIP ' + path)
    for (const [, link] of expected.matchAll(/\]\(([^)]+)\)/g)) {
      const target = posix.join(posix.dirname(path), link)
      assert.ok(files[target]?.length, path + ' → ' + target)
    }
  }
  await p.reload()
  await p.locator('.saved').filter({ hasText: '已同步目录' }).waitFor()
  await p.evaluate(async () => {
    const root = await window.showDirectoryPicker()
    const { readProject, path } = await import('/src/project.ts')
    const data = await readProject(root),
      s = data.scenes[data.current]
    async function write(name, obj) {
      const ks = name.split('/'),
        file = ks.pop()
      let dir = root
      for (const k of ks) dir = await dir.getDirectoryHandle(k)
      const w = await (
        await dir.getFileHandle(file, { create: true })
      ).createWritable()
      await w.write(JSON.stringify(obj))
      await w.close()
    }
    s.name = '外部更新'
    s.revision++
    await write(path(s) + 'scene.json', s)
    await write('project.json', {
      version: '0.1',
      current: data.current,
      scenes: data.scenes.map(({ roomId, name, revision, variantId }) => ({
        roomId,
        name,
        revision,
        variantId,
      })),
    })
    await write(path(s) + 'proposals/fresh.json', {
      baseRevision: s.revision,
      summary: '自动发现',
      addressedNoteIds: [],
      scene: s,
    })
  })
  await p.locator('.project').filter({ hasText: '外部更新' }).waitFor()
  await click('提案 1')
  await click('自动发现')
  await p.locator('.review').waitFor()
  assert.ok(calls.some((o) => o.roomId === c.roomId && o.revision === 2))
  await click('放弃')
  await click('导入素材')
  await p.evaluate(async () => {
    const r = await window.showDirectoryPicker(),
      inbox = await r.getDirectoryHandle('inbox')
    const file = await inbox.getFileHandle('sample.png', { create: true }),
      w = await file.createWritable()
    const canvas = document.createElement('canvas')
    await w.write(await new Promise((resolve) => canvas.toBlob(resolve)))
    await w.close()
  })
  await p.getByText('目录图片 · 1 张可选').click()
  await click('sample.png')
  await p.locator('.sources img').nth(1).waitFor()
  await p.locator('.saved').filter({ hasText: '已同步目录' }).waitFor()
  await p.keyboard.press('Escape')
  const conflict = await p.evaluate(async () => {
    const { FolderLink } = await import('/src/folder.ts')
    const root = await window.showDirectoryPicker()
    const link = await FolderLink.connect(root)
    const index = await root.getFileHandle('project.json'),
      disk = JSON.parse(await (await index.getFile()).text())
    const w = await index.createWritable()
    disk.current = 0
    await w.write(JSON.stringify(disk))
    await w.close()
    try {
      await link.write({ ...link.project, current: 1 })
      return false
    } catch {
      return JSON.parse(await (await index.getFile()).text()).current === 0
    }
  })
  assert.equal(conflict, true)
  const original = await p.evaluate(async () => {
    const old = await window.showDirectoryPicker()
    const folder = await (
      await navigator.storage.getDirectory()
    ).getDirectoryHandle('blank', { create: true })
    window.showDirectoryPicker = async () => folder
    return (await (await old.getFileHandle('project.json')).getFile()).text()
  })
  await p.locator('.project').click()
  await click('切换工程目录')
  await click('取消')
  assert.equal(
    await p.evaluate(async () => {
      const folder = await window.showDirectoryPicker()
      return (await folder.keys().next()).done
    }),
    true,
  )
  await p.locator('.project').click()
  await click('切换工程目录')
  await click('新建空白工程')
  await p.locator('.project').filter({ hasText: '新空间' }).waitFor()
  await p.locator('.saved').filter({ hasText: '已同步目录' }).waitFor()
  const blank = await p.evaluate(async () => {
    const { readProject } = await import('/src/project.ts')
    const old = await (
      await navigator.storage.getDirectory()
    ).getDirectoryHandle('mockProject')
    const data = await readProject(await window.showDirectoryPicker())
    return {
      original: await (
        await old.getFileHandle('project.json')
      )
        .getFile()
        .then((f) => f.text()),
      count: data.scenes.length,
      files: Object.keys(data.files),
      sources: data.scenes[0].sources,
      items: data.scenes[0].items,
      current: data.current,
    }
  })
  assert.deepEqual(blank, {
    original,
    count: 1,
    files: [],
    sources: [],
    items: [],
    current: 0,
  })
  assert.deepEqual(errors, [])
  console.log(
    'Panorama, batch, copy, directory restore, live updates and ZIP passed',
  )
} finally {
  await p.screenshot({ path: '.test-results/pano-final.jpg' }).catch(() => {})
  await browser.close()
  await server.close()
}
