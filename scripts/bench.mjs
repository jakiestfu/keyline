import { renderSvg, Controls } from '../packages/core/dist/index.js'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
const items = new Controls([
  { label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], gamepad: { stick: 'left' } },
  { label: 'Equip', key: 'e', gamepad: { button: 'south' } },
])
for (const opts of [
  { mode: 'single', action: '1' },
  { mode: 'fitted' },
  { mode: 'full' },
  { mode: 'full', device: 'gamepad' },
]) {
  const run = () => renderSvg(items, opts)
  for (let i = 0; i < 100; i++) run()
  const samples = []
  for (let round = 0; round < 7; round++) {
    const start = performance.now()
    for (let i = 0; i < 300; i++) run()
    samples.push((performance.now() - start) / 300)
  }
  console.log(
    opts.device || 'keyboard',
    opts.mode,
    samples.sort((a, b) => a - b)[3].toFixed(3),
    'ms/render',
  )
}
for (const entry of ['core', 'react']) {
  const { outputFiles } = await build({
    entryPoints: ['packages/' + entry + '/dist/index.js'],
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    packages: 'external',
  })
  console.log(entry, gzipSync(outputFiles[0].contents).length, 'bytes gzipped')
}
