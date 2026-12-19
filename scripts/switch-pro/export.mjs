// From the workspace root after pnpm libs. Needs pkg-config, librsvg, cc and ffmpeg.
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'
import { clips, motion, render } from './scene.mjs'

const dir = 'artifacts/switch-pro'
mkdirSync(dir, { recursive: true })
const flags = execFileSync('pkg-config', ['--cflags', '--libs', 'librsvg-2.0'], { encoding: 'utf8' })
  .trim()
  .split(/\s+/)
execFileSync('cc', ['-O2', 'scripts/switch-pro/raster.c', '-o', dir + '/raster', ...flags])
const fps = 60
for (let i = 0; i < clips.length; i++) {
  const { slug, duration } = clips[i]
  if (process.argv.length > 2 && !process.argv.slice(2).includes(slug)) continue
  console.log(slug)
  const raster = spawn(dir + '/raster', [], { stdio: ['pipe', 'pipe', 'inherit'] })
  const encode = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-s',
      '1920x1080',
      '-pix_fmt',
      'bgra',
      '-r',
      String(fps),
      '-i',
      'pipe:0',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '13',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=Switch Pro · ' + clips[i].label,
      dir + '/' + slug + '.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = Promise.all([once(raster, 'close'), once(encode, 'close')])
  raster.stdout.pipe(encode.stdin)
  for (let j = 0; j < duration * fps; j++) {
    const svg = render(i, motion(i, j / fps))
    if (/NaN|Infinity|undefined/.test(svg)) throw Error('Invalid frame ' + j)
    const bytes = Buffer.from(svg)
    const size = Buffer.alloc(4)
    size.writeUInt32LE(bytes.length)
    raster.stdin.write(size)
    if (!raster.stdin.write(bytes)) await once(raster.stdin, 'drain')
    if (j % 120 === 119) console.log(j + 1)
  }
  raster.stdin.end()
  for (const [code] of await done) if (code !== 0) throw Error('Encoding failed: ' + slug)
}
writeFileSync(dir + '/clips.txt', clips.map((c) => 'file ' + c.slug + '.mp4').join('\n'))
execFileSync('ffmpeg', [
  '-loglevel',
  'error',
  '-y',
  '-f',
  'concat',
  '-i',
  dir + '/clips.txt',
  '-c',
  'copy',
  '-movflags',
  '+faststart',
  '-metadata',
  'title=Switch Pro · Motion study',
  dir + '/switch-pro.mp4',
])
