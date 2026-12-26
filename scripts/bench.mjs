import { Controls, describeControls, renderSvg } from '../packages/core/dist/index.js'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'

const items = new Controls([
  { label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], gamepad: { stick: 'left' } },
  { label: 'Equip', key: 'e', gamepad: { button: 'south' } },
])
const checking = process.argv.includes('--check')
function report(label, value, limit, unit) {
  console.log(label, value, unit, '(budget', limit + ')')
  if (checking && value > limit) {
    console.error(label, 'over budget')
    process.exitCode = 1
  }
}

// A median and generous headroom keep shared CI workers useful for catching major regressions.
for (const [label, run, limit] of [
  ['keyboard single', () => renderSvg(items, { mode: 'single', action: '1' }), 0.1],
  ['keyboard fitted', () => renderSvg(items), 0.4],
  ['keyboard full', () => renderSvg(items, { mode: 'full' }), 0.9],
  ['gamepad full', () => renderSvg(items, { mode: 'full', device: 'gamepad' }), 0.3],
  ['control list', () => renderSvg(items, { mode: 'list' }), 0.12],
  ['controller columns', () => renderSvg(items, { device: 'gamepad', labelLayout: 'columns' }), 0.35],
  ['text only', () => describeControls(items), 0.1],
]) {
  for (let i = 0; i < 100; i++) run()
  const samples = []
  for (let round = 0; round < 7; round++) {
    const start = performance.now()
    for (let i = 0; i < 300; i++) run()
    samples.push((performance.now() - start) / 300)
  }
  report(label, Number(samples.sort((a, b) => a - b)[3].toFixed(4)), limit, 'ms/call')
}

const { exports: entry } = JSON.parse(readFileSync('package.json'))
for (const [name, limit] of Object.entries({
  // Include the shared socket fitting and face profiles in both renderers.
  // The mounted viewer includes keyboard and gamepad rebinding with conflict resolution.
  '.': 49500,
  // Per-key colors and fitted two-line captions are also in the standalone renderer.
  './svg': 38500,
  './accessibility': 7600,
  './bindings': 6100,
  './input': 1200,
  './detection': 3800,
  './devices/dualsense': 500,
  './react': 1300,
})) {
  const file = entry[name].import
  const { outputFiles, metafile } = await build({
    entryPoints: [file],
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    packages: 'external',
    metafile: true,
  })
  report(name === '.' ? 'core' : name, gzipSync(outputFiles[0].contents).length, limit, 'bytes gzip')
  if (!checking || name === './react') continue
  for (const path of Object.keys(metafile.inputs)) {
    const module = path.split('/dist/').pop()
    if (
      module === 'meshes.js' ||
      (name !== './svg' &&
        name !== '.' &&
        !(name === './detection' && (module === 'detection.js' || module === 'runtime/gamepad.js')) &&
        !/^(?:bindings\/|devices\/|entries\/|runtime\/input\.js|accessibility\.js)/.test(module))
    )
      throw new Error(name + ' unexpectedly imported ' + module)
  }
}

// Keep the standalone adapter small for consumers who don't import the menu API.
const viewer = await build({
  stdin: {
    contents: "export { Viewer } from './packages/react/dist/index.js'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  write: false,
  format: 'esm',
  packages: 'external',
})
report('Viewer only', gzipSync(viewer.outputFiles[0].contents).length, 1000, 'bytes gzip')
