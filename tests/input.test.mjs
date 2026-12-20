import test from 'node:test'
import assert from 'node:assert/strict'
import { createInputState } from '../packages/core/dist/runtime/input.js'
import { gamepadSelection, sampleGamepad } from '../packages/core/dist/runtime/gamepad.js'
import { keyboardInput } from '../packages/core/dist/runtime/keyboard.js'
import { pointerInput } from '../packages/core/dist/runtime/pointer.js'
import { Controls } from '../packages/core/dist/bindings/controls.js'

function controller(index = 0) {
  return {
    index,
    connected: true,
    id: 'test',
    mapping: 'standard',
    buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    axes: [0, 0, 0, 0],
  }
}

test('Headless input emits only changed readings and clamps invalid analog values', () => {
  const events = []
  const state = createInputState((next, prev, source) => events.push([next.value, prev?.value, source]))
  state.press('rt', -1)
  state.press('rt', 0.63)
  state.press('rt', 0.63)
  state.press('rt', 2)
  state.press('rt', NaN)
  state.release('rt')
  assert.deepEqual(events, [
    [0.63, undefined, 'manual'],
    [1, 0.63, 'manual'],
    [0, 1, 'manual'],
  ])
  assert.equal(state.held.size, 0)
  assert.equal(typeof document, 'undefined')
})

test('Clicking or releasing a stick preserves its independent axes', () => {
  const state = createInputState()
  state.move('ls', 0.2, -0.8)
  state.press('ls')
  assert.deepEqual(state.get('ls'), { id: 'ls', value: 1, x: 0.2, y: -0.8 })
  state.release('ls')
  assert.deepEqual(state.get('ls'), { id: 'ls', value: 0, x: 0.2, y: -0.8 })
  state.move('ls', -5, Infinity)
  assert.deepEqual(state.get('ls'), { id: 'ls', value: 0, x: -1, y: 0 })
  state.move('ls', 0, 0)
  assert.equal(state.get('ls'), undefined)
})

test('Overlapping input restores the latest physical reading after overrides and clears cleanly', () => {
  const values = []
  const state = createInputState((r) => values.push(r.value))
  state.press('rt', 0.4, 'gamepad')
  state.press('rt', 0.51)
  state.press('rt', 1, 'keyboard')
  state.press('rt', 1, 'pointer')
  state.clear('keyboard')
  state.press('rt', 0.7, 'gamepad')
  state.release('rt', 'pointer')
  state.release('rt')
  state.press('rt', 1, 'keyboard')
  state.clear()
  assert.deepEqual(values, [0.4, 0.51, 1, 0.51, 0.7, 1, 0])
  assert.equal(state.held.size, 0)
  state.press('rt', 0.3, 'gamepad')
  assert.equal(state.get('rt').value, 0.3)
})

test('Gamepad selection follows fresh input, ignores drift and respects disconnects', () => {
  const a = controller(),
    b = controller(1)
  const picker = gamepadSelection()
  const select = () => picker.select([a, b], false)
  a.axes[0] = 0.3
  assert.equal(select().pad, undefined)
  a.axes[0] = 0.36
  assert.deepEqual(select(), { pad: a, used: true, changed: true })
  a.axes[0] = 0.28
  select()
  a.axes[0] = 0.4
  assert.equal(select().used, false)
  b.buttons[7].value = 0.5
  assert.equal(select().pad, b)
  // A newly attached pad may have reused the slot before the next poll.
  b.id = 'other'
  assert.deepEqual(select(), { pad: b, used: true, changed: true })
  b.connected = false
  assert.equal(select().pad, undefined)
  picker.reset()
  assert.equal(picker.select([a, b], true).pad, a)
})

test('Hardware sampling keeps small trigger movements while rejecting stick noise', () => {
  const pad = controller()
  const state = createInputState()
  pad.buttons[7].value = 0.02
  pad.buttons[10].value = 1
  pad.axes[0] = 0.1
  sampleGamepad(state, pad)
  assert.equal(state.get('rt').value, 0.02)
  assert.deepEqual(state.get('ls'), { id: 'ls', value: 1, x: 0, y: 0 })
  pad.axes[0] = 0.4
  sampleGamepad(state, pad)
  assert.deepEqual(state.get('ls'), { id: 'ls', value: 1, x: 0.4, y: 0 })
  pad.buttons[10].value = 0
  sampleGamepad(state, pad)
  assert.deepEqual(state.get('ls'), { id: 'ls', value: 0, x: 0.4, y: 0 })
})

test('The keyboard mirror handles chords, alternatives, rebindings and keyup after focus moves', () => {
  const state = createInputState()
  const keyboard = keyboardInput(state, () => {})
  const options = { device: 'gamepad', interactive: true, layout: '60' }
  keyboard.bind(
    [
      { label: 'Grab', chord: ['ShiftLeft', 'KeyJ'], gamepad: { button: 'rt' } },
      { label: 'Drop', anyOf: [{ code: 'Numpad2' }, { key: 'j' }], gamepad: { button: 'south' } },
      { label: 'Lock', chord: ['Numpad2', 'KeyJ'], gamepad: { button: 'east' } },
    ],
    options,
  )
  const key = (code, type = 'keydown', target) => keyboard.handle({ code, type, target })
  key('KeyJ')
  assert.deepEqual([...state.held.keys()], ['south'])
  key('ShiftLeft')
  assert.equal(state.get('rt').value, 1)
  const editor = { closest: () => true }
  key('ShiftLeft', 'keyup', editor)
  assert.equal(state.get('rt'), undefined)
  keyboard.bind(new Controls([{ label: 'Map', key: 'j', gamepad: { button: 'lb' } }]), options)
  assert.deepEqual([...state.held.keys()], ['lb'])
  key('KeyJ', 'keyup', editor)
  key('KeyJ', 'keydown', editor)
  assert.equal(state.held.size, 0)
})

test('A drag releases only its own contact and retains another finger on the same control', () => {
  const state = createInputState()
  const events = new AbortController()
  const root = new EventTarget()
  let capture,
    pose,
    commits = 0
  Object.assign(root, {
    ownerDocument: { defaultView: root },
    closest: (selector) => (selector === '[data-input]' ? { dataset: { input: 'rt' } } : null),
    getBoundingClientRect: () => ({ width: 210, height: 210 }),
    setPointerCapture: (id) => {
      capture = id
    },
    hasPointerCapture: (id) => capture === id,
    releasePointerCapture: () => {
      capture = undefined
    },
  })
  const pointer = pointerInput(
    root,
    state,
    () => pose,
    (next) => {
      pose = next
    },
    () => commits++,
  )
  pointer.listen({ interactive: true, rotatable: true }, events.signal)
  function send(type, pointerId, clientX = 0) {
    root.dispatchEvent(Object.assign(new Event(type), { pointerId, button: 0, clientX, clientY: 0 }))
  }
  send('pointerdown', 1)
  send('pointerdown', 2)
  send('pointermove', 1, 2)
  assert.equal(pose, undefined)
  send('pointermove', 1, 30)
  assert.deepEqual(pose, { yaw: 30, pitch: 0 })
  send('pointerup', 1)
  assert.equal(commits, 1)
  assert.equal(capture, undefined)
  assert.equal(state.get('rt').value, 1)
  send('pointercancel', 2)
  assert.equal(state.get('rt'), undefined)
  events.abort()
  send('pointerdown', 3)
  assert.equal(state.get('rt'), undefined)
})
