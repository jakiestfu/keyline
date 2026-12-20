// Bundled with each wizard ZIP. Rebuild the textures without replacing custom adapter code.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { nodePack } from './node.js'
import { destinations, type Engine } from './index.js'
declare const ENGINE: Engine

const config = JSON.parse(await readFile(new URL('../pack.json', import.meta.url), 'utf8'))
const out = new URL('../' + destinations[ENGINE], import.meta.url)
const files = await nodePack(config)
await mkdir(out, { recursive: true })
for (const [path, bytes] of Object.entries(files)) await writeFile(new URL(path, out), bytes)
