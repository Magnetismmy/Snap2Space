import { page as p, browser, snap } from './view.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
p.setDefaultTimeout(45000)
const btn = (t) => p.getByRole('button', { name: t, exact: true }).first()
const click = (t) => btn(t).click()
const title = (t) =>
  p
    .locator('[title="' + t + '"]')
    .first()
    .click()
async function download(fn) {
  const wait = p.waitForEvent('download')
  await fn()
  const d = await wait
  const path = '.test-results/' + d.suggestedFilename()
  await d.saveAs(path)
  return path
}
async function upload(fn, f) {
  const wait = p.waitForEvent('filechooser')
  await fn()
  await (await wait).setFiles(f)
}
try {
  await p.locator('.libraryLink').click()
  await p.locator('[data-sample=salon]').click()
  await title('复制为新方案')
  await p.locator('.card img').first().waitFor()
  await snap('view')
  await click('平面图')
  await snap('plan')
  const g = p.locator('.plan g[data-id]').nth(1),
    a = await g.boundingBox()
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await p.mouse.down()
  await p.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 8, {
    steps: 3,
  })
  await p.mouse.up()
  await title('撤销')
  await click('漫游')
  await p.keyboard.down('w')
  await p.waitForTimeout(260)
  await p.keyboard.up('w')
  await snap('walk')
  await click('3D 鸟瞰')
  await title('添加圆茶几')
  await title('锁定')
  await click('删除')
  await p.getByText('涉及锁定对象，请先解锁').waitFor()
  await title('解锁')
  await click('删除')
  await click('修改意见')
  await p.locator('.writer textarea').fill('改变墙面颜色')
  await click('保存意见')
  await click('导入素材')
  await upload(
    () => click('点击选择或拖入图片'),
    ['.test-results/view.png', '.test-results/plan.png'],
  )
  await p.locator('.sources img').nth(1).waitFor()
  await p.keyboard.press('Escape')
  await click('导出')
  const json = await download(() => click('当前方案 · SceneJSON'))
  const s = JSON.parse(fs.readFileSync(json))
  assert.equal(s.variantId, 'B')
  assert.equal(s.sources.length, 2)
  const note = s.notes.at(-1)
  assert.equal(note.status, 'pending')
  s.room.walls[0].material = 'sage'
  const prop = '.test-results/proposal.json'
  fs.writeFileSync(
    prop,
    JSON.stringify({
      baseRevision: s.revision,
      summary: '修改背墙颜色',
      addressedNoteIds: [note.id],
      scene: s,
    }),
  )
  await click('修改意见 1')
  await click('读取 Agent 提案')
  await upload(() => click('手动导入提案 JSON'), prop)
  await click('接受提案')
  await click('墙面')
  await click('从照片裁剪墙面')
  await click('选择此图')
  await click('矫正并应用到墙面')
  await p.locator('.modal').waitFor({ state: 'hidden' })
  await p.keyboard.press('Escape')
  await click('导出')
  const zip = await download(() => click('完整项目 · ZIP 含素材'))
  await p.locator('.project').click()
  await upload(() => click('导入 SceneJSON 或工程 ZIP'), zip)
  await p.locator('.modal').waitFor({ state: 'hidden' })
  await p.reload({ waitUntil: 'networkidle' })
  assert((await p.locator('.variant').innerText()).includes('B'))
  await download(() => title('当前视角高清截图'))
  await p.setViewportSize({ width: 390, height: 844 })
  await click('漫游')
  await snap('mobile')
  console.log('UI PASS')
} finally {
  await snap('end')
  await browser.close()
}
