import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import project from '../project.json' with { type: 'json' }
import { socialViewport } from '../apps/social.ts'
import { devices } from '../apps/site/src/home/devices.ts'

const { preview } = createRequire(new URL('../apps/site/package.json', import.meta.url))('astro')
const host = '127.0.0.1'
export async function captureCards(render) {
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
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      await page.goto(`http://${host}:${server.port}${new URL(project.homepage).pathname}`)
      if ((await page.locator('.sway > svg').count()) !== Object.keys(devices).length)
        throw Error('Missing device diagrams on the homepage')
      await page.addStyleTag({ path: 'apps/site/src/home/og.css' })
      if (
        await page
          .locator('.theme-toggle, .intro .actions, .intro .resources')
          .filter({ visible: true })
          .count()
      )
        throw Error('Homepage controls are visible in the social card')
      await page.evaluate(async (scheme) => {
        if (document.documentElement.classList.contains('dark') !== (scheme === 'dark'))
          throw Error('Homepage theme did not match ' + scheme)
        await document.querySelector('h1 img').decode()
        const fonts = await document.fonts.load(getComputedStyle(document.querySelector('h1')).font)
        await document.fonts.ready
        if (!fonts.length) throw Error('Homepage font missing')
      }, colorScheme)
      const suffix = colorScheme === 'dark' ? '-dark' : ''
      await render(page, suffix)
    }
  } finally {
    await browser?.close()
    await server.stop()
  }
}
