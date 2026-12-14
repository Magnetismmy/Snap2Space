import { chromium } from 'playwright'
import fs from 'node:fs'
fs.mkdirSync('.test-results', { recursive: true })
export const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--no-proxy-server',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
export const page = await browser.newPage({
  viewport: { width: 1440, height: 920 },
})
page.on('pageerror', (e) => console.error(e.message, e.stack?.slice(0, 400)))
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 250))
})
await page.goto(process.env.SNAP2SPACE_TEST_URL || 'http://127.0.0.1:5180/', {
  waitUntil: 'networkidle',
  timeout: 60000,
})
export async function snap(name) {
  await page.waitForTimeout(900)
  await page.screenshot({ path: '.test-results/' + name + '.png' })
}
if (process.argv[1].endsWith('view.mjs')) {
  await snap('view')
  await browser.close()
}
