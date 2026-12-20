# Documentation

Turn keyboard and gamepad bindings into accessible SVGs or game UI. Try the [editor](https://jakiestfu.github.io/keyline/editor/) or start with code.

## Quick start

Download the ES module next to your script. The [workspace packages](./packages/core/README.md) are available from source.

```sh
curl -fsSLO https://jakiestfu.github.io/keyline/downloads/core.js
```

`renderSvg` returns a string in Node or the browser. Pass an array of actions or a reusable `Controls` instance.

```js
import { renderSvg } from './core.js'

const controls = [
  { id: 'move', label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'],
    gamepad: { stick: 'left' } },
  { id: 'equip', label: 'Equip', key: 'e', gamepad: { button: 'south' } },
]

const svg = renderSvg(controls, { layout: 'macbook' })
```

## Feature matrix

☑ Supported · ☐ Unavailable · Text indicates the format or limits.

| Feature | [Browser](#browser) | [React](#react) | [Node.js](#quick-start) | [CLI](#command-line) | [Godot 4](#godot-4) | [Unity 6](#unity-6-preview) |
| --- | --- | --- | --- | --- | --- | --- |
| Build-time assets | Node or CLI | Prerender | ☑ | ☑ | ☑ | ☑ |
| Runtime UI | ☑ | ☑ | ☐ | ☐ | ☑ | ☑ |
| Runtime SVG generation | ☑ | ☑ | Server | ☐ | ☐ | ☐ |
| Artwork | SVG | SVG | SVG | SVG | PNG atlas | PNG atlas |
| Action prompts | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| Full and fitted diagrams | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| Trigger close-ups | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| Accessible text | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| Press feedback | Live | Live | Static | Static | Prompts | Prompts |
| Automatic device switching | ☑ | ☑ | ☐ | ☐ | ☑ | ☑ |
| Controller identification | ☑ | ☑ | From ID | ☐ | ☑ | ☑ |
| Binding changes | Live | Live | Render again | Rebuild | Prompts | Prompts |
| Analog stick and trigger motion | ☑ | ☑ | ☐ | ☐ | ☐ | ☐ |
| Drag to rotate | ☑ | ☑ | ☐ | ☐ | ☐ | ☐ |

At runtime, the browser and React render SVGs as input changes. React starts listening after mount. Node.js can generate SVGs on request. Godot and Unity switch between prebuilt sprites during play.

Build PNG atlases with the [wizard](https://jakiestfu.github.io/keyline/integrate/) or [Node.js pack builder](#rebuild-artwork). After rebinding, prompts fall back to text if a sprite is missing. Rebuild fixed diagrams when bindings change.

The CLI supports macOS, Windows and Linux (x64 and ARM64). Unity 6 is in preview. Unreal Engine has no native add-on yet.

## Bindings

Each action has a label and a keyboard binding, a gamepad binding or both. Use separate actions for independent labels.

| Field | Example | Meaning |
| --- | --- | --- |
| `key` | `'e'` | Match a printed legend. |
| `code` | `'KeyE'` | Match a physical key position. |
| `keys`, `codes` | `['KeyW', 'KeyS']` | Share one label across keys using `codes`. |
| `chord` | `['ShiftLeft', 'KeyE']` | Press both keys together. |
| `anyOf` | `[{ key: 'e' }, { code: 'Enter' }]` | Accept either input. |
| `gamepad` | `{ button: 'south' }` | Use a button position or a stick. |

## Browser

Add `<div id="controls"></div>` and mount the bindings from [Quick start](#quick-start). Auto follows the last keyboard or standard gamepad input. Interactive mode inverts pressed controls.

```js
import { mount } from './core.js'

const view = mount(document.querySelector('#controls'), controls, {
  device: 'auto',
  interactive: true,
})

view.press('KeyE')
view.release('KeyE')
// Call view.destroy() when the screen closes.
```

Use `view.update(controls, options)` to replace bindings and settings. To pin a known keyboard, call `view.use({ device: 'keyboard', layout: 'magic' })`.

## React

Save the adapter next to `core.js` in a project with React 18 or later. The viewer renders on the server and starts listening after mount. Pass a new array when bindings change.

```sh
curl -fsSLO https://jakiestfu.github.io/keyline/downloads/react.js
```

```jsx
import { Viewer } from './react.js'

export function EquipHint({ controls }) {
  return <Viewer controls={controls} mode="single" action="equip" interactive />
}
```

## Views and styling

The same options work with `renderSvg`, `mount` and `Viewer`.

| Option | Behavior |
| --- | --- |
| `mode` | `fitted` fades the surrounding keys by default. `full` shows the device. `single` isolates one action. |
| `action` | Choose an action by ID or zero-based index string in single mode. |
| `device` | `keyboard` by default, `gamepad` or `auto`. |
| `layout`, `controller` | Choose a profile from the exported `boards` and `pads` objects. Auto starts with ANSI or standard during server rendering. |
| `language`, `legends` | Choose `us`, `fr`, `de` or `auto`. Override legends by physical code. |
| `ink`, `paper` | Set line and surface colors. Use `opaque: true` to fill the background. |
| `labels`, `fade` | Set either to `false` to hide callouts or disable the fitted fade. |
| `pressed` | Pass physical IDs such as `['KeyE']` to show a static press. |

## Gamepads

Map buttons by position. For example, `south` follows the bottom face button across controllers. Use `ls` for a left stick click and `{ stick: 'left' }` for movement.

```js
const pad = renderSvg(controls, {
  device: 'gamepad',
  controller: 'switch2',
})
```

Use `switch2Handheld` for the console or `joycon2` for the detached pair. Set `joyCon: 'left'` or `'right'` to isolate a half. Drive extra buttons such as `capture` with `view.press()` and `view.release()`.

## Device detection

Open **Inspect controllers** in the editor and press a gamepad button. **Use Auto** follows input. Selecting a diagram pins it.

```js
import { Keyline } from './core.js'

const current = Keyline.detect()
const stop = Keyline.on('devicechange', (pad, { devices, status }) => {
  console.log(pad?.name, pad?.profile, pad?.confidence, devices.length, status)
})
// Call stop() to unsubscribe.
```

Browser IDs can be generic. They cannot confirm a Bluetooth nickname or distinguish a built-in keyboard from an external one. Use [custom identification rules](./packages/core/README.md#controller-identification) when your host supplies more information.

## Triggers and rotation

Trigger bindings add a quarter-angle close-up. Set `display: 'only'` to show just that view. Use `rotatable: true` in a live viewer for drag rotation or set `rotation: { yaw: 32, pitch: 25 }` for a fixed pose in degrees.

Flick on a touchscreen to keep rotating. Touch again to stop. With reduced motion enabled, rotation stops when you lift your finger.

```js
import { renderSvg, triggerPresets } from './core.js'

const svg = renderSvg([{ label: 'Fire', gamepad: { button: 'rt' } }], {
  device: 'gamepad',
  controller: 'xbox',
  triggers: {
    ...triggerPresets.quarter,
    display: 'only',
    focus: 'rt',
    zoom: 2.5,
    travel: { rt: 0.6 },
  },
})
```

Choose `flat`, `low`, `quarter`, `high`, `side`, `iso`, `rearQuarter` or `rear` from `triggerPresets`. Use `front` to hide the close-up. Set `focus` to `lt`, `rt` or `both`, `zoom` from 1 to 3 and `fade` from 0 to 1.

Listen for `controls-travel` on the root element. Its detail includes `id`, `value` and `active`. Travel runs from 0 to 1. Digital triggers report only the endpoints.

For detailed models, save [core-3d.js](https://jakiestfu.github.io/keyline/downloads/core-3d.js) as `core.js` on both server and client and retain the [model license](./packages/core/MODEL-LICENSE.txt) when redistributing them.

## Accessibility

Inline SVGs include an accessible name. For external images, use the generated alternative as the image’s `alt` text. Use the action list for navigable game menus.

```js
import { describeControls } from './core.js'

const { alt, actions } = describeControls(controls, { layout: 'macbook' })
```

Pass `accessibility: { text: true, tester: true, announcements: 'actions' }` to a mounted viewer to list bindings, test controls and announce input changes. Focus a camera button and use the arrow keys to rotate or Home to reset.

## Command line

Install on macOS, Linux or Windows with Git Bash. The installer verifies the [archive checksum](https://jakiestfu.github.io/keyline/cli/SHA256SUMS). Add `~/.local/bin` to your PATH or set `KEYLINE_INSTALL_DIR` before installing.

```sh
curl -fsSL https://jakiestfu.github.io/keyline/install.sh | bash
echo '[{"key":"e","label":"Equip"}]' | keyline > equip.svg
keyline controls.json --accessibility -o controls.svg
```

Pass a binding array or a [JSON object with controls and options](./scripts/cli/example.json). The last command writes the SVG, alt text and accessibility JSON, replacing existing output files. Use `--alt` or `--describe` to print just the description.

## Game integration

Use the [integration wizard](https://jakiestfu.github.io/keyline/integrate/) for SVG assets, build scripts, interactive controls or controller identification. Choose **Add to game → Integration wizard** from the editor to carry over your bindings and style. The instructions, code and AI prompt follow your answers.

When your game handles input, use `input: 'manual'` and forward events with `press`, `release` and `move`. In React, pass a `viewerRef` created with `useRef(null)` and access its current viewer after mount. Clear held input on blur.

For a quick export, choose **Add to game** in the editor to download the current bindings, source, accessible descriptions and CLI input. A shared playground link includes your bindings and settings. Anyone with the link can read them.

For custom hardware, [register a device](./packages/core/README.md#device-definitions) or try the [example definitions](./CONTRIBUTING.md#authoring-devices).

## Godot and Unity

Open [Add to game](https://jakiestfu.github.io/keyline/integrate/), choose a goal, then select **Godot** or **Unity**. For prompts and diagrams, choose **At build time** or **During play** to reach the engine picker. **Just once** downloads standalone SVGs.

| Goal | What ships |
| --- | --- |
| Action prompts | One control or group per action, with idle and pressed sprites |
| Control diagrams | Fixed views with labels, fitted fades and trigger close-ups |
| Interactive controls | Native button prompts with press and release feedback |
| Device detection | A controller lookup and an example script, without textures |

The ZIP works without Node in your game. Use the action IDs from your game in the editor, for example `equip`. One artwork pack can cover many devices.

### Godot 4

1. Copy `addons/keyline` into the project. Include `addons/keyline/keyline.json` in the export preset’s non-resource filter and export the PNG resources.
2. Add and size a `KeylinePrompt` or `KeylineDiagram` node. For a prompt, set **Action** to the matching InputMap action.
3. Call `refresh()` after changing InputMap. Use the `description_changed` signal for accessible text.

For detection, call `KeylineDevices.controller(device)` with a connected joypad ID.

### Unity 6 preview

1. Copy `Packages/com.keyline.controls` into a Unity 6 project using uGUI and the Input System.
2. Add `KeylinePrompt` or `KeylineDiagram` under a Canvas and assign **Player Input**. For prompts, set **Action Id** and assign the matching **Action** reference.
3. Enable the actions in your game. Use `DescriptionChanged` for accessible text.

For detection, call `Keyline.KeylineDevices.Identify(pad)` with a connected Gamepad.

### Rebuild artwork

Edit `pack.json` in the extracted ZIP. Set `mode` to `both` for prompts and diagrams together. Add spare inputs such as `"include": ["KeyF", "west"]` for rebinding. Missing sprites fall back to text. Rebuild diagrams when bindings change.

Run these commands from the extracted folder with Node 24, then copy the updated native folder into your game.

```sh
cd tools
npm install
npx playwright install --only-shell chromium
node rebuild.mjs
```

Continuous stick motion, analog travel and free rotation are available in the web viewer. See the [pack reference](./packages/pack/README.md) for custom input and automated builds.
