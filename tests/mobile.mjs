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
  await testHomepage(page, home)
  await testNavigation(page, home)
  await page.goto(new URL('editor/?controller=switch-2', home).href)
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
  const next = page.locator('.advance')
  const pick = async (value) => {
    const input = page.locator('input[value="' + value + '"]')
    await page.locator('label').filter({ has: input }).tap()
    assert(await input.isChecked())
    assert(await next.isEnabled())
  }
  assert(await next.isDisabled())
  const bottom = await next.evaluate((el) => el.getBoundingClientRect().bottom)
  assert(bottom <= 844 && bottom >= 810)
  await pick('build')
  await page.locator('.artwork.collection').waitFor()
  await pick('runtime')
  await page.getByText(/Live input/).waitFor()
  assert.equal(await next.evaluate((el) => el.getBoundingClientRect().bottom), bottom)
  await next.tap()
  await pick('godot')
  await page.getByText(/Idle and pressed/).waitFor()
  await next.tap()
  await pick('diagram')
  await page.getByText('One diagram per device').waitFor()
  await page.getByRole('button', { name: 'Back' }).tap()
  assert(await page.locator('input[value="godot"]').isChecked())
  await pick('react')
  await next.tap()
  await page.getByRole('heading', { name: 'React viewer' }).waitFor()
  assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight))
  const example = page.locator('summary').filter({ hasText: 'React example' })
  const top = await example.evaluate((el) => el.getBoundingClientRect().top)
  await example.tap()
  await page.getByRole('button', { name: 'Copy GameControls.jsx' }).waitFor()
  assert.equal(await example.evaluate((el) => el.getBoundingClientRect().top), top)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await example.tap()
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.getByRole('button', { name: 'Start over' }).tap()
  await pick('now')
  assert.equal(await next.innerText(), 'Open editor')
  await next.tap()
  await page.waitForURL('**/editor/')
  console.log('Touch selection updates the preview and waits for Continue, including after Back.')
} finally {
  await browser.close()
}

async function testHomepage(page, home) {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto(home)
  const theme = page.getByRole('button', { name: 'Dark mode' })
  await theme.waitFor()
  const palette = (dark) =>
    page.waitForFunction(
      (dark) =>
        document.querySelector('.theme-toggle').getAttribute('aria-pressed') === String(dark) &&
        getComputedStyle(document.querySelector('.art svg')).stroke ===
          (dark ? 'rgb(250, 249, 245)' : 'rgb(18, 18, 18)'),
      dark,
    )
  await palette(true)
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await palette(false)
  await theme.tap()
  await page.reload()
  await palette(true)
  await theme.tap()
  await palette(false)
  const corner = await theme.boundingBox()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  assert.deepEqual(await theme.boundingBox(), corner)
  assert.equal(await theme.evaluate((el) => getComputedStyle(el).mixBlendMode), 'difference')
  await theme.tap()
  await palette(true)
  assert.deepEqual(await theme.boundingBox(), corner)
  await theme.tap()
  await palette(false)
  await page.evaluate(() => scrollTo(0, 0))
  assert(
    await page.evaluate(() => {
      const footer = document.querySelector('footer')
      return (
        document.querySelector('.scene').offsetHeight >= innerHeight &&
        Math.abs(footer.getBoundingClientRect().bottom - document.documentElement.scrollHeight) < 1 &&
        getComputedStyle(footer).backgroundColor ===
          getComputedStyle(document.documentElement).backgroundColor &&
        [...document.links].every((link) => {
          const style = getComputedStyle(link)
          if (link.matches('.launch')) return style.textDecorationLine === 'none'
          return (
            style.textDecorationLine === 'underline' &&
            parseFloat(style.textUnderlineOffset) < parseFloat(style.fontSize) * 0.15
          )
        })
      )
    }),
  )
  const session = await page.context().newCDPSession(page)
  async function swipe(svg, dx, dy, turn = false) {
    // Rotation replaces the SVG each frame. Measure its stable mount point.
    const box = await svg.locator('..').boundingBox()
    const touch = (type, t = 0) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd'
            ? []
            : [
                {
                  x: box.x + box.width / 2 + (turn ? Math.min(1, t * 4) : t) * dx,
                  y: box.y + box.height / 2 + (turn ? Math.max(0, (t - 0.25) / 0.75) : t) * dy,
                },
              ],
      })
    await touch('touchStart')
    for (const t of [0.05, 0.1, 0.16, 0.28, 0.4, 0.6, 0.8, 1]) await touch('touchMove', t)
    // Lift after the gesture stops, so the next measurement excludes momentum.
    await page.waitForTimeout(140)
    await touch('touchEnd')
  }
  await page.locator('.pro [data-live]').waitFor()
  const hero = page.locator('.pro svg')
  const heroYaw = await hero.getAttribute('data-yaw')
  await swipe(hero, 65, 0)
  const rotated = await hero.getAttribute('data-yaw')
  assert.notEqual(rotated, heroYaw)
  assert.equal(await page.evaluate(() => scrollY), 0)
  const cap = page.locator('.w svg')
  const keyYaw = await cap.getAttribute('data-yaw')
  await swipe(cap, 60, 0)
  assert.notEqual(await cap.getAttribute('data-yaw'), keyYaw)
  await swipe(hero, 4, -160)
  await page.waitForFunction(() => scrollY > 75)
  assert.equal(await hero.getAttribute('data-yaw'), rotated)
  const demo = page.locator('[data-feature="angles"]')
  await demo.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await demo.locator('[data-camera]').waitFor({ state: 'attached' })
  assert(await demo.locator('[data-camera]').isHidden())
  const model = demo.locator('.sample svg')
  const pose = () => model.evaluate((el) => [el.dataset.yaw, el.dataset.pitch])
  const initial = await pose()
  const top = await page.evaluate(() => scrollY)
  await swipe(model, 7, -138)
  await page.waitForFunction((start) => scrollY > start + 65, top)
  assert.deepEqual(await pose(), initial, 'Vertical swipes must scroll without tilting the model')
  await demo.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await swipe(model, 64, -135, true)
  const turned = await pose()
  assert.notEqual(turned[0], initial[0], 'Horizontal motion starts rotation')
  assert.notEqual(turned[1], initial[1], 'Rotation keeps both axes when the finger turns vertically')
  assert.equal(await page.evaluate(() => scrollY), top)
  await swipe(model, 65, -135)
  await page.waitForFunction((start) => scrollY > start + 65, top)
  assert.deepEqual(await pose(), turned, 'A fresh diagonal scroll must not rotate')
  await session.detach()
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  console.log('Home theme, link styles, full viewport and touch scrolling over models passed.')
}

async function testNavigation(page, home) {
  const theme = page.locator('[data-appearance]')
  const palette = async (path, dark) => {
    await page.waitForURL((url) => url.pathname === new URL(path, home).pathname)
    await page.waitForFunction(
      (expected) => document.documentElement.classList.contains('dark') === expected,
      dark,
    )
    const logo = page.locator('.brand img, .wordmark img, .intro img').first()
    assert.equal(
      await logo.evaluate(async (el) => {
        await el.decode()
        return el.currentSrc
      }),
      new URL('mark.svg', home).href,
    )
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  }
  await page.evaluate(() => scrollTo(0, 0))
  await theme.tap()
  await page.locator('.resources a[href="./examples/"]').tap()
  await palette('examples/', true)
  await page.locator('.example-art svg[stroke="#faf9f5"]').first().waitFor()
  await page.locator('.open-editor').tap()
  await palette('editor/', true)
  await page.getByRole('button', { name: 'Light mode' }).waitFor()
  await theme.tap()
  await palette('editor/', false)
  await page.locator('.brand').tap()
  await palette('./', false)
  await page.locator('.scene .outline').tap()
  await palette('integrate/', false)
  await theme.tap()
  await page.locator('header a[href="../docs/"]').tap()
  await palette('docs/', true)
  await theme.tap()
  await page.reload()
  await palette('docs/', false)
  console.log('Logo decoding and theme persistence across all five routes passed.')
}
