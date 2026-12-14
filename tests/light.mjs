import { page, browser, snap } from './view.mjs'
import assert from 'node:assert/strict'

const click = (name) =>
  page.getByRole('button', { name, exact: true }).first().click()
const open = () => page.locator('[title="光照设置"]').click()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
try {
  await page.locator('.protectedHint').click()
  await page.waitForSelector('.modes')
  await snap('new-day')
  await open()
  await click('暖光客厅')
  await snap('warm-panel')
  await open()
  await click('漫游')
  await snap('warm-walk')
  await open()
  for (const name of ['商铺中性光', '明亮工作灯', '夜间氛围']) {
    await click(name)

    assert.equal(
      await page.locator('.lightOptions [aria-pressed="true"]').innerText(),
      name,
    )
  }
  await page.locator('.kelvin input').focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(500)
  await page.reload({ waitUntil: 'networkidle' })
  await open()
  assert.equal(await page.locator('.kelvin input').inputValue(), '2800')
  await click('恢复默认')
  await page.locator('[title="撤销"]').click()
  await open()
  assert.equal(await page.locator('.kelvin input').inputValue(), '2800')
  await open()
  await snap('night')
  await page.setViewportSize({ width: 390, height: 844 })
  await open()
  await snap('light-mobile')
  assert.deepEqual(errors, [])
  console.log('Light presets, undo, slider, persistence PASS')
} finally {
  await browser.close()
}
