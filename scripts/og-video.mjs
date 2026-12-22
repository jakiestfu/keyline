// A fixed frame clock keeps the choreography independent of rendering speed.
import 'keyline-ui/meshes'
import { renderSvg } from 'keyline-ui'
import { devices } from '../apps/site/src/home/devices.ts'
import { recordVideo } from './social-video.mjs'

const fps = 60
const duration = 5
// Start (s), offset from the OG position (px), yaw, pitch, roll and float phase (deg).
// Keep the WASD phases close together so the four caps drift as a cluster.
const entrances = {
  dual: [-0.14, -152, -84, -55, -39, -24, 0],
  pro: [-0.06, 156, 75, 54, 38, 23, 145],
  'joy-left': [0.12, 22, -144, 54, -18, -24, 175],
  'joy-right': [0.26, 90, -149, -52, -26, 22, 115],
  w: [0.22, -38, 120, 53, -30, -24, 20],
  a: [0.34, -116, 106, -30, 54, 20, 38],
  s: [0.45, -44, 114, 40, 58, 20, 5],
  d: [0.55, 14, 96, 58, -25, 19, -12],
  escape: [0.49, -70, -86, -56, 60, -38, 274],
  arrow: [0.68, -132, 30, 58, 42, -25, 80],
  command: [0.8, 127, 15, -44, -42, -28, 300],
  enter: [0.94, 42, 98, -32, 62, 16, 190],
}

function ease(time, length) {
  const t = Math.max(0, Math.min(1, time / length))
  return t * t * (3 - 2 * t)
}

function pose(id, seconds) {
  const { bindings, options } = devices[id]
  const [start, x, y, yaw, pitch, roll, phase] = entrances[id]
  const pad = options.device === 'gamepad'
  const age = seconds - start
  const arrival = ease(age, pad ? 1.96 : 1.58)
  const offset = (1 - arrival) ** 2
  // Bend the approach across the direction of travel, then blend into a
  // continuous elliptical drift. The final frame is still in motion.
  const bend = Math.sign(roll) * 0.75 * arrival * (1 - arrival)
  const angle = (seconds * 2 * Math.PI) / (pad ? 3.45 : 2.95) + (phase * Math.PI) / 180
  const bob = Math.sin(angle) * arrival
  const sway = Math.cos(angle) * arrival
  const rotation = {
    yaw: options.rotation.yaw + yaw * offset + 3.5 * sway,
    pitch: options.rotation.pitch + pitch * offset + 2.8 * bob,
  }
  return {
    id,
    x: x * offset - y * bend + 4 * sway,
    y: y * offset + x * bend + (pad ? 10 : 8) * bob,
    roll: roll * offset + 2.4 * sway,
    scale: 1 - 0.32 * offset,
    opacity: ease(age, pad ? 1.32 : 1.08),
    svg: age <= 0 ? '' : renderSvg(bindings, { ...options, rotation }),
  }
}

async function* frames(page) {
  for (let i = 0; i < duration * fps; i++) {
    const time = i / fps
    const models = Object.keys(devices).map((id) => pose(id, time))
    const lift = 1 - ease(time, 1.12)
    const reveal = 1 - ease(time - 0.28, 1.15)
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
    yield await page.screenshot()
  }
}

await recordVideo('og', frames, fps)
