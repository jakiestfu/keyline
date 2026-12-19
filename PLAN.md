# Controls UI

**Recommendation** — Build a small SVG renderer for applications that already know their bindings. Start with a fitted keyboard hint. Use the same binding data to draw the full controls screen and the inline prompt. Keep device detection optional so documentation, server-rendered pages and games can all use the renderer.

This is a proposal. Package names and API examples are provisional.

## What already exists

The closest options I found cover different parts of the problem. I didn't find a documented npm API combining all three framing modes, grouped action labels, hardware-aware legends and controller diagrams.

| Prior work | What it solves | What to take forward |
| --- | --- | --- |
| [PadCrafter](https://padcrafter.com/) | Authors cross-platform control schemes for keyboard, mouse and controllers, with SVG and PNG export. | Use it today for hand-authored diagrams. Our reason to build is to redraw directly from an application's changing bindings. |
| [KeymapKit](https://pages.micahrl.com/KeymapKit/) | Embeddable web component with key groups, explanations and custom board models. Ships ErgoDox and Planck layouts. | Closest keyboard package for interactive documentation. Benchmark the experience of defining a custom board. |
| [Zyeon Keyboard Map](https://ui.zyeon.ai/docs/display/keyboard-map) | React shortcut diagram with chord highlighting, platform-specific rows and a binding list. | Borrow the interaction of linking each list entry to its physical keys. Keep the list accessible at small widths. |
| [keymap-drawer](https://github.com/caksoylar/keymap-drawer) | Generates SVG from keymaps with layers, combos, rotations and custom geometry. | Follow the separation between physical layout and bindings. Keep firmware parsing outside the browser runtime. |
| [International Keyboards](https://github.com/polvanrijn/international-keyboards) | JavaScript/SVG layouts across 93 languages. | Use as a test reference for international legends. Validate each supported variant against real layouts. |
| [@lizardbyte/gamepad-helper](https://github.com/LizardByte/gamepad-helper) | Detects families and renders Xbox, PlayStation and Switch artwork with live buttons, sticks and triggers. | Evaluate its mapping metadata before maintaining a device database. The project credits separately licensed art. Keep original line art independent. |
| [Kenney Input Prompts](https://kenney.nl/assets/input-prompts) | CC0 prompt assets. | A good option for projects that only need fixed glyphs. |

These findings come from public documentation and examples. No package compatibility or physical device tests have been run.

## Proposed API

Use one npm package with separate core, React and optional browser entry points. The common case should stay this short.

```tsx
import { Controls } from "@keyline/core"
import { Viewer } from "@keyline/react"

const controls = new Controls([{ key: "e", label: "Equip" }])

<Viewer controls={controls} mode="single" />
```

For a game, identify actions independently of their translated labels. A remap replaces the binding and leaves the action ID intact.

```tsx
const controls = new Controls([
  { id: "move", label: "Move", codes: ["KeyW", "KeyA", "KeyS", "KeyD"] },
  { id: "equip", label: "Equip", key: "e" },
])

// Examples of separate placements in the same app
const help = <Viewer controls={controls} mode="full" layout="ansi-104" />
const tutorial = <Viewer controls={controls} mode="fitted" />
const hint = <Viewer controls={controls} mode="single" action="equip" />
```

| Declaration | Meaning | Presentation |
| --- | --- | --- |
| `key: "e"` | Character tied to the active legend map | Find the key labeled E on that layout. |
| `code: "KeyE"` | Physical position | Keep the position fixed and draw the local legend. |
| `codes: ["KeyW", "KeyA", "KeyS", "KeyD"]` | Group of independent controls | One Move label with the four keys in a spatial cluster. No plus signs. |
| Four entries with their own labels | Independent actions | Forward, Left, Back and Right each get a label. Never merge by label text. |
| `chord: ["ShiftLeft", "KeyE"]` | Simultaneous physical keys | Shift + E. |
| `anyOf: [{ code: "KeyE" }, { code: "Enter" }]` | Alternative bindings | E or Enter. |

Accept exactly one keyboard binding form per entry. Support `keys` as the character equivalent of `codes`. Start character matching with unmodified letters and digits, normalize ASCII case, and require explicit codes for ambiguous locations. Report unknown, ambiguous or missing keys with the affected action. Preserve the text prompt even when a key is absent from the board. An explicit ID is only needed for targeting an action or matching it across updates.

## What the viewer draws

- **Full** draws every physical key on the selected board. Emphasize assigned keys. Keep action text in an ordered legend outside the geometry so translations never shrink the keycaps. A compact keyboard still renders as a compact keyboard.
- **Fitted** measures the union of bound key outlines, adds about one key of context on each side and clips to the board. Fade neighboring keys only at edges where the board continues. Draw bound keys above the mask at full contrast. For WASD plus E the viewer should show the stagger, Tab and nearby letters. For WASD plus arrows, preserve the distance and let the crop widen. If the result is unreadable, keep the legend legible and allow an explicit action filter.
- **Single** draws one action without surrounding hardware. One key becomes a small inline keycap. A group keeps its physical arrangement, a chord gets plus signs, and alternatives get “or”. Require an action ID when there is more than one action.

Use transparent backgrounds, inherited typography, fine consistent strokes, one corner radius and one emphasis color. Start with a solid foreground key and reversed text for assigned keys. Use shape or line weight as a second cue. Avoid brand styling, gradients on key faces, bevels and shadows. Expose CSS variables for ink, surface, emphasis, contrast and stroke, plus size and radius options. Give each SVG group stable attributes such as `data-code` and `data-bound`. Keep the default appearance useful without CSS. Support a plain outline treatment.

## Hardware and layout model

**Keep three decisions independent.** Geometry determines where a control sits. A legend map determines what is printed there. The binding determines what it does. For instance, the same physical movement cluster reads WASD on US QWERTY and ZQSD on a traditional French AZERTY layout. An application binding the literal letter W should see it move to the local W position instead. [MDN explains the distinction between position and character](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code).

1. Use an explicit board or an app-supplied preference, falling back to a documented ANSI 104-key board. Do not infer board shape, numpad presence or keyboard model from language or operating system.
2. Resolve legends from explicit overrides, then an opt-in [Keyboard.getLayoutMap()](https://developer.mozilla.org/en-US/docs/Web/API/Keyboard/getLayoutMap) result, then the selected preset. The browser call needs a secure context and has limited support. It supplies key strings without the board outline. Render the preset on the server and first client draw. Apply detection after mount and tolerate denial or missing APIs.
3. Store geometry in key units with stable slot IDs, code mappings, dimensions and optional outline and rotation. Test an L-shaped ISO Enter and a tall numpad key early. Share rows where geometry is identical. Separate board size, ANSI/ISO/JIS variants, platform modifier rows and language packs. Declare compatible combinations.
4. Ship the default board alone in the default import. Add opt-in layout modules and a validated custom layout API. A layout contribution includes a source and license, key count, code map and reference image for review. Consider build-time imports via [KLE Serial](https://github.com/ijprest/kle-serial) and [QMK layout metadata](https://docs.qmk.fm/reference_info_json). Review redistribution rights and map each slot to a browser code explicitly. Physical coordinates alone cannot supply that mapping.

## Gamepad extension

Let the host add `gamepad: { stick: "left" }` to Move or `gamepad: { button: "south" }` to Equip. Address button positions so the same action can show different legends by family. The app owns the binding. Never invent a gamepad equivalent for a keyboard-only action.

- Support an explicit device first, then optional switching on the last deliberate input. Ignore idle stick drift and release polling subscriptions on unmount. Handle disconnect and multiple pads. Some browsers expose a pad only after interaction, as described in [MDN's gamepad guide](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API).
- Interpret standard slots only for `mapping === "standard"` or a tested profile. Prefer a user-selected family over a browser ID hint. Use a neutral positional diagram for unidentified standard pads. For unmapped devices show numbered inputs or request a custom profile. Never guess face-button names from the number of buttons.
- The [W3C Gamepad API](https://www.w3.org/TR/gamepad/) defines normalized button values from 0 to 1 and axes from −1 to 1. For a standard pad, drive trigger artwork from buttons 6 and 7. Interpolate between the model's rest and pressed angles around its drawn pivot. This visualizes travel. The browser does not measure hinge degrees. Support digital-only triggers and test idle, half and full travel. Stick direction comes from the axis pair after a dead zone.
- Separate static highlighting from optional live values. Allow recorded input snapshots and application-supplied state. Animate only the affected SVG groups. Keep live motion out of screen reader announcements.

## Delivery sequence

| Stage | Build | Pass condition |
| --- | --- | --- |
| 1. Prove the framing | Pure TypeScript binding resolver, ANSI 104 geometry, one SVG scene, React Viewer and standalone `renderSvg`. | A single fixture with Move and Equip produces all three views. Changing E to F updates every view without editing the artwork. No listeners or browser globals are needed. |
| 2. Prove reuse | ANSI 60%, ISO 105, French and US legends, separate direction labels, chords, alternatives, style hooks, server rendering and text equivalents. | Same bindings pass on two shapes and two languages. Missing keys, long labels and multiple viewers have predictable results. |
| 3. Package a keyboard preview | Optional browser legend adapter, typed exports, examples, visual regressions, package tarball test in a clean consumer. | React is optional for core consumers. Importing one layout adds no other catalog. Standalone SVG works without app CSS. |
| 4. Prove controller support | Generic standard pad, injected snapshots, trigger pivots and stick motion, then opt-in browser detection. | Fixtures cover unknown, disconnected, remapped and analog inputs. Verify on physical devices before claiming family support. |
| 5. Grow the catalog | Add TKL, 65%, 75%, compact Mac, JIS and split boards, then tested controller families and optional import tools. | A contributor can add a profile with data and fixtures alone. No changes to cropping or binding logic. |

**First review gate** — Compare the default and a host-themed version at 320 and 720 pixels in light and dark UIs. Check full, fitted and single with WASD, WASD plus E, one isolated key, two distant clusters and a long translated label. Ensure bound outlines never fade, legend order is stable, and an accessible text list conveys the bindings without sight. Escape all supplied text, scope mask IDs per instance and test identical server and client output before expanding the catalog.
