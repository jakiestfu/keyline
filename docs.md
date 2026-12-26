# Documentation

Turn keyboard and gamepad bindings into accessible SVGs or game UI. Browse [real-world examples](https://jakiestfu.github.io/keyline/examples/), try the [editor](https://jakiestfu.github.io/keyline/editor/) or start with code.

## Quick start

Install [Keyline](./packages/core/README.md) once for Node.js, browser apps and React.

```sh
npm install keyline-ui
```

`renderSvg` returns a string in Node or the browser. Pass an array of actions or a reusable `Controls` instance.

```js
import { renderSvg } from 'keyline-ui'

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
| [Keycap colors and captions](#keycap-colors-and-captions) | ☑ | ☑ | ☑ | ☑ | PNG atlas | PNG atlas |
| Lists and label layouts | ☑ | ☑ | ☑ | ☑ | PNG atlas | PNG atlas |
| Trigger close-ups | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| Accessible text | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| Press feedback | Live | Live | Static | Static | Prompts | Prompts |
| Automatic device switching | ☑ | ☑ | ☐ | ☐ | ☑ | ☑ |
| Controller identification | ☑ | ☑ | From ID | ☐ | ☑ | ☑ |
| [Rebinding from labels](#rebinding) | ☑ | ☑ | ☐ | ☐ | ☐ | ☐ |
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
| `sublabel` | `'Hold to dash'` | Add a second instruction to the label. |
| `group` | `'D-pad'` | Stack related actions under one heading with individual input legends. |
| `gamepad` | `{ button: 'south' }` | Use a button position or a stick. |

[Ocarina of Time](https://jakiestfu.github.io/keyline/examples/#ocarina-of-time) groups directions and shows secondary actions. [Silksong](https://jakiestfu.github.io/keyline/examples/#silksong) uses button positions across consoles. [Flight controls](https://jakiestfu.github.io/keyline/examples/#flight) uses [keycap colors and captions](#keycap-colors-and-captions) to distinguish movement, throttle and targeting. Labels describe the controls. Your game handles the timing of taps and holds.

For desktop shortcuts, see how [Ableton Live](https://jakiestfu.github.io/keyline/examples/#ableton-live) maps piano notes to letter keys and [VS Code](https://jakiestfu.github.io/keyline/examples/#vscode) groups shortcuts by task on macOS and Windows. [Download the keyboard examples](https://jakiestfu.github.io/keyline/downloads/keyboard-examples.zip) with SVGs, JSON and an offline gallery.

Use `satisfies readonly Binding[]` in TypeScript. The same group name joins callouts in a diagram. Single prompts keep their individual action labels and sublabels.

```ts
import type { Binding } from 'keyline-ui'

const controls = [
  { label: 'Jump', sublabel: 'Hold to glide', key: 'z', gamepad: { button: 'south' } },
  { label: 'Map', group: 'Menus', gamepad: { button: 'up' } },
  { label: 'Items', group: 'Menus', gamepad: { button: 'left' } },
] satisfies readonly Binding[]
```

### JSON validation

The [JSON Schema](https://jakiestfu.github.io/keyline/bindings.schema.json) accepts a binding array or a CLI file. Select JSON on the examples page to copy a complete file. Editors that support JSON Schema can check the following automatically.

```json
{
  "$schema": "https://jakiestfu.github.io/keyline/bindings.schema.json",
  "controls": [{ "label": "Jump", "code": "Space" }],
  "options": { "mode": "single" }
}
```

In the [editor](https://jakiestfu.github.io/keyline/editor/), choose **Import JSON** or paste either format into **Bindings**. **Download JSON** saves the bindings and display options together as `controls.json`.

For a raw array, associate the file with the schema in your editor. An offline copy ships at `keyline-ui/bindings.schema.json`. The schema checks the binding fields and common display options. `new Controls(bindings)` also checks for duplicate action IDs. Use `resolveBindings` to check for missing keys on a particular device.

## Browser

Add `<div id="controls"></div>` and mount the bindings from [Quick start](#quick-start). Auto follows the last keyboard or standard gamepad input. Interactive mode inverts pressed controls.

```js
import { mount } from 'keyline-ui'

const view = mount(document.querySelector('#controls'), controls, {
  device: 'auto',
  interactive: true,
})

view.press('KeyE')
view.release('KeyE')
// Call view.destroy() when the screen closes.
```

Use `view.update(controls, options)` to replace bindings and settings. To pin a known keyboard, call `view.use({ device: 'keyboard', layout: 'magic' })`.

## Rebinding

Turn on **Accessibility → Rebind controls** in the [editor](https://jakiestfu.github.io/keyline/editor/). Select an action label by click, tap, Enter or Space. Press one key, press a gamepad button or move a stick. Escape, Tab, clicking away or losing focus cancels capture.

`rebind` works independently of `interactive`. Your app owns the keymap. Accept a proposal by passing back `request.bindings`, edit it first, or ignore it.

```js
import { mount } from 'keyline-ui'

const view = mount(document.querySelector('#controls'), controls, {
  rebind: { conflict: 'block' },
  onRebind(request) {
    view.update(request.bindings)
  },
})
```

```jsx
import { useState } from 'react'
import { Viewer } from 'keyline-ui/react'

export function ControlsMenu({ initialBindings }) {
  const [bindings, setBindings] = useState(initialBindings)
  const [waiting, setWaiting] = useState(null)
  return (
    <>
      <Viewer controls={bindings} mode="list" rebind={{ hint: false }}
        onRebindChange={setWaiting}
        onRebind={request => setBindings(request.bindings)}
      />
      {waiting && <p>Rebinding {waiting.label}</p>}
    </>
  )
}
```

| Setting | When another action uses that input |
| --- | --- |
| `true` or `{ conflict: 'allow' }` | Keep both mappings and report conflicts. |
| `{ conflict: 'block' }` | Show the conflicting actions and keep listening. |
| `{ conflict: 'replace' }` | Propose removing the input from conflicting actions. An action with no remaining input is omitted. |

The proposed map replaces the selected action’s entire mapping on that device, including a chord or group. It preserves the other device. Conflict checks include actions outside the current view, distinguish stick clicks from movement and leave multi-key chords intact when assigning a single key. Prefer explicit action IDs.

- `onRebind` receives a `RebindRequest` with `id`, `label`, `conflicts`, proposed `bindings` and either `device: 'keyboard'` with a physical `code` such as `KeyF`, or `device: 'gamepad'` with `gamepad` such as `{ button: 'south' }`.
- `onRebindChange` and `view.getRebinding()` expose `{ id, label, conflicts }` while waiting and `null` when idle. Each conflict has an ID and label. The bubbling events `controls-rebind` and `controls-rebind-change` carry the same payloads in `detail`.
- Set `hint: false` to supply your own waiting message. For custom menus, call `view.beginRebind(id)` and `view.cancelRebind()`. With `input: 'manual'`, forward the new input with `press` or `move`. Standalone SVG exports stay passive.

## React

Import the viewer from `keyline-ui/react` in a React 18 or later project. It renders on the server and starts listening after mount. Pass a new array when bindings change.

```jsx
import { Viewer } from 'keyline-ui/react'

export function EquipHint({ controls }) {
  return <Viewer controls={controls} mode="single" action="equip" interactive />
}
```

## Custom menus

Use `<Viewer controls={controls} mode="list" />` for an SVG menu. Actions appear on the left and inputs on the right. Set `direction="rtl"` to mirror the columns. Chords keep their physical key order.

For your own HTML, share bindings and a device through `ControlsProvider`. The provider adds no markup. Each `Prompt` renders the current key or button inline. A nested `Viewer` inherits the same controls and device.

```jsx
import { ControlsProvider, Prompt, useControls, Viewer } from 'keyline-ui/react'

function Menu() {
  const { sections } = useControls()
  return sections.map(({ name, actions }) => (
    <section key={actions[0].id}>
      {name && <h2>{name}</h2>}
      <ul>
        {actions.map(({ id, label, sublabel }) => (
          <li key={id}>
            {label} <Prompt action={id} />
            {sublabel && <small>{sublabel}</small>}
          </li>
        ))}
      </ul>
    </section>
  ))
}

export function Settings({ controls }) {
  return (
    <ControlsProvider controls={controls} device="auto">
      <Viewer mode="full" labels={false} />
      <Menu />
    </ControlsProvider>
  )
}
```

Use `sections` for a menu in binding order or `columns.left` and `columns.right` for groups arranged around a device. Each action includes its inputs, gesture information and a readable `instruction`. Use those fields directly to replace the prompt artwork. A prompt with no binding on the current device renders nothing.

In JavaScript, `controlMenu(controls, options)` from `keyline-ui` returns the same `sections`, `columns` and `description` without mounting a viewer. Use `groupActions(description.actions)` to group an existing description.

## Views and styling

The same options work with `renderSvg`, `mount` and `Viewer`.

Device IDs match their import paths. For example, use `controller: 'switch-2'` and `keyline-ui/devices/switch-2`. When upgrading from 0.6, update saved profiles, device imports and editor links to the dash-case IDs in `pads`. Access multiword presets with brackets, such as `triggerPresets['rear-quarter']`. The `anyOf` binding field resolves to the action kind `any-of`.

| Option | Behavior |
| --- | --- |
| `mode` | `fitted` fades the surrounding keys by default. `full` shows the device. `single` isolates one action. `list` shows a grouped menu. |
| `labelLayout` | In full or fitted front views, `spatial` connects labels to controls. `columns` places input badges and actions on each side. `auto` uses columns for controllers with five or more actions or shoulder bindings, and spatial labels elsewhere. |
| `direction` | Set `rtl` for right-to-left lists. Defaults to `ltr`. |
| `action` | Choose an action by ID or zero-based index string in single mode. |
| `device` | `keyboard` by default, `gamepad` or `auto`. |
| `layout`, `controller` | Choose a profile from the exported `boards` and `pads` objects. Auto starts with ANSI or standard during server rendering. |
| `language`, `legends` | Choose `us`, `fr`, `de` or `auto`. Override legends by physical code. |
| `keycaps`, `keycapStyles` | [Color individual keys and add captions](#keycap-colors-and-captions) in full and fitted keyboard diagrams. |
| `ink`, `paper` | Set line and surface colors. Use `opaque: true` to fill the background. |
| `labels`, `fade` | Set either to `false` to hide callouts or disable the fitted fade. |
| `pressed` | Pass physical IDs such as `['KeyE']` to show a static press. |

## Keycap colors and captions

Use physical codes such as `KeyW`, `ShiftLeft` and `Space` in `options.keycaps`. In this example the player sees **W** above **Fwd**. Screen readers get the full action name, **Move forward**. The Escape key has a colored outline even though it has no binding.

```js
const svg = renderSvg([{ code: 'KeyW', label: 'Move forward' }], {
  mode: 'full',
  labels: false,
  keycapStyles: {
    movement: { fill: '#102c37', stroke: '#55e5f5', legendColor: '#55e5f5', captionColor: 'white' },
  },
  keycaps: {
    KeyW: { style: 'movement', caption: 'Fwd' },
    KeyS: { style: 'movement', caption: 'Back', fill: '#163945' },
    Escape: { stroke: '#ff8878' },
  },
})
```

Each `Keycap` accepts an optional `style` name, `caption`, and any of the four `KeycapStyle` colors. Inline colors override the named style. Fill defaults to `paper`, outline and legend to `ink`, and caption to the legend color. Use hex or named colors. An unknown style name raises an error.

Use `legends` to customize the first line. Only an explicit `caption` adds a second line. Long captions shrink to 9 SVG units and then end in an ellipsis. The `labels` switch controls external action callouts independently.

Keycap colors and captions apply to full and fitted keyboard diagrams, including rotated views. Single action prompts and lists use their standard styling. Styles and captions stay with the physical key when bindings change. The fitted crop follows the bound keys. Codes absent from the keyboard are ignored.

In Godot and Unity, the PNG atlas stores the keycap colors and captions. [Rebuild the artwork](#rebuild-artwork) after changing either.

## Gamepads

Map buttons by position. For example, `south` follows the bottom face button across controllers. Use `ls` for a left stick click and `{ stick: 'left' }` for movement.

```js
const pad = renderSvg(controls, {
  device: 'gamepad',
  controller: 'switch-2',
})
```

Use `switch-2-handheld` for the console or `joy-con-2` for the detached pair. Set `joyCon: 'left'` or `'right'` to isolate a half. Drive extra buttons such as `capture` with `view.press()` and `view.release()`.

## Device detection

Open **Inspect controllers** in the editor and press a gamepad button. **Use Auto** follows input. Selecting a diagram pins it.

```js
import { Keyline } from 'keyline-ui'

const current = Keyline.detect()
const stop = Keyline.on('devicechange', (pad, { devices, status }) => {
  console.log(pad?.name, pad?.profile, pad?.confidence, devices.length, status)
})
// Call stop() to unsubscribe.
```

Browser IDs can be generic. They cannot confirm a Bluetooth nickname or distinguish a built-in keyboard from an external one. Use [custom identification rules](./packages/core/README.md#controller-identification) when your host supplies more information.

## Triggers and rotation

Single prompts, lists and column labels use the selected controller’s button shapes and symbols. Triggers and bumpers use compact outlines with the controller’s own labels. For an angled close-up in single mode, set `triggers: { view: 'quarter' }`.

Full diagrams and mixed bindings stay front-facing. A fitted selection of only triggers or bumpers opens a quarter-angle close-up. Use `triggers: { display: 'only' }` to isolate shoulders from a larger set. Explicitly choose `display: 'bound'` or `'both'` to add close-ups to a diagram. Use `rotatable: true` in a live viewer for drag rotation or set `rotation: { yaw: 32, pitch: 25 }` for a fixed pose in degrees. Double-click or use **Reset view** to face the full device forward. An isolated key or Joy-Con stays isolated.

On touchscreens, swipe vertically to scroll. Start sideways to rotate, then drag in any direction. Flick to keep rotating. Touch again to stop. With reduced motion enabled, rotation stops when you lift your finger.

```js
import { renderSvg, triggerPresets } from 'keyline-ui'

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

Choose `flat`, `low`, `quarter`, `high`, `side`, `iso`, `rear-quarter` or `rear` from `triggerPresets`. Use `front` to hide the close-up. Set `focus` to `lt`, `rt` or `both`, `zoom` from 1 to 3 and `fade` from 0 to 1.

Listen for `controls-travel` on the root element. Its detail includes `id`, `value` and `active`. Travel runs from 0 to 1. Digital triggers report only the endpoints.

For detailed models, add `import 'keyline-ui/meshes'` before rendering on the server and client. Retain the [model license](./packages/core/MODEL-LICENSE.txt) when redistributing them.

## Accessibility

Inline SVGs include an accessible name. For external images, use the generated alternative as the image’s `alt` text. Use the action list for navigable game menus.

```js
import { describeControls } from 'keyline-ui'

const { alt, actions } = describeControls(controls, { layout: 'macbook' })
```

Pass `accessibility: { text: true, tester: true, announcements: 'actions' }` to a mounted viewer to list bindings, test controls and announce input changes. Focus a camera button and use the arrow keys to rotate or Home to reset.

## Command line

Install on macOS, Linux or Windows with Git Bash. The installer verifies the [archive checksum](https://jakiestfu.github.io/keyline/cli/SHA256SUMS). It installs to `~/.local/bin` and adds the directory to your Bash or Zsh startup files if needed. Set `KEYLINE_INSTALL_DIR` for a custom location or `KEYLINE_NO_MODIFY_PATH=1` to manage PATH yourself.

```sh
curl -fsSL https://jakiestfu.github.io/keyline/install.sh | bash
```

Open a new terminal or run the export printed by the installer. For CI, call `"$HOME/.local/bin/keyline"` directly in the install step.

```sh
echo '[{"key":"e","label":"Equip"}]' | keyline > equip.svg
keyline controls.json --accessibility -o controls.svg
```

Pass a binding array or a [JSON object with controls and options](./scripts/cli/example.json). The last command writes the SVG, alt text and accessibility JSON, replacing existing output files. Use `--alt` or `--describe` to print just the description.

To uninstall, use the same install directory. The script checks the installed binary and removes only the PATH lines it added. Open a new terminal afterward.

```sh
curl -fsSL https://jakiestfu.github.io/keyline/uninstall.sh | bash
```

## Game integration

Choose a path in the [integration wizard](https://jakiestfu.github.io/keyline/integrate/) or go straight to the tool you need.

| When | Use | What happens |
| --- | --- | --- |
| Now | [Editor](https://jakiestfu.github.io/keyline/editor/) | Edit a diagram and download the SVG. |
| Build time | [CLI](#command-line) | Generate SVGs from your action map before packaging, regardless of engine. |
| Runtime on the web | [JavaScript](#browser) or [React](#react) | Import `mount` or `Viewer` to render live SVGs. |
| Runtime in a game engine | [Godot or Unity](#godot-and-unity) | The native component selects prebuilt textures during play. |

Build and runtime integrations can start directly from your game’s bindings. In the editor, **Add to game → Integration wizard** carries the current example into the guide.

When your game handles input, use `input: 'manual'` and forward events with `press`, `release` and `move`. In React, pass a `viewerRef` created with `useRef(null)` and access its current viewer after mount. Clear held input on blur.

For a quick export, choose **Add to game** in the editor to download the current bindings, source, accessible descriptions and CLI input. A shared playground link includes your bindings and settings. Anyone with the link can read them.

For custom hardware, [register a device](./packages/core/README.md#device-definitions) or try the [example definitions](./CONTRIBUTING.md#authoring-devices).

## Godot and Unity

Choose **At runtime** in [Add to game](https://jakiestfu.github.io/keyline/integrate/), then **Godot 4** or **Unity 6** and the UI you need.

| UI | Component | What changes during play |
| --- | --- | --- |
| Action prompts | `KeylinePrompt` | The active device, action and pressed state select a sprite. |
| Control diagrams | `KeylineDiagram` | The active device selects a fixed diagram. Rebuild when its layout changes. |

Download the ZIP for a working starter. It includes the adapter, a JSON manifest and PNG texture pages. Use the included art immediately or [rebuild it](#rebuild-artwork) from your own action map. Use stable action IDs such as `equip`. Neither Node nor an SVG renderer runs inside your game.

### Godot 4

1. Copy `addons/keyline` into the project. Include `addons/keyline/keyline.json` in the export preset’s non-resource filter and export the PNG resources.
2. Add and size a `KeylinePrompt` or `KeylineDiagram` node. For a prompt, set **Action** to the matching InputMap action.
3. Call `refresh()` after changing InputMap. Use the `description_changed` signal for accessible text.

For detection, call `KeylineDevices.controller(device)` with a connected joypad ID.

### Unity 6 preview

1. Copy `Packages/com.keyline.controls` into a Unity 6 project using uGUI and the Input System.
2. Add `KeylinePrompt` or `KeylineDiagram` to a child of a Canvas. Assign your `PlayerInput` component to **Player**. For prompts, set **Action Id** and assign the matching **Action** reference.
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
