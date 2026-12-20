import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import {
  boards,
  pads,
  describeControls,
  renderSvg,
  resolveBindings,
} from '../packages/core/dist/index.js'
import { defineGamepad, defineKeyboard, registerDevice } from '../packages/core/dist/devices/registry.js'

const target = process.argv[2]
if (!target) throw Error('Pass a built-in ID or a device JSON file.')
let id = target
if (target.endsWith('.json')) {
  const spec = JSON.parse(readFileSync(target, 'utf8'))
  const define =
    spec.kind === 'keyboard' ? defineKeyboard : spec.kind === 'gamepad' ? defineGamepad : null
  if (!define) throw Error('Expected keyboard or gamepad as the device kind.')
  const device = define(spec)
  registerDevice(device)
  id = device.id
}
const pad = Object.hasOwn(pads, id)
if (!pad && !Object.hasOwn(boards, id)) throw Error('Unknown device ' + id)
const base = pad ? { device: 'gamepad', controller: id } : { layout: id }
const { keys, definition } = resolveBindings([{ label: 'Preview', key: 'e' }], base)
const inputs = keys.map(({ id, legend }) => ({
  label: legend || id,
  ...(pad ? { gamepad: { button: id } } : { code: id }),
}))
const out = 'artifacts/devices/' + id
mkdirSync(out, { recursive: true })
const description = describeControls(inputs, base)
writeFileSync(out + '/inputs.json', JSON.stringify(description, null, 2) + '\n')
function preview(name, options, bindings = inputs.slice(0, 1)) {
  const svg = renderSvg(bindings, { ...base, ...options })
  if (/(?:width|height|font-size)="-|\b(?:NaN|Infinity)\b/.test(svg))
    throw Error('Invalid dimensions in ' + name)
  writeFileSync(out + '/' + name + '.svg', svg)
}
preview('front', { mode: 'full', labels: false })
preview('fitted', {})
preview('single', { mode: 'single', pressed: [keys[0].id] })
preview('quarter', { mode: 'full', rotation: { yaw: 32, pitch: 24 } })
if (pad) {
  const bindings = [{ label: 'Brake', gamepad: { button: 'lt' } }]
  preview('trigger', {}, bindings)
  preview('pressed', { triggers: { travel: { lt: 1 } } }, bindings)
}
console.log(definition.name, keys.length, 'inputs →', out)
