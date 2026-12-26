import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e))
  page.setDefaultTimeout(6000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const check = (name) => page.getByRole('switch', { name })
  await page.goto(new URL('editor/', process.env.URL || 'http://127.0.0.1:5173/').href)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  const field = page.getByRole('textbox', { name: 'Bindings JSON' })
  const text = await field.inputValue()
  await field.press('Tab')
  assert.equal(await field.inputValue(), text)
  assert(await button('Import JSON').evaluate((el) => el === document.activeElement))
  await page.keyboard.press('Tab')
  assert(await button('Download JSON').evaluate((el) => el === document.activeElement))
  await page.keyboard.press('Tab')
  assert(await button('Reset').evaluate((el) => el === document.activeElement))
  await field.fill('[')
  assert.equal(await field.getAttribute('aria-invalid'), 'true')
  assert.equal(
    await field.getAttribute('aria-describedby'),
    await page.getByRole('alert').getAttribute('id'),
  )
  await field.fill(text)
  await button('Accessibility').click()
  for (const name of [
    'Show controls as text',
    'Input tester',
    'Announce input changes',
    'High contrast',
    'Larger labels',
  ])
    await check(name).click()
  await button('Close').click()
  const drawing = page.locator('.drawing')
  await drawing.getByRole('list').waitFor()
  assert.equal(await drawing.getByRole('img').count(), 0)
  assert.equal(await drawing.locator('mask').count(), 0)
  await drawing.getByRole('button', { name: /Try, Equip/ }).press('Enter')
  assert.match(await drawing.locator('[data-readout]').innerText(), /Preview.*Equip/)
  await button('Rotate in 3D').click()
  const right = button('Rotate right')
  await right.press('ArrowRight')
  const yaw = () => drawing.locator(':scope > svg').getAttribute('data-yaw')
  assert.equal(await yaw(), '15')
  await page.waitForTimeout(150)
  assert(await right.evaluate((e) => e === document.activeElement))
  await right.press('Home')
  assert.equal(await yaw(), '0')
  await right.click()
  assert.equal(await yaw(), '15')
  await button('JS').click()
  assert.match(await page.locator('pre.source').textContent(), /"tester": true/)
  await button('Add to game').click()
  const download = page.waitForEvent('download')
  await button('Download JS example').click()
  const files = unzipSync(readFileSync(await (await download).path()))
  const description = JSON.parse(Buffer.from(files['controls.accessibility.json']).toString())
  assert.equal(Buffer.from(files['controls.alt.txt']).toString().trim(), description.alt)
  await button('Close').click()
  for (const width of [320, 375, 768, 920, 1280]) {
    await page.setViewportSize({ width, height: 760 })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert(await button('Accessibility').isVisible())
  }
  await page.goto('about:blank')
  await page.setContent('<main style="width:480px"><div id="test"></div><input></main>')
  const core = readFileSync('apps/site/public/downloads/core.js').toString('base64')
  await page.evaluate(async (src) => {
    const { mount } = await import(src)
    window.log = []
    const root = document.querySelector('#test')
    root.addEventListener('controls-input', (e) => log.push(e.detail))
    window.pads = []
    Object.defineProperty(navigator, 'getGamepads', { value: () => pads })
    window.source = [
      { id: 'click', label: 'Sprint', gamepad: { button: 'ls' } },
      { id: 'move', label: 'Move', gamepad: { stick: 'left' } },
      { id: 'jump', label: 'Jump', key: 'j', gamepad: { button: 'south' } },
      { id: 'test', label: 'Special', chord: ['ShiftLeft', 'KeyE'] },
      { id: 'fire', label: 'Fire', key: 'f', gamepad: { button: 'rt' } },
    ]
    window.config = {
      layout: 'ansi',
      interactive: true,
      accessibility: { tester: true, announcements: 'actions' },
    }
    window.view = mount(root, source, config)
  }, 'data:text/javascript;base64,' + core)
  const readout = page.locator('[data-readout]')
  const status = page.getByRole('status')
  assert.equal(await page.locator('mask').count(), 1)
  await page.emulateMedia({ forcedColors: 'active' })
  await page.waitForFunction(() => !document.querySelector('mask'))
  await page.emulateMedia({ forcedColors: 'none' })
  await page.waitForFunction(() => !!document.querySelector('mask'))
  await page.keyboard.down('Shift')
  assert.doesNotMatch(await readout.innerText(), /Special/)
  await page.keyboard.down('e')
  assert.match(await readout.innerText(), /Special/)
  await page.locator('[data-preview]').first().focus()
  await page.keyboard.up('Shift')
  await page.keyboard.up('e')
  assert.equal(await page.locator('[data-pressed]').count(), 0)
  await page.locator('[data-preview]').first().click()
  await page.evaluate(() => view.clear())
  assert.equal(await page.locator('[data-pressed]').count(), 0)
  await page.locator('input').press('f')
  assert.equal(await page.evaluate(() => log.some((e) => e.id === 'KeyF')), false)
  await page.evaluate(() => {
    view.update(source, { ...config, device: 'gamepad', controller: 'dualsense' })
    document.activeElement.blur()
    pads.push({
      connected: true,
      index: 0,
      id: 'DualSense',
      mapping: 'standard',
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
      axes: [0, 0, 0, 0],
    })
  })
  await page.locator('[data-list]').focus()
  await page.keyboard.down('j')
  // One physical input updates the diagram and its badge, with one announcement.
  assert.equal(await page.locator('[data-input=south][data-pressed]').count(), 2)
  assert.equal(await page.locator('[data-input=south][data-kind=badge][data-pressed]').count(), 1)
  await page.keyboard.up('j')
  await page.evaluate(() => {
    pads[0].axes[0] = 0.65
    pads[0].buttons[10].value = 1
  })
  await page.waitForFunction(() =>
    ['move', 'button'].every((gesture) => log.some((e) => e.id === 'ls' && e.gesture === gesture)),
  )
  assert.deepEqual(
    await page.evaluate(() =>
      log
        .filter((e) => e.id === 'ls')
        .map((e) => e.actions[0])
        .sort(),
    ),
    ['click', 'move'],
  )
  await page.evaluate(() => {
    pads[0].axes[0] = 0
    pads[0].buttons[10].value = 0
    pads[0].buttons[7].value = 0.63
  })
  await page.waitForFunction(() => document.querySelector('meter').value === 0.63)
  await page.getByRole('button', { name: /Try, Fire/ }).click()
  assert.equal(await page.locator('meter').evaluate((el) => el.value), 0.63)
  await page.evaluate(() => (pads[0].buttons[7].value = 0.4))
  await page.waitForFunction(() => document.querySelector('meter').value === 0.4)
  await page.evaluate(() => {
    const opts = { ...config, device: 'gamepad', controller: 'dualsense' }
    view.update(source, { ...opts, accessibility: { text: true } })
    view.update(source, opts)
  })
  assert.equal(await page.locator('meter').evaluate((el) => el.value), 0.4)
  await page.evaluate(() => (pads[0].buttons[7].value = 0))
  await page.waitForFunction(() =>
    document.querySelector('[role=status]').textContent.includes('peak 63%'),
  )
  assert.match(await status.innerText(), /Fire/)
  await page.evaluate(() => {
    view.update(source, { ...config, device: 'auto' })
    view.use({ device: 'gamepad', controller: 'switch-2' })
  })
  assert.match(await page.evaluate(() => view.getDescription().alt), /Jump — B button/)
  await page.evaluate(() => {
    view.destroy()
  })
  assert.equal(await page.locator('#test > *').count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    'Accessibility checks passed for keyboard, camera focus, tester, gestures, travel, device switching, exports and cleanup.',
  )
} finally {
  await browser.close()
}
