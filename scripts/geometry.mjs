// A local visual review of both camera paths. No browser, rasterizer or network required.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pads, renderSvg, triggerPresets } from '../packages/core/dist/index.js'
import project from '../project.json' with { type: 'json' }

const light = process.argv.includes('--procedural')
if (!light) await import('../packages/core/dist/meshes.js')
const dir = resolve('artifacts/geometry', light ? 'procedural' : 'detailed')
mkdirSync(dir, { recursive: true })
const quarter = { ...triggerPresets.quarter, display: 'only', focus: 'rt', zoom: 2.45 }
const cameras = {
  Front: { rotatable: true },
  'Top edge': { triggers: { ...triggerPresets.flat, display: 'only', focus: 'rt', zoom: 1 } },
  Quarter: { triggers: quarter },
  'Full press': { triggers: { ...quarter, travel: { rt: 1 } } },
  Rear: { rotation: { yaw: 180, pitch: 18 } },
}
function figure(controller, name, [title, options], index) {
  const file = controller + '-' + index + '.svg'
  const svg = renderSvg([{ label: 'Fire', gamepad: { button: 'rt' } }], {
    controller,
    device: 'gamepad',
    mode: 'full',
    ink: '#121212',
    paper: '#faf9f5',
    labels: false,
    fade: false,
    ...options,
  })
  writeFileSync(resolve(dir, file), svg)
  return `<td><a href="${file}"><img src="${file}" alt="${name}, ${title}"></a></td>`
}
const rows = Object.entries(pads).map(
  ([id, name]) =>
    `<tr id="${id}"><th scope="row">${name}</th>${Object.entries(cameras)
      .map((c, i) => figure(id, name, c, i))
      .join('')}</tr>`,
)
const title = project.name + ' · ' + (light ? 'Procedural' : 'Detailed') + ' controllers'
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
<style>
body{font:15px system-ui;color:#121212;background:#faf9f5;margin:0;padding:0 30px 30px}
table{border-collapse:collapse;min-width:1160px;width:100%;table-layout:fixed}
th,td{padding:10px;border-bottom:1px solid #12121224}
th{font-weight:550;text-align:left;width:140px}
thead th{background:#faf9f5;position:sticky;top:0;padding-block:24px;border-bottom-color:currentColor}
thead th:not(:first-child){text-align:center}
img{display:block;width:100%;height:178px;object-fit:contain}
a:focus-visible{outline:2px solid currentColor}
</style>
<table aria-label="${title}"><thead><tr><th scope="col">${project.name}</th>${Object.keys(cameras)
  .map((c) => `<th scope="col">${c}</th>`)
  .join('')}</tr></thead>
<tbody>${rows.join('\n')}</tbody></table></html>`
writeFileSync(resolve(dir, 'index.html'), html)
console.log(resolve(dir, 'index.html'))
