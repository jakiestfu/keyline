# Keyline

Render keyboard and gamepad bindings as accessible SVGs in Node, the browser or React.

[Editor](https://jakiestfu.github.io/keyline/editor/) · [Add to game](https://jakiestfu.github.io/keyline/integrate/) · [Documentation](https://jakiestfu.github.io/keyline/docs/) · [CLI](docs.md#command-line)

```sh
curl -fsSLO https://jakiestfu.github.io/keyline/downloads/core.js
```

```js
import { renderSvg } from './core.js'

const svg = renderSvg([{ key: 'e', label: 'Equip' }])
```

For live input, use [mount](docs.md#browser) or the [React viewer](docs.md#react).

## Development

Use Node 24 and the pinned pnpm version. Run `pnpm install`, then `pnpm dev`.

[Contributing](CONTRIBUTING.md) · [Model credits](MESHES.md)
