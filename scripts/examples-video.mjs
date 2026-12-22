import 'keyline-ui/meshes'
import { boards, pads, renderSvg } from 'keyline-ui'
import { exampleConfig, examples } from '../apps/site/src/examples/catalog.ts'
import { derive } from '../apps/site/src/playground.ts'
import { recordVideo } from './social-video.mjs'

// One beat is 200 ms. Hold dense diagrams a little longer than single prompts.
const shots = [
  ['ocarina-of-time', 'switch-2', 8],
  ['minecraft', '60', 6],
  ['gran-turismo-7', 'dualsense', 6],
  ['apex-legends', 'xbox', 7, { mode: 'full' }],
  ['stardew-valley', 'ansi', 4],
  ['stardew-valley', 'dualshock', 4],
  ['photoshop', 'macbook', 5],
  ['ableton-live', 'macbook', 6],
  ['vscode', 'macbook', 7],
  ['silksong', 'switch-2-handheld', 8],
]

async function* frames(page, dark) {
  await page.evaluate(() => {
    const brand = document.querySelector('.intro h1')
    document.body.innerHTML =
      '<div class="stage"></div><div class="caption"><strong></strong><span></span></div>'
    document.querySelector('.caption').prepend(brand)
  })
  await page.addStyleTag({
    content: `
    html[data-home] body { background: var(--paper); padding: 32px 52px 0; }
    .stage { height: 500px; display: grid; place-items: center; }
    .stage > svg { width: 100%; height: 100%; max-height: 500px; }
    .caption { display: flex; align-items: center; height: 98px; gap: 18px; font-size: 25px; letter-spacing: -.04em; }
    .caption h1 { display: flex; align-items: center; gap: .11em; margin: 0 auto 0 0; letter-spacing: -.067em; font-size: 34px; font-weight: 675; }
    .caption img { width: .55em; height: auto; }
    .dark .caption img { filter: invert(1); }
    .caption strong { font-weight: 600; }
    .caption span { opacity: .65; padding-left: 18px; border-left: 1px solid currentColor; }
  `,
  })
  for (const [id, device, beats, overrides] of shots) {
    const example = examples.find((item) => item.id === id)
    if (!example?.devices[device]) throw Error('Unknown video example ' + id + ' / ' + device)
    const config = { ...exampleConfig(example, device), ...overrides, dark }
    const { options } = derive(config)
    const svg = renderSvg(config.bindings, options)
    await page.evaluate(
      async ({ svg, title, model, prompt }) => {
        const stage = document.querySelector('.stage')
        stage.innerHTML = svg
        // Give equivalent prompts a common scale when the input device changes.
        if (prompt) stage.firstElementChild.style.height = '158px'
        document.querySelector('.caption strong').textContent = title
        document.querySelector('.caption span').textContent = model
        await document.fonts.ready
      },
      {
        svg,
        title: example.title,
        model: device === '60' ? '60% keyboard' : (pads[device] ?? boards[device]),
        prompt: options.mode === 'single' && !options.triggers,
      },
    )
    const still = await page.screenshot()
    for (let i = 0; i < beats; i++) yield still
  }
}

await recordVideo('examples', frames, 5)
