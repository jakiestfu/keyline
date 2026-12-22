# Contributing

## Development

Run `pnpm install` and `pnpm dev` with Node 24 and the pinned pnpm version. Astro builds `/`, `/editor/` and `/integrate/`. Next.js exports `/docs/` from [docs.md](docs.md). The homepage uses `keyline-ui` to render every device. Its layout and animation live in `apps/site/src/home`. React hydrates the editor and integration wizard. The wizard’s decision tree and recipes live in [the integration module](packages/integrate/README.md).

## Social preview

Run `pnpm og` with Playwright Chromium installed to refresh the transparent README headers (`hero.svg` and `hero-dark.svg`) and both social previews (`og.png` and `og-dark.png`) in `apps/site/public/`. They share the built homepage layout and the capture styles in `apps/site/src/home/og.css`. Commit the generated assets with any changes to that layout.

Run `pnpm og:video` with Playwright Chromium installed and FFmpeg (`libx264`) on your PATH to record light and dark MP4s in `artifacts/og.mp4` and `artifacts/og-dark.mp4`. The 5-second, 60 fps clips use the same homepage, models and framing as the static previews. Adjust the entrance paths, fade times and floating motion in `scripts/og-video.mjs`. After building the site, rerun just `node scripts/og-video.mjs` to preview timing changes. Videos stay local and are excluded from Git and the npm package.

Run `pnpm examples:video` to record `artifacts/examples.mp4` and `artifacts/examples-dark.mp4` at the same resolution and frame rate. Edit the shot order and hold times in `scripts/examples-video.mjs`. Each shot uses the site’s examples catalog. After a build, run `node scripts/examples-video.mjs` to record again.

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

### Geometry and references

Each profile has a lightweight model. Importing `keyline-ui/meshes` registers [more detailed models](MESHES.md) for the same renderer. The playground loads the pack for controllers and automatic device selection. The CLI includes it. Use the same import in server and browser entries for consistent hydration. `padSize` gives width and height in millimeters. A Joy-Con size describes one half. The generic profile has no physical counterpart.

Full, Fitted, shoulder close-ups and drag rotation project one device model through an orthographic camera. Set the component’s `strokes` policy to `off-axis` to omit redundant lines head-on or `never` for an occluder. Geometry still participates in depth testing. Keep standalone key glyphs in prompts and lists. See [modeling rules](AGENTS.md) for Sculta sources and verification. For a trigger, the renderer intersects projected triangles with the surrounding housing, follows the exposed edges and fills only the visible regions. It fits the text to the visible cap in the direction of the hinge. A radial mask controls the fade. The renderer caches up to 32 camera views, so changes in trigger pressure can reuse the stationary housing in a close-up. All geometry runs in JavaScript without a canvas or WebGL.

Run `pnpm geometry` for an offline gallery at `artifacts/geometry/detailed/index.html` of front, top, quarter, fully pressed and rear views. Each cell links to its standalone SVG. Run `pnpm geometry --procedural` to inspect the lightweight models alongside it.

The projection is mathematical. Shell curvature, seam locations and trigger travel are illustrated estimates. The drawings are unsuitable for manufacturing or physical fit checks. Dimensions and styling references include the following sources.

- Xbox [Series](https://xemstudio.com/objects/xbox-wireless-controller-2020/), [One](https://www.dimensions.com/element/xbox-one-controller) and [360](https://www.dimensions.com/element/xbox-360-controller).
- PlayStation [DualSense](https://blog.playstation.com/2020/11/09/ps5-the-ultimate-faq/), [DualShock 4](https://www.dimensions.com/element/dualshock-4-controller) and [DualShock 3](https://www.playstation.com/content/dam/global_pdc/en/corporate/support/manuals/ps3-docs/India_RU_UA_PS3%20CECH-4308C_SS_Web.pdf#page=13).
- Nintendo [Switch Pro](https://www.nintendo.com/en-gb/Hardware/Accessories/Accessories-1183144.html), [Switch 2 Pro](https://www.nintendo.com/ph/hardware/switch2/accessories/controller.html), [Joy-Con](https://www.nintendo.com/my/hardware/switch/modal/specs/joy-con.html), [Lite](https://www.nintendo.com/en-gb/Hardware/Nintendo-Switch-Family/Nintendo-Switch-Lite/Nintendo-Switch-Lite-1595961.html) and [OLED](https://www.nintendo.com/en-gb/Hardware/Nintendo-Switch-Family/Nintendo-Switch-OLED-Model/Nintendo-Switch-OLED-Model-2000984.html).
- [Steam Deck](https://www.steamdeck.com/en/tech) and [8BitDo SN30 Pro](https://www.8bitdo.com/sn30-pro-g-classic-or-sn30-pro-sn/).

## CLI builds

Run `pnpm cli:build` for the current machine or `pnpm cli:all` for all six targets on Apple Silicon. On Linux and Windows, `cli:all` builds the four Linux and Windows targets. To cross-compile just one target, run e.g. `pnpm cli:build quickjs win32 x64` or `pnpm cli:build quickjs linux arm64`.

Find the archives in `artifacts/cli/`. Each contains the executable, a sample input and license notices. Only the executable is needed to render diagrams. Its filename follows the command name in `project.json`. The all-target build also writes `SHA256SUMS` for the archives it builds.

Builds require the workspace dependencies and `tar`. The macOS build uses Xcode Command Line Tools and ad hoc signing. Linux and Windows builds use Zig as the C cross-compiler. The first QuickJS build uses `curl` to download pinned sources for QuickJS and zlib's small puff decoder, plus Zig for Linux and Windows targets. The build verifies SHA-256 checksums before extracting these into `artifacts/cli/build/`. These tools add no runtime dependencies to the npm package.

The build runs CLI tests for the host target only. To check an extracted executable on the destination machine, run `pnpm libs` and `node scripts/cli/test.mjs path/to/executable` from this workspace. Run `pnpm cli:compare` to compare the host CLI with every Node snapshot byte for byte. On Apple Silicon, `pnpm cli:quickjs` builds the optional embedded engine for local testing and `pnpm cli:compare jsc quickjs` checks both engines.

## Publishing

The Pages workflow builds the playground and all six executables on pushes to `main`. Each target runs the installer and compares SVG output with the bundled JavaScript renderer before deployment. Run `pnpm pages` on macOS to stage an equivalent site in `apps/site/dist`. Use `bash scripts/cli/test-install.sh` to test the staged installer locally.

The root `package.json` owns the version for all Keyline entry points. To release, bump that version and push to `main`. [Publish to npm](.github/workflows/publish.yml) checks the registry, runs the tests, installs the packed archive in a clean project and publishes that exact archive. It skips existing and older versions. Stable releases use `latest` and prereleases use `next`. Retry a failed release from GitHub Actions on `main`.

For the first release only, run these commands from the repository root with npm two-factor authentication enabled.

```sh
npm login
npm whoami
pnpm install --frozen-lockfile
pnpm test
pnpm release:pack
npm publish ./artifacts/keyline-ui.tgz --access public
```

In the npm package settings, add a [GitHub Actions trusted publisher](https://docs.npmjs.com/trusted-publishers/) for `jakiestfu/keyline` with workflow filename `publish.yml`. Leave the environment blank and allow direct `npm publish`. Only the publish job gets OIDC credentials. No npm token is needed in GitHub.

## Verification

- `pnpm check` builds all packages, runs Node and React SSR tests, compares SVG and description snapshots, and enforces the bundle and render time limits in `scripts/bench.mjs`.
- `pnpm snapshots` compiles the libraries and runs the Node generator. Open `snapshots/index.html` or inspect the individual SVGs and accessibility JSON under `snapshots/keyboard` and `snapshots/gamepad`. Once compiled, `node scripts/snapshots.mjs` runs without pnpm, a DOM, a browser or a network connection.
- `pnpm snapshots:check` compares SHA-256 digests against `tests/snapshots.json`. Inspect changes in the gallery, then run `pnpm snapshots:update` to accept them. This checks SVG and semantic output determinism. Font rasterization is outside this check.
- `pnpm browser:ci` starts the built site under its Pages path, runs the browser suites and stops the server. Run it after `pnpm check` with Playwright Chromium installed. CI runs both steps on pull requests into main and pushes to main.
- `pnpm browser` tests the local site on port 5173 while the dev server is running. Install Playwright Chromium first if needed. Set URL to test another local address.
- `pnpm bench` measures median Node rendering times over seven batches after warmup and prints gzipped module sizes.
- `pnpm bench:rotation` measures SVG updates per second and frame intervals in headless Chromium. Compare runs on the same machine. The reported callback times exclude layout and paint.

## Project identity

Edit `project.json` to change the display name or package identifier. Run `pnpm configure`, then `pnpm install` to relink the packages and `pnpm build` to regenerate artifacts. The CLI command and Pages URL are configured independently in the same file. Restart the local server after changing configuration. Use `pnpm libs` and `pnpm bundle` to refresh library builds and downloadable browser modules after core changes.

[Original research](PLAN.md) records the initial proposal. [The guide](docs.md) describes the implemented packages.

## Native packs

Run `pnpm test:engines` after installing Playwright Chromium to compare the downloaded rebuild tool with the Node compiler. Set `GODOT` to the Godot 4 executable and `DOTNET` to the .NET 8 SDK executable to run both native fixture suites. Godot checks viewport input in the imported project and its exported PCK. The C# suite tests the pack reader independently of the Unity editor. Set `NATIVE_ARCHIVES` to an output directory when running `pnpm browser:ci` to keep the actual wizard ZIPs for editor testing. See [pack configuration](packages/pack/README.md).
