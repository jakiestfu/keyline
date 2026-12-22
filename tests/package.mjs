// Install the actual release archive outside the workspace so self-references,
// undeclared dependencies and accidental reliance on local files are visible.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import manifest from '../package.json' with { type: 'json' }

const cwd = mkdtempSync(join(tmpdir(), 'keyline-install-'))
const modules = join(cwd, 'node_modules')
const pkg = join(modules, manifest.name)
const run = (cmd, args) => execFileSync(cmd, args, { cwd, stdio: 'inherit' })
try {
  writeFileSync(join(cwd, 'package.json'), '{"private":true,"type":"module"}')
  run('npm', [
    'install',
    '--offline',
    '--cache',
    join(cwd, 'cache'),
    '--ignore-scripts',
    '--no-fund',
    '--no-audit',
    resolve('artifacts/keyline-ui.tgz'),
  ])
  const installed = JSON.parse(readFileSync(join(pkg, 'package.json')))
  assert.equal(installed.version, manifest.version)
  assert.deepEqual(installed.exports, manifest.exports)
  assert.doesNotMatch(JSON.stringify(installed), /workspace:|catalog:/)
  for (const path of [
    'LICENSE',
    'packages/core/MODEL-LICENSE.txt',
    installed.bin['keyline-pack'],
    'packages/pack/native/godot/keyline_pack.gd',
    'packages/pack/native/unity/package.json',
  ])
    assert(readFileSync(join(pkg, path)).length)

  run(process.execPath, [
    '--input-type=module',
    '-e',
    `
    import assert from 'node:assert/strict'
    import { renderSvg } from '${manifest.name}'
    import { renderSvg as svg } from '${manifest.name}/svg'
    assert.equal(svg, renderSvg)
    assert.match(renderSvg([{key: 'e', label: 'Equip'}]), /Equip/)
    for (const path of ${JSON.stringify(Object.keys(installed.exports))}) {
      if (path === './react' || path === './pack/node') continue
      const options = path.endsWith('.json') ? {with: {type: 'json'}} : {}
      await import('${manifest.name}' + path.slice(1), options)
    }
  `,
  ])

  // Exercise optional entry points with the workspace's pinned peers.
  for (const id of [...Object.keys(installed.peerDependencies), 'react-dom', '@types/react']) {
    const link = join(modules, id)
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(resolve('node_modules', id), link, 'junction')
  }
  const fixture = join(cwd, 'example.mts')
  writeFileSync(
    fixture,
    `
    import { createElement } from 'react'
    import { Viewer } from '${manifest.name}/react'
    import { buildPack } from '${manifest.name}/pack/node'
    import { renderSvg, renderViewer, type Binding } from '${manifest.name}'
    const controls: Binding[] = [{key:'e', label:'Equip'}]
    export const view = createElement(Viewer, {controls})
    export const editable = renderViewer(controls, {rebind: {conflict:'block',hint:false}})
    export const editor = createElement(Viewer, {
      controls, rebind: { conflict: 'block', hint: false },
      onRebindChange: state => state?.conflicts.map(action => action.id),
      onRebind: request => {
        const suggested: readonly Binding[] = request.bindings
        if(request.device === 'keyboard') request.code.toLowerCase()
        else request.gamepad.button
      }
    })
    import switchPro from '${manifest.name}/devices/switch-2'
    import {triggerPresets} from '${manifest.name}'
    export const svg = renderSvg(controls)
    renderSvg(controls, {layout: '60', controller: switchPro.id, triggers: triggerPresets['rear-quarter']})
    if (typeof buildPack !== 'function') throw Error('Missing pack builder')
  `,
  )
  run(process.execPath, [
    resolve('node_modules/typescript/bin/tsc'),
    '--strict',
    '--noEmit',
    '--module',
    'NodeNext',
    fixture,
  ])
  run(process.execPath, [
    '--input-type=module',
    '-e',
    `
    import { renderToString } from 'react-dom/server'
    import { view, svg, editor, editable } from './example.mts'
    if (!editable.includes('data-rebind=') || !renderToString(editor).includes(editable))
      throw Error('Rebindable React and vanilla output differ')
    if (!renderToString(view).includes(svg)) throw Error('React and vanilla output differ')
  `,
  ])
  console.log('Verified ' + installed.name + '@' + installed.version + ' from artifacts/keyline-ui.tgz')
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
