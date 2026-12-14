import { browser, page as p, snap } from './view.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const errors = []
p.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('404'))
    errors.push(m.text().slice(0, 400))
})
p.on('pageerror', (e) => errors.push(e.message))
const pictures = {}
p.setDefaultTimeout(60000)
try {
  await p.waitForSelector('.hq')
  await p.waitForTimeout(800)
  const standard = await p
    .locator('canvas')
    .first()
    .evaluate((c) => c.toDataURL())
  await p.locator('.hq').click()
  await p.waitForFunction(() => document.querySelector('.hq.enabled'))
  await p.waitForTimeout(1400)
  for (const k of ['hotel', 'cafe', 'gallery', 'salon']) {
    if (k !== 'hotel') {
      await p.locator('.libraryLink').click()
      await p.locator('[data-sample=' + k + ']').click()
    }
    await p.locator('.protectedHint').waitFor()
    await p.waitForTimeout(1200)
    await snap('studio-' + k)
    if (k === 'hotel')
      assert.notEqual(
        standard,
        await p
          .locator('canvas')
          .first()
          .evaluate((c) => c.toDataURL()),
      )
    await p.locator('.modes button').last().click()
    await p.waitForTimeout(1200)
    await snap('tour-' + k)
    pictures[k] = await p
      .locator('canvas')
      .first()
      .evaluate((c) => c.toDataURL('image/webp', 0.87))
    console.log('Rendered', k)
  }
  assert.notEqual(pictures.hotel, standard)
  await p.locator('.brand').click()
  await p.getByText('© 2026 Magnetismmy & Astra').waitFor()
  await p.keyboard.press('Escape')
  await p.locator('.card').first().click()
  await p.getByText('样板方案 A 只读').waitFor()
  await p.getByText('复制并编辑').click()
  assert((await p.locator('.variant').innerText()).includes('B'))
  assert.deepEqual(errors, [])
  if (process.argv.includes('--covers')) {
    fs.mkdirSync('public/samples', { recursive: true })
    for (const [k, v] of Object.entries(pictures))
      fs.writeFileSync(
        'public/samples/' + k + '.webp',
        Buffer.from(v.split(',')[1], 'base64'),
      )
  }
  console.log('Showcase & HQ PASS')
} finally {
  await browser.close()
}
