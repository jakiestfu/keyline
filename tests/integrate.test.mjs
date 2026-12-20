import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { transformSync } from 'esbuild'
import project from '../project.json' with { type: 'json' }
import {
  answer,
  flow,
  plan,
  resolve,
  generateFiles,
  integration,
} from '../packages/integrate/dist/index.js'
import { derive, initial } from '../apps/site/src/playground.ts'
import { renderSvg } from '../packages/core/dist/index.js'

const setup = { bindings: initial.bindings, options: derive(initial).options }

test('all branches resolve in five steps or fewer and reject unavailable choices', () => {
  const recipes = new Set()
  function visit(a) {
    const steps = flow(a)
    assert(steps.length <= 5)
    const question = steps.find((q) => !a[q.name])
    if (question) {
      for (const choice of question.choices) {
        if (choice.disabled) assert.throws(() => answer(a, question.name, choice.value))
        else visit(answer(a, question.name, choice.value))
      }
      return
    }
    const p = plan(a, setup)
    recipes.add(p.recipe)
    const output = integration(p, project)
    const { files } = generateFiles(p, project)
    assert.equal(files[output.entry], output.code)
    assert.equal(files['INTEGRATE.md'], output.prompt)
    assert.deepEqual(JSON.parse(files['integration.json']).answers, a)
    for (const [name, file] of Object.entries(files)) {
      if (/\.(jsx?|mjs)$/.test(name)) transformSync(file, { loader: 'jsx' })
    }
  }
  visit({})
  assert.deepEqual([...recipes].sort(), [
    'ci',
    'cli',
    'detect',
    'godot',
    'node',
    'react',
    'svg',
    'unity',
    'vanilla',
  ])
  const live = { goal: 'live', platform: 'web', framework: 'react', input: 'manual' }
  assert.deepEqual(answer(live, 'goal', 'prompt'), { goal: 'prompt' })
  assert.equal(resolve({ ...live, timing: 'now' }).when, 'runtime')
  assert.equal(resolve({ ...live, platform: 'unity' }).recipe, 'unity')
  for (const platform of ['godot', 'unity']) {
    const detect = generateFiles(plan({ goal: 'detect', platform }, setup), project)
    assert.equal(detect.modules['adapter.zip'], platform + '-detection.zip')
    assert(!JSON.stringify(detect.files).includes('KeyW'))
    assert.equal(plan({ goal: 'live', platform }, setup).prompt, true)
  }
  assert.throws(() => resolve({ goal: 'live' }))
})

test('static jobs use stable filenames, skip incompatible profiles and escape user labels', () => {
  const bindings = [
    { id: '../outside', label: '<img src="x">', code: 'F1' },
    { id: 'go', label: 'Jump', gamepad: { button: 'south' } },
  ]
  const p = plan(
    { goal: 'prompt', timing: 'now' },
    { bindings, options: {}, profiles: ['60', 'ansi', 'xbox'] },
  )
  assert.equal(p.jobs.length, 2)
  assert.equal(p.skipped, 4)
  const { files } = generateFiles(p, project)
  assert.equal(files['assets/ansi-1.svg'], renderSvg(bindings, p.jobs[0].options))
  assert(files['assets/xbox-2.accessibility.json'])
  assert.doesNotMatch(files['example.html'], /<img src="x">/)
  assert(!Object.keys(files).some((name) => name.includes('..')))
  const empty = plan({ goal: 'prompt', timing: 'now' }, { ...setup, actions: [] })
  assert.throws(() => generateFiles(empty, project))
})

test('editor-selected action survives static, CLI and Node exports', () => {
  const input = { ...setup, options: { ...setup.options, mode: 'single', action: '1' } }
  const cli = plan({ goal: 'prompt', timing: 'build', platform: 'other' }, input)
  const { files } = generateFiles(cli, project)
  assert.equal(cli.jobs.length, 1)
  const { controls, options } = JSON.parse(files['inputs/macbook-2.json'])
  const expected = renderSvg(controls, options)
  const node = plan({ goal: 'prompt', timing: 'build', platform: 'web', build: 'node' }, input)
  const folder = mkdtempSync(join(tmpdir(), 'controls-'))
  for (const [name, text] of Object.entries(generateFiles(node, project).files))
    writeFileSync(join(folder, name), text)
  writeFileSync(
    join(folder, 'core.js'),
    'export * from ' +
      JSON.stringify(pathToFileURL(process.cwd() + '/packages/core/dist/index.js').href),
  )
  execFileSync(process.execPath, [join(folder, 'build.mjs')])
  assert.equal(readFileSync(join(folder, 'assets/macbook-2.svg'), 'utf8'), expected)
  const svg = plan({ goal: 'prompt', timing: 'now' }, input)
  assert.equal(generateFiles(svg, project).files['assets/macbook-2.svg'], expected)
})

test('input sources, detection privacy and module choices follow the plan', () => {
  const live = { goal: 'live', platform: 'web', framework: 'react', input: 'manual' }
  const p = plan(live, { ...setup, source: 'player' })
  const out = integration(p, project)
  assert.equal(p.view.input, 'manual')
  assert.match(out.code, /viewerRef/)
  assert.match(out.prompt, /player’s saved bindings/)
  assert.equal(out.modules['core.js'], 'core-3d.js')
  assert.throws(() => plan(live, { ...setup, device: 'auto' }))
  const detector = plan({ goal: 'detect', platform: 'web', framework: 'js' }, setup)
  const { files, modules } = generateFiles(detector, project)
  assert.deepEqual(modules, { 'core.js': 'detection.js' })
  assert(!JSON.stringify(files).includes('KeyW'))
  assert(!files['controls.alt.txt'])
  const both = plan({ ...live, input: 'both' }, setup)
  assert.equal(both.view.input, 'automatic')
  assert.match(integration(both, project).prompt, /additional sources/)
})
