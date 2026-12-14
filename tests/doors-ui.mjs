import { page as p, browser, snap } from './view.mjs'
import assert from 'node:assert/strict'
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.setDefaultTimeout(45000)
const click = (name) =>
  p.getByRole('button', { name, exact: true }).first().click()
try {
  await p.locator('.project').click()
  await click('新建独立房间')
  await click('创建空间')
  await click('平面图')
  await p.locator('rect[data-id=w0]').click()
  await click('加门')
  await p.locator('.doorOptions').waitFor()
  await click('关门')
  assert.equal(
    await p.locator('.doorOptions input[type=range]').first().inputValue(),
    '0',
  )
  await p.locator('.doorOptions select').nth(2).selectOption('right')
  await p.locator('.doorOptions select').last().selectOption('walnut')
  await snap('door-plan')
  await click('漫游')
  await p.locator('.view[data-mode=walk]').waitFor()
  await snap('door-closed')
  const canvas = p.locator('.view canvas'),
    rect = await canvas.boundingBox()
  await canvas.click({
    position: { x: rect.width * 0.5, y: rect.height * 0.5 },
  })
  await p.locator('.doorOptions').waitFor()
  assert.equal(
    await p.locator('.doorOptions input[type=range]').first().inputValue(),
    '90',
  )
  await snap('door-open')
  await click('关门')
  await p.locator('.doorOptions select').first().selectOption('double')
  await click('开门')
  await click('平面图')
  const door = p.locator('[data-door]')
  assert.equal(await door.locator('path').count(), 2)
  await p.waitForTimeout(450)
  await p.reload({ waitUntil: 'networkidle' })
  await click('平面图')
  assert.equal(await p.locator('[data-door] path').count(), 2)
  await p.locator('.doorList button').first().click()
  assert.equal(
    await p.locator('.doorOptions input[type=range]').first().inputValue(),
    '90',
  )
  await p.locator('.doorOptions select').first().selectOption('passage')
  assert.equal(await p.locator('[data-door] path').count(), 0)
  await p.locator('[title="撤销"]').click()
  assert.equal(await p.locator('[data-door] path').count(), 2)
  await p.locator('.doorList button').first().click()
  const type = p.locator('.doorOptions select').first()
  await type.selectOption('sliding')
  await p.locator('[data-track=sliding]').waitFor()
  await p.locator('.doorOptions select').nth(1).selectOption('right')
  await click('开门')
  await click('漫游')
  await p.locator('.view[data-mode=walk]').waitFor()
  await p.locator('.doorList button').first().click()
  await snap('door-sliding')
  await type.selectOption('roller')
  await click('关门')
  await snap('door-roller')
  await canvas.click({
    position: { x: rect.width * 0.5, y: rect.height * 0.5 },
  })
  await p.waitForFunction(
    () =>
      document.querySelector('.doorOptions input[type=range]')?.value === '100',
  )
  await click('平面图')
  await p.locator('[data-track=roller]').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Door plan, swing, sliding and roller controls, reload and undo PASS',
  )
} catch (e) {
  await snap('door-failed')
  throw e
} finally {
  await browser.close()
}
