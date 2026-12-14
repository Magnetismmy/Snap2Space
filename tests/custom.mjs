import { page, browser, snap } from './view.mjs'
import assert from 'node:assert/strict'
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 160))
})
try {
  await page.locator('.protectedHint').click()
  const wait = page.waitForEvent('filechooser')
  await page.locator('button[title^="导入家具配方"]').click()
  await (await wait).setFiles('skills/snap2space/references/bench.json')
  const card = page.locator('[title="添加橡木软凳"]')
  await card.waitFor()
  await page.locator('[title="退出选择"]').click()
  await card.click()
  await page.locator('[title="退出选择"]').click()
  await page
    .locator('.inventory')
    .filter({ hasText: '橡木软凳' })
    .getByText('× 2', { exact: true })
    .waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await card.waitFor()
  assert(
    (await card.locator('img').getAttribute('src')).startsWith('data:image/'),
  )
  await snap('recipe')
  assert.deepEqual(errors, [])
  console.log('Recipe import, repeated placement, thumbnail and restore PASS')
} finally {
  await browser.close()
}
