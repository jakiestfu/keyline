import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import keymap from './keymap.json' with { type: 'json' }
import { renderSvg, pads, triggerPresets } from '../packages/core/dist/index.js'
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.setContent('<main></main>')
  const core = readFileSync('apps/site/public/downloads/core.js').toString('base64')
  await page.evaluate(
    async ({ src, controls, options }) => {
      const { mount } = await import(src)
      window.viewer = mount(document.querySelector('main'), controls, { ...options, interactive: true })
    },
    { src: 'data:text/javascript;base64,' + core, ...keymap },
  )
  const key = page.locator('[data-input="KeyW"]')
  const colors = () =>
    key.evaluate((node) =>
      [node.querySelector('rect'), ...node.querySelectorAll('text')].map(
        (el) => getComputedStyle(el).fill,
      ),
    )
  const idle = ['rgb(16, 44, 55)', 'rgb(85, 229, 245)', 'rgb(255, 255, 255)']
  const held = ['rgb(140, 171, 195)', 'rgb(11, 17, 25)', 'rgb(11, 17, 25)']
  assert.deepEqual(await colors(), idle)
  await page.keyboard.down('w')
  assert.deepEqual(await colors(), held)
  await page.keyboard.up('w')
  assert.deepEqual(await colors(), idle)
  await key.locator('text').last().hover()
  await page.mouse.down()
  assert.deepEqual(await colors(), held)
  await page.mouse.up()
  assert.deepEqual(await colors(), idle)
  await page.evaluate(({ controls, options }) => {
    viewer.update(controls, {
      ...options,
      keycaps: { KeyW: { ...options.keycaps.KeyW, fill: 'red', caption: 'Go' } },
    })
  }, keymap)
  assert.deepEqual(await colors(), ['rgb(255, 0, 0)', ...idle.slice(1)])
  assert.equal(await key.locator('text').last().textContent(), 'Go')
  await page.evaluate(() => viewer.destroy())
  const errors = []
  for (const pack of ['procedural', 'imported']) {
    if (pack === 'imported') await import('../packages/core/dist/meshes.js')
    for (const controller in pads) {
      const test = []
      for (const [view, preset] of Object.entries(triggerPresets)) {
        if (view === 'front' || view === 'side') continue
        for (const side of ['lt', 'rt'])
          for (const value of [0, 0.5, 1]) {
            const svg = renderSvg([{ label: 'Fire', gamepad: { button: side } }], {
              device: 'gamepad',
              controller,
              labels: false,
              triggers: { ...preset, display: 'only', focus: side, travel: { [side]: value } },
            })
            test.push({ view, side, value, svg })
          }
      }
      errors.push(
        ...(
          await page.evaluate(
            ({ controller, test }) => {
              const failed = []
              for (const { view, side, value, svg } of test) {
                document.body.innerHTML = svg
                const group = document.querySelector('[data-input="' + side + '"]')
                const lever = group.querySelector('path'),
                  text = group.querySelector('text')
                if (!text) {
                  failed.push({ controller, view, side, value, missing: true })
                  continue
                }
                const { x, y, width, height } = text.getBBox()
                const m = text.transform.baseVal.consolidate().matrix
                let score = 0
                for (const u of [0.035, 0.5, 0.965])
                  for (const v of [0.24, 0.5, 0.78]) {
                    const pt = new DOMPoint(x + u * width, y + height * v).matrixTransform(m)
                    if (!lever.isPointInFill(pt)) score++
                  }
                if (score) failed.push({ controller, view, side, value, score })
                if (view === 'rear' || value !== 0) continue
                const bar = document.querySelector('[data-input="' + side[0] + 'b"]')
                const label = bar.querySelector('text')
                if (!label) {
                  failed.push({ controller, view, side, bumper: 'missing' })
                  continue
                }
                const box = label.getBBox()
                const matrix = label.transform.baseVal.consolidate().matrix
                const [surface, seam] = bar.querySelectorAll('path')
                const inPanel = [0.04, 0.5, 0.96].every((u) =>
                  [0.23, 0.5, 0.77].every((v) => {
                    const pt = new DOMPoint(
                      box.x + box.width * u,
                      box.y + box.height * v,
                    ).matrixTransform(matrix)
                    return surface.isPointInFill(pt) && !seam?.isPointInStroke(pt)
                  }),
                )
                if (!inPanel) failed.push({ controller, view, side, bumper: 'overlap' })
              }
              return failed
            },
            { controller, test },
          )
        ).map((error) => ({ ...error, pack })),
      )
    }
  }
  assert.equal(errors.length, 0, JSON.stringify(errors.slice(0, 7)))
  console.log('Trigger and bumper legends fit their visible surfaces across all labeled camera presets.')
} finally {
  await browser.close()
}
