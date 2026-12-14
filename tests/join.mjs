import { browser, page as p, snap } from './view.mjs'
import assert from 'node:assert/strict'
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 300))
})
const click = (t) =>
  p.getByRole('button', { name: t, exact: true }).first().click()
p.setDefaultTimeout(45000)
try {
  await p.locator('.joinLink').click()
  await click('载入大堂＋艺廊')
  await p.getByText(/已连通 1 处/).waitFor()
  await snap('assembly')
  await p.locator('select[aria-label=选中房间]').selectOption('1')
  await click('旋转')
  await p.locator('[aria-label=目标门洞]').selectOption('1')
  await click('对接门洞')
  await p.getByText(/已连通 1 处/).waitFor()
  await click('整体预览')
  await p.locator('.combined').waitFor()
  await snap('overall')
  assert(await p.locator('.tools.rightTools button').first().isEnabled())
  await p.setViewportSize({ width: 760, height: 530 })
  await click('漫游')
  await p.locator('.view[data-mode=walk]').waitFor()
  await p.keyboard.down('s')
  await p.waitForFunction(
    () => document.querySelector('select[aria-label=切换起点]')?.value === '1',
    null,
    { timeout: 90000 },
  )
  await p.keyboard.up('s')
  await snap('crossed')
  console.log('Walked through aligned doors')
  await p.locator('select[aria-label=切换起点]').selectOption('0')
  await p.locator('select[aria-label=切换起点]').selectOption('1')
  await p.setViewportSize({ width: 1440, height: 920 })
  await snap('nextroom')
  await click('退出拼接')
  await p.reload({ waitUntil: 'networkidle' })
  await p.locator('.joinLink').click()
  await p.getByText(/已连通 1 处/).waitFor()
  await click('保存布局')
  await p.locator('.libraryLink').click()
  await snap('library')
  assert.deepEqual(errors, [])
  console.log('Join, rotate, preview, walkthrough, switch rooms & reload PASS')
} catch (e) {
  await snap('walkfailed')
  console.error(errors)
  throw e
} finally {
  await browser.close()
}
