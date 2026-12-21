import { build } from 'esbuild'
import { chromium } from 'playwright'

// Drive a real mounted SVG once per display frame. Time the viewer callbacks
// separately from frame intervals, which include layout, paint and missed frames.
const { outputFiles } = await build({
  stdin: {
    contents:
      "import './packages/core/dist/meshes.js'; export { mount } from './packages/core/dist/index.js'",
    resolveDir: process.cwd(),
  },
  globalName: 'Keyline',
  bundle: true,
  minify: true,
  write: false,
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true })
  await page.setContent('<div style="width:360px;height:340px"></div>')
  await page.addScriptTag({ content: outputFiles[0].text })
  const cases = ['cap', 'keyboard', 'switch-2', 'joy-con-2', 'dualsense', 'xbox']
  for (const model of cases) {
    const result = await page.evaluate(async (model) => {
      const root = document.querySelector('div')
      // Synthetic pointers do not acquire native capture.
      root.setPointerCapture = () => {}
      const raf = requestAnimationFrame.bind(window)
      const work = []
      window.requestAnimationFrame = (fn) =>
        raf((time) => {
          const t = performance.now()
          fn(time)
          work.push(performance.now() - t)
        })
      const view = Keyline.mount(root, [{ label: 'Jump', code: 'KeyE', gamepad: { button: 'south' } }], {
        rotatable: true,
        mode: model === 'cap' ? 'single' : 'full',
        device: ['cap', 'keyboard'].includes(model) ? 'keyboard' : 'gamepad',
        controller: ['cap', 'keyboard'].includes(model) ? undefined : model,
        input: 'manual',
      })
      const send = (type, i) =>
        root.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 1,
            pointerType: 'touch',
            clientX: 175 + 150 * Math.sin(i / 13),
            clientY: 150 + 95 * Math.sin(i / 17),
            bubbles: true,
          }),
        )
      const intervals = []
      let prev,
        last,
        frames = 0
      send('pointerdown', 0)
      for (let i = 1; i <= 100; i++) {
        send('pointermove', i)
        const t = await new Promise(raf)
        const svg = root.querySelector('svg')
        if (i === 20) work.length = 0
        if (i > 20) {
          intervals.push(t - prev)
          if (svg !== last) frames++
        }
        last = svg
        prev = t
      }
      send('pointerup', 100)
      view.destroy()
      window.requestAnimationFrame = raf
      const percentile = (a, p) => +a.sort((x, y) => x - y)[Math.floor(a.length * p)].toFixed(1)
      return {
        fps: +((1000 * frames) / intervals.reduce((a, b) => a + b)).toFixed(1),
        frameP95: percentile(intervals, 0.95),
        workP50: percentile(work, 0.5),
        workP95: percentile(work, 0.95),
      }
    }, model)
    console.log(model, result)
  }
} finally {
  await browser.close()
}
