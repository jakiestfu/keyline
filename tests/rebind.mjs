import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  await page.setContent('<main style="width:620px"><div id="viewer"></div><input /></main>')
  const core = readFileSync('apps/site/public/downloads/core.js').toString('base64')
  await page.evaluate(async (src) => {
    const { mount } = await import(src)
    window.events = []
    window.changes = []
    window.requests = []
    window.source = [
      { id: 'equip', label: 'Equip', key: 'e' },
      { label: 'Jump', key: 'j' },
    ]
    window.pad = {
      index: 0,
      connected: true,
      id: 'test',
      mapping: 'standard',
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
      axes: [0, 0, 0, 0],
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    window.options = {
      rebind: true,
      interactive: true,
      rotatable: true,
      onRebindChange: (t) => changes.push(t),
      onRebind: (r) => requests.push(r),
    }
    for (const name of ['controls-rebind', 'controls-rebind-change', 'controls-input'])
      document.addEventListener(name, (e) => events.push([name, e.detail]))
    window.view = mount(document.querySelector('#viewer'), source, options)
  }, 'data:text/javascript;base64,' + core)
  const equip = page.getByRole('button', { name: /Rebind Equip/ })
  const waiting = () => page.evaluate(() => view.getRebinding())
  const requests = () => page.evaluate(() => window.requests)
  await equip.click()
  const target = { id: 'equip', label: 'Equip', conflicts: [] }
  assert.deepEqual(await waiting(), target)
  await page.locator('[data-rebinding]').waitFor()
  await page.evaluate(() => {
    for (const init of [{ repeat: true }, { isComposing: true }])
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', ...init }))
    view.update(
      source.map((a) => ({ ...a })),
      { ...options },
    )
  })
  assert.deepEqual(await waiting(), target)
  await page.keyboard.press('j')
  const request = {
    ...target,
    device: 'keyboard',
    code: 'KeyJ',
    conflicts: [{ id: '1', label: 'Jump' }],
    bindings: [
      { id: 'equip', label: 'Equip', code: 'KeyJ' },
      { label: 'Jump', key: 'j' },
    ],
  }
  assert.deepEqual(await requests(), [request])
  assert.deepEqual(await page.evaluate(() => changes), [target, null])
  assert.deepEqual(await page.evaluate(() => events), [
    ['controls-rebind-change', target],
    ['controls-rebind-change', null],
    ['controls-rebind', request],
  ])
  assert.equal(await page.evaluate(() => view.getDescription().actions[0].inputs[0].id), 'KeyE')
  await page.evaluate(() => view.update(source, { ...options, rebind: { conflict: 'block' } }))
  await equip.press('Enter')
  await page.keyboard.press('j')
  assert.deepEqual((await waiting()).conflicts, [{ id: '1', label: 'Jump' }])
  assert.match(await page.locator('[data-rebinding]').innerText(), /In use.*Jump/)
  assert.equal((await requests()).length, 1)
  assert.equal((await waiting()).id, 'equip')
  await page.keyboard.press('Escape')
  assert.equal(await waiting(), null)
  await equip.press('Space')
  await page.keyboard.press('Tab')
  assert.equal(await waiting(), null)
  await equip.click()
  await page.locator('input').fill('typing')
  assert.equal(await waiting(), null)
  assert.equal((await requests()).length, 1)
  await page.evaluate(() => {
    pad.buttons[0].value = 1
    view.beginRebind('1')
  })
  await page.waitForTimeout(80)
  assert.equal((await waiting()).id, '1')
  await page.evaluate(() => (pad.buttons[7].value = 0.65))
  await page.waitForFunction(() => requests.length === 2)
  assert.deepEqual((await requests())[1].gamepad, { button: 'rt' })
  await page.evaluate(() => {
    view.beginRebind('equip')
    pad.axes[2] = 0.9
  })
  await page.waitForFunction(() => requests.length === 3)
  assert.deepEqual((await requests())[2].gamepad, { stick: 'right' })
  await page.evaluate(() =>
    view.update(source, {
      ...options,
      rebind: { hint: false },
      input: 'manual',
      accessibility: { text: true },
    }),
  )
  await equip.click()
  assert.equal(await page.locator('[data-rebinding]').count(), 0)
  await page.evaluate(() => view.press('KeyZ'))
  assert.equal((await requests())[3].code, 'KeyZ')
  await page.evaluate(() => {
    view.beginRebind('equip')
    view.update(source, { rebind: false })
  })
  assert.equal(await waiting(), null)
  await page.evaluate(() => {
    view.update(source, options)
    view.beginRebind('equip')
    view.destroy()
  })
  await page.keyboard.press('k')
  assert.equal((await requests()).length, 4)
  assert.equal(await waiting(), null)
  assert.equal(await page.locator('[data-rebinding]').count(), 0)
  if (process.env.URL) {
    await page.goto(new URL('editor/', process.env.URL).href)
    await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const json = page.getByRole('textbox', { name: 'Bindings JSON' })
    const map = async () => JSON.parse(await json.inputValue())
    const original = await map()
    await button('Accessibility').click()
    await page.getByRole('switch', { name: 'Rebind controls' }).click()
    await page.getByRole('combobox', { name: 'Input conflicts' }).click()
    await page.getByRole('option', { name: 'Replace existing' }).click()
    await button('Close').click()
    await page.getByRole('button', { name: /Rebind Equip/ }).click()
    await page.locator('[data-rebinding]').waitFor()
    await page.keyboard.press('r')
    await page.locator('[data-rebinding]').waitFor({ state: 'detached' })
    await page.waitForFunction(() => document.querySelector('textarea').value.includes('KeyR'))
    const after = await map()
    assert.equal(after.find((b) => b.label === 'Equip').code, 'KeyR')
    assert.deepEqual(
      after.find((b) => b.label === 'Reload'),
      { label: 'Reload', gamepad: { button: 'west' } },
    )
    await button('Undo').click()
    assert.deepEqual(await map(), original)
  }
  assert.deepEqual(errors, [])
  console.log('Rebinding passed for pointer, keyboard, manual inputs, gamepads, state and cleanup.')
} finally {
  await browser.close()
}
