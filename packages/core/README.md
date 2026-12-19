# SVG control diagrams

Use the core from Node or a browser. It has no runtime dependencies and exports TypeScript declarations.

```js
import { Controls, renderSvg, mount } from '@keyline/core'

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

The default fitted view faces the device head-on and fades the surrounding context radially. Trigger bindings use an angled quarter view. Use `key` or `keys` for characters and `code` or `codes` for physical positions. For a single prompt pass `{mode:'single',action:'equip'}`. For the entire device pass `{mode:'full'}`. The exported boards, pads and buttons describe the catalog. Explicit layout and controller selections override browser hints. Set ink and paper to two contrasting hex colors. Set opaque to true for a filled background or labels to false to hide callouts.

Import `triggerPresets` from the core package to use the playground cameras. For example, `triggers: { ...triggerPresets.low, display: 'only', focus: 'rt' }` gives a low quarter view of the right trigger. The presets are `flat`, `low`, `quarter`, `high`, `side`, `iso`, `rearQuarter`, `rear` and `front`. A fixed opening in the shoulder clips the moving lever. The legend fits the exposed face when there is enough room.

The default three-quarter camera turns 38° across a face-up controller at 20° elevation and 1.7× zoom. Set `triggers: { view: 'quarter', angle: 38, elevation: 20, zoom: 2 }` to move closer, or set zoom to 1 for the full width. For an isometric view of the whole controller, use `{ device: 'gamepad', controller: 'xbox', triggers: { view: 'iso', display: 'only', focus: 'rt', fade: 0.9, travel: { rt: 0.6 } } }`. Isometric fixes the camera to equal axis scales. Use `view: 'flat'` for straight on or `view: 'rear'` to set angle and tilt in degrees from 0 to 65. Front drawings hide rear levers. The projected geometry and trigger motion are illustrative. The SVG renderer works in Node without a DOM, canvas or GPU.

## Drag rotation and trigger travel

```js
import '@keyline/core/meshes'
import { mount, triggerPresets } from '@keyline/core'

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

Drag to orbit. Double-click to return to the preset. Use `rotation: { yaw: 32, pitch: 25 }` for a static pose with `renderSvg` or an initial offset with `rotatable`. Camera offsets are in degrees. The mounted view exposes `rotate(pose)`, `getRotation()` and a bubbling `controls-rotate` event on drag completion or reset. Rotation shows one whole device. Fitted crops, individual prompts, inset zoom and fade apply outside rotation mode. The optional mesh import enables detailed controllers for rotation. Without it the smaller procedural models are used. Load the same entry on both sides of server rendering. Keep MODEL-LICENSE.txt with redistributed models.

For standard gamepads the renderer reads [GamepadButton.value](https://developer.mozilla.org/en-US/docs/Web/API/GamepadButton/value) at positions 6 and 7. Each visible trigger exposes `data-travel`. A bubbling `controls-travel` event reports the side (`lt` or `rt`), normalized travel from 0 to 1 and whether live input is active. The value drives the illustrated hinge. The browser does not report physical distance or degrees. Digital triggers can report only released or pressed.

With `device: 'gamepad'` and `interactive: true`, a keyboard binding paired with a trigger drives it to full travel on keydown. Keyup restores any remaining analog input, then the configured resting value. Clicking the rendered trigger works the same way. Auto mode follows the last device instead. In the playground, select DualSense, enable **Rotate in 3D**, choose **Triggers → Isometric**, then hold left Shift. The travel sliders follow live input without changing the saved example.

## Nintendo Switch 2

Use `controller: 'switch2'` for the Pro Controller, `'switch2Handheld'` for the console with both controllers attached or `'joycon2'` for the detached pair. Set `device: 'gamepad'`. The identifiers `lb`, `rb`, `lt` and `rt` correspond to L, R, ZL and ZR. The extra inputs `c` and `capture` support paired keys, pointer input and host events through `view.press()`. The standard browser mapping has no slots for these two inputs.

```js
const options = {
  device: 'gamepad',
  controller: 'switch2',
  interactive: true,
  triggers: { view: 'quarter', display: 'only', focus: 'both', zoom: 2.5 }
}
```
