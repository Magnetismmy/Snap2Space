import { chromium } from 'playwright'
import fs from 'node:fs'
import { presets } from '../src/catalog.ts'
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--no-proxy-server',
  ],
})
try {
  const p = await browser.newPage()
  p.on('pageerror', (e) => console.error(e))
  await p.goto((process.env.SNAP2SPACE_TEST_URL || 'http://127.0.0.1:5180/')+'?bake')
  await p.waitForSelector('.card img[src^="data:image/webp"]', {
    timeout: 60000,
  })
  const images = await p
    .locator('.card img')
    .evaluateAll((imgs) => imgs.map((i) => i.src))
  fs.mkdirSync('public/thumbs', { recursive: true })
  Object.keys(presets).forEach(
    (k, i) =>
      (!process.argv.includes('--only') || process.argv.includes(k)) &&
      (!process.argv.includes('--missing') ||
        !fs.existsSync('public/thumbs/' + k + '.webp')) &&
      fs.writeFileSync(
        'public/thumbs/' + k + '.webp',
        Buffer.from(images[i].split(',')[1], 'base64'),
      ),
  )
  console.log('Generated', images.length)
} finally {
  await browser.close()
}
