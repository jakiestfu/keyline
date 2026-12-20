import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const home = process.env.URL || 'http://localhost:5173/'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1260, height: 810 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const choice = (id) => page.locator('label:has(input[value="' + id + '"])')
  const pick = async (...ids) => {
    for (const id of ids) await choice(id).click()
  }
  const button = (name) => page.getByRole('button', { name, exact: true })
  const download = async () => {
    const ready = page.waitForEvent('download')
    await button('Download ZIP').click()
    const archive = await ready
    const bytes = readFileSync(await archive.path())
    if (process.env.NATIVE_ARCHIVES && /-(godot|unity)-/.test(archive.suggestedFilename())) {
      mkdirSync(process.env.NATIVE_ARCHIVES, { recursive: true })
      writeFileSync(process.env.NATIVE_ARCHIVES + '/' + archive.suggestedFilename(), bytes)
    }
    return unzipSync(bytes)
  }
  const setup = (files) => JSON.parse(strFromU8(files['integration.json']))
  const restart = () => button('Start over').click()
  await page.goto(home)
  await page.getByRole('link', { name: 'Add to game' }).click()
  await page.waitForURL('**/integrate/')
  await page.locator('.wordmark img').evaluate((el) => el.decode())
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await choice('prompt').hover()
  await page.locator('.artwork.isolated').waitFor()
  await choice('live').hover()
  await page.locator('.artwork [data-pressed]').first().waitFor()
  await choice('detect').hover()
  await page.getByText('Example match', { exact: false }).waitFor()
  await pick('detect')
  assert(await choice('unity').locator('input').isEnabled())
  await pick('web', 'js')
  const detection = await download()
  assert.equal(setup(detection).answers.goal, 'detect')
  assert(!detection['controls.alt.txt'])
  assert.equal(
    detection['core.js'].length,
    readFileSync('apps/site/public/downloads/detection.js').length,
  )
  await restart()
  await choice('diagram').locator('input').focus()
  await page.keyboard.press('ArrowDown')
  await page.locator('.artwork.isolated').waitFor()
  await page.keyboard.press('Enter')
  await choice('build').hover()
  await page.locator('.collection').waitFor()
  await pick('build', 'web', 'ci')
  const ci = await download()
  assert(ci['.github/workflows/controls.yml'])
  assert(ci['keyline/jobs.json'])
  assert.equal(setup({ 'integration.json': ci['keyline/integration.json'] }).answers.goal, 'prompt')
  await button('Back').click()
  await pick('cli')
  assert((await download())['build.sh'])
  await restart()
  await pick('live', 'web', 'react', 'manual')
  await page.getByRole('combobox', { name: /Bindings/ }).selectOption('player')
  await button('Copy AI prompt').click()
  const prompt = await page.evaluate(() => navigator.clipboard.readText())
  const manual = await download()
  assert.equal(strFromU8(manual['INTEGRATE.md']), prompt)
  assert.equal(setup(manual).options.input, 'manual')
  assert.equal(setup(manual).source, 'player')
  assert.match(strFromU8(manual['GameControls.jsx']), /viewerRef/)
  await page.keyboard.down('e')
  assert.equal(await page.locator('.artwork [data-input="KeyE"][data-pressed]').count(), 0)
  await page.keyboard.up('e')
  await page.getByRole('combobox', { name: 'Device' }).selectOption('switch2')
  await page.locator('figcaption').filter({ hasText: 'Switch 2 Pro' }).waitFor()
  await restart()
  for (const engine of ['godot', 'unity']) {
    const godot = engine === 'godot'
    const root = godot ? 'addons/keyline/' : 'Packages/com.keyline.controls/Runtime/Resources/Keyline/'
    await pick('detect', engine)
    const devices = await download()
    assert(devices[godot ? 'Detect.gd' : 'Detect.cs'] && devices['README.md'])
    assert(!devices['pack.json'] && !devices['tools/rebuild.mjs'])
    assert(JSON.parse(strFromU8(devices[root + 'keyline.json'])).rules.length > 10)
    assert(!Object.keys(devices).some((k) => k.endsWith('.png')))
    await restart()
    for (const goal of ['live', 'prompt', 'diagram']) {
      const script = godot
        ? root + (goal === 'diagram' ? 'keyline_diagram.gd' : 'keyline_prompt.gd')
        : 'Packages/com.keyline.controls/Runtime/' +
          (goal === 'diagram' ? 'KeylineDiagram.cs' : 'KeylinePrompt.cs')
      if (goal === 'live') {
        await pick('live')
        await choice(engine).hover()
        await page.getByText(/Idle and pressed/).waitFor()
        await pick(engine)
      } else {
        const build = godot === (goal === 'diagram')
        await pick(goal, build ? 'build' : 'runtime', engine)
      }
      const bundle = await download()
      assert(bundle[script] && bundle['tools/rebuild.mjs'])
      assert.match(strFromU8(bundle['README.md']), /node rebuild.mjs/)
      assert(!bundle['adapter.zip'] && !bundle['core.js'])
      const pack = JSON.parse(strFromU8(bundle[root + 'keyline.json']))
      assert.equal(pack.version, 1)
      assert(pack.profiles.some((p) => p.id === 'switch2'))
      assert(pack.profiles.some((p) => p.keyboard))
      for (const name of pack.pages) assert.equal(bundle[root + name + '.png'][0], 137)
      if (goal === 'diagram') assert(pack.profiles.every((p) => p.diagram >= 0))
      else assert(pack.profiles[0].actions.some((a) => a.id === 'equip' && a.pressed !== a.idle))
      assert.equal(JSON.parse(strFromU8(bundle['pack.json'])).mode, goal === 'live' ? 'prompt' : goal)
      await restart()
    }
  }
  await page.setViewportSize({ width: 320, height: 690 })
  for (const id of ['prompt', 'now']) {
    await pick(id)
    assert(await choice(id).locator('input').isChecked())
    await button('Continue').click()
  }
  await page.locator('summary').filter({ hasText: 'Actions' }).click()
  await page.locator('.multi[open]').getByText('Clear').click()
  await page.getByRole('checkbox', { name: 'Equip' }).check()
  const assets = await download()
  assert.equal(Object.keys(assets).filter((k) => k.endsWith('.svg')).length, 1)
  assert(assets['assets/' + setup(assets).jobs[0].name + '.alt.txt'])
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.setViewportSize({ width: 1100, height: 780 })
  await page.goto(new URL('editor/?controller=switch2', home).href)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await button('Add to game').click()
  await page.getByRole('link', { name: 'Integration wizard' }).click()
  await page.waitForURL((url) => url.pathname.endsWith('/integrate/') && url.hash.startsWith('#play='))
  await pick('diagram', 'now')
  const fromEditor = await download()
  assert.equal(setup(fromEditor).jobs[0].options.controller, 'switch2')
  assert(fromEditor['assets/switch2.svg'])
  // Exercise the public module from the same download URL as the generated app.
  const events = await page.evaluate(async () => {
    const { mount } = await import('../downloads/core.js')
    const root = document.createElement('div')
    document.body.appendChild(root)
    const controls = [{ key: 'e', label: 'Equip' }]
    const view = mount(root, controls, { input: 'manual', interactive: true })
    const pressed = () => Boolean(root.querySelector('[data-input="KeyE"][data-pressed]'))
    const dispatch = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE' }))
    dispatch()
    const states = [pressed()]
    view.press('KeyE')
    states.push(pressed())
    view.release('KeyE')
    states.push(pressed())
    view.update(controls, { interactive: true })
    dispatch()
    states.push(pressed())
    view.update(controls, { interactive: true, input: 'manual' })
    states.push(pressed())
    view.destroy()
    root.remove()
    return states
  })
  assert.deepEqual(events, [false, true, false, true, false])
  assert.deepEqual(errors, [])
  console.log('Integration wizard previews, keyboard navigation, downloads and editor handoff passed.')
} finally {
  await browser.close()
}
