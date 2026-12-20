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
  [
    'docs' + sep + 'index.html',
    'editor' + sep + 'index.html',
    'index.html',
    'integrate' + sep + 'index.html',
  ],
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
const docs = readFileSync(site + '/docs/index.html', 'utf8')
for (const [, title] of readFileSync('docs.md', 'utf8').matchAll(/^## (.+)$/gm)) {
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  assert(docs.includes(`href="#${id}"`) && docs.includes(`id="${id}"`), title)
}
assert.match(docs, /<h1[^>]*>Documentation<\/h1>/)
assert.match(home, /href="\.\/docs\/"/)
assert.match(home, /href="\.\/integrate\/"/)
assert.match(readFileSync(site + '/integrate/index.html', 'utf8'), /What are you building/)
console.log('Four static pages. All homepage graphics match Keyline output.')
