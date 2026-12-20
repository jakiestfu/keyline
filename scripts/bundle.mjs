import { build } from 'esbuild'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'

import { gzipSync } from 'node:zlib'
const { package: pkg } = JSON.parse(readFileSync('project.json'))
const dir = 'apps/site/public/downloads'
mkdirSync(dir, { recursive: true })
for (const lib of ['core', 'core-3d', 'react', 'detection']) {
  const file = dir + '/' + lib + '.js'
  await build({
    ...(lib === 'core-3d'
      ? {
          stdin: {
            contents:
              'import "./packages/core/dist/meshes.js";export * from "./packages/core/dist/index.js"',
            resolveDir: process.cwd(),
          },
        }
      : {
          entryPoints: [
            lib === 'detection'
              ? 'packages/core/dist/detection.js'
              : 'packages/' + lib + '/dist/index.js',
          ],
        }),
    format: 'esm',
    bundle: true,
    minify: true,
    external: ['react', pkg],
    outfile: file,
  })
  if (lib === 'react')
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('"' + pkg + '"', '"./core.js"'))
  console.log(lib, gzipSync(readFileSync(file)).length, 'bytes gzip')
}

writeFileSync(dir + '/MODEL-LICENSE.txt', readFileSync('packages/core/MODEL-LICENSE.txt'))
