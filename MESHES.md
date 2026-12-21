# Controller geometry

The optional mesh entry point registers a compact model pack in the current instance of the core. Import it in both server and browser entries for identical output. The playground imports it when selecting a gamepad or automatic input. The editor ZIP and CLI include the same geometry for gamepads. Full, Fitted, rotation and shoulder close-ups project the same mesh. Fitted changes the crop and fade. The camera controls which strokes appear. Head-on keyboards show one rim per key in both Full and Fitted. The outer case, key walls and inset tops appear as the camera tilts. The mesh stays fixed through drag, inertia and release.

## Face buttons

Both mesh packs use the same button centers and circular sections. The renderer samples the local housing to seat each skirt and orient its legend. The height is measured along the device depth axis from the housing at the cap center. Rebuild the original revolved sections with `node scripts/models/faces.mjs` using Sculta 0.4.7. No reference artwork is distributed. After `pnpm libs`, run `node scripts/models/compare-faces.mjs` to regenerate `artifacts/face-buttons.png`.

| Profile | Diameter (mm) | Opposing centers, horizontal × vertical (mm) | Rise (mm) | Shape |
| --- | ---: | ---: | ---: | --- |
| Generic | 9 | 22.5 × 22.5 | 2.4 | Flat |
| Xbox Series | 9.5 | 20.5 × 21 | 2.5 | Domed |
| Xbox One | 10 | 20.5 × 20.5 | 2.7 | Domed |
| Xbox 360 | 9.92 | 22.8 × 22.8 | 3.1 | Domed |
| DualSense | 10.2 | 23 × 23 | 2.3 | Shallow crown |
| DualShock 4 | 10.19 | 23.3 × 23.3 | 2.4 | Flat |
| DualShock 3 | 9.9 | 24 × 24 | 2.4 | Flat |
| Switch Pro | 10.5 | 24 × 20.7 | 2.5 | Flat |
| Switch 2 Pro | 11.5 | 24 × 20.7 | 2.2 | Flat |
| Switch 2 and Joy-Con 2 | 8.2 | 17 × 16.3 | 1.8 | Flat |
| Joy-Con, Lite and OLED | 7 | 15.5 × 15 | 1.65 | Flat |
| Steam Deck | 8 | 17.6 × 17.6 | 2.1 | Domed |
| SN30 Pro | 10.1 | 28.5 × 22.1 | 2 | Flat |

[Published caliper measurements, tables 2 and 6](https://www.longdom.org/open-access-pdfs/the-ergonomic-development-of-video-game-controllers-2165-7556-1000209.pdf#page=7) provide the Xbox 360 and DualShock 4 diameters and clearances. Other dimensions and all heights are estimates. They use the scaled source meshes below, Nintendo’s [Switch 2 Pro](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68527/) and [Joy-Con 2](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68499/) diagrams, [8BitDo’s control layout](https://download.8bitdo.com/Manual/Controller/SN30Pro/SN30Pro-Wireless-Gamepad-EN.pdf) and [Steam Deck button reference](https://www.ifixit.com/products/steam-deck-oled-action-buttons). The generic profile is illustrative.

## Directional pads

Every profile exposes four independent input IDs. The table describes the visible surfaces. A single rocker can have four press regions, and separate cap openings can share a mechanism beneath the shell.

| Visible shape | Profiles and references |
| --- | --- |
| Continuous cross | Generic, [Xbox One](https://news.xbox.com/en-us/2013/06/06/xbox-one-controller-feature/), [Switch Pro](https://en-americas-support.nintendo.com/app/answers/detail/a_id/27538/), [Switch 2 Pro](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68527/), [Switch Lite](https://en-americas-support.nintendo.com/app/answers/detail/a_id/47285/), [Steam Deck](https://www.steamdeck.com/en/tech/deck), [8BitDo SN30 Pro](https://www.8bitdo.com/sn30-pro-g-classic-or-sn30-pro-sn/) |
| Faceted circular dish with a recessed center | [Xbox Series](https://news.xbox.com/en-us/2020/03/16/xbox-series-x-controller/) |
| Raised cross on a round base | [Xbox 360](https://www.ifixit.com/Guide/Xbox+360+Wireless+Controller+D-pad+Replacement/3296), standard fixed D-pad |
| Four inward-pointing caps | [DualSense](https://www.playstation.com/content/dam/global_pdc/en-gb/corporate/support/manuals/accessories/ps5-accessories/dualsense-wireless-controller-cfi-zct1w/CFI-ZCT1W_Wireless_Controller_Instruction_Man%24en-gb.pdf#page=6), [DualShock 4](https://www.playstation.com/content/dam/global_pdc/en/corporate/support/manuals/ps4-docs/cuh-2100-series/EN_PS4_CUH-2116AB_QSG_Web.pdf#page=5), [DualShock 3](https://www.ifixit.com/Guide/DualShock+3+Buttons+Replacement/3264) |
| Four round buttons | [Joy-Con and Switch OLED](https://en-americas-support.nintendo.com/app/answers/detail/a_id/22634/), [Joy-Con 2 and Switch 2](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68499/) |

The [Sculta profiles](scripts/models/) are original approximations. The [converter](scripts/models/rocker.mjs) checks the solids and extracts normalized outlines. Run `node scripts/models/rocker.mjs` with Sculta 0.4.7 on PATH to regenerate them. The model fits each outline to the controller and shapes the dish or raised cross in depth. The Xbox 360 disc spans roughly 24 mm, estimated from the socket. Facet angles and the depth of the recess are illustrative.

Within about 33° of head-on, the renderer traces a single rim. At steeper angles the cap and exposed side wall share one SVG stroke so coincident edges stay the same weight. Xbox and Steam Deck show direction markers only for assigned controls. Compact prompts always identify the requested direction.

## Thumbsticks

Both packs fit the controller shell first, then place the same circular cap and shaft at each stick tip. The socket lip follows the shell. Only the cap inverts on click. Single prompts reuse the cap’s grip markings.

| Controller | Modeled diameter | Profile and reference |
| --- | --- | --- |
| Xbox Series, Xbox One | 16.3 mm | [Smaller dished cap](https://news.xbox.com/en-us/2013/06/06/xbox-one-controller-feature/) with a raised rim. The generic pad uses the same profile at 16 mm. |
| Xbox 360 | 18.5 mm | Recessed cup with four raised grip marks |
| DualShock 3 | 18.8 mm | Smooth convex dome |
| DualShock 4 | 18.2 mm | [Recessed center and raised edge](https://blog.playstation.com/2013/06/14/dualshock-4-hands-on-impressions-from-e3/) |
| DualSense | 17.6 mm | Shallow center with a rounded outer lip, scaled from the Larf model |
| [Switch Pro](https://en-americas-support.nintendo.com/app/answers/detail/a_id/27538/) and [Switch 2 Pro](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68527/) | 17.7 and 17.8 mm | Switch 2 Pro has a narrower shaft and a more rounded edge |
| [Joy-Con](https://en-americas-support.nintendo.com/app/answers/detail/a_id/22634/), Switch OLED, [Switch Lite](https://www.ifixit.com/products/nintendo-switch-joy-con-joystick) | 15 mm | Low cap with four grip cuts |
| [Joy-Con 2 and Switch 2 handheld](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68499/) | 17.5 mm | Wider cap with a slim shaft and four grip cuts |
| [Steam Deck](https://www.ifixit.com/products/steam-deck-left-thumbstick) | 16 mm | Broad flat touch surface |
| [8BitDo SN30 Pro](https://support.8bitdo.com/faq/sn30-pro.html) | 17 mm | Rounded, low-profile lip |

[Published measurements, table 4](https://www.longdom.org/open-access-pdfs/the-ergonomic-development-of-video-game-controllers-2165-7556-1000209.pdf#page=7) give 18.49 mm for Xbox 360 and 18.19 mm for DualShock 4. 8BitDo specifies 17 mm. Other diameters, shaft heights and curves are estimates from manufacturer diagrams and the models credited below. The mounting base extends inside the shell. Fine rubber textures are omitted at diagram scale.

The [11 original cross sections](scripts/models/sticks.sculta) use hundredths of the cap radius. Run `node scripts/models/sticks.mjs` with Sculta 0.4.7 on PATH to validate each solid and regenerate the runtime profiles.

## Triggers and bumpers

Both mesh packs use the same motion settings. Analog triggers rotate about each model’s hinge. Digital triggers and bumpers move a short distance into the case. A close-up frames both ends of the stroke so pressing a shoulder button leaves the camera still.

The values below describe the animation. Hinge angles, switch strokes and local clearances are estimates. Input runs from 0 to 1 and does not measure millimeters, force or adaptive resistance. For example, 0.5 illustrates half of the stroke even on a digital switch.

- Bumpers travel about 0.7–0.8 mm toward the center of the controller. The [Steam Deck bumper](https://www.ifixit.com/Guide/Steam+Deck+Left+Bumper+Button+Replacement/148936) and [trigger assembly](https://www.ifixit.com/products/steam-deck-right-trigger-button-assembly) use L1/R1 and L2/R2.
- [Published trigger widths, table 5](https://www.longdom.org/open-access-pdfs/the-ergonomic-development-of-video-game-controllers-2165-7556-1000209.pdf#page=7) give 9.22 mm for Xbox 360 and 13.22 mm for DualShock 4. The Xbox 360 model spans about 9.4 mm. The lightweight DualShock 4 narrows to roughly 13.4 mm at the finger contact area. Its full skirt spans about 18 mm. The paper does not specify the exact measurement plane.
- [Nintendo’s Pro Controller](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68527/) and [Joy-Con 2](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68499/) diagrams guide the shoulder positions. The [Switch 2 digital switches](https://www.nintendolife.com/news/2025/04/heres-why-switch-2-joy-con-and-pro-controllers-dont-have-analogue-triggers) share a short linear press with their first-generation counterparts. The [SN30 Pro](https://download.8bitdo.com/Manual/Controller/SN30pro%2BSF30pro/SN30pro_Manual.pdf) has stacked switches along the top edge.

[Shoulder tests](tests/shoulders.test.mjs) check both hands, cap widths, positions, travel, press clearance and camera stability across both packs.

## Sources and limits

| Profile | Source | Modeled trigger motion |
| --- | --- | --- |
| Xbox One | Larf | Estimated 17° with the neutral position fitted to the bumper |
| Xbox 360 | Larf | 23° |
| DualSense | Larf | 21° |
| DualShock 4 | Larf | 24° |
| Switch Pro, Joy-Con pair | Larf | 1.25 mm (Pro) or 1 mm (Joy-Con) |
| Xbox Series | Wesk front plate, rear shell and trigger scan, Xbox One controls | Estimated 17° around a fitted pivot |
| DualShock 3 | Wesk shell scans, repositioned DualShock 4 controls | 22° |
| SN30 Pro | Wesk shell scans, fitted face controls and dedicated stacked shoulder switches | Estimated 0.96 mm linear stroke |
| Steam Deck | wallmasterr | 17° |
| Switch Lite, Switch OLED | Fahim Jaowad and rtql8d respectively | 1 mm |
| Switch 2 Pro | Dedicated shell and controls based on [Nintendo's dimensions](https://www.nintendo.com/ph/hardware/switch2/accessories/controller.html) and [control diagrams](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68527/) | 1.23 mm digital press |
| Switch 2, Joy-Con 2 pair | Shared Joy-Con 2 shells and control positions using [Nintendo's system and controller dimensions](https://www.nintendo.com/ph/hardware/switch2/specs/index.html) | 1 mm digital press |
| Generic | Procedural shell, no physical reference | Illustrated 15° sweep |

[Larf's 3D Controller Overlay](https://github.com/larfingshnew/3d-controller-overlay/tree/77dde7b5ceea9493af4d7ac300ba5cd0a402187d) provides individual OBJ components and animation settings under MIT. The pivot and maximum rotation in each info.txt are authoring parameters. [Wesk's scan directory](https://bitbuilt.net/wesk/3D%20Scans/) supplies the STL files under [the Unlicense](https://bitbuilt.net/forums/threads/wesks-3d-scans-license.5444/). The section extractor aligns the shells, samples forty stations per half at 32 directions each and smooths the outer envelope. The Series trigger has 18 sections of 20 points each. The scan omits the installed pivot and end stops.

Handheld sources are [Steam Deck console by wallmasterr](https://sketchfab.com/3d-models/steam-deck-console-46e0c05675a7442dbe73f261436e6819), [Nintendo Switch Lite by Fahim Jaowad](https://sketchfab.com/3d-models/nintendo-switch-lite-89cffc7fc0824ab9b0c746e085e6a567) and [Nintendo Switch (OLED model) by rtql8d](https://sketchfab.com/3d-models/nintendo-switch-oled-model-9b8721e10a4f4a689fc4f72cdcee4b01), all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The conversion separates controls, removes textures and internals, simplifies meshes and fits pivots. The two Switch handhelds use convex outer envelopes for their main case components. Keep [the notices](packages/core/MODEL-LICENSE.txt) when redistributing the mesh pack. Preserve SVG attribution metadata or credit the corresponding source separately when publishing converted images.

The [SN30 Pro dimensions](https://www.8bitdo.com/sn30-pro-g-classic-or-sn30-pro-sn/) are 144 × 63.5 × 33 mm. The [17 mm thumbstick diameter](https://support.8bitdo.com/faq/sn30-pro.html) sets the front scale. The [top-edge reference](https://dragonbox.de/de-gb/funk-controller/8bitdo-sn30-pro-bluetooth-gamepad) and [back views](https://retronorthgames.com/products/8bitdo-sn30-pro) inform the relative thickness of the housing, bumper, and rear switch. The switches span about 32 mm. L2 and R2 use a short stroke along the top edge's inward normal. The switch width and travel are visual estimates.

The Switch 2 models are generated directly from the same cross sections and trigger geometry used in their close-ups. The Joy-Con 2 width includes its magnetic connector. The illustrated pair includes a gap. The Switch 2 Pro rear grip buttons are surface markings. These profiles use published dimensions and visual references. Their local contours and travel are estimates.

Shoulder lettering uses the orthographic camera to project the baseline and the upright direction of the type onto an estimated local plane. The plane turns with the hinge on analog levers. The text anchor fits the visible portion of the cap, so the markings can shift slightly as a button moves behind the shell.

The Switch 2 Pro grip sections approximate the front and top silhouettes in [Nintendo’s diagrams](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68527/). The projected stick tips stand about 9 mm above the local face, estimated from the top view. Each procedural button skirt follows the shell at its own position. The side profile, palm curvature and transition into the shoulder sockets are estimates. Each section retains all 32 angular samples at every camera angle.

Both detailed and lightweight hardware profiles are checked against the width, height and thickness in their device definitions within 1 mm per axis. This measures the overall envelope. It cannot certify the local shape. Small seams, ports, screw positions, socket rims and some controls are illustrated. The renderer uses a projected triangle depth test for occlusion and smooths the resulting polylines. Triggers and controls clipped by other inputs use closed contours of the exposed surface. Unobstructed caps use the convex outline of their visible samples. These are diagram assets, unsuitable for manufacturing or checking clearance. Physical trigger distance, switch force and haptic stops cannot be inferred from the normalized input value.

## Model verification

Run `pnpm geometry` and `pnpm geometry --procedural` for the two contact sheets. The left-to-right comparison keeps the quarter camera fixed during a full press. The HTML pages in `artifacts/geometry/` link directly to the generated SVGs. For live rotation, choose the same profile in the editor.

These are the bounds of the assembled detailed meshes at rest, rounded to 0.1 mm. The reference column uses the [device dimensions and sources in the README](README.md#geometry-and-references). The Joy-Con measurements exclude the space between the two halves. Overall scale is calibrated from those dimensions, so agreement checks the assembly and scaling code. Separate tests check pressure behavior, visibility, and legend placement.

| Controller | Reference W × H × D, mm | Assembled W × H × D, mm |
| --- | --- | --- |
| Xbox Series | 153 × 102 × 61 | 153 × 102 × 61 |
| Xbox One | 152.9 × 101.9 × 61 | 152.9 × 101.9 × 61 |
| Xbox 360 | 154 × 105 × 61.3 | 154 × 105 × 61.3 |
| DualSense | 160 × 106 × 66 | 160 × 106 × 66 |
| DualShock 4 | 161 × 100 × 57 | 161 × 100 × 57 |
| DualShock 3 | 157 × 94 × 62 | 157 × 94 × 62 |
| Switch Pro | 152 × 106 × 60 | 152 × 106 × 60 |
| Switch 2 Pro | 148 × 105 × 60.2 | 147.5 × 104.7 × 60.0 |
| Switch 2 handheld | 272 × 116 × 30.7 | 271.5 × 115.8 × 30.5 |
| Joy-Con 2 | 41.4 × 116 × 30.7 | 41.1 × 115.8 × 30.5 |
| Joy-Con | 35.9 × 102 × 28.4 | 35.9 × 101.7 × 28.4 |
| Switch Lite | 208 × 91.1 × 28.4 | 208 × 91.1 × 28.4 |
| Switch OLED | 242 × 102 × 28.4 | 242 × 102 × 28.4 |
| Steam Deck | 298 × 117 × 49 | 298 × 117 × 49 |
| SN30 Pro Bluetooth | 144 × 63.5 × 33 | 144 × 63.5 × 33 |

## Rebuild the optional pack

The generated pack and section samples are checked in. Normal builds, Node snapshots and browser use need no Python or external models. To regenerate from the original sources, use Python 3.12 with numpy 2.5.5, scipy 1.18.1, trimesh 5.2.5, Pillow 13.0.0 and fast-simplification 0.2.0.

1. Extract the pinned upstream repository above to a directory containing LICENSE and models.
2. Extract Wesk's Xbox Series Controller.rar, PS3 Controller.rar and SN30 Pro.zip into xbox, ps3 and sn30 subdirectories of the scan directory. Put the STLs directly inside these subdirectories.
3. Download the Objaverse GLBs to a separate directory. The extractor checks their SHA-256 digests before using component indices.

| Name | File |
| --- | --- |
| controls-deck.glb | [Steam Deck](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-067/46e0c05675a7442dbe73f261436e6819.glb) |
| controls-lite.glb | [Switch Lite](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-008/89cffc7fc0824ab9b0c746e085e6a567.glb) |
| controls-oled.glb | [Switch OLED](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-052/9b8721e10a4f4a689fc4f72cdcee4b01.glb) |

Run the following from the workspace root with SCANS, GLBS and OVERLAY pointing to those directories.

```sh
python scripts/measure.py "$SCANS" > scripts/sections.json
python scripts/deck.py "$GLBS" > /tmp/handhelds.json
node scripts/import-meshes.mjs "$OVERLAY" /tmp/handhelds.json
pnpm check
```

The importer welds OBJ vertices and delta-encodes quantized positions and triangle indices. The JS decoder caches topology and panel lines per device. Every frame rotates the actuators and clips silhouette and crease lines against projected triangle depths before writing SVG paths. No per-pixel depth buffer, canvas or WebGL context is used.
