import { examples, exampleConfig } from '../apps/site/src/examples/catalog.ts'
import { derive } from '../apps/site/src/playground.ts'
import { renderSvg } from '../packages/core/dist/index.js'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import schema from '../packages/core/bindings.schema.json' with { type: 'json' }

const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 840 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(6000)
  const home = process.env.URL || 'http://127.0.0.1:5173/'
  const example = new URL('examples/', home)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const source = page.locator('.example-code .source')
  const art = page.locator('.example-art')
  await page.goto(home)
  await page.getByRole('link', { name: 'Examples', exact: true }).click()
  await page.waitForURL(example.href)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await page.evaluate(() => document.fonts.ready)
  await checkLabels(page)
  assert.equal(await page.locator('textarea').count(), 0)
  assert.deepEqual(
    await (await page.request.get(new URL('bindings.schema.json', home).href)).json(),
    schema,
  )
  await art.locator('svg[aria-label*="Switch 2 Pro"]').waitFor()
  assert.match(await source.innerText(), /switch-2/)
  await button('Switch 2 handheld').click()
  assert.equal(await button('React').getAttribute('aria-pressed'), 'true')
  assert.equal(await source.evaluate((el) => getComputedStyle(el).whiteSpace), 'pre')
  await page.getByRole('link', { name: 'Silksong', exact: true }).hover()
  await page.evaluate(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect()
    const nav = box('.gallery nav')
    const title = box('.gallery h1')
    if (Math.abs(nav.right - title.left - 1) > 0.5 || title.bottom !== nav.top - 1)
      throw Error('Header divider')
    if (box('.code-note').top !== box('.example-settings').top) throw Error('Footer divider')
    if (box('.gallery nav a:hover').top - box('.gallery nav a[aria-current]').bottom < 4)
      throw Error('Sidebar gap')
  })
  assert.match(await source.innerText(), /controller="switch-2-handheld"/)
  const alignment = await source.evaluate((el) =>
    Math.abs(el.scrollHeight - el.parentElement.querySelector('.numbers').scrollHeight),
  )
  assert(alignment < 2, 'Code and gutter should be aligned')
  for (const name of ['JS', 'React', 'CLI', 'JSON']) {
    await button(name).click()
    await button('Copy code').click()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    assert.equal(copied, await source.textContent())
    assert.match(copied, /switch-2-handheld/)
  }
  const layout = page.getByRole('combobox', { name: 'Label layout' })
  await layout.click()
  await page.getByRole('option', { name: 'Spatial' }).click()
  assert.equal(JSON.parse(await source.textContent()).options.labelLayout, 'spatial')
  assert.equal(await art.locator('[data-kind="badge"]').count(), 0)
  assert.match(await art.textContent(), /ZR · Use item/)
  await layout.click()
  await page.getByRole('option', { name: 'Columns' }).click()
  assert.equal(await art.locator('[data-kind="badge"]').count(), 15)
  assert.equal(await art.locator('[data-shoulder]').count(), 0)
  await button('List').click()
  await button('RTL').click()
  assert.equal(JSON.parse(await source.textContent()).options.direction, 'rtl')
  assert.equal(await art.locator('svg svg').count(), 0)
  await button('Single').click()
  await page.getByRole('combobox', { name: 'Action' }).click()
  await page.getByRole('option', { name: 'Quick select · R' }).click()
  assert.equal(JSON.parse(await source.textContent()).options.action, 'quick-right')
  await page.getByRole('link', { name: 'Silksong', exact: true }).click()
  await art.locator('svg[aria-label*="Needolin"]').first().waitFor()
  for (const [label, id] of [
    ['Handheld', 'switch-2-handheld'],
    ['Xbox', 'xbox'],
    ['PS5', 'dualsense'],
    ['PC', 'tkl'],
  ]) {
    await button(label).click()
    const { options } = JSON.parse(await source.textContent())
    assert.equal(options.controller ?? options.layout, id)
  }
  await button('Text').click()
  await art.locator('[data-list]').waitFor()
  assert.match(await art.innerText(), /Hold to sprint/)
  await button('Xbox').click()
  await button('Rotate').click()
  await button('Rotate right').click()
  await page.waitForFunction(
    () =>
      JSON.parse(document.querySelector('.example-code .source').textContent).options.rotation.yaw ===
      -11,
  )
  await button('Fitted').click()
  await page.getByRole('link', { name: 'Open editor' }).click()
  await page.locator('.drawing > svg[aria-label*="Needolin"]').waitFor()
  await page.goto(example.href + '#photoshop')
  await art.locator('svg[aria-label*="Brush"]').first().waitFor()
  await page.goto(example.href + '#vscode')
  await button('Windows').click()
  assert.match(await source.innerText(), /ControlLeft/)
  await page.setViewportSize({ width: 320, height: 740 })
  await page.getByRole('combobox', { name: 'Example', exact: true }).click()
  await page.getByRole('option', { name: 'Ocarina of Time' }).click()
  await button('Pro Controller').waitFor()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  await checkProvider(browser)
  console.log(
    'Examples navigation, device switches, rotation, clipboard, accessible text, editor handoff and narrow layouts passed.',
  )
} finally {
  await browser.close()
}

// Render a real consumer of the headless API in isolation. No Viewer is required
// for device changes, and adding one should yield the same physical profile.
async function checkProvider(browser) {
  const page = await browser.newPage()
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'jsx',
      contents: `
      import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {ControlsProvider,Prompt,Viewer,useControls} from './packages/react/dist/index.js'
      const controls=[{id:'jump',label:'Jump',key:'z',gamepad:{button:'south'}}]
      function Menu(){
        const {description,sections}=useControls()
        return <main data-profile={description.profile}>
          {sections[0].actions[0].label} <Prompt action="jump"/>
          <Viewer mode="list"/>
        </main>
      }
      window.pads=[]
      Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads})
      createRoot(document.body).render(<ControlsProvider controls={controls} device="auto"><Menu/></ControlsProvider>)
    `,
    },
    define: { 'process.env.NODE_ENV': '"production"' },
    bundle: true,
    write: false,
  })
  await page.addScriptTag({ content: outputFiles[0].text })
  page.setDefaultTimeout(4000)
  await page.locator('main span [data-input="KeyZ"]').waitFor()
  await page.evaluate(
    () =>
      (window.pads = [
        {
          connected: true,
          index: 0,
          id: 'Xbox Controller',
          mapping: 'standard',
          axes: [],
          buttons: [{ value: 1 }],
        },
      ]),
  )
  await page.locator('main[data-profile="xbox"] span [data-input="south"]').waitFor()
  await page.locator('main div [data-input="south"]').waitFor()
  await page.keyboard.press('z')
  await page.locator('main span [data-input="KeyZ"]').waitFor()
  await page.locator('main div [data-input="KeyZ"]').waitFor()
  await page.close()
}

// Test the actual font in a browser. Text boxes must fit the export and
// neighboring action labels must stay distinct at both ends of the leader.
async function checkLabels(page) {
  const checks = []
  for (const example of examples)
    for (const device of Object.keys(example.devices)) {
      for (const mode of ['full', 'fitted', 'list']) {
        for (const labelLayout of mode === 'list' ? ['auto'] : ['auto', 'columns', 'spatial']) {
          const config = { ...exampleConfig(example, device), mode, labelLayout }
          checks.push({
            id: [example.id, device, mode, labelLayout].join(' '),
            svg: renderSvg(config.bindings, derive(config).options),
          })
        }
      }
    }
  const failures = await page.evaluate((checks) => {
    const test = document.body.appendChild(document.createElement('div'))
    test.style.cssText = 'position:absolute;top:0;visibility:hidden;width:1000px'
    const issues = []
    for (const { id, svg } of checks) {
      test.innerHTML = svg
      const root = test.firstElementChild
      const outer = root.getBoundingClientRect()
      const boxes = []
      for (const el of root.querySelectorAll('text')) {
        if (el.closest('[data-input]')) continue
        const b = el.getBoundingClientRect()
        if (
          b.right > outer.right + 1 ||
          b.left < outer.left - 1 ||
          b.top < outer.top - 2 ||
          b.bottom > outer.bottom + 2
        )
          issues.push([id, el.textContent, 'overflow'])
        // Allow 3px for font line-box padding at this scale.
        for (const [p, label] of boxes)
          if (
            Math.min(p.right, b.right) - Math.max(p.left, b.left) > 3 &&
            Math.min(p.bottom, b.bottom) - Math.max(p.top, b.top) > 3
          )
            issues.push([id, el.textContent, label])
        boxes.push([b, el.textContent])
      }
    }
    test.remove()
    return issues
  }, checks)
  assert.deepEqual(failures, [])
}
