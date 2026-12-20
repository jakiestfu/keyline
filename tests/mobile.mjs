import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(8000)
  const home = process.env.URL || 'http://127.0.0.1:5173/'
  await page.goto(new URL('editor/?controller=switch2', home).href)
  await page.getByRole('button', { name: 'Shoulders', exact: true }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  const field = page.getByRole('textbox', { name: 'Bindings JSON' })
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    assert(
      await page.evaluate(() => {
        const brand = document.querySelector('.brand').getBoundingClientRect()
        const actions = document.querySelector('.header-actions button').getBoundingClientRect()
        return (
          brand.top < 16 &&
          brand.right <= actions.left &&
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight
        )
      }),
    )
    assert(
      await field.evaluate((el) => {
        const layers = el.parentElement.children
        return (
          parseFloat(getComputedStyle(el).fontSize) >= 16 &&
          el.scrollWidth === el.clientWidth &&
          Array.from(layers).every((node) => Math.abs(el.scrollHeight - node.scrollHeight) <= 1)
        )
      }),
      'Wrapped bindings, highlight and line numbers must stay aligned',
    )
  }

  // Simulate a keyboard that changes the visual viewport without resizing the page.
  await field.tap()
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 374 })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  assert(
    await field.evaluate((el) => {
      const bounds = el.getBoundingClientRect()
      return bounds.top >= 0 && bounds.bottom <= visualViewport.height && bounds.height >= 200
    }),
  )
  await field.evaluate((el) => {
    delete visualViewport.height
    el.blur()
    window.scrollTo(0, 0)
  })

  await page.getByRole('button', { name: 'Rotate in 3D' }).tap()
  const svg = page.locator('.drawing > svg[data-yaw]')
  await svg.waitFor()
  const session = await page.context().newCDPSession(page)
  const box = await svg.boundingBox()
  const touch = (type, offset) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              {
                x: box.x + box.width / 2 + offset,
                y: box.y + box.height / 2,
              },
            ],
    })
  await page.evaluate(() => {
    window.poses = []
    window.addEventListener('controls-rotate', (e) => window.poses.push(e.detail))
    window.addEventListener('pointerup', () => {
      window.releaseYaw = Number(document.querySelector('.drawing > svg').dataset.yaw)
    })
  })
  await touch('touchStart', 0)
  for (const x of [14, 30, 48, 65]) await touch('touchMove', x)
  await touch('touchEnd')
  await page.waitForFunction(() => window.poses.length > 0)
  const { poses, releaseYaw } = await page.evaluate(() => ({
    poses: window.poses,
    releaseYaw: window.releaseYaw,
  }))
  assert.equal(poses.length, 1)
  assert(poses[0].yaw > releaseYaw + 5, 'A touch flick should continue after release')
  assert.equal(Number(await svg.getAttribute('data-yaw')), poses[0].yaw)
  const finalArt = await svg.innerHTML()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await page.waitForFunction(
    (yaw) => Number(document.querySelector('.drawing > svg').dataset.yaw) === yaw,
    poses[0].yaw,
  )
  assert.equal(await svg.innerHTML(), finalArt, 'Resting artwork matches a fresh full-detail render')
  console.log('Mobile layout, keyboard clearance, touch inertia and rotation history passed.')

  await page.goto(new URL('integrate/', home).href)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.scrollingElement).overscrollBehavior),
    'none',
  )
  const next = page.getByRole('button', { name: 'Continue' })
  const pick = async (value) => {
    const input = page.locator('input[value="' + value + '"]')
    await page.locator('label').filter({ has: input }).tap()
    assert(await input.isChecked())
    assert(await next.isEnabled())
  }
  assert(await next.isDisabled())
  const bottom = await next.evaluate((el) => el.getBoundingClientRect().bottom)
  assert(bottom <= 844 && bottom >= 810)
  await pick('prompt')
  await page.locator('.artwork.isolated').waitFor()
  await pick('live')
  await page.getByText(/Live input/).waitFor()
  assert.equal(await next.evaluate((el) => el.getBoundingClientRect().bottom), bottom)
  await pick('prompt')
  await next.tap()
  await pick('build')
  await page.locator('.artwork.collection').waitFor()
  await next.tap()
  assert(await page.locator('input[value="unreal"]').isDisabled())
  await page.getByRole('button', { name: 'Back' }).tap()
  assert(await page.locator('input[value="build"]').isChecked())
  await pick('now')
  await next.tap()
  await page.getByRole('button', { name: 'Download ZIP' }).waitFor()
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.getByRole('button', { name: 'Start over' }).tap()
  await pick('live')
  await page.getByText(/Live input/).waitFor()
  console.log('Touch selection updates the preview and waits for Continue, including after Back.')
} finally {
  await browser.close()
}
