<div align="center">

<a href="https://jakiestfu.github.io/keyline/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/site/public/hero-dark.svg">
    <img src="apps/site/public/hero.svg" alt="Keyline — Pixel-perfect keyboard and gamepad diagrams for any game." width="1200">
  </picture>
</a>
<br><br>

[![npm version](https://img.shields.io/npm/v/keyline-ui?logo=npm)](https://www.npmjs.com/package/keyline-ui)
[![TypeScript definitions](https://img.shields.io/badge/types-included-3178C6?logo=typescript&logoColor=white)](docs.md#bindings)
[![CI](https://img.shields.io/github/actions/workflow/status/jakiestfu/keyline/pages.yml?branch=main&label=CI)](https://github.com/jakiestfu/keyline/actions/workflows/pages.yml)
[![MIT license](https://img.shields.io/github/license/jakiestfu/keyline)](LICENSE)

---

[Editor](https://jakiestfu.github.io/keyline/editor/) · [Add to game](https://jakiestfu.github.io/keyline/integrate/) · [Examples](https://jakiestfu.github.io/keyline/examples/) · [Documentation](https://jakiestfu.github.io/keyline/docs/) · [Feature matrix](docs.md#feature-matrix) · [CLI](docs.md#command-line)

---

</div>

## Quick start

Define your controls once and render them as SVG diagrams, inline prompts, or grouped lists.

```sh
npm install keyline-ui
```

```js
import { renderSvg } from 'keyline-ui'

const svg = renderSvg([{ key: 'e', label: 'Equip' }])
```

For live input, use [mount](docs.md#browser) or the [React viewer](docs.md#react).

```jsx
import { Viewer } from 'keyline-ui/react'

<Viewer controls={[{ key: 'e', label: 'Equip' }]} interactive />
```

The core has no runtime dependencies. Import `keyline-ui/meshes` for detailed controllers or `keyline-ui/detection` for device identification alone.

For [Godot and Unity](docs.md#godot-and-unity), build a [native texture pack](packages/pack/README.md).

## Development

Use Node 24 and the pinned pnpm version. Run `pnpm install`, then `pnpm dev`.

[Contributing](CONTRIBUTING.md) · [Model credits](MESHES.md)

## License

The code is available under the [MIT license](LICENSE). See [model credits and licenses](packages/core/MODEL-LICENSE.txt) for third-party geometry.
