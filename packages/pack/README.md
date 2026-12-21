# `keyline-ui/pack`

One texture compiler for Godot and Unity. The wizard ZIP includes ready-to-use sprites and an offline runtime. Chromium runs during compilation only.

## Build

Install the optional build tools in your project. With Node 24 and a `pack.json` like the example below, run the following.

```sh
npm install -D keyline-ui playwright @fontsource-variable/inter
npx playwright install --only-shell chromium
npx keyline-pack pack.json artifacts/controls
```

The installed package exposes `keyline-pack <pack.json> <out>`. Add `"engine": "godot"` or `"engine": "unity"` to write the matching adapter and textures into a staging directory. Use an empty staging directory for a clean build. Copy the entire generated native directory to your project. Retain the model credits when redistributing detailed models.

```json
{
  "profiles": ["ansi", "xbox", "dualsense", "switch-2", "standard"],
  "controls": [
    { "id": "equip", "label": "Equip", "code": "KeyE", "gamepad": { "button": "south" } }
  ],
  "mode": "both",
  "scale": 2,
  "include": ["KeyF", "west"]
}
```

| Field | Meaning |
| --- | --- |
| profiles | Ordered Keyline device IDs. The first usable profile is the initial view. Include standard for unrecognized pads. |
| controls | Keyline bindings. Give actions stable IDs matching the game. Omitted IDs are derived from lowercase labels with spaces replaced by underscores. |
| options | Core rendering options for theme, layout, language, camera and trigger view. |
| mode | prompt, diagram or both (default). |
| actions | Optional subset of action IDs for prompts. |
| include | Spare physical inputs for rebinding, selected per profile. |
| scale | 1, 2 (default) or 3. Large frames shrink to fit the 2048px page limit. |

```js
import { buildPack, nodePack } from 'keyline-ui/pack/node'

await buildPack({ ...config, engine: 'godot' }, './out')
const files = await nodePack(config)
```

For client-side ZIPs, import `keyline-ui/meshes` and call `browserPack(config, fontDataURL)` from `keyline-ui/pack`. Use Inter Variable in WOFF2 format. Both compilers return filenames mapped to Uint8Array values. The output is ready to use with the matching adapter. Use `preparePack(config)` to inspect the manifest and sheet layout without launching Chromium.

## Godot 4

Copy `addons/keyline` into your project. Include `addons/keyline/keyline.json` in the export preset’s non-resource filter and include the PNG resources in the export. Add a KeylinePrompt or KeylineDiagram node, set its size and use the Inspector to choose an action. Set Device to the local player’s controller index and disable Accept Keyboard for gamepad-only players.

```gdscript
$KeylinePrompt.action = &"equip"
$KeylinePrompt.refresh() # after changing InputMap
```

For custom input, disable Follow Input and call `show_input("switch-2", "south", true)`. Set the last argument to false on release. Use the description_changed signal or description property for accessible labels. A fixed Profile overrides automatic selection.

## Unity 6 preview

Copy `Packages/com.keyline.controls` into a Unity 6 project using the Input System and uGUI. Place the component under a sized UI parent. Assign Player Input, set Action Id to the manifest ID, and optionally set Action to an InputActionReference. The game enables and manages actions. Diagrams use matching action names in Player Input. For custom input set followInput to false and call `ShowInput("switch-2", "south", true)`. Expose Description or subscribe to DescriptionChanged in your accessibility layer.

## Controller identification

Choose **Device detection** in the wizard to get the reader and a sample script without artwork. If you already installed an artwork pack, use its existing helper and keep its manifest. The standalone detector covers the built-in controller catalog. An artwork pack limits matching to the profiles you ship.

- Godot — Call `KeylineDevices.controller(device)` with a connected device ID. See `Detect.gd` for startup and reconnect handling.
- Unity — Call `Keyline.KeylineDevices.Identify(pad)` with a Gamepad. Copy `Detect.cs` into Assets and attach it to a GameObject for a console example.

Both readers match hardware IDs when available, then device names and families. Unknown pads return `standard`. Include that profile for a generic fallback.

## Format v1

Each profile references a diagram, actions, and individual glyphs. Each sprite selects a zero-based frame. Frames specify a page and a top-left pixel rectangle. The manifest contains original page sizes for UV conversion. A missing diagram uses index -1. Rebuild textures and manifest together. Texture rectangles can change between builds.

The adapters select the first compatible native binding for the active device. Complex composites, alternate keyboard layouts, chords and custom bindings may require explicit game input. When a different binding is detected, prompts look up a packed glyph and diagrams fall back to an action list. Missing glyphs use text. Raw device names and IDs stay local. The adapters support idle and pressed states with static camera poses. Analog travel, continuous stick animation and free rotation remain web features.
