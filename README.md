[![Keyline surrounded by controllers and floating keycaps](apps/site/public/og.png)](https://jakiestfu.github.io/keyline/)

# Keyline

Pixel-perfect keyboard and gamepad diagrams for any game.

[Editor](https://jakiestfu.github.io/keyline/editor/) · [Add to game](https://jakiestfu.github.io/keyline/integrate/) · [Examples](https://jakiestfu.github.io/keyline/examples/) · [Documentation](https://jakiestfu.github.io/keyline/docs/) · [Feature matrix](docs.md#feature-matrix) · [CLI](docs.md#command-line)

```sh
npm install @keyline/core
```

```js
import { renderSvg } from '@keyline/core'

const svg = renderSvg([{ key: 'e', label: 'Equip' }])
```

For live input, use [mount](docs.md#browser) or the [React viewer](docs.md#react).

For [Godot and Unity](docs.md#godot-and-unity), build a [native texture pack](packages/pack/README.md).

## Development

Use Node 24 and the pinned pnpm version. Run `pnpm install`, then `pnpm dev`.

[Contributing](CONTRIBUTING.md) · [Model credits](MESHES.md)

## License

The code is available under the [MIT license](LICENSE). See [model credits and licenses](packages/core/MODEL-LICENSE.txt) for third-party geometry.
