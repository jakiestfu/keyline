// A fixed frame clock keeps the choreography independent of rendering speed.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, rename, rm } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import 'keyline-ui/meshes'
import { renderSvg } from 'keyline-ui'
import { devices } from '../apps/site/src/home/devices.ts'
import { captureCards } from './social-card.mjs'

const fps = 60
const duration = 4.5
const settle = 3.4
// Start (s), offset from the OG position (px), added yaw, pitch and roll (deg).
// Opposite corners arrive first, then the two Joy-Cons and the individual keys.
const entrances = {
  dual: [-0.09, -280, -110, -68, -47, -26],
  pro: [-0.06, 290, 120, 71, 42, 29],
  'joy-left': [0.06, 40, -270, 66, -18, -28],
  'joy-right': [0.16, 100, -295, -72, -32, 23],
  w: [0.18, -100, 250, 61, -32, -30],
  a: [0.27, -140, 185, -32, 68, -24],
  s: [0.35, -70, 180, 43, 66, 22],
  d: [0.43, 0, 140, 65, -28, 21],
  escape: [0.42, -55, -160, -64, 72, -46],
  arrow: [0.53, -220, -10, 66, 50, 28],
  command: [0.6, 230, 15, -50, -49, -33],
  enter: [0.72, 15, 160, -34, 72, 19],
}
const taps = { w: 1.9, a: 2.04, s: 2.18, d: 2.32, dual: 2.55, 'joy-right': 2.74, pro: 2.93, enter: 3.12 }
const progress = (time, length) => Math.max(0, Math.min(1, time / length))

function pose(id, seconds) {
  const { bindings, options } = devices[id]
  const [start, x, y, yaw, pitch, roll] = entrances[id]
  const pad = options.device === 'gamepad'
  const t = progress(seconds - start, pad ? 1.25 : 0.88)
  // Ease past the target once, then let the model turn the last few degrees.
  const offset = (1 - t) ** 2 * (1 - 2.1 * t)
  const drift = Math.sin(Math.PI * progress(seconds - start, settle - start))
  const turn = offset + 0.09 * drift
  const tap = taps[id]
  const down = tap !== undefined && seconds >= tap && seconds < tap + 0.15
  const rotation = {
    yaw: options.rotation.yaw + yaw * turn,
    pitch: options.rotation.pitch + pitch * turn,
  }
  return {
    id,
    x: x * offset,
    y: y * offset + Math.sign(y) * 5 * drift,
    roll: roll * turn,
    scale: 1 - 0.21 * offset,
    opacity: progress(t, 0.15),
    svg:
      t === 0
        ? ''
        : renderSvg(bindings, {
            ...options,
            rotation,
            pressed: down ? [pad ? 'south' : bindings[0].code] : undefined,
          }),
  }
}

async function* frames(page) {
  const original = await page.screenshot()
  let image
  for (let i = 0; i < duration * fps; i++) {
    const time = i / fps
    if (time < settle) {
      const models = Object.keys(devices).map((id) => pose(id, time))
      const lift = (1 - progress(time, 0.86)) ** 3
      const reveal = (1 - progress(time - 0.18, 0.68)) ** 3
      await page.evaluate(
        ({ models, lift, reveal }) => {
          document.querySelector('.intro h1').style.translate = `0 ${lift * 38}px`
          document.querySelector('.intro h1 img').style.rotate = `${-90 * lift}deg`
          const line = document.querySelector('.intro p')
          line.style.translate = `0 ${reveal * 28}px`
          line.style.opacity = String(1 - reveal)
          for (const { id, x, y, roll, scale, opacity, svg } of models) {
            const el = document.querySelector(`[data-view="${id}"]`)
            el.parentElement.style.translate = `${x}px ${y}px`
            el.style.transform = `rotate(${roll}deg) scale(${scale})`
            el.style.opacity = String(opacity)
            el.innerHTML = svg
          }
        },
        { models, lift, reveal },
      )
      image = await page.screenshot()
    } else {
      // Hold the exact static card so the last frame is a clean poster.
      image = original
    }
    yield image
  }
}

await mkdir('artifacts', { recursive: true })
await captureCards(async (page, suffix) => {
  const file = `artifacts/og${suffix}.mp4`
  const temp = file + '.' + process.pid + '.mp4'
  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-c:v',
      'png',
      '-i',
      'pipe:0',
      '-vf',
      'scale=1920:-2:flags=lanczos',
      '-c:v',
      'libx264',
      '-crf',
      '15',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      temp,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  try {
    const [[code]] = await Promise.all([once(ffmpeg, 'close'), pipeline(frames(page), ffmpeg.stdin)])
    if (code !== 0) throw Error('FFmpeg failed to encode ' + file)
    await rename(temp, file)
    console.log('Recorded ' + file)
  } finally {
    if (ffmpeg.exitCode === null) ffmpeg.kill()
    await rm(temp, { force: true })
  }
})
