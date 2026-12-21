import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import manifest from '../package.json' with { type: 'json' }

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
  const checkSource = async (pkg, file) => {
    const { repository } = JSON.parse(readFileSync('package.json'))
    const link = page.getByRole('link', { name: 'View source', exact: true })
    const repo = repository.url.replace('git+', '').replace(/\.git$/, '')
    const path = 'packages/' + pkg + '/' + file
    assert.equal(await link.getAttribute('href'), repo + '/blob/main/' + path)
    assert(readFileSync(path).length > 0)
  }
  const download = async (godot) => {
    const ready = page.waitForEvent('download')
    await button(godot ? 'Download add-on' : 'Download package').click()
    const archive = await ready
    const bytes = readFileSync(await archive.path())
    if (process.env.NATIVE_ARCHIVES && /-(godot|unity)-/.test(archive.suggestedFilename())) {
      mkdirSync(process.env.NATIVE_ARCHIVES, { recursive: true })
      writeFileSync(process.env.NATIVE_ARCHIVES + '/' + archive.suggestedFilename(), bytes)
    }
    return unzipSync(bytes)
  }
  const restart = () => button('Start over').click()
  await page.goto(home)
  await page.getByRole('link', { name: 'Add to game' }).click()
  await page.waitForURL('**/integrate/')
  await page.locator('.wordmark img').evaluate((el) => el.decode())
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await choice('build').hover()
  await page.locator('.artwork.collection').waitFor()
  await choice('runtime').hover()
  await page.locator('.artwork [data-pressed]').first().waitFor()
  await choice('now').locator('input').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await page.getByRole('heading', { name: 'Keyline CLI' }).waitFor()
  assert.equal(await page.locator('.choices').count(), 0)
  const expand = async (title) => {
    const row = page.locator('summary').filter({ hasText: title })
    await row.click()
    assert(await row.evaluate((el) => el.parentElement.open))
  }
  assert.equal(await page.locator('.results pre:visible').count(), 3)
  await button('Copy controls.json').click()
  const input = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))
  assert.equal(input[0].label, 'Equip')
  await button('Copy Build command').click()
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /controls.json --accessibility -o controls.svg/,
  )
  await button('Back').click()
  assert(await choice('build').locator('input').isChecked())
  for (const runtime of ['js', 'react']) {
    await pick('runtime', runtime)
    const react = runtime === 'react'
    const pkg = react ? manifest.name + '/react' : manifest.name
    const install = 'npm install ' + manifest.name
    await page.getByText(install, { exact: true }).waitFor()
    const file = react ? 'GameControls.jsx' : 'app.js'
    assert.equal(await page.locator('.results pre:visible').count(), 2)
    await checkSource(react ? 'react' : 'core', react ? 'src/index.ts' : 'src/browser.ts')
    await button('Copy ' + file).click()
    const code = await page.evaluate(() => navigator.clipboard.readText())
    assert(code.includes("from '" + pkg + "'"))
    assert(code.includes(react ? '<Viewer' : 'mount(document.getElementById('))
    await button('Copy AI prompt').click()
    const prompt = await page.evaluate(() => navigator.clipboard.readText())
    assert(prompt.includes(install) && prompt.includes(code))
    await page.keyboard.down('e')
    await page.locator('.artwork [data-input="KeyE"][data-pressed]').first().waitFor()
    await page.keyboard.up('e')
    await restart()
  }
  for (const engine of ['godot', 'unity']) {
    const godot = engine === 'godot'
    const root = godot ? 'addons/keyline/' : 'Packages/com.keyline.controls/Runtime/Resources/Keyline/'
    for (const goal of ['prompt', 'diagram']) {
      const script = godot
        ? root + (goal === 'diagram' ? 'keyline_diagram.gd' : 'keyline_prompt.gd')
        : 'Packages/com.keyline.controls/Runtime/' +
          (goal === 'diagram' ? 'KeylineDiagram.cs' : 'KeylinePrompt.cs')
      await pick('runtime')
      await choice(engine).hover()
      await page.getByText(/Idle and pressed/).waitFor()
      await pick(engine, goal)
      await expand('Setup instructions')
      assert.equal(await page.locator('.resources li:visible').count(), 4)
      await button('Copy AI prompt').click()
      const prompt = await page.evaluate(() => navigator.clipboard.readText())
      const file = script.split('/').at(-1)
      await checkSource('pack', (godot ? 'native/godot/' : 'native/unity/Runtime/') + file)
      const bundle = await download(godot)
      assert.equal(strFromU8(bundle['INTEGRATE.md']), prompt)
      assert(bundle[script] && bundle['tools/rebuild.mjs'])
      assert.match(strFromU8(bundle['README.md']), /node rebuild.mjs/)
      assert(!bundle['adapter.zip'] && !bundle['core.js'])
      const pack = JSON.parse(strFromU8(bundle[root + 'keyline.json']))
      assert.equal(pack.version, 1)
      assert(pack.profiles.some((p) => p.id === 'switch-2'))
      assert(pack.profiles.some((p) => p.keyboard))
      for (const name of pack.pages) assert.equal(bundle[root + name + '.png'][0], 137)
      if (goal === 'diagram') assert(pack.profiles.every((p) => p.diagram >= 0))
      else assert(pack.profiles[0].actions.some((a) => a.id === 'equip' && a.pressed !== a.idle))
      assert.equal(JSON.parse(strFromU8(bundle['pack.json'])).mode, goal)
      await restart()
    }
  }
  await page.setViewportSize({ width: 320, height: 690 })
  await pick('build')
  assert(await choice('build').locator('input').isChecked())
  await button('Continue').click()
  await page.getByRole('heading', { name: 'Keyline CLI' }).waitFor()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.equal(await page.locator('.results pre:visible').count(), 1)
  await expand('Example bindings')
  await page.setViewportSize({ width: 1100, height: 780 })
  await page.goto(new URL('editor/?controller=switch-2', home).href)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await button('Add to game').click()
  await page.getByRole('link', { name: 'Integration wizard' }).click()
  await page.waitForURL((url) => url.pathname.endsWith('/integrate/') && url.hash.startsWith('#play='))
  await pick('now')
  await page.waitForURL((url) => url.pathname.endsWith('/editor/') && url.hash.startsWith('#play='))
  await page.locator('.drawing > svg[aria-label*="Switch 2"]').waitFor()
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
