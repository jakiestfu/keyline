import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import manifest from '../package.json' with { type: 'json' }
import keymap from './keymap.json' with { type: 'json' }
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const errors = []
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(message.text())
  })
  await page.addInitScript(() => {
    window.pads = []
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads })
  })
  await page.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await page.locator('.w [data-live]').waitFor()
  const home = page.url()
  const openEditor = () => page.getByRole('link', { name: 'Open editor' }).click()
  const w = page.locator('.w [data-input="KeyW"]')
  assert.equal(await page.locator('.art [data-pressed]').count(), 0)
  await page.keyboard.down('w')
  assert.equal(await w.getAttribute('data-pressed'), '')
  await page.keyboard.up('w')
  assert.equal(await w.getAttribute('data-pressed'), null)
  const yawOf = (name) => page.locator(`[data-view="${name}"] svg`).getAttribute('data-yaw')
  const positions = () =>
    page.locator('.art .float').evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).translate))
  const initialPositions = await positions()
  await page.mouse.move(100, 100)
  await page.mouse.move(1300, 760, { steps: 6 })
  assert.deepEqual(await positions(), initialPositions)
  const dragHome = async (name) => {
    const root = page.locator(`[data-view="${name}"]`)
    const yaw = await yawOf(name)
    const { x, y, width, height } = await root.boundingBox()
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.locator(`[data-view="${name}"][data-live]`).waitFor()
    await page.mouse.down()
    await page.mouse.move(x + width / 2 + 30, y + height / 2 + 10, { steps: 3 })
    await page.mouse.up()
    await page.waitForFunction(
      ([id, before]) => {
        const svg = document.querySelector(`[data-view="${id}"] svg`)
        return svg && svg.dataset.yaw !== before
      },
      [name, yaw],
    )
  }
  const right = await yawOf('joy-right')
  const adjacent = await yawOf('a')
  await dragHome('joy-left')
  assert.equal(await yawOf('joy-right'), right)
  await dragHome('w')
  assert.equal(await yawOf('a'), adjacent)
  for (const name of ['joy-right', 'pro', 'dual']) await dragHome(name)
  await openEditor()
  await page.locator('.brand').click()
  await page.waitForURL(home)
  await page.locator('.w [data-live]').waitFor()
  const south = page.locator('.pro [data-input="south"]')
  await page.evaluate(() => {
    window.pads = [
      {
        id: 'Test controller',
        index: 0,
        connected: true,
        mapping: 'standard',
        buttons: [{ pressed: true, value: 1 }],
        axes: [0, 0, 0, 0],
      },
    ]
    window.dispatchEvent(new Event('gamepadconnected'))
  })
  await page.locator('.pro [data-input="south"][data-pressed]').waitFor({ state: 'attached' })
  assert.equal(await south.getAttribute('fill'), '#121212')
  await page.evaluate(() => {
    window.pads[0].buttons[0] = { pressed: false, value: 0 }
  })
  await page.locator('.art [data-pressed]').first().waitFor({ state: 'detached' })
  assert.equal(await south.getAttribute('fill'), null)
  await page.evaluate(() => {
    window.pads = []
  })
  await openEditor()
  await page.waitForURL('**/editor/')
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  const svg = page.locator('.drawing>svg')
  await svg.waitFor()
  await page.locator('img[src$="mark.svg"]').evaluate((img) => img.decode())
  const screen = async (name) => {
    await page.waitForTimeout(150)
    await page.screenshot({ path: '/tmp/input-' + name + '.png', fullPage: true })
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  const choose = async (name) => {
    await page.getByLabel('Device', { exact: true }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  const key = (name) => svg.locator('[data-input="' + name + '"]')
  const pressed = async (id) => key(id).first().getAttribute('data-pressed')
  const inspect = button('Inspect controllers')
  await inspect.click()
  const inspector = page.getByRole('dialog', { name: 'Connected controllers' })
  await inspector.getByText('No controller detected').waitFor()
  await page.evaluate(() => {
    window.pads = [
      null,
      {
        connected: true,
        index: 1,
        id: 'Xbox Pro (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
        mapping: 'standard',
        axes: [0, 0],
        buttons: [{ value: 0 }],
      },
    ]
  })
  await inspector.getByText('Xbox Pro', { exact: true }).waitFor()
  await inspector.getByText(/High confidence/).waitFor()
  const details = button('Details')
  const hardware = inspector.getByText('045e / 0b13')
  assert.equal(await details.getAttribute('aria-expanded'), 'false')
  assert.equal(await hardware.isVisible(), false)
  await screen('inspector')
  await inspector.screenshot({ path: '/tmp/input-device-inspector.png' })
  await details.focus()
  await page.keyboard.press('Enter')
  assert.equal(await details.getAttribute('aria-expanded'), 'true')
  await inspector.getByText('Vendor and product IDs').waitFor()
  await hardware.waitFor()
  await details.click()
  assert.equal(await hardware.isVisible(), false)
  await button('Copy details').click()
  const report = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))
  assert.equal(report.profile, 'xbox')
  assert.equal(report.name, 'Xbox Pro')
  assert.equal(report.connection, 'unknown')
  await page.evaluate(() => {
    window.pads[0] = {
      connected: true,
      index: 0,
      id: 'Other <b>controller</b>',
      mapping: '',
      buttons: [],
      axes: [],
    }
  })
  await inspector.getByRole('heading', { name: 'Other <b>controller</b>', exact: true }).waitFor()
  await inspector.getByText(/Live input needs/).waitFor()
  assert.equal(await inspector.locator('b').count(), 0)
  await page.setViewportSize({ width: 320, height: 720 })
  await screen('inspector-mobile')
  assert(await inspector.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.evaluate(() => {
    window.pads[0] = null
  })
  await inspector.getByText('Live input needs', { exact: false }).waitFor({ state: 'hidden' })
  const use = button('Use Xbox Series')
  const sameRow = await inspector.locator('.inspector-actions').evaluate((el) => {
    const tops = Array.from(el.querySelectorAll('button'), (b) => b.getBoundingClientRect().top)
    return Math.max(...tops) - Math.min(...tops) < 2
  })
  assert(sameRow)
  await use.click()
  await inspector.waitFor({ state: 'hidden' })
  await page.getByLabel('Device', { exact: true }).getByText('Xbox Series').waitFor()
  await page.setViewportSize({ width: 1400, height: 900 })
  await button('JS').click()
  await button('Copy code').click()
  const generated = await page.evaluate(() => navigator.clipboard.readText())
  assert(
    generated.includes('"controller": "xbox"') &&
      !generated.includes('Xbox Pro') &&
      !generated.includes('0b13'),
  )
  await button('React').click()
  await button('Copy code').click()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /<Viewer/)
  await button('CLI').click()
  await button('Copy code').click()
  const shell = await page.evaluate(() => navigator.clipboard.readText())
  const payload = JSON.parse(shell.split('\n').slice(1, -1).join('\n'))
  assert.equal(payload.options.controller, 'xbox')
  assert(payload.controls.length)
  await button('JS').click()
  await button('Bindings').click()
  await inspect.click()
  await page.evaluate(() => {
    window.pads = []
  })
  await inspector.getByText('No controller detected').waitFor()
  await page.keyboard.press('Escape')
  await inspector.waitFor({ state: 'hidden' })
  // Radix restores focus on the next task after the dialog unmounts.
  await inspect.and(page.locator(':focus')).waitFor()
  await choose('MacBook')
  await page.mouse.click(620, 450)
  const checkFitted = async () => {
    assert.equal(await button('Fitted').getAttribute('aria-pressed'), 'true')
    assert.equal(await svg.getAttribute('data-yaw'), null)
    assert.equal(await svg.locator('mask[id^="fit-"]').count(), 1)
    assert.equal(await svg.locator('[mask^="url(#fit-"] [data-bound]').count(), 0)
  }
  await checkFitted()
  await screen('initial')
  await page.keyboard.down('e')
  assert.equal(await pressed('KeyE'), '')
  assert.equal(await key('KeyE').getAttribute('fill'), '#121212')
  await page.keyboard.up('e')
  assert.equal(await pressed('KeyE'), null)
  await key('KeyW').hover()
  await page.mouse.down()
  assert.equal(await pressed('KeyW'), '')
  await page.mouse.up()
  assert.equal(await pressed('KeyW'), null)
  const editor = page.getByLabel('Bindings JSON')
  const saved = await editor.inputValue()
  await editor.fill('[')
  assert(await page.getByRole('alert').isVisible())
  assert(await button('Add to game').isDisabled())
  await page.keyboard.down('e')
  assert.equal(await pressed('KeyE'), null)
  await page.keyboard.up('e')
  await editor.fill('[{"key":"f","label":"Fish"}]')
  assert.equal(await key('KeyF').getAttribute('data-bound'), '')
  await button('JS').click()
  await button('Copy code').click()
  assert((await page.evaluate(() => navigator.clipboard.readText())).includes('Fish'))
  await button('Bindings').click()
  await editor.fill(saved)
  await button('Single').click()
  await page.getByLabel('Action', { exact: true }).click()
  await page.getByRole('option', { name: 'Equip' }).click()
  await button('Rotate in 3D').click()
  await svg.locator('[data-kind="cap"][data-input="KeyE"]').waitFor()
  assert.equal(await svg.locator('[data-kind="cap"]').count(), 1)
  assert.equal(await svg.locator('[data-input]').count(), 1)
  await button('Fitted').click()
  await choose('Joy-Con 2 pair')
  await button('Rotate in 3D').click()
  await button('Left').click()
  assert.equal(await key('ls').count(), 1)
  assert.equal(await key('rs').count(), 0)
  await button('Right').click()
  assert.equal(await key('ls').count(), 0)
  assert.equal(await key('rs').count(), 1)
  await button('JS').click()
  await button('Copy code').click()
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /"joyCon": "right"/)
  await button('Bindings').click()
  await button('Fitted').click()
  await choose('Switch 2 Pro')
  await button('Rotate in 3D').click()
  await svg.locator('[data-kind="mesh"]').first().waitFor()
  await button('Triggers').click()
  await button('Rear quarter').click()
  await button('Close trigger settings').click()
  await button('Shoulders').click()
  assert.equal(await svg.locator('[data-shoulder="rt"]').count(), 1)
  assert.equal(await button('Rotate in 3D').getAttribute('aria-pressed'), 'false')
  await button('Left').click()
  assert.equal(await svg.locator('[data-shoulder="lt"]').count(), 1)
  assert(!(await svg.textContent()).includes('Sprint'))
  await button('Both').click()
  assert.equal(await svg.locator('[data-shoulder]').count(), 2)
  await button('Right').click()
  await page.keyboard.down('ShiftLeft')
  assert.equal(await pressed('rt'), '')
  await page.keyboard.up('ShiftLeft')
  await button('JS').click()
  await button('Copy code').click()
  const shoulderCode = await page.evaluate(() => navigator.clipboard.readText())
  assert(
    shoulderCode.includes('"view": "quarter"') &&
      shoulderCode.includes('"angle": 38') &&
      shoulderCode.includes('"elevation": 20') &&
      !shoulderCode.includes('"tilt"') &&
      shoulderCode.includes('"zoom": 2.5') &&
      shoulderCode.includes('"display": "only"') &&
      shoulderCode.includes('"focus": "rt"'),
  )
  await button('Bindings').click()
  await editor.fill(
    '[{"label":"Guard","key":"q","gamepad":{"button":"lb"}},{"label":"Chat","key":"c","gamepad":{"button":"c"}}]',
  )
  await button('Left').click()
  await page.keyboard.down('q')
  assert.equal(await pressed('lb'), '')
  await page.keyboard.up('q')
  assert.equal(await pressed('lb'), null)
  await editor.fill(saved)
  await button('Right').click()
  await choose('Joy-Con 2 pair')
  await choose('Switch 2')
  assert.equal(await svg.locator('[data-shoulder="rt"]').count(), 1)
  await button('Fitted').click()
  await choose('Xbox Series')
  await checkFitted()
  await screen('pad')
  await choose('DualSense')
  await screen('ps')
  await button('Triggers').click()
  const panel = page.getByRole('group', { name: 'Trigger settings' })
  await panel.locator('select').first().selectOption('only')
  await panel.getByLabel('Right travel', { exact: true }).fill('60')
  assert.equal(await button('Quarter').getAttribute('aria-pressed'), 'true')
  assert.equal(await panel.getByLabel('Angle', { exact: true }).inputValue(), '38')
  await panel.getByLabel('Zoom', { exact: true }).fill('190')
  await panel.getByLabel('Elevation', { exact: true }).fill('19')
  assert.equal(await key('south').count(), 0)
  assert.equal(await pressed('rt'), '')
  await panel.getByLabel('Elevation', { exact: true }).fill('20')
  await screen('trigger-options')
  for (const [preset, angle] of [
    ['Low quarter', '26'],
    ['High quarter', '44'],
    ['Rear', '0'],
  ]) {
    await button(preset).click()
    assert.equal(await panel.getByLabel('Angle', { exact: true }).inputValue(), angle)
    assert.equal(await panel.getByLabel('Right travel', { exact: true }).inputValue(), '60')
  }
  await button('Isometric').click()
  assert.equal(await panel.locator('input[aria-label="Tilt"]').count(), 0)
  assert.equal(await svg.locator('mask').count(), 1)
  await panel.getByLabel('Fade', { exact: true }).fill('0')
  assert.equal(await svg.locator('mask').count(), 0)
  await button('Straight on').click()
  await button('Rear quarter').click()
  await panel.getByLabel('Angle', { exact: true }).fill('42')
  await button('Side').click()
  await button('Front only').click()
  assert.equal(await svg.locator('[data-shoulder]').count(), 0)
  assert.equal(await key('rt').getAttribute('data-kind'), 'badge')
  assert.equal(await key('rb').count(), 1)
  await button('Reset triggers').click()
  await button('Close trigger settings').click()
  await button('Shoulders').click()
  const trigger = svg.locator('[data-input="rt"][data-kind="lever"]')
  const cap = trigger.locator('path').first()
  const housing = svg.locator('[data-shoulder="rt"] g[stroke-width="1.45"] path').first()
  const viewport = () => svg.locator('[data-shoulder="rt"] svg').getAttribute('viewBox')
  const before = await cap.getAttribute('d')
  const fixed = await housing.getAttribute('d')
  const crop = await viewport()
  assert.equal(await cap.getAttribute('fill-rule'), 'evenodd')
  assert(
    await cap.evaluate((path) => {
      const { x, y, width, height } = path.getBBox()
      let visible = 0
      for (let i = x; i < x + width; i += 3)
        for (let j = y; j < y + height; j += 3) if (path.isPointInFill(new DOMPoint(i, j))) visible++
      return visible > 40
    }),
  )
  await trigger.hover()
  await page.mouse.down()
  assert.equal(await key('rt').count(), 1)
  assert.equal(await svg.locator('[data-input="rt"][data-pressed]').count(), 1)
  assert.notEqual(await cap.getAttribute('d'), before)
  assert.equal(await viewport(), crop)
  assert.equal(await housing.getAttribute('d'), fixed)
  await page.mouse.up()
  assert.equal(await pressed('rt'), null)
  await page.setViewportSize({ width: 320, height: 790 })
  await button('Triggers').click()
  await screen('small-triggers')
  await button('Close trigger settings').click()
  await button('Fitted').click()
  await page.setViewportSize({ width: 1400, height: 900 })
  await button('Rotate in 3D').click()
  await svg.locator('[data-kind="mesh"]').first().waitFor()
  assert.equal(await svg.locator('[data-input="rt"][data-kind="mesh"]').count(), 0)
  assert.equal(await key('rt').getAttribute('data-kind'), 'badge')
  await button('Triggers').click()
  assert.equal(await button('Front only').getAttribute('aria-pressed'), 'true')
  await button('Isometric').click()
  const meshPath = () => key('rt').locator('path').first().getAttribute('d')
  const idle = await meshPath()
  await page.evaluate(() => {
    window.travel = []
    window.addEventListener('controls-travel', (e) => window.travel.push(e.detail))
  })
  await page.keyboard.down('ShiftLeft')
  await page.waitForTimeout(125)
  assert.equal(await key('rt').getAttribute('data-travel'), '1')
  assert.equal(await panel.getByLabel('Right travel', { exact: true }).inputValue(), '100')
  assert.notEqual(await meshPath(), idle)
  await page.keyboard.up('ShiftLeft')
  await page.waitForTimeout(125)
  assert.equal(await meshPath(), idle)
  assert.deepEqual(await page.evaluate(() => window.travel.map((t) => [t.id, t.value])), [
    ['rt', 1],
    ['rt', 0],
  ])
  await page.evaluate(() => {
    window.pads = [
      {
        connected: true,
        index: 0,
        id: 'DualSense',
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({ value: i === 7 ? 0.37 : i === 6 ? 0.12 : 0 })),
      },
    ]
  })
  await page.waitForFunction(
    () => document.querySelector('[data-input="rt"]')?.dataset.travel === '0.37',
  )
  await page.waitForTimeout(110)
  const partial = await meshPath()
  await page.keyboard.down('ShiftLeft')
  await page.waitForTimeout(100)
  assert.equal(await key('rt').getAttribute('data-travel'), '1')
  assert.equal(await key('lt').getAttribute('data-travel'), '0.12')
  assert.notEqual(await meshPath(), partial)
  await page.keyboard.up('ShiftLeft')
  await page.waitForTimeout(110)
  assert.equal(await key('rt').getAttribute('data-travel'), '0.37')
  assert.equal(await meshPath(), partial)
  await screen('live-travel')
  await page.evaluate(() => (window.pads = []))
  await page.waitForFunction(() => document.querySelector('[data-input="rt"]')?.dataset.travel === '0')
  await button('Reset triggers').click()
  await button('Close trigger settings').click()
  const box = await svg.boundingBox()
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 104, cy + 63, { steps: 8 })
  const paths = () =>
    svg.locator('path').evaluateAll((nodes) => nodes.map((el) => el.getAttribute('d')).join(' '))
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  await settle()
  const held = await paths()
  await page.mouse.up()
  await settle()
  assert(held && held === (await paths()), 'Releasing the mouse must preserve the projected lines')
  await screen('rotating')
  assert(Number(await svg.getAttribute('data-yaw')) > 10)
  assert(Number(await svg.getAttribute('data-pitch')) > 5)
  await button('JS').click()
  await button('Copy code').click()
  assert((await page.evaluate(() => navigator.clipboard.readText())).includes('"rotation"'))
  await button('Bindings').click()
  await button('Add to game').click()
  const meshDownload = page.waitForEvent('download')
  await button('Download JS example').click()
  const meshZip = readFileSync(await (await meshDownload).path())
  assert(meshZip.includes('MODEL-LICENSE.txt') && meshZip.length > 200000)
  await button('Close').click()
  await page.mouse.dblclick(cx, cy)
  assert.equal(await svg.getAttribute('data-yaw'), '0')
  await button('Rotate in 3D').click()
  await choose('MacBook')
  await button('Full').click()
  assert.equal(await svg.locator('mask[id^="fit-"]').count(), 0)
  await screen('full')
  await button('Fitted').click()
  await page.getByRole('switch', { name: 'Interactive' }).click()
  await page.keyboard.down('e')
  assert.equal(await pressed('KeyE'), null)
  await page.keyboard.up('e')
  await page.getByRole('switch', { name: 'Interactive' }).click()
  await choose('Auto · last input')
  await page.evaluate(() => {
    window.pads = [
      {
        connected: true,
        mapping: 'standard',
        index: 0,
        id: 'Xbox Controller',
        axes: [0.045, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
      },
    ]
  })
  await page.waitForTimeout(90)
  assert.equal(await key('KeyW').count(), 1)
  for (const n of [0.18, 0.3, 0.5, 0.8]) {
    await page.evaluate((v) => {
      window.pads[0].buttons[7].value = v
    }, n)
    await page.waitForTimeout(55)
  }
  await key('rt').first().waitFor()
  assert.equal(await svg.locator('[data-input="rt"][data-pressed]').count(), 1)
  assert.equal(await key('rt').getAttribute('data-kind'), 'badge')
  assert.equal(await svg.locator('[data-shoulder]').count(), 0)
  assert.equal(await key('rt').getAttribute('data-travel'), '0.8')
  await page.evaluate(() => (window.pads[0].buttons[7].value = 0.44))
  await page.waitForTimeout(80)
  assert.equal(await key('rt').first().getAttribute('data-travel'), '0.44')
  await page.evaluate(() => (window.pads[0].buttons[7].value = 0.02))
  await page.waitForTimeout(85)
  assert.equal(await key('rt').first().getAttribute('data-travel'), '0.02')
  assert.equal(await pressed('rt'), '')
  await page.getByRole('switch', { name: 'Labels' }).click()
  assert.equal(await key('rt').count(), 0)
  await page.getByRole('switch', { name: 'Labels' }).click()
  assert.equal(await pressed('rt'), '')
  await page.keyboard.press('e')
  await page.waitForTimeout(90)
  assert.equal(await key('KeyE').count(), 1)
  await page.evaluate(() => (window.pads[0].buttons[0].value = 1))
  await key('south').first().waitFor()
  assert.equal(await key('south').count(), 2)
  assert.equal(await key('south').last().getAttribute('data-pressed'), '')
  await page.evaluate(() => (window.pads = []))
  await key('KeyE').waitFor()
  await button('Single').click()
  await page.getByLabel('Action', { exact: true }).click()
  await page.getByRole('option', { name: 'Equip' }).click()
  assert.equal(await svg.locator('[data-bound]').count(), 1)
  await button('Dark mode').click()
  await screen('single')
  const download = page.waitForEvent('download')
  await button('Download SVG').click()
  const output = await download
  assert.match(readFileSync(await output.path(), 'utf8'), /<svg.*Equip/)
  await button('Add to game').click()
  await page.getByLabel('Framework', { exact: true }).click()
  await page.getByRole('option', { name: 'React' }).click()
  await button('Copy code').click()
  const react = await page.evaluate(() => navigator.clipboard.readText())
  assert(react.includes('Viewer') && react.includes('"single"'))
  const modules = page.waitForEvent('download')
  await button('Download React example').click()
  const zip = readFileSync(await (await modules).path())
  assert(zip.length > 5000 && zip.includes('GameControls.jsx') && zip.includes('INTEGRATE.md'))
  await page.getByLabel('Framework', { exact: true }).click()
  await page.getByRole('option', { name: 'Vanilla JS' }).click()
  const vanillaZip = page.waitForEvent('download')
  await button('Download JS example').click()
  const example = readFileSync(await (await vanillaZip).path())
  assert(example.includes('index.html') && example.includes('game-controls.js'))
  await button('Close').click()
  await button('Light mode').click()
  await button('Fitted').click()
  await choose('MacBook')
  for (const width of [1024, 901, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await screen(width === 390 ? 'mobile' : String(width))
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const identity = await page.evaluate(async () => {
    const { mount, Keyline } = await import('../downloads/core.js')
    const pad = {
      connected: true,
      index: 0,
      id: 'Xbox Pro (STANDARD GAMEPAD Vendor: 057e Product: 2069)',
      mapping: 'standard',
      axes: [],
      buttons: [{ value: 0 }],
    }
    window.pads = [pad]
    const api = mount(document.createElement('div'), [{ label: 'Jump', gamepad: { button: 'south' } }], {
      device: 'gamepad',
    })
    const profile = api.getGamepad()?.profile
    const auto = api.getDescription().profile
    const live = Keyline.detect()?.profile
    window.pads = []
    await new Promise(requestAnimationFrame)
    const unplugged = api.getGamepad()
    api.destroy()
    return { profile, auto, live, unplugged }
  })
  assert.deepEqual(identity, {
    profile: 'switch-2',
    auto: 'switch-2',
    live: 'switch-2',
    unplugged: null,
  })
  const resets = await page.evaluate(async () => {
    const { mount } = await import('../downloads/core-3d.js')
    const inputs = [{ label: 'Jump', code: 'KeyW', gamepad: { button: 'south' } }]
    return [
      { device: 'keyboard' },
      { device: 'gamepad', controller: 'switch-2', triggers: { view: 'quarter' } },
      { device: 'keyboard', mode: 'single' },
      { device: 'gamepad', controller: 'joy-con-2', joyCon: 'right' },
    ].map((settings) => {
      const el = document.createElement('div')
      const opts = { rotatable: true, labels: false, ...settings }
      const api = mount(el, inputs, opts)
      const svg = () => el.querySelector('svg')
      const outline = () =>
        [
          svg().getAttribute('viewBox'),
          ...Array.from(svg().querySelectorAll('path'), (p) => p.getAttribute('d')),
        ].join(' ')
      const initialFit = !!el.querySelector('mask')
      api.rotate({ yaw: 42, pitch: -30 })
      svg().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      const reset = outline()
      const fit = !!el.querySelector('mask')
      api.update(inputs, {
        ...opts,
        mode: settings.mode ?? 'full',
        triggers: { view: 'front' },
        rotation: { yaw: 0, pitch: 0 },
      })
      const same = reset === outline()
      api.destroy()
      return { initialFit, fit, same }
    })
  })
  assert(resets[0].initialFit)
  for (const result of resets) assert(result.same && !result.fit, JSON.stringify(result))
  const travel = await page.evaluate(async () => {
    const { mount } = await import('../downloads/core-3d.js')
    const el = document.createElement('div')
    const opts = {
      device: 'gamepad',
      controller: 'xbox',
      rotatable: true,
      interactive: true,
      triggers: { view: 'iso', travel: { rt: 0.25 } },
    }
    const api = mount(
      el,
      [{ chord: ['ShiftLeft', 'KeyE'], label: 'Equip', gamepad: { button: 'rt' } }],
      opts,
    )
    const values = []
    const record = () => values.push(api.getTravel('rt'))
    record()
    api.press('rt', 0.61)
    record()
    const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }))
    send('keydown', 'ShiftLeft')
    record()
    send('keydown', 'KeyE')
    record()
    send('keyup', 'KeyE')
    record()
    send('keyup', 'ShiftLeft')
    api.press('rt', 0)
    record()
    await new Promise(requestAnimationFrame)
    const value = el.querySelector('[data-kind="mesh"][data-input="rt"]')?.dataset.travel
    api.destroy()
    return { values, value }
  })
  assert.deepEqual(travel, { values: [0.25, 0.61, 0.61, 1, 0.61, 0.25], value: '0.25' })
  const strokes = await page.evaluate(async () => {
    const { mount } = await import('../downloads/core-3d.js')
    const results = []
    for (const rotatable of [false, true]) {
      const el = document.createElement('div')
      const api = mount(
        el,
        [
          { label: 'Aim', gamepad: { button: 'lb' } },
          { label: 'Fire', gamepad: { button: 'lt' } },
        ],
        {
          device: 'gamepad',
          controller: 'switch-2',
          rotatable,
          triggers: { view: 'quarter', focus: 'lt', travel: { lt: 0.4 } },
        },
      )
      const outline = () => el.querySelector('[data-input="lb"] path').getAttribute('d')
      const rest = outline()
      api.press('lb', 1)
      await new Promise(requestAnimationFrame)
      const moved = outline() !== rest
      const travel = el.querySelector('[data-input="lt"]').dataset.travel
      api.press('lb', 0)
      await new Promise(requestAnimationFrame)
      results.push({ moved, travel, released: outline() === rest })
      api.destroy()
    }
    return results
  })
  for (const stroke of strokes) assert.deepEqual(stroke, { moved: true, travel: '0.4', released: true })
  // Inspect the complete controller catalog from the same portable ESM used in downloads.
  await page.setViewportSize({ width: 1100, height: 1150 })
  await page.evaluate(async () => {
    const { pads, renderSvg, padSize } = await import('../downloads/core.js')
    const probe = document.body.appendChild(document.createElement('div'))
    probe.style.cssText = 'position:absolute;top:0;width:800px;visibility:hidden'
    const issues = []
    for (const controller of Object.keys(pads)) {
      const draw = (triggers) => {
        probe.innerHTML = renderSvg([{ label: 'Fire', gamepad: { button: 'rt' } }], {
          device: 'gamepad',
          controller,
          triggers,
          labels: false,
        })
        return probe.firstChild
      }
      const svg = draw({ view: 'front' })
      const shell = svg.querySelector('svg[viewBox]')
      const bounds = shell.getBBox()
      const [mm, hm] = padSize[controller]
      const ratio =
        controller === 'joy-con' ? 376 / 408 : controller === 'joy-con-2' ? 420 / 464 : mm / hm
      if (Math.abs(bounds.width / bounds.height / ratio - 1) > 0.02)
        issues.push([controller, 'aspect', bounds.width / bounds.height / ratio])
      for (const view of ['quarter', 'flat', 'iso']) {
        const zoomed = draw({
          view,
          zoom: 3,
          display: 'only',
          focus: 'both',
          travel: { lt: 1, rt: 0.5 },
        })
        for (const g of zoomed.querySelectorAll('[data-shoulder]')) {
          const focus = g.dataset.shoulder
          const clip = g.querySelector('svg').viewBox.baseVal
          for (const input of [focus, focus[0] + 'b']) {
            const b = g.querySelector('[data-input="' + input + '"]').getBBox()
            if (
              b.x < clip.x ||
              b.y < clip.y ||
              b.x + b.width > clip.x + clip.width ||
              b.y + b.height > clip.y + clip.height
            )
              issues.push([controller, view, 'cropped', input])
          }
        }
      }
      for (const preset of [
        { view: 'quarter', zoom: 1 },
        { view: 'flat', zoom: 1 },
        { view: 'iso' },
        { angle: 0, tilt: 0 },
        { angle: 65, tilt: 0 },
        { angle: 0, tilt: 65 },
        { view: 'side', tilt: 65 },
      ]) {
        const iso = draw({ ...preset, display: 'only', focus: 'both', travel: { lt: 1 } })
        for (const group of iso.querySelectorAll('[data-shoulder]')) {
          const box = group.querySelector('[mask]').getBBox()
          const mask = group.querySelector('mask')
          const n = (k) => Number(mask.getAttribute(k))
          if (
            box.x < n('x') - 1 ||
            box.y < n('y') - 1 ||
            box.x + box.width > n('x') + n('width') + 1 ||
            box.y + box.height > n('y') + n('height') + 1
          )
            issues.push([
              controller,
              preset,
              group.dataset.shoulder,
              box.x - n('x'),
              box.y - n('y'),
              n('x') + n('width') - box.x - box.width,
              n('y') + n('height') - box.y - box.height,
            ])
        }
      }
    }
    probe.remove()
    if (issues.length) throw new Error(JSON.stringify(issues.slice(0, 10)))
    const gallery = document.createElement('div')
    gallery.style.cssText =
      'display:grid;grid-template-columns:1fr 1fr;background:#faf9f5;position:absolute;inset:0;z-index:999'
    for (const controller of Object.keys(pads)) {
      const item = document.createElement('div')
      item.innerHTML = renderSvg(
        [
          { label: 'Move', gamepad: { stick: 'left' } },
          { label: 'Equip', gamepad: { button: 'south' } },
          { label: 'Sprint', gamepad: { button: 'rt' } },
          { label: 'Reload', gamepad: { button: 'west' } },
        ],
        { mode: 'fitted', device: 'gamepad', controller, paper: '#faf9f5' },
      )
      item.firstChild.style.cssText = 'width:100%;height:275px'
      gallery.appendChild(item)
    }
    document.body.appendChild(gallery)
  })
  await screen('catalog')
  await testSharedPlayground(page, home, button)
  await page.goto(home)
  await testFeatureViews(page)
  await page.goto(home)
  await page.getByRole('link', { name: 'Docs' }).click()
  await page.waitForURL(new URL('docs/', home).href)
  const nav = page.getByRole('navigation', { name: 'On this page' })
  for (const [width, label] of [
    [1280, 'Device detection'],
    [320, 'Bindings'],
    [320, 'Feature matrix'],
  ]) {
    await page.setViewportSize({ width, height: 720 })
    if (width === 320) await nav.locator('summary').click()
    await nav.getByRole('link', { name: label }).click()
    await nav
      .locator('[aria-current="location"]')
      .filter({ hasText: label })
      .first()
      .waitFor({ state: 'attached' })
    const section = page.getByRole('heading', { name: label })
    const top = (await section.boundingBox()).y
    assert(top >= 100 && top < 155, 'Heading clears the sticky navigation')
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const matrix = page.getByRole('region', { name: 'Feature matrix' })
  assert.deepEqual(await matrix.getByRole('columnheader').allTextContents(), [
    'Feature',
    'Browser',
    'React',
    'Node.js',
    'CLI',
    'Godot 4',
    'Unity 6',
  ])
  const rotation = matrix.getByRole('row', { name: /Drag to rotate/ })
  assert.equal(await rotation.getByRole('checkbox', { checked: true, disabled: true }).count(), 2)
  assert.equal(await rotation.getByRole('checkbox', { checked: false, disabled: true }).count(), 4)
  assert(await rotation.getByRole('checkbox', { name: /Unity 6/ }).isDisabled())
  await matrix.focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => document.querySelector('.matrix').scrollLeft > 0)
  await openEditor()
  await page.waitForURL(new URL('editor/', home).href)
  assert.deepEqual(errors, [])
  console.log(
    'Passed keyboard, pointer, editor, simulated gamepad, history, shared link, download and viewport checks.',
  )
} finally {
  await browser.close()
}

async function testSharedPlayground(page, home, button) {
  const editor = new URL('editor/', home)
  const copy = async (name) => {
    await button(name).click()
    return page.evaluate(() => navigator.clipboard.readText())
  }
  await page.goto(new URL('?controller=switch-2&view=shoulders', editor).href)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await button('Right').click()
  await button('Left').click()
  await button('Undo').click()
  assert.equal(await button('Right').getAttribute('aria-pressed'), 'true')
  await button('Redo').click()
  assert.equal(await button('Left').getAttribute('aria-pressed'), 'true')

  await button('Fitted').click()
  await button('Rotate in 3D').click()
  await button('Rotate right').click()
  await button('Accessibility').click()
  await page.getByRole('switch', { name: 'High contrast' }).click()
  await button('Close').click()
  await button('Add to game').click()
  const link = await copy('Copy playground link')
  assert(link.startsWith(editor.href + '#play='))
  const code = await copy('Copy code')
  const download = page.waitForEvent('download')
  await button('Download JS example').click()
  const files = unzipSync(readFileSync(await (await download).path()))
  const { controls, options } = JSON.parse(strFromU8(files['controls.json']))
  assert.deepEqual(controls, JSON.parse(strFromU8(files['bindings.json'])))
  assert.equal(options.controller, 'switch-2')
  assert.equal(options.rotation.yaw, 15)
  assert.equal(options.highContrast, true)
  assert(code.includes("from '" + manifest.name + "'"))
  const local = strFromU8(files['game-controls.js'])
  assert.match(local, /from '\.\/core\.js'/)
  assert(local.includes('mount(document.'))
  assert.equal(local.slice(local.indexOf('mount(')), code.slice(code.indexOf('mount(')))

  // Load from a fresh document to ensure no editor state survives the round trip.
  await page.goto('about:blank')
  await page.goto(link)
  await button('Rotate right').waitFor()
  await button('JS').click()
  assert.equal(await copy('Copy code'), code)

  await button('Bindings').click()
  const field = page.getByLabel('Bindings JSON')
  const chooser = page.waitForEvent('filechooser')
  await button('Import JSON').click()
  await (await chooser).setFiles('tests/keymap.json')
  const captions = page.locator('.drawing [data-input] text').filter({ hasText: /^(Fwd|Hop|Ahead)$/ })
  await captions.first().waitFor()
  assert.equal(await captions.count(), 2)
  assert.deepEqual(JSON.parse(await field.inputValue()), keymap)
  await field.fill((await field.inputValue()).replace('"movement"', '"missing"'))
  await page.getByRole('alert').waitFor()
  assert.equal(await captions.count(), 2)
  const edited = structuredClone(keymap)
  edited.options.keycaps.KeyW.caption = 'Ahead'
  await field.fill(JSON.stringify(edited))
  await captions.filter({ hasText: 'Ahead' }).waitFor()
  await page.getByRole('switch', { name: 'Labels', exact: true }).click()
  assert.equal(JSON.parse(await field.inputValue()).options.labels, true)
  const exported = page.waitForEvent('download')
  await button('Download JSON').click()
  const file = JSON.parse(readFileSync(await (await exported).path(), 'utf8'))
  assert.deepEqual(file.options.keycaps, edited.options.keycaps)
  assert.equal(file.options.labels, true)
  await button('Add to game').click()
  const keymapLink = await copy('Copy playground link')
  await page.goto('about:blank')
  await page.goto(keymapLink)
  await captions.first().waitFor()
  assert.deepEqual(JSON.parse(await field.inputValue()), file)
  const svgDownload = page.waitForEvent('download')
  await button('Download SVG').click()
  const svg = readFileSync(await (await svgDownload).path(), 'utf8')
  assert(svg.includes('Ahead</text>'))
  assert(svg.includes('Hop</text>'))
  assert(svg.includes(keymap.options.keycapStyles.movement.fill))
}

async function testFeatureViews(page) {
  const features = page.locator('[data-feature]')
  assert.deepEqual(
    await features
      .locator('a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href').split('#play=')[0])),
    ['./integrate/', './docs/#bindings', './docs/#device-detection', './editor/'],
  )
  const angles = page.locator('[data-feature="angles"]')
  await angles.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await angles.getByRole('button', { name: 'Rotate right' }).waitFor()
  const model = angles.locator('.sample > svg')
  const yaw = await model.getAttribute('data-yaw')
  const top = await page.evaluate(() => scrollY)
  const { x, y, width, height } = await model.boundingBox()
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 60, y + height / 2 - 30, { steps: 5 })
  await page.mouse.wheel(0, 160)
  await page.waitForTimeout(120)
  assert.equal(await page.evaluate(() => scrollY), top, 'Scrolling must pause during rotation')
  await page.mouse.up()
  const angle = await model.getAttribute('data-yaw')
  assert.notEqual(angle, yaw)
  assert.equal(await angles.locator('a').getAttribute('href'), './integrate/')
  await page.mouse.wheel(0, 160)
  await page.waitForFunction((start) => scrollY > start, top)
  const layouts = page.locator('[data-feature="layouts"]')
  await layouts.scrollIntoViewIfNeeded()
  const xbox = layouts.getByRole('button', { name: 'Xbox', exact: true })
  await xbox.waitFor()
  assert.equal(await xbox.getAttribute('aria-pressed'), 'true')
  const prompts = page.locator('[data-feature="prompts"]')
  await prompts.scrollIntoViewIfNeeded()
  await prompts.getByRole('button', { name: 'Gamepad' }).click()
  assert.equal(await prompts.locator('a').getAttribute('href'), './docs/#bindings')
  await prompts.locator('svg[aria-label*="Equip"][aria-label*="A button"]').waitFor()
  const demo = page.locator('[data-feature="views"]')
  await demo.scrollIntoViewIfNeeded()
  const choice = (name) => demo.getByRole('button', { name, exact: true })
  const modes = ['Full', 'Fitted', 'Single']
  let current = 'Fitted'
  for (const [label, device] of [
    ['Keyboard', 'macbook'],
    ['Gamepad', 'xbox'],
  ]) {
    await choice(label).click()
    assert.equal(await choice(current).getAttribute('aria-pressed'), 'true')
    for (current of modes) {
      await choice(current).click()
      assert.equal(await choice(label).getAttribute('aria-pressed'), 'true')
      assert.equal(await choice(current).getAttribute('aria-pressed'), 'true')
      assert.equal(await demo.locator('button[aria-pressed="true"]').count(), 2)
      const hash = await demo.locator('a').evaluate((link) => link.hash)
      const config = JSON.parse(decodeURIComponent(hash.slice('#play='.length)))
      assert.equal(config.device, device)
      assert.equal(config.mode, current.toLowerCase())
      const svg = demo.locator('.sample > svg')
      const input = device === 'xbox' ? 'south' : 'KeyE'
      assert.equal(await svg.locator('[data-input="' + input + '"]').count(), 1)
      assert.equal(await svg.locator('mask').count(), current === 'Fitted' ? 1 : 0)
    }
  }
  await demo.locator('a').click()
  await page.locator('.drawing > svg[aria-label*="Equip"][aria-label*="A button"]').waitFor()
}
