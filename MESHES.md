# Controller geometry

The optional mesh entry point registers a compact model pack in the current instance of the core. Import it in both server and browser entries for identical output. The playground imports it on the first use of **Rotate in 3D**. Ordinary diagrams keep the original illustration pipeline, including the faded shoulder close-ups. The mesh renderer uses one complete model for every orientation, including the front. Keyboard cases and keycaps are procedural.

## Sources and limits

| Profile | Source | Motion |
| --- | --- | --- |
| Xbox One, Xbox 360 | Larf | 25° |
| DualSense | Larf | 30° |
| DualShock 4 | Larf | 33° |
| Switch Pro, Joy-Con pair | Larf | 15° |
| Xbox Series | Wesk front plate, rear shell and trigger scan, Xbox One controls | Xbox One pivot and 25° sweep fitted to the cap |
| DualShock 3 | Wesk shell scans, repositioned DualShock 4 controls | DualShock 4 reference |
| SN30 Pro | Wesk shell scans, repositioned Switch Pro controls | Switch Pro reference |
| Steam Deck | wallmasterr | Estimated 18° |
| Switch Lite, Switch OLED | Fahim Jaowad and rtql8d respectively | Estimated 8° |
| Switch 2 Pro | Dedicated shell and controls based on [Nintendo's dimensions](https://www.nintendo.com/ph/hardware/switch2/accessories/controller.html) and [control diagrams](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68527/) | Illustrated digital ZL and ZR press |
| Switch 2, Joy-Con 2 pair | Shared Joy-Con 2 shells and control positions using [Nintendo's system and controller dimensions](https://www.nintendo.com/ph/hardware/switch2/specs/index.html) | Illustrated digital ZL and ZR press |
| Generic | Xbox One with generic legends | Xbox One reference |

[Larf's 3D Controller Overlay](https://github.com/larfingshnew/3d-controller-overlay/tree/77dde7b5ceea9493af4d7ac300ba5cd0a402187d) provides individual OBJ components and animation settings under MIT. The pivot and maximum rotation in each info.txt are authoring parameters. [Wesk's scan directory](https://bitbuilt.net/wesk/3D%20Scans/) supplies the STL files under [the Unlicense](https://bitbuilt.net/forums/threads/wesks-3d-scans-license.5444/). The section extractor aligns the shells, samples forty stations per half at 32 directions each and smooths the outer envelope. The Series trigger has 18 sections of 20 points each. The scan omits the installed pivot and end stops.

Handheld sources are [Steam Deck console by wallmasterr](https://sketchfab.com/3d-models/steam-deck-console-46e0c05675a7442dbe73f261436e6819), [Nintendo Switch Lite by Fahim Jaowad](https://sketchfab.com/3d-models/nintendo-switch-lite-89cffc7fc0824ab9b0c746e085e6a567) and [Nintendo Switch (OLED model) by rtql8d](https://sketchfab.com/3d-models/nintendo-switch-oled-model-9b8721e10a4f4a689fc4f72cdcee4b01), all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The conversion separates controls, removes textures and internals, simplifies meshes and fits pivots. The two Switch handhelds use convex outer envelopes for their main case components. Keep [the notices](packages/core/MODEL-LICENSE.txt) when redistributing the mesh pack. Preserve SVG attribution metadata or credit the corresponding source separately when publishing converted images.

The Switch 2 models are generated directly from the same cross sections and trigger geometry used in their close-ups. The Joy-Con 2 width includes its magnetic connector. The illustrated pair includes a gap. The Switch 2 Pro rear grip buttons are surface markings. These profiles use published dimensions and visual references. Their local contours and travel are estimates.

Joy-Con and Joy-Con 2 sticks use a shared illustrated profile fitted to each socket, including on Switch OLED and Switch 2 handheld. The crown and stem render separately so the cap can invert on press. Shoulder lettering uses the orthographic camera to project the baseline and the upright direction of the type onto an estimated local plane. The plane turns with the hinge on analog levers. The text anchor fits the visible portion of the cap, so the markings can shift slightly as a button moves behind the shell.

The model axes are aligned and scaled to the nominal envelope in padSize. Small seams, ports, screw positions, socket rims and some controls are illustrated. The renderer uses a projected triangle depth test for occlusion and smooths the resulting polylines. Button fills use the convex outline of visible samples, which can bridge small concavities at shallow angles. These are diagram assets, unsuitable for manufacturing or checking clearance. Physical trigger distance, switch force and haptic stops cannot be inferred from the normalized input value.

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
