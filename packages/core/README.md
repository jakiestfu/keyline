# SVG control diagrams

Use the core from Node or a browser. It has no runtime dependencies and exports TypeScript declarations.

```js
import { Controls, renderSvg, mount } from 'keyline-ui'

const controls = new Controls([
  { id: 'move', label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], gamepad: {stick:'left'} },
  { id: 'equip', label: 'Equip', key: 'e', gamepad: {button:'south'} }
])

const svg = renderSvg(controls, { layout: 'macbook', mode: 'fitted' })

// Browser only
const view = mount(document.querySelector('#controls'), controls, {
  mode: 'fitted', device: 'auto', language: 'auto', interactive: true
})
// Later, call view.destroy() on teardown.
```

Use `satisfies readonly Binding[]` for typed mappings. A `sublabel` adds a secondary instruction such as “Hold to dash”. Set the same `group` on related inputs to stack their labels in a single callout. Both fields are optional and descriptive. See the [examples](https://jakiestfu.github.io/keyline/examples/) and [JSON Schema](./bindings.schema.json) for raw arrays and CLI files.

## Choose an entry point

Install `keyline-ui` once. The root export provides the vanilla viewer and rendering helpers. Use subpaths for individual features.

| Import | Use |
| --- | --- |
| [`keyline-ui/react`](../react/README.md) | Render a Viewer or compose a custom menu in React 18 or later. |
| `keyline-ui/meshes` | Register detailed controller models with a side-effect import. |
| [`keyline-ui/integrate`](../integrate/README.md) | Generate setup instructions and starter files. |
| [`keyline-ui/pack`](../pack/README.md) | Prepare Godot and Unity texture packs in a browser. |
| [`keyline-ui/pack/node`](../pack/README.md) | Compile native packs with Playwright and Inter in Node.js. |
| `keyline-ui/bindings.schema.json` | Validate bindings or CLI input with a JSON Schema tool. |
| `keyline-ui/bindings` | Validate a binding list with `Controls` or use `resolveBindings` for the physical inputs and missing keys. |
| `keyline-ui/accessibility` | Get `describeControls` and its types without loading drawing code. |
| `keyline-ui/svg` | Render a standalone, accessible SVG with `renderSvg`. |
| `keyline-ui/input` | Track keyboard, mouse and controller readings without a DOM. |
| `keyline-ui/detection` | Identify controller reports, list gamepads and observe changes without importing the renderer. |
| `keyline-ui/devices` | Define and register a device in this copy of the library. |
| `keyline-ui/devices/dualsense` | Import one device's metadata as the default export. Replace `dualsense` with any built-in ID. |

`new Controls(bindings)` captures a read-only copy of the supported binding fields. Create another instance to change an action. Each action can combine one keyboard binding and one gamepad binding. Use `anyOf` for alternatives, `chord` for simultaneous keys, and `keys` or `codes` for groups.

```js
import { resolveBindings } from 'keyline-ui/bindings'

const result = resolveBindings([{ label: 'Map', code: 'F1' }], { layout: '60' })
result.profile // '60'
result.groups[0].missing // ['F1']
```

## Device definitions

```js
import { defineKeyboard, defineGamepad, registerDevice } from 'keyline-ui/devices'
import { renderSvg } from 'keyline-ui/svg'
import { describeControls } from 'keyline-ui/accessibility'

const board = defineKeyboard({
  id: 'macro', name: 'Macro pad',
  rows: [['KeyA', 'KeyB'], [['Space', 2]]],
  names: { Space: 'Confirm' }
})
const pad = defineGamepad({
  id: 'arcade', name: 'Arcade pad', style: 'xbox',
  match: /arcade pad/i, size: [162, 99],
  geometry: { leftStick: [206, 242], rightStick: [394, 242] },
  legends: { south: '1' }, names: { south: 'Button one' }
})
const removeBoard = registerDevice(board)
const removePad = registerDevice(pad)
const actions = [{ label: 'Select', code: 'Space', gamepad: { button: 'south' } }]
const svg = renderSvg(actions, { layout: board.id })
const alt = describeControls(actions, { device: 'gamepad', controller: pad.id }).alt
// After the last consumer has finished
removeBoard()
removePad()
```

Register shared definitions once during application startup. Server processes share registrations across requests in the same module instance. Use distinct IDs, and register the same definitions on both sides of hydration. The native CLI and hosted editor ship with the built-ins. In TypeScript, pass the returned `board.id` or `pad.id` to preserve device type checking.

- Each keyboard slot is a physical code or `[code, width, height?]` in key units. Actual keys must be at least half a unit wide and high. Use `['', width]` to leave a gap.
- A custom controller uses the procedural shell and standard gamepad inputs. Size is in millimeters. Position the sticks, D-pad and face cluster in a 600 by 400 front view. An optional `geometry.outline` starts with one point and takes line, quadratic or cubic segments of one, two or three XY pairs. The renderer closes the loop. A detection pattern may use JavaScript regular expressions without global or sticky flags.
- Use `legends` for visible text and `names` for spoken instructions. The D-pad and sticks use fixed artwork. For the latter, `ls` and `rs` name clicks, while `ls.move` and `rs.move` name movement.

## Controller identification

Use named functions or the `Keyline` object from `keyline-ui/detection` or `keyline-ui`. All results are synchronous.

```js
import { Keyline } from 'keyline-ui/detection'

const pad = Keyline.identifyGamepad('Xbox Pro (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')
pad.name        // 'Xbox Pro'
pad.profile     // 'xbox'
pad.match       // 'hardware'
pad.confidence  // 'high'
pad.connection  // 'unknown'

const all = Keyline.detectAll()
const first = Keyline.detect()
const stop = Keyline.on('devicechange', (current, { status, devices }) => {
  if (status !== 'ready') return
  console.log(current?.profile, devices.length)
})

// On teardown
stop()
```

| Call | Result |
| --- | --- |
| `identifyGamepad(idOrReport, override?)` | A frozen identity from a string, a browser Gamepad or a `GamepadInfo` object. Works in Node. The optional second argument is a profile ID. |
| `detectAll(options?)` | All connected controllers exposed by this browser, including ones without a standard button mapping. |
| `detect(options?)` | First standard controller, otherwise the first exposed controller or `null`. |
| `on('devicechange', listener, options?)` | Current state on the first visible read, then updates on connection, disconnection, slot replacement or a change of active standard controller. Returns an unsubscribe function. Stick drift and continued holds do not repeatedly trigger changes. |
| `view.getGamepad()` | Last standard gamepad tracked by `mount`, or `null`. Reads the inferred identity, even when you pin a different diagram. A keyboard-only or noninteractive fixed-profile viewer does not poll controllers. |

The browser functions accept `{ index, controller }`. Both fields are optional. Use `index` to watch a single browser slot and `controller` to force a diagram. The subscription also accepts an `AbortSignal` as `signal`. Its second callback argument contains `devices` and a `status` of `ready`, `blocked` or `unsupported`. With no Gamepad API, one-time reads return `null` or `[]`. In a browser, [controllers can remain hidden until a button press or stick movement](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API). Only standard mappings drive live diagrams.

The identity keeps the original `id` and extracts `name`, `vendorId` and `productId` when available. Missing IDs, `mapping` and `index` default to `null`. An empty mapping means the browser supplied no standard mapping. The `manufacturer` belongs to the selected diagram. A slot can be reused and two controllers can report identical IDs. A [browser ID](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad/id) can differ from a Bluetooth nickname. The library never opens a Bluetooth picker. Only a host that already knows the transport should provide it.

```js
const identity = Keyline.identifyGamepad({
  id: 'Player one',
  vendorId: 0x054c,
  productId: 0x0ce6,
  connection: 'bluetooth'
})
```

Pairs use four lowercase hex digits per ID. Host fields also accept numbers. Match order is an explicit override, a registered vendor and product pair, a known name, a broad family hint, then the generic `standard` diagram. Confidence describes the evidence for the profile. Hardware pairs are high, names medium, family hints low, and overrides or fallbacks have no inferred confidence. Emulation and driver translation can mask the real hardware. Use `family(id)` from the root entry point when you only need the inferred profile string.

For custom hardware, supply `hardwareIds: ['1234:abcd']` to `defineGamepad` and register the result before detection. A newly registered pair takes priority over an older registration of the same pair. Disposing the registration restores the previous match for subsequent lookups. The built-in pairs follow [SDL’s USB IDs](https://github.com/libsdl-org/SDL/blob/main/src/joystick/usb_ids.h), its [controller list](https://github.com/libsdl-org/SDL/blob/main/src/joystick/controller_list.h), and [SDL GameControllerDB](https://github.com/mdqinc/SDL_GameControllerDB/blob/master/gamecontrollerdb.txt).

## Input state

```js
import { createInputState } from 'keyline-ui/input'

const input = createInputState((reading, previous, source) => {
  console.log(reading.id, reading.value, reading.x, reading.y, source)
})
input.press('rt', 0.4, 'gamepad')
input.press('rt')                 // temporary manual override
input.release('rt')
input.get('rt').value             // 0.4
input.move('ls', -0.5, 0.8)
input.press('ls')                 // click while tilted
input.release('ls')               // axes stay tilted
input.clear()
```

The callback runs only when a combined reading changes. Values range from 0 to 1, and axes range from −1 to 1. Keyboard, pointer, manual and gamepad readings have priority in that order. `input.held` contains active readings. Use `clear(source)` to release a single source. A mounted viewer also exposes `press`, `release`, `move` and `clear`.

## Accessibility

Every SVG includes a readable name for the selected actions. The artwork is excluded from the reading order so a screen reader can skip the surrounding key legends. Single prompts stay short. Larger sets can also be presented as a navigable list.

```js
import { describeControls, renderSvg, mount } from 'keyline-ui'

const controls = [
  { id: 'move', label: 'Move', gamepad: { stick: 'left' } },
  { id: 'sprint', label: 'Sprint', gamepad: { button: 'ls' } },
  { id: 'fire', label: 'Fire', gamepad: { button: 'rt' } }
]
const options = { device: 'gamepad', controller: 'dualsense' }
const description = describeControls(controls, options)

description.actions[0].instruction // Tilt left stick
description.actions[1].instruction // Press left stick (L3)
description.actions[2].instruction // Squeeze right trigger (R2)
```

### Static diagrams and native games

`describeControls` runs in Node and browsers without a DOM. Give an external HTML image the returned `alt` via its `alt` property. Use `summary` for a short heading and `actions` for a list or a game engine’s native accessibility layer. Each record keeps its ID, label, kind, availability and instruction. Inputs include the resolved physical ID, visual legend, gesture and availability. If a referenced key is missing, the instruction says so. An alternative can remain usable with one available key. A chord requires all its keys.

Enable [rebinding](../../docs.md#rebinding) with `rebind: true` or `rebind: { conflict: 'block' }`. Select a label to start capture. `onRebindChange` reports the waiting action or `null`. Accept a request with `view.update(request.bindings)` inside `onRebind`, or keep your existing controls.

Pass explicit device and profile options for reproducible exports. Browser auto-detection is available after mounting. Read `view.getDescription()` for the current profile, and listen for `controls-description` on the container after changing devices or bindings. Live pressure and motion are separate from the stable instructions.

### Interactive reference

```js
const view = mount(document.querySelector('#controls'), controls, {
  ...options,
  interactive: true,
  rotatable: true,
  accessibility: { text: true, tester: true, announcements: 'actions' }
})
```

- `accessibility.text` adds a navigable HTML list and hides the redundant image from assistive technology. `renderViewer(controls, options)` returns the same initial markup for server rendering. Use `renderSvg` for a standalone SVG.
- `accessibility.tester` includes the list, native preview buttons, a last-input readout and meters for bound triggers. **Try** simulates a short press locally. Enable `interactive` for real input. No gameplay commands are sent.
- `accessibility.announcements` defaults to `'off'`. Choose `'actions'` to announce discrete changes and peak pressure on release. Leave this off for passive in-game hints. The bubbling `controls-input` event carries `id`, `gesture`, matching action IDs in `actions`, `value`, `x`, `y` and `source`. Sources include keyboard, gamepad, pointer, manual and preview. Use the event for custom feedback instead of announcing every analog sample.
- `rotatable` provides tap and keyboard camera controls. With a camera button focused, use arrow keys to turn 15 degrees, Home to reset, or Tab to leave. Set `accessibility.rotationControls` to `false` when your host provides equivalent controls through `view.rotate()`.
- `highContrast` strengthens input outlines and disables fading. Mounted viewers follow increased contrast and forced colors preferences unless explicitly overridden. Choose contrasting ink and paper. Set `fade: false` to remove masks separately, `labelScale` from 1 to 2 for action labels and `strokeWidth` from 0.5 to 5 for input outlines. For small screens prefer fitted prompts or the tester’s larger buttons over tapping a full keyboard.
- `accessibility.names` overrides individual names using IDs such as `ShiftLeft`, `rt`, `ls` (click) and `ls.move` (tilt). Localize `deviceName` and `messages` alongside your action labels. Keyboard `language` changes key legends. Supply translated names and messages for spoken instructions.
- Use `accessibility.label` to supply an alternative SVG name or `accessibility.decorative` for redundant artwork. Decorative views have no accessible controls. Keep the equivalent instructions elsewhere.
- Style the HTML with `[data-camera]`, `[data-instructions]`, `[data-list]`, `[data-preview]`, `[data-pressure]` and `[data-readout]`. Preserve visible focus and room for the list to scroll. Call `view.destroy()` on teardown.

## Rendering

Use `labelLayout: 'spatial'` for callouts or `'columns'` for action lists beside a full or fitted diagram. The default `'auto'` uses columns on gamepads with shoulder bindings or five or more actions.

Use `mode: 'list'` for a standalone SVG menu with group headings, secondary labels and input badges. Set `direction: 'rtl'` to put inputs on the left. To build a custom menu, call `controlMenu(controls, options)` for the resolved `description`, ordered `sections` and physical `columns.left` and `columns.right`. Each section has an optional `name` and an array of `actions` with IDs, inputs and readable instructions.

The default fitted view faces the device head-on and fades the surrounding context radially. Single prompts, lists and column labels share the controller’s button artwork. Triggers and bumpers use compact outlines. Select only shoulder controls in fitted mode for an automatic quarter view, or set `triggers: { view: 'quarter' }` in single mode. Use `triggers: { display: 'bound' }` to add explicit close-ups. Use `key` or `keys` for characters and `code` or `codes` for physical positions. For a single prompt pass `{mode:'single',action:'equip'}`. For the entire device pass `{mode:'full'}`. The exported boards, pads and buttons describe the catalog. Explicit layout and controller selections override browser hints. Set ink and paper to two contrasting hex colors. Set opaque to true for a filled background or labels to false to hide callouts.

Import `triggerPresets` from the core package to use the playground cameras. For example, `triggers: { ...triggerPresets.low, display: 'only', focus: 'rt' }` gives a low quarter view of the right trigger. The presets are `flat`, `low`, `quarter`, `high`, `side`, `iso`, `rear-quarter`, `rear` and `front`. A fixed opening in the shoulder clips the moving lever. The legend fits the exposed face when there is enough room.

The default three-quarter camera turns 38° across a face-up controller at 20° elevation and 1.7× zoom. Set `triggers: { view: 'quarter', angle: 38, elevation: 20, zoom: 2 }` to move closer, or set zoom to 1 for the full width. For an isometric view of the whole controller, use `{ device: 'gamepad', controller: 'xbox', triggers: { view: 'iso', display: 'only', focus: 'rt', fade: 0.9, travel: { rt: 0.6 } } }`. Isometric fixes the camera to equal axis scales. Use `view: 'flat'` for straight on or `view: 'rear'` to set angle and tilt in degrees from 0 to 65. Front drawings hide rear levers. The projected geometry and trigger motion are illustrative. The SVG renderer works in Node without a DOM, canvas or GPU.

## Drag rotation and trigger travel

```js
import 'keyline-ui/meshes'
import { mount, triggerPresets } from 'keyline-ui'

const root = document.querySelector('#controls')
const view = mount(root, [{ code: 'ShiftLeft', label: 'Sprint', gamepad: { button: 'rt' } }], {
  device: 'gamepad',
  controller: 'dualsense',
  rotatable: true,
  interactive: true,
  triggers: triggerPresets.iso
})

root.addEventListener('controls-travel', ({ detail }) => {
  console.log(detail.id, detail.value, detail.active)
})
view.press('rt', 0.37)
view.getTravel('rt') // 0.37
view.press('rt', 0) // release
```

Drag to orbit. On touchscreens, start sideways to rotate freely or swipe vertically to scroll the page. A touch flick coasts until it settles or you touch again. Reduced motion disables inertia. Double-click or use **Reset view** for the full front view. An isolated key or Joy-Con stays isolated. Use `rotation: { yaw: 32, pitch: 25 }` for a static pose with `renderSvg` or an initial offset with `rotatable`. Camera offsets are in degrees. The mounted view exposes `rotate(pose)`, `getRotation()` and a bubbling `controls-rotate` event when rotation settles or resets. Rotation shows one whole device. Fitted crops, individual prompts, inset zoom and fade apply outside rotation mode. The optional mesh import enables detailed controllers for shoulder close-ups and rotation. Both use the smaller procedural models when the pack is absent. Load the same entry on both sides of server rendering. Keep MODEL-LICENSE.txt with redistributed models.

For standard gamepads the renderer reads [GamepadButton.value](https://developer.mozilla.org/en-US/docs/Web/API/GamepadButton/value) at positions 6 and 7. Each visible trigger exposes `data-travel`. A bubbling `controls-travel` event reports the side (`lt` or `rt`), normalized travel from 0 to 1 and whether live input is active. The value drives the illustrated hinge or short switch stroke. The browser does not report physical distance or degrees. Digital triggers can report only released or pressed.

With `device: 'gamepad'` and `interactive: true`, a keyboard binding paired with a trigger drives it to full travel on keydown. Keyup restores any remaining analog input, then the configured resting value. Clicking the rendered trigger works the same way. Auto mode follows the last device instead. In the playground, select DualSense, enable **Rotate in 3D**, choose **Triggers → Isometric**, then hold left Shift. The travel sliders follow live input without changing the saved example.

## Nintendo Switch 2

Use `controller: 'switch-2'` for the Pro Controller, `'switch-2-handheld'` for the console with both controllers attached or `'joy-con-2'` for the detached pair. Set `device: 'gamepad'`. The identifiers `lb`, `rb`, `lt` and `rt` correspond to L, R, ZL and ZR. The extra inputs `c` and `capture` support paired keys, pointer input and host events through `view.press()`. The standard browser mapping has no slots for these two inputs.

```js
const options = {
  device: 'gamepad',
  controller: 'switch-2',
  interactive: true,
  triggers: { view: 'quarter', display: 'only', focus: 'both', zoom: 2.5 }
}
```
