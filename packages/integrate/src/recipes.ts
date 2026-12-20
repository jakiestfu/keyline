import { describeControls } from '@keyline/core/accessibility'
import type { Plan } from './plan.js'

export type Project = { name: string; command: string; homepage: string }

const nodeBuild = `import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { renderSvg, describeControls } from './core.js'

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
const bindings = read('bindings.json')
const out = new URL('./assets/', import.meta.url)
mkdirSync(out, { recursive: true })

for (const { name, options } of read('jobs.json')) {
  const description = describeControls(bindings, options)
  writeFileSync(new URL(name + '.svg', out), renderSvg(bindings, options))
  writeFileSync(new URL(name + '.alt.txt', out), description.alt)
  writeFileSync(new URL(name + '.accessibility.json', out), JSON.stringify(description, null, 2))
}`

const workflow = `name: Control diagrams
on: [push, workflow_dispatch]
permissions:
  contents: read
jobs:
  diagrams:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - run: node keyline/build.mjs
      - uses: actions/upload-artifact@v4
        with:
          name: controls
          path: keyline/assets/
`

function detection(react: boolean) {
  return react
    ? `'use client'
import { useEffect, useState } from 'react'
import { Keyline } from './core.js'

export function useController() {
  const [pad, setPad] = useState(null)
  useEffect(() => Keyline.on('devicechange', pad => setPad(pad)), [])
  return pad
}`
    : `import { Keyline } from './core.js'

export function watchController(onChange) {
  return Keyline.on('devicechange', (pad, snapshot) => {
    onChange(pad, snapshot.status)
  })
}

// const stop = watchController(pad => console.log(pad?.profile))
// Call stop() when the screen closes.`
}

function viewer(p: Plan) {
  const react = p.recipe === 'react'
  const prompt = p.answers.goal === 'prompt'
  const controlled = p.device === 'game'
  const manual = p.answers.input !== 'automatic'
  const data =
    'const defaults = ' +
    JSON.stringify(p.bindings, null, 2) +
    '\nconst options = ' +
    JSON.stringify(p.view, null, 2)
  const args = ['bindings = defaults']
  const overrides = []
  if (prompt) {
    args.push('action = options.action')
    overrides.push('action')
  }
  if (controlled) {
    args.push('profile = {}')
    overrides.push('...profile')
  }
  if (react) {
    const attrs = [
      prompt && 'action={action}',
      controlled && '{...profile}',
      manual && 'viewerRef={viewerRef}',
    ].filter(Boolean)
    if (manual) args.push('viewerRef')
    return `'use client'
import { Viewer } from './react.js'

${data}

export default function GameControls({ ${args.join(', ')} }) {
  return <Viewer controls={bindings} {...options}${attrs.length ? ' ' + attrs.join(' ') : ''} />
}`
  }
  return `import { mount } from './core.js'

${data}

export function showControls(element, { ${args.join(', ')} } = {}) {
  return mount(element, bindings, ${overrides.length ? '{ ...options, ' + overrides.join(', ') + ' }' : 'options'})
}`
}

export function recipe(p: Plan, project: Project) {
  const { command, homepage } = project
  const react = p.answers.framework === 'react'
  const steps: string[] = []
  const files: Record<string, string> = {}
  let entry: string
  switch (p.recipe) {
    case 'godot':
    case 'unity':
      throw Error('Use the native integration recipe')
    case 'svg':
      entry = 'example.html'
      files[entry] =
        '<!doctype html>\n<html lang="en"><meta charset="utf-8"><title>Controls</title>\n' +
        p.jobs
          .map(({ name, options }) => {
            const alt = describeControls(p.bindings, options)
              .alt.replaceAll('&', '&amp;')
              .replaceAll('"', '&quot;')
              .replaceAll('<', '&lt;')
            return `<img src="./assets/${name}.svg" alt="${alt}" width="360">`
          })
          .join('\n') +
        '\n</html>'
      steps.push(
        'Open example.html to review the artwork.',
        'Copy the assets you need. Pair each SVG with its matching .alt.txt or structured description.',
      )
      break
    case 'cli':
      entry = 'build.sh'
      files[entry] = `#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
mkdir -p assets
for file in inputs/*.json; do
  name=$(basename "$file" .json)
  ${command} "$file" --accessibility -o "assets/$name.svg"
done`
      steps.push(
        `Install the CLI with curl -fsSL ${homepage}install.sh | bash and add ~/.local/bin to PATH.`,
        'Run bash build.sh before packaging your game. Each file in inputs/ defines one SVG and its accessible descriptions.',
      )
      break
    case 'ci':
    case 'node':
      entry = p.recipe === 'ci' ? '.github/workflows/controls.yml' : 'build.mjs'
      files['build.mjs'] = nodeBuild
      if (p.recipe === 'ci') {
        files[entry] = workflow.replaceAll('keyline/', command + '/')
        steps.push(
          'Extract the ZIP at the repository root, including the .github directory.',
          'Push the files to build the controls artifact or run the workflow manually.',
        )
      } else {
        steps.push(
          'Keep the extracted files together.',
          'Run node build.mjs before your application build. Collect SVGs and descriptions from assets/.',
        )
      }
      break
    case 'detect':
      entry = react ? 'useController.js' : 'controller.js'
      files[entry] = detection(react)
      steps.push(
        react
          ? 'Import useController into a client component. Read the returned controller’s profile and confidence.'
          : 'Import watchController and pass it a callback. Call the returned function on teardown.',
        'Handle a null controller. Press a button to expose the device and verify connection and disconnection. Browser identifiers can be generic.',
      )
      break
    default:
      entry = react ? 'GameControls.jsx' : 'game-controls.js'
      files[entry] = viewer(p)
      if (!react)
        files['index.html'] = `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Controls</title>
<div id="controls" style="max-width:800px;margin:auto"></div>
<script type="module">
  import { showControls } from './game-controls.js'
  const view = showControls(document.querySelector('#controls'))
  window.addEventListener('pagehide', () => view.destroy(), { once: true })
</script></html>`
      steps.push(
        react
          ? 'Keep both modules beside GameControls.jsx. Import and render <GameControls /> in your React app.'
          : 'Serve this folder over HTTP to preview index.html. Call showControls(element) after mount and view.destroy() on teardown.',
      )
      if (p.answers.framework === 'framework')
        steps.push(
          'Use your framework’s mount and unmount hooks. Keep the element’s children under the viewer’s control.',
        )
      if (p.answers.goal === 'prompt')
        steps.push('Pass the action ID or zero-based index string as action to change the hint.')
      if (p.device === 'game')
        steps.push(
          'Pass a profile such as { device: "gamepad", controller: "switch2" } when your game changes devices.',
        )
      if (p.answers.input !== 'automatic')
        steps.push(
          (react
            ? 'Create viewerRef with useRef(null), pass it to GameControls and use viewerRef.current after mount.'
            : 'Use the view returned by showControls.') +
            ' Forward input with press(id, value), release(id) and move("ls", x, y). Clear held input on blur.' +
            (p.answers.input === 'both'
              ? ' Forward only additional sources. Browser input is already enabled.'
              : ' Browser input is disabled.'),
        )
  }
  if (p.source !== 'editor') {
    const source =
      p.source === 'player'
        ? 'the player’s saved bindings after each remap'
        : 'your existing game action map'
    const target =
      p.recipe === 'cli'
        ? 'update controls in each inputs/*.json before building'
        : p.when === 'build'
          ? 'write bindings.json before building'
          : react
            ? 'pass a fresh bindings array to GameControls'
            : 'pass bindings to showControls and call view.update(bindings) on changes'
    steps.push(`Convert ${source} to the exported binding format and ${target}. Keep IDs stable.`)
  }
  return { entry, files, steps }
}
