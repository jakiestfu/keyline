import { zipSync } from 'fflate'
import { cases } from '../examples/keyboards/presets.js'
import { detectionRules, pads, renderSvg } from '../packages/core/dist/index.js'
import { engines } from '../packages/integrate/dist/index.js'
import { destinations } from '../packages/pack/dist/index.js'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'

import { gzipSync } from 'node:zlib'
const { name, package: pkg } = JSON.parse(readFileSync('project.json'))
const license = readFileSync('LICENSE')
const dir = 'apps/site/public/downloads'
mkdirSync(dir, { recursive: true })
for (const lib of ['core', 'core-3d', 'react', 'detection']) {
  const file = dir + '/' + lib + '.js'
  await build({
    ...(lib === 'core-3d'
      ? {
          stdin: {
            contents:
              'import "./packages/core/dist/meshes.js";export * from "./packages/core/dist/index.js"',
            resolveDir: process.cwd(),
          },
        }
      : {
          entryPoints: [
            lib === 'detection'
              ? 'packages/core/dist/detection.js'
              : 'packages/' + lib + '/dist/index.js',
          ],
        }),
    format: 'esm',
    bundle: true,
    minify: true,
    external: ['react', pkg],
    banner: { js: '/*!\n' + license + '*/' },
    outfile: file,
  })
  if (lib === 'react')
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('"' + pkg + '"', '"./core.js"'))
  console.log(lib, gzipSync(readFileSync(file)).length, 'bytes gzip')
}

writeFileSync(dir + '/MODEL-LICENSE.txt', readFileSync('packages/core/MODEL-LICENSE.txt'))

const load = createRequire(import.meta.url)
for (const engine of engines) {
  const folder = 'packages/pack/native/' + engine
  const root = engine === 'godot' ? destinations.godot : 'Packages/com.keyline.controls/'
  const files = {
    [root + 'LICENSE']: license,
    'MODEL-LICENSE.txt': readFileSync(dir + '/MODEL-LICENSE.txt'),
  }
  for (const file of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue
    const path = (file.parentPath + '/' + file.name).replaceAll('\\', '/')
    files[root + path.slice(folder.length + 1)] = readFileSync(path)
  }
  // Standalone detection uses the same native reader, without textures or a build tool.
  const detector = Object.fromEntries(
    Object.entries(files).filter(
      ([name]) =>
        name.endsWith('/LICENSE') ||
        name.endsWith('keyline_pack.gd') ||
        /\/(KeylinePack.cs|KeylineDevices.cs|Keyline.Runtime.asmdef|package.json)$/.test(name),
    ),
  )
  detector[destinations[engine] + 'keyline.json'] = Buffer.from(
    JSON.stringify({
      version: 1,
      profiles: [],
      rules: detectionRules(Object.keys(pads)),
      pages: [],
      frames: [],
      sizes: [],
    }),
  )
  writeFileSync(dir + '/' + engine + '-detection.zip', zipSync(detector))
  const result = await build({
    entryPoints: ['packages/pack/dist/rebuild.js'],
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'node',
    external: ['playwright'],
    write: false,
    define: { ENGINE: JSON.stringify(engine) },
  })
  files['tools/rebuild.mjs'] = result.outputFiles[0].contents
  files['tools/package.json'] = Buffer.from(
    JSON.stringify(
      {
        private: true,
        dependencies: {
          playwright: load('playwright/package.json').version,
          '@fontsource-variable/inter': load('@fontsource-variable/inter/package.json').version,
        },
      },
      null,
      2,
    ),
  )
  writeFileSync(dir + '/' + engine + '.zip', zipSync(files))
}

// Build the offline keyboard gallery from the same bindings as the site.
const gallery = await build({
  entryPoints: ['examples/keyboards/gallery.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
  banner: { js: '/*!\n' + license + '*/' },
})
const html = readFileSync('examples/keyboards/index.html', 'utf8')
  .replaceAll('{{name}}', name)
  .replace(
    '<!-- gallery -->',
    () =>
      `<script type="application/json" id="presets">${JSON.stringify(cases).replaceAll('<', '\\u003c')}</script><script>${gallery.outputFiles[0].text}</script>`,
  )
const keyboardFiles = { LICENSE: license, 'index.html': Buffer.from(html) }
for (const { id, controls, options } of cases) {
  keyboardFiles[id + '.svg'] = Buffer.from(renderSvg(controls, options))
  keyboardFiles[id + '.json'] = Buffer.from(JSON.stringify({ controls, options }, null, 2))
}
writeFileSync(dir + '/keyboard-examples.zip', zipSync(keyboardFiles))
