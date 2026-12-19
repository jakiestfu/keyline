// Check the static build against the public renderer, including its real mesh pack.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { sep } from 'node:path'
import { devices } from '../apps/site/src/home/devices.ts'
import '../packages/core/dist/meshes.js'
import { renderSvg } from '../packages/core/dist/index.js'

const site = 'apps/site/dist'
assert.deepEqual(
  readdirSync(site, { recursive: true })
    .filter((path) => path.endsWith('.html'))
    .sort(),
  ['editor' + sep + 'index.html', 'index.html'],
)
let home = readFileSync(site + '/index.html', 'utf8')
for (const [name, { bindings, options }] of Object.entries(devices)) {
  const svg = renderSvg(bindings, options)
  assert.match(svg, /data-yaw=/)
  if (options.device === 'keyboard') {
    assert.equal(svg.match(/data-kind="cap"/g)?.length, 1)
  }
  if (name === 'pro') {
    assert.equal(options.controller, 'switch2')
    assert.doesNotMatch(svg, /data-input="[lr]t"/)
  }
  assert(home.includes(svg), name + ' must use the exact Keyline render')
  home = home.replace(svg, '')
}
assert.doesNotMatch(home, /<(?:img|svg|canvas|picture)\b/)
assert.match(readFileSync(site + '/editor/index.html', 'utf8'), /class="drawing"><svg/)
console.log('Two static pages. All homepage graphics match Keyline output.')
