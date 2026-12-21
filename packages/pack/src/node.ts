import 'keyline-ui/meshes'
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { compilePack, destinations, type Engine, type PackConfig } from './index.js'
import { rasterize } from './atlas.js'

export async function nodePack(config: PackConfig) {
  const require = createRequire(import.meta.url)
  let fontPath: string
  try {
    require.resolve('playwright')
    fontPath = require.resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
  } catch (cause) {
    throw new Error(
      'The Node pack builder needs Playwright and Inter. Run npm install -D playwright @fontsource-variable/inter and npx playwright install --only-shell chromium.',
      { cause },
    )
  }
  const { chromium } = await import('playwright')
  const font = await readFile(fontPath)
  const url = 'data:font/woff2;base64,' + font.toString('base64')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    return await compilePack(config, (sheet) => page.evaluate(rasterize, { sheet, font: url }))
  } finally {
    await browser.close()
  }
}

export async function buildPack(config: PackConfig & { engine?: Engine }, out: string) {
  const { engine } = config
  if (engine !== undefined && !Object.hasOwn(destinations, engine))
    throw Error('Expected godot or unity')
  const files = await nodePack(config)
  const dir = engine ? join(out, destinations[engine]) : out
  if (engine) {
    const root = engine === 'godot' ? dir : join(out, 'Packages/com.keyline.controls')
    await cp(new URL('../native/' + engine + '/', import.meta.url), root, { recursive: true })
  }
  await mkdir(dir, { recursive: true })
  for (const [path, data] of Object.entries(files)) await writeFile(join(dir, path), data)
  return dir
}
