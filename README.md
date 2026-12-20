# Keyline

[Homepage](https://jakiestfu.github.io/keyline/) · [Editor](https://jakiestfu.github.io/keyline/editor/) · [CLI checksums](https://jakiestfu.github.io/keyline/cli/SHA256SUMS)

```bash
curl -fsSL https://jakiestfu.github.io/keyline/install.sh | bash
echo '[{"key":"e","label":"Equip"}]' | keyline > equip.svg
```

The Bash installer supports macOS, Linux and Windows with Git Bash. It verifies the archive, tests the new executable, then installs it into `~/.local/bin`. Override the directory with `KEYLINE_INSTALL_DIR`. Add the chosen directory to your PATH. Direct downloads are under **Add to game → Command line**.

## Accessibility

Use **Accessibility** in the editor to copy the generated image alternative, show the action list, try controls, announce input changes or enlarge labels. The same options are available in [vanilla and Node](packages/core/README.md#accessibility) and [React](packages/react/README.md#accessibility). The game integration ZIP includes the current device’s plain text and structured descriptions.

```js
import { describeControls } from '@keyline/core'

const controls = [
  { label: 'Move', gamepad: { stick: 'left' } },
  { label: 'Sprint', gamepad: { button: 'ls' } },
]
const result = describeControls(controls, { device: 'gamepad', controller: 'dualsense' })
result.alt // DualSense. Move — Tilt left stick. Sprint — Press left stick (L3)
```

```sh
keyline controls.json --accessibility -o controls.svg
keyline controls.json --alt
keyline controls.json --describe
```

The first command writes `controls.svg`, `controls.alt.txt` and `controls.accessibility.json`. It replaces existing output files. The other commands print the text or JSON alone. Set the host image’s alt property when loading an SVG as an external file. Use action records for navigable lists in game engines.

Rotatable viewers include camera buttons. Focus one and use arrows to turn or Home to reset. In the JSON editor, Tab moves forward and Control or Command with ] indents.

## Development

Run `pnpm install` and `pnpm dev` with Node 24 and the pinned pnpm version. Astro builds two static routes, `/` and `/editor/`. The homepage uses `@keyline/core` to render every device. Its layout and animation live in `apps/site/src/home`. React hydrates the editor only.

The editor has an editable binding list, a generated source tab, device and view selectors, and a two-color preview. Choose **Add to game** for a standalone vanilla example or a React component with the exact options and bindings shown. The ZIP also includes instructions for an integration agent. All editing and exporting happens locally.

Undo and redo keep the last 50 edits. Use **Add to game → Copy playground link** to share a configuration. The URL fragment includes your bindings and settings, so anyone with the link can read them. The downloaded ZIP includes a CLI-ready `controls.json`.

## Identify a controller

In the editor, open **Inspect controllers** in the preview toolbar and press a button on a gamepad. The inspector shows the name and ID reported by the browser, the matching diagram and the evidence for that choice. **Use Auto** follows input. Choosing a specific diagram pins the profile. Only **Copy details** copies the device report. Hardware IDs stay out of generated snippets, ZIPs and share links.

```js
import { Keyline } from '@keyline/core/detection'

const current = Keyline.detect()
const stop = Keyline.on('devicechange', (pad, { devices, status }) => {
  console.log(pad?.name, pad?.profile, pad?.confidence, devices.length, status)
})

// Call stop() when the screen closes.
```

The [detection API](packages/core/README.md#controller-identification) also accepts a raw identifier in Node, supports custom hardware IDs and works without a diagram. A controller may report a generic driver name or emulate another model. Browser access alone cannot confirm the Bluetooth nickname, transport or physical unit.

## Authoring devices

[Core API and examples](packages/core/README.md) cover custom devices, input tracking, accessibility and individual package imports. To try an authored device, edit one of the [example definitions](examples/devices) and run a local preview.

```sh
pnpm device examples/devices/macro.json
pnpm device examples/devices/arcade.json
pnpm device dualsense
```

The preview writes SVGs and the complete input description to `artifacts/devices/<id>/`. Check the fitted crop, front, single input, rotation and trigger travel before using the definition. This command uses the same public device registration and rendering functions as an application.

### How the engine fits together

- `devices/` holds the catalog and per-device data. Keyboard rows supply both key codes and placement. Controller layouts consume the same button legends as the descriptions.
- `bindings/` validates a binding list, maps it to physical inputs and selects the actions in view. `accessibility.ts` builds descriptions from these records without loading projection, mesh or SVG modules.
- `model.ts` resolves the same bindings against geometry. `layout/` places the crop, labels and closeups. `renderers/` writes the SVG. Optional meshes are loaded explicitly.
- `runtime/` merges readings and handles browser events. `browser.ts` coordinates the mounted viewer. The React adapter delegates to core.
- The playground derives the preview, source and downloads from one configuration. Draft text and live device state stay local.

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

Drag to orbit. Double-click to return to the preset. Use `rotation: { yaw: 32, pitch: 25 }` for a static pose with `renderSvg` or an initial offset with `rotatable`. Camera offsets are in degrees. The mounted view exposes `rotate(pose)`, `getRotation()` and a bubbling `controls-rotate` event on drag completion or reset. Fitted crops, controller prompts, inset zoom and fade apply outside rotation mode. The optional mesh import enables detailed controllers for shoulder close-ups and rotation. Both use the smaller procedural models when the pack is absent. Load the same entry on both sides of server rendering. Keep MODEL-LICENSE.txt with redistributed models.

For a detached Joy-Con, choose **Joy-Con 2 pair → Rotate in 3D → Left** or **Right** in the editor. The `joyCon` option works with `joycon` and `joycon2`. Each half has its own pivot and shows only its own bindings. Omit the option for the pair.

For a floating keycap, choose a keyboard, **Single**, an action and **Rotate in 3D**. The cap keeps the key's size and legend from the chosen layout. Mac layouts use shallow walls. Conventional layouts use a taller, tapered profile. These are illustrative profiles. An action with multiple keys preserves their spacing. Mount keys separately to move them independently.

```js
const pose = { rotation: { yaw: -22, pitch: -30 }, rotatable: true, interactive: true }
mount(left, [{ label: 'Move', gamepad: { stick: 'left' } }], {
  ...pose, device: 'gamepad', controller: 'joycon2', joyCon: 'left'
})
mount(key, [{ label: 'Forward', code: 'KeyW' }], {
  ...pose, device: 'keyboard', layout: '60', mode: 'single'
})
```

For standard gamepads the renderer reads [GamepadButton.value](https://developer.mozilla.org/en-US/docs/Web/API/GamepadButton/value) at positions 6 and 7. Each visible trigger exposes `data-travel`. A bubbling `controls-travel` event reports the side (`lt` or `rt`), normalized travel from 0 to 1 and whether live input is active. The value drives the illustrated hinge or short switch stroke. The browser does not report physical distance or degrees. Digital triggers can report only released or pressed.

With `device: 'gamepad'` and `interactive: true`, a keyboard binding paired with a trigger drives it to full travel on keydown. Keyup restores any remaining analog input, then the configured resting value. Clicking the rendered trigger works the same way. Auto mode follows the last device instead. In the playground, select DualSense, enable **Rotate in 3D**, choose **Triggers → Isometric**, then hold left Shift. The travel sliders follow live input without changing the saved example.

## API

The workspace contains two ESM packages with TypeScript declarations. The core has no runtime dependencies. React 18 or later is a peer of the optional adapter. The package names are configured in `project.json`.

```js
import { Controls, renderSvg, mount } from '@keyline/core'

const controls = new Controls([
  { id: 'move', label: 'Move', codes: ['KeyW','KeyA','KeyS','KeyD'], gamepad: {stick:'left'} },
  { id: 'equip', label: 'Equip', key: 'e', gamepad: {button:'south'} }
])

// Node, browser, or server-side render
const svg = renderSvg(controls, {layout:'macbook', mode:'fitted'})

// In the browser only
const view = mount(document.querySelector('#controls'), controls, {
  device:'auto', layout:'auto', language:'auto', mode:'fitted', interactive:true
})
view.update(controls, {device:'auto', mode:'single', action:'equip', interactive:true})
view.use({device:'keyboard', layout:'magic'}) // Host-supplied profile
view.press('KeyE', 1)
view.clear()
// Call view.destroy() on teardown.
```

```jsx
import { Viewer } from '@keyline/react'

export function Hint({ controls }) {
  return <Viewer controls={controls} mode="single" action="equip" interactive />
}
```

Both renderers accept a binding array or a Controls instance. Replace the array when rebinding. Mount owns the contents of its container. Use the parent element to size the output. Top-level SVGs expose an accessible name and the individual slots have stable `data-input`, `data-bound` and live `data-pressed` attributes.

| Option | Behavior |
| --- | --- |
| `key`, `keys` | Character or group, matched against visible legends. Use named keys such as Space and Enter for nonprintable keys. |
| `code`, `codes` | Physical KeyboardEvent positions. Give each direction its own binding to show independent labels. |
| `chord`, `anyOf` | An array of simultaneous physical codes, or an array of alternatives such as `[{key:'e'},{code:'Enter'}]`. Single shows the connector. |
| `gamepad` | Optional per-action mapping. Use `{stick:'left'}`, `{stick:'right'}` or `{button:'south'}`. The exported buttons array lists standard positions. No gameplay actions are dispatched. |
| `mode` | Fitted by default. The head-on view fades surrounding detail radially and keeps bound controls sharp. Full shows the whole device. Single shows an isolated action with an inline width cap. |
| `action` | Filter by ID, falling back to a zero-based index string if the binding has no ID. Required for single with multiple bindings. |
| `device` | Keyboard by default. Gamepad forces a controller. Auto follows the last deliberate input. |
| `layout`, `controller` | See exported boards and pads for profile IDs. Auto or omitted uses ANSI and standard during SSR, then platform and browser hints after mount. |
| `language`, `legends` | US by default, or fr, de and auto. Overrides map physical codes to strings. The French and German maps are common unmodified legends. |
| `interactive`, `pressed` | Opt in to live inversion, or pass a static array of physical IDs for deterministic rendering. |
| `ink`, `paper`, `opaque`, `labels` | Use hex or named colors. Set opaque to paint the background, including in standalone dark SVGs. Set labels false to hide callouts. |

A browser cannot attribute ordinary keystrokes to a particular Bluetooth keyboard or the built-in keyboard. Pick a board explicitly or use a native host's device events with `view.use`. Automatic legends require browser support for [Keyboard.getLayoutMap](https://developer.mozilla.org/en-US/docs/Web/API/Keyboard/getLayoutMap) and a secure context. Trigger rotation illustrates normalized pressure. Controller family detection uses browser ID hints. Live automatic mapping accepts standard gamepads only. Unmapped hardware needs an explicit profile and host-supplied input. See [geometry sources and accuracy limits](MESHES.md) for the model credits and scan reconstruction details.

## Controller views

Choose a controller and click **Shoulders** to open a 2.5× quarter view at 38° and 20° elevation. The **Left**, **Both** and **Right** buttons change the focus. The close-up also works after dragging in 3D. Use **Triggers** for camera, zoom, fade and independent travel settings. The default **Quarter** looks across the shoulder of a face-up controller. Use Angle to turn around the table and Elevation to raise the camera. Choose **Isometric** for the wider rear view. Set **Show** to **Shoulder close-up** to hide the front diagram. The focus follows trigger bindings by default. Switch it to Left, Right or Both to override the camera. All of these settings flow through to the copied code and SVG downloads.

```js
import { renderSvg, triggerPresets } from '@keyline/core'

const svg = renderSvg(
  [{ label: 'Fire', gamepad: { button: 'rt' } }],
  {
    device: 'gamepad',
    controller: 'xbox',
    triggers: {
      ...triggerPresets.quarter,
      zoom: 1.7,
      display: 'only',
      focus: 'rt',
      fade: 0.91,
      travel: { rt: 0.6 }
    }
  }
)
```

`triggerPresets` exports the playground cameras. Choose `flat`, `low`, `quarter` or `high` for a face-up controller. Choose `side`, `iso`, `rearQuarter` or `rear` to look around the underside. Use `front` to hide the rear view. Changing presets preserves focus, placement, pressure and fade. The shoulder close-up also keeps the selected zoom.

The same `triggers` options work with `mount` and the React viewer. Front drawings omit hidden levers. With the default settings, a trigger binding adds a close-up of the mapped shoulder. Single and fitted modes can show that view on its own. The right trigger appears on the left when looking at the back of the controller.

| Setting | Behavior |
| --- | --- |
| `view` | `quarter` is the default low three-quarter view. `flat` looks straight along the charging-port edge. `rear` looks toward the underside. For compatibility, an explicit `tilt` with `quarter` or an unspecified view selects the rear camera. `iso` fixes yaw at 45° and tilt at atan(1/√2), about 35.264°, for equal scale along all three axes. `side` uses a steep 69° oblique view. `front` disables rear views. |
| `zoom` | Magnification from 1 to 3. The quarter and flat views start at 1.7 and the other views at 1. Set 1 to see the full controller. The crop stays fixed through a press and always includes the focused bumper and trigger. |
| `elevation` | Quarter uses 0° to 25° above the table, default 20°. Straight on uses 0° to 16°, default 4°. |
| `angle`, `tilt` | Quarter uses an angle of 0° to 55°, default 38°. Rear uses angle and tilt from 0° to 65°, default 33° and 34°. Side allows tilt only. Isometric locks both values. |
| `display` | Omit for automatic behavior. `bound` includes sides with a mapped bumper or trigger. `both` requests two views. `only` omits the front. A single action always follows its own side. |
| `focus` | Use `lt`, `rt` or `both` for automatic or angled-only display. A single camera still shows both shoulders. |
| `placement` | `above` or `below` the front view. |
| `fade` | Radial opacity falloff from 0 (disabled) to 1, default 0.91. |
| `travel` | Independent `lt` and `rt` values from 0 to 1. In interactive mode, a physical gamepad or `view.press('rt', 0.6)` can drive the lever. Release restores the configured value. |

### Geometry and references

Each profile has a lightweight model. Importing `@keyline/core/meshes` registers [more detailed models](MESHES.md) for the same renderer. The playground loads the pack for controllers and automatic device selection. The CLI includes it. Use the same import in server and browser entries for consistent hydration. `padSize` gives width and height in millimeters. A Joy-Con size describes one half. The generic profile has no physical counterpart.

The static front view uses the shell silhouette with analytic caps and vector details. Shoulder close-ups and drag rotation project the same 3D model through an orthographic camera. For a trigger, the renderer intersects projected triangles with the surrounding housing, follows the exposed edges and fills only the visible regions. It fits the text to the visible cap in the direction of the hinge. A radial mask controls the fade. The renderer caches up to 32 camera views, so changes in trigger pressure can reuse the stationary housing in a close-up. All geometry runs in JavaScript without a canvas or WebGL.

Run `pnpm geometry` for an offline gallery at `artifacts/geometry/detailed/index.html` of front, top, quarter, fully pressed and rear views. Each cell links to its standalone SVG. Run `pnpm geometry --procedural` to inspect the lightweight models alongside it.

The projection is mathematical. Shell curvature, seam locations and trigger travel are illustrated estimates. The drawings are unsuitable for manufacturing or physical fit checks. Dimensions and styling references include the following sources.

- Xbox [Series](https://xemstudio.com/objects/xbox-wireless-controller-2020/), [One](https://www.dimensions.com/element/xbox-one-controller) and [360](https://www.dimensions.com/element/xbox-360-controller).
- PlayStation [DualSense](https://blog.playstation.com/2020/11/09/ps5-the-ultimate-faq/), [DualShock 4](https://www.dimensions.com/element/dualshock-4-controller) and [DualShock 3](https://www.playstation.com/content/dam/global_pdc/en/corporate/support/manuals/ps3-docs/India_RU_UA_PS3%20CECH-4308C_SS_Web.pdf#page=13).
- Nintendo [Switch Pro](https://www.nintendo.com/en-gb/Hardware/Accessories/Accessories-1183144.html), [Switch 2 Pro](https://www.nintendo.com/ph/hardware/switch2/accessories/controller.html), [Joy-Con](https://www.nintendo.com/my/hardware/switch/modal/specs/joy-con.html), [Lite](https://www.nintendo.com/en-gb/Hardware/Nintendo-Switch-Family/Nintendo-Switch-Lite/Nintendo-Switch-Lite-1595961.html) and [OLED](https://www.nintendo.com/en-gb/Hardware/Nintendo-Switch-Family/Nintendo-Switch-OLED-Model/Nintendo-Switch-OLED-Model-2000984.html).
- [Steam Deck](https://www.steamdeck.com/en/tech) and [8BitDo SN30 Pro](https://www.8bitdo.com/sn30-pro-g-classic-or-sn30-pro-sn/).

## Standalone SVG CLI

The CLI takes UTF-8 JSON and writes one SVG. Each executable includes the TypeScript renderer and all controller meshes. It runs offline without Node, Bun or a browser.

| Platform | Architectures | Engine | Archive |
| --- | --- | --- | --- |
| macOS 14+ | Apple Silicon, Intel | System JavaScriptCore | `.tar.gz` |
| Windows | x64, ARM64 | Embedded QuickJS | `.zip` |
| Linux | x64, ARM64 | Embedded QuickJS, statically linked with musl | `.tar.gz` |

Run `pnpm cli:build` for the current machine or `pnpm cli:all` for all six targets on Apple Silicon. On Linux and Windows, `cli:all` builds the four Linux and Windows targets. To cross-compile just one target, run e.g. `pnpm cli:build quickjs win32 x64` or `pnpm cli:build quickjs linux arm64`.

Find the archives in `artifacts/cli/`. Each contains the executable, a sample input and license notices. Only the executable is needed to render diagrams. Its filename follows the command name in `project.json`. The all-target build also writes `SHA256SUMS` for the archives it builds.

After extracting the archive, run these commands from its directory.

```sh
./keyline example.json -o controller.svg
echo '[{"key":"e","label":"Equip"}]' | ./keyline > equip.svg
./keyline --help
./keyline --licenses
```

A binding array uses the default keyboard options. For explicit device, style and camera settings, pass `{"controls":[...],"options":{...}}` with the same arguments as `renderSvg(controls, options)`. See [the sample](scripts/cli/example.json). Omit either path or use `-` to read standard input or write standard output. Diagnostics go to standard error. Parsing and rendering finish before an output file is opened.

In PowerShell, use `.\keyline.exe example.json -o controller.svg`.

Builds require the workspace dependencies and `tar`. The macOS build uses Xcode Command Line Tools and ad hoc signing. Linux and Windows builds use Zig as the C cross-compiler. The first QuickJS build uses `curl` to download pinned sources for QuickJS and zlib's small puff decoder, plus Zig for Linux and Windows targets. The build verifies SHA-256 checksums before extracting these into `artifacts/cli/build/`. These tools add no runtime dependencies to the npm packages.

The build runs CLI tests for the host target only. To check an extracted executable on the destination machine, run `pnpm libs` and `node scripts/cli/test.mjs path/to/executable` from this workspace. Run `pnpm cli:compare` to compare the host CLI with every Node snapshot byte for byte. On Apple Silicon, `pnpm cli:quickjs` builds the optional embedded engine for local testing and `pnpm cli:compare jsc quickjs` checks both engines.

## Publishing

The Pages workflow builds the playground and all six executables on pushes to `main`. Each target runs the installer and compares SVG output with the bundled JavaScript renderer before deployment. Run `pnpm pages` on macOS to stage an equivalent site in `apps/site/dist`. Use `bash scripts/cli/test-install.sh` to test the staged installer locally.

npm releases are separate. After authenticating with an account that can publish to the scope, run `pnpm libs`, then `pnpm --dir packages/core publish --access public` followed by `pnpm --dir packages/react publish --access public`. pnpm resolves the adapter’s workspace dependency to the published core version.

## Verification

- `pnpm check` builds all packages, runs Node and React SSR tests, compares SVG and description snapshots, and enforces the bundle and render time limits in `scripts/bench.mjs`.
- `pnpm snapshots` compiles the libraries and runs the Node generator. Open `snapshots/index.html` or inspect the individual SVGs and accessibility JSON under `snapshots/keyboard` and `snapshots/gamepad`. Once compiled, `node scripts/snapshots.mjs` runs without pnpm, a DOM, a browser or a network connection.
- `pnpm snapshots:check` compares SHA-256 digests against `tests/snapshots.json`. Inspect changes in the gallery, then run `pnpm snapshots:update` to accept them. This checks SVG and semantic output determinism. Font rasterization is outside this check.
- `pnpm browser:ci` starts the built site under its Pages path, runs the browser suites and stops the server. Run it after `pnpm check` with Playwright Chromium installed. CI runs both steps on pull requests into main and pushes to main.
- `pnpm browser` tests the local site on port 5173 while the dev server is running. Install Playwright Chromium first if needed. Set URL to test another local address.
- `pnpm bench` measures median Node rendering times over seven batches after warmup and prints gzipped module sizes.

## Project identity

Edit `project.json` to change the display name or package identifier. Run `pnpm configure`, then `pnpm install` to relink the packages and `pnpm build` to regenerate artifacts. The React package name, CLI command and Pages URL are configured independently in the same file. Restart the local server after changing configuration. Use `pnpm libs` and `pnpm bundle` to refresh library builds and downloadable browser modules after core changes.

[Original research](PLAN.md) records the initial proposal. The API above describes the implemented packages.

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
