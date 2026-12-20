import assert from 'node:assert/strict'
import { copyFileSync, readFileSync, mkdirSync, writeFileSync, mkdtempSync, symlinkSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { buildPack } from '../../packages/pack/dist/node.js'
import config from '../../examples/pack.json' with { type: 'json' }

mkdirSync('artifacts', { recursive: true })
const temp = mkdtempSync(resolve('artifacts/engines-'))
const root = join(temp, 'godot')
const dir = await buildPack({ ...config, engine: 'godot' }, root)
const json = join(dir, 'keyline.json')
const manifest = JSON.parse(readFileSync(json))

// Run the exact bundled rebuilder from the wizard, using workspace copies of the pinned dependencies.
const zip = unzipSync(readFileSync('apps/site/public/downloads/unity.zip'))
const unity = join(temp, 'unity')
for (const [name, data] of Object.entries(zip)) {
  const path = join(unity, name)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, data)
}
writeFileSync(join(unity, 'pack.json'), JSON.stringify(config))
symlinkSync(resolve('packages/pack/node_modules'), join(unity, 'tools/node_modules'), 'junction')
execFileSync(process.execPath, [join(unity, 'tools/rebuild.mjs')], { stdio: 'inherit' })
for (const name of ['keyline.json', ...manifest.pages.map((page) => page + '.png')]) {
  const original = readFileSync(join(dir, name))
  const rebuilt = readFileSync(
    join(unity, 'Packages/com.keyline.controls/Runtime/Resources/Keyline', name),
  )
  assert(original.equals(rebuilt), name + ' differs from the native compiler')
}
console.log('Downloaded rebuilder matched the compiler')
if (process.env.GODOT) {
  writeFileSync(
    join(root, 'project.godot'),
    'config_version=5\n[application]\nconfig/name="Keyline checks"\n',
  )
  for (const name of ['cases.json', 'check.gd', 'export_presets.cfg'])
    copyFileSync('tests/engines/' + name, join(root, name))
  const run = (...args) =>
    execFileSync(process.env.GODOT, ['--headless', '--path', root, ...args], {
      encoding: 'utf8',
      timeout: 60000,
    })
  // macOS Godot 4.2.2 returns 1 even on a successful headless editor exit.
  // Reject diagnostics and require the runtime to load every imported atlas below.
  try {
    run('--import')
  } catch (error) {
    if (
      process.platform !== 'darwin' ||
      error.status !== 1 ||
      !error.stdout?.includes('v4.2.2.') ||
      /ERROR/.test(error.stderr)
    )
      throw error
  }
  assert.match(run('--quit-after', '120', '--script', 'check.gd'), /Native checks passed/)
  const exported = join(temp, 'test.pck')
  run('--export-pack', 'Keyline check', exported)
  assert.match(
    run('--main-pack', exported, '--quit-after', '120', '--script', 'res://check.gd'),
    /Native checks passed/,
  )
  console.log('Godot project and exported PCK passed')
}
if (process.env.DOTNET) {
  execFileSync(
    process.env.DOTNET,
    ['run', '--project', 'tests/engines/PackChecks.csproj', '--', json, 'tests/engines/cases.json'],
    { stdio: 'inherit', timeout: 120000 },
  )
}
console.log('Engine test output', root)
