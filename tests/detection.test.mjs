import test from 'node:test'
import assert from 'node:assert/strict'
import { Keyline, identifyGamepad, detect, detectAll, on, family } from '../packages/core/dist/index.js'
import { defineGamepad, registerDevice } from '../packages/core/dist/devices/registry.js'

test('hardware pairs take priority and never guess Bluetooth from a product name', () => {
  const id = 'Xbox Pro (STANDARD GAMEPAD Vendor: 045E Product: 0B13)'
  assert.deepEqual(Keyline.identifyGamepad(id), {
    type: 'gamepad',
    id,
    name: 'Xbox Pro',
    profile: 'xbox',
    manufacturer: 'Microsoft',
    index: null,
    mapping: null,
    vendorId: '045e',
    productId: '0b13',
    connection: 'unknown',
    match: 'hardware',
    confidence: 'high',
  })
  for (const [raw, profile] of [
    ['45e-2fd-Xbox Wireless Controller', 'xbox-one'],
    ['45E-28E-Xbox Wireless Controller', 'xbox-360'],
    ['054C:0CE6', 'dualsense'],
    ['54c-5c4-Wireless Controller', 'dualshock'],
    ['HID\\VID_054C&PID_0268', 'dualshock-3'],
    ['Nintendo Switch Pro Controller (Vendor: 057e Product: 2069)', 'switch-2'],
    ['057e-2066-Joy-Con (R)', 'joy-con-2'],
    ['057e-2006-Joy-Con (L)', 'joy-con'],
    ['057e-2009-Pro Controller', 'switch'],
    ['28de:1205', 'deck'],
    ['2dc8-6101-Gamepad', 'sn-30'],
  ]) {
    const result = identifyGamepad(raw)
    assert.equal(result.match, 'hardware', raw)
    assert.equal(result.profile, profile, raw)
    assert.equal(family(raw), profile)
  }
  const native = identifyGamepad({
    id: 'My gamepad',
    vendorId: 0x054c,
    productId: 0x0df2,
    connection: 'bluetooth',
  })
  assert.equal(native.profile, 'dualsense')
  assert.equal(native.connection, 'bluetooth')
  assert.equal(native.vendorId, '054c')
  assert.equal(identifyGamepad('45e-2fd-Xbox Pro').name, 'Xbox Pro')
  assert.equal(identifyGamepad('045e:0b13').name, '')
  assert.equal(identifyGamepad('Generic (Vendor: 1234 Product: 0ce6)').profile, 'standard')
  assert.equal(identifyGamepad('0000-0ce6-Gamepad').match, 'fallback')
  assert.equal(identifyGamepad('0ce6').match, 'fallback')
  assert.equal(identifyGamepad('Xbox Wireless Controller').match, 'family')
  assert.equal(identifyGamepad('Xbox Pro').confidence, 'low')
  assert.equal(identifyGamepad('8BitDo SN30 Pro').confidence, 'medium')
  assert.equal(identifyGamepad('8BitDo SN30 Pro+').profile, 'standard')
  assert.equal(identifyGamepad('8BitDo SN30 Pro Plus').profile, 'standard')
  assert.equal(
    identifyGamepad('Xbox 360 Controller (XInput STANDARD GAMEPAD)').name,
    'Xbox 360 Controller',
  )
  assert.equal(identifyGamepad('XInput STANDARD GAMEPAD').connection, 'unknown')
  assert.equal(identifyGamepad('a mystery').manufacturer, null)
  assert.equal(identifyGamepad('Xbox Series X').match, 'name')
})

test('manual overrides, registered hardware and name patterns have deterministic precedence', () => {
  const id = '045e-0b13-Prototype'
  const device = defineGamepad({
    name: 'Custom',
    id: 'custom-id',
    hardwareIds: ['045E:0B13'],
    match: /prototype/i,
  })
  const dispose = registerDevice(device)
  try {
    assert.equal(family(id), device.id)
    assert.equal(family('prototype'), device.id)
    const manual = identifyGamepad(id, 'dualshock')
    assert.equal(manual.profile, 'dualshock')
    assert.equal(manual.match, 'override')
    assert.equal(manual.id, id)
    assert.equal(manual.vendorId, '045e')
    assert.throws(() => identifyGamepad(id, 'invalid'), /Unknown device/)
  } finally {
    dispose()
  }
  assert.equal(family(id), 'xbox')
  assert.equal(family('prototype'), 'standard')
  for (const hardwareIds of [['not a pair'], ['ff:ff'], [null], ['045e:0b13 '], '045e:0b13']) {
    assert.throws(() => defineGamepad({ name: 'Pad', id: 'invalid-pair', hardwareIds }), /hardware IDs/)
  }
})

test('server calls and unsupported platforms are safe and need no browser', () => {
  assert.equal(detect(), null)
  assert.deepEqual(Keyline.detectAll(), [])
  const seen = []
  const stop = on('devicechange', (device, state) => seen.push([device, state.status, state.devices]))
  stop()
  assert.deepEqual(seen, [[null, 'unsupported', []]])
})

function browser(t) {
  const frames = new Map()
  let counter = 0
  const pads = []
  const navigator = { getGamepads: () => pads }
  const win = {
    navigator,
    requestAnimationFrame(fn) {
      frames.set(++counter, fn)
      return counter
    },
    cancelAnimationFrame(id) {
      frames.delete(id)
    },
  }
  const doc = { defaultView: win, hidden: false }
  for (const [key, value] of Object.entries({ navigator, document: doc })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    })
  }
  function tick() {
    for (const [id, fn] of [...frames]) {
      frames.delete(id)
      fn()
    }
  }
  return { pads, tick, frames, navigator, doc }
}
const pad = (index, id, mapping = 'standard') => ({
  index,
  id,
  mapping,
  connected: true,
  buttons: [{ value: 0 }],
  axes: [0, 0, 0, 0],
})

test('subscriptions emit changed inventories and deliberate input only, including slot reuse', (t) => {
  const { pads, tick, frames, doc } = browser(t)
  const seen = []
  const stop = Keyline.on('devicechange', (current, snapshot) =>
    seen.push([current?.name ?? null, snapshot.devices.length]),
  )
  pads.push(null, pad(1, 'DualSense'), pad(2, 'Xbox Pro'), pad(3, 'Prototype', ''))
  tick()
  assert.equal(detect().name, 'DualSense')
  assert.equal(detect({ index: 2 }).name, 'Xbox Pro')
  assert.equal(detect({ index: 0 }), null)
  assert.equal(detect({ controller: 'switch' }).match, 'override')
  assert.deepEqual(
    detectAll().map((p) => p.index),
    [1, 2, 3],
  )
  pads[2] = pad(2, 'Xbox Pro')
  pads[2].axes[0] = 0.14
  tick()
  pads[2].axes[0] = 0.7
  tick()
  tick()
  pads[1].buttons[0].value = 1
  tick()
  pads[1] = pad(1, 'Joy-Con 2')
  tick()
  pads[1].connected = false
  tick()
  pads[2] = null
  tick()
  doc.hidden = true
  pads.length = 0
  tick()
  assert.deepEqual(seen.at(-1), ['Prototype', 1])
  doc.hidden = false
  tick()
  stop()
  stop()
  assert.equal(frames.size, 0)
  assert.deepEqual(seen, [
    [null, 0],
    ['DualSense', 3],
    ['Xbox Pro', 3],
    ['DualSense', 3],
    ['Joy-Con 2', 3],
    ['Xbox Pro', 2],
    ['Prototype', 1],
    [null, 0],
  ])
})

test('abort, scoped detection and blocked access stop scheduling reads', (t) => {
  const { navigator, pads, tick, frames } = browser(t)
  const seen = []
  const ac = new AbortController()
  pads.push(pad(0, 'Xbox Pro'))
  on('devicechange', (p) => seen.push(p?.index ?? null), { signal: ac.signal, index: 1 })
  tick()
  pads.push(pad(1, 'Joy-Con'))
  tick()
  ac.abort()
  on('devicechange', () => assert.fail(), { signal: ac.signal })
  assert.deepEqual(seen, [null, 1])
  assert.equal(frames.size, 0)
  navigator.getGamepads = () => {
    throw new Error('Blocked')
  }
  assert.deepEqual(detectAll(), [])
  let status
  const stop = on('devicechange', (_, snapshot) => (status = snapshot.status))
  assert.equal(status, 'blocked')
  assert.equal(frames.size, 0)
  stop()
})
