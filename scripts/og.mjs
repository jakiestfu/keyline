import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import project from '../project.json' with { type: 'json' }
import { socialViewport } from '../apps/social.ts'
import { devices } from '../apps/site/src/home/devices.ts'

const { preview } = createRequire(new URL('../apps/site/package.json', import.meta.url))('astro')
const host = '127.0.0.1'
const server = await preview({ root: 'apps/site', server: { host, port: 0 } })
let browser
try {
  browser = await chromium.launch()
  // Keep the server-rendered devices in their starting poses, without input listeners.
  const page = await browser.newPage({
    viewport: socialViewport,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  await page.route('**/*.js', (route) => route.abort())
  await page.goto(`http://${host}:${server.port}${new URL(project.homepage).pathname}`)
  if ((await page.locator('.sway > svg').count()) !== Object.keys(devices).length)
    throw Error('Missing device diagrams on the homepage')
  await page.addStyleTag({ path: 'apps/site/src/home/og.css' })
  await page.evaluate(async () => {
    await document.querySelector('h1 img').decode()
    const fonts = await document.fonts.load(getComputedStyle(document.querySelector('h1')).font)
    await document.fonts.ready
    if (!fonts.length) throw Error('Homepage font missing')
  })
  const png = await page.screenshot({ animations: 'disabled', scale: 'css' })
  writeFileSync('apps/site/dist/og.png', png)
  writeFileSync('apps/site/public/og.png', png)
  console.log('Rendered og.png from the built homepage')
} finally {
  await browser?.close()
  await server.stop()
}
