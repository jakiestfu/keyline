// Switch Pro motion study. Shared by the offline viewer and the video export.
// Pose the original parts in model space before hidden-line removal.
import '../../packages/core/dist/meshes.js'
import { model } from '../../packages/core/dist/models.js'
import { gamepad } from '../../packages/core/dist/pads.js'
import { traceModel } from '../../packages/core/dist/hidden.js'
import { camera, rad, fmt } from '../../packages/core/dist/projection.js'

const { width, height, keys } = gamepad('switch')
const source = model('switch', width, height, keys)
const ink = '#121212',
  paper = '#faf9f5'
const { sin, cos, PI } = Math
const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (x) => x * x * x * (10 + x * (6 * x - 15))
const ramp = (t, a, b) => ease(clamp((t - a) / (b - a)))
const envelope = (t, a, b, c, d) => ramp(t, a, b) - ramp(t, c, d)
const zero = [0, 0]
const centers = {}
for (const p of source.parts)
  if (p.name.endsWith('_cap')) {
    const [x, y] = p.points.at(-1)
    centers[p.id] = [x, y, -52]
  }
// Approximate ball joint inside the shell, with a circular gate. Rotation
// takes the local -Z axis toward the requested input vector.
function tilt(id, axis) {
  const [cx, cy, cz] = centers[id]
  const length = Math.hypot(...axis)
  if (!length) return (p) => p
  const dx = -axis[0] / length,
    dy = axis[1] / length
  const a = Math.min(1, length) * 18 * rad,
    c = cos(a),
    s = sin(a)
  return ([x, y, z]) => {
    const u = (x - cx) * dx + (y - cy) * dy
    const v = u * (c - 1) - (z - cz) * s
    return [x + dx * v, y + dy * v, cz + u * s + (z - cz) * c]
  }
}
const fixed = source.parts.map((p) => {
  // Suppress a partial crease above the molded socket. The complete
  // socket rim is already traced by the surface detail pass.
  if (p.name === 'top_shell') {
    const edges = []
    const inSocket = ([x, y, z]) =>
      z < -64 && Object.values(centers).some(([u, v]) => Math.hypot(u - x, v - y) < 56)
    for (let i = 0; i < p.edges.length; i += 5) {
      if (!inSocket(p.points[p.edges[i]]) || !inSocket(p.points[p.edges[i + 1]]))
        edges.push(...p.edges.slice(i, i + 5))
    }
    return { ...p, edges }
  }
  if (!centers[p.id]) return p
  // Separate shaft silhouette and cap fill, keeping the socket stationary.
  if (p.name.endsWith('_stick'))
    return { ...p, id: '', axis: p.id, edges: p.edges.map((e, i) => (i % 5 === 4 ? 0 : e)) }
  return { ...p, axis: p.id }
})
function posed(ls, rs) {
  const rotate = { ls: tilt('ls', ls), rs: tilt('rs', rs) }
  const lines = source.lines.slice()
  for (const [x, y] of Object.values(centers))
    lines.push(
      Array.from({ length: 49 }, (_, i) => [
        x + 39 * cos((PI * i) / 24),
        y + 39 * sin((PI * i) / 24),
        -86.7,
      ]),
    )
  return {
    lines,
    parts: fixed.map((part) => {
      if (!part.axis) return part
      const points = part.points.map(rotate[part.axis])
      // The original outside ring and the inner rubber have coincident seams.
      // Draw just the inner lip, using its existing vertices.
      if (part.name.endsWith('_stick')) lines.push([...points.slice(32, 48), points[32]])
      if (part.name.endsWith('_ring'))
        return { ...part, points, grip: [[...points.slice(80, 96), points[80]]] }
      return { ...part, points }
    }),
  }
}
export const clips = [
  { slug: 'rotation', label: '360° rotation', duration: 10 },
  { slug: 'triggers', label: 'Trigger squeeze', duration: 8 },
  { slug: 'sticks', label: 'Joystick movement', duration: 9 },
]
export function motion(index, t) {
  const p = t / clips[index].duration
  if (index === 0) {
    // Constant speed between eased starts and stops. Hold square at each end.
    const f = (x) => (x < 0.1 ? (x ** 3 / 0.01 - x ** 4 / 0.002) / 0.9 : (x - 0.05) / 0.9)
    const yaw = 360 * (p < 0.5 ? f(p) : 1 - f(1 - p))
    return { yaw, pitch: 12 * sin(yaw * rad) ** 2 + 8 * sin((yaw * rad) / 2) ** 2 }
  }
  if (index === 1) {
    const right = envelope(t, 0.25, 1.42, 2.82, 4.26)
    const left = envelope(t, 3.3, 4.65, 5.96, 7.08)
    const both = envelope(t, 6.72, 7.02, 7.36, 7.72)
    const rt = envelope(t, 1.16, 1.71, 2.28, 2.82) + envelope(t, 2.95, 3.12, 3.23, 3.46) + both
    const lt = envelope(t, 4.5, 5.05, 5.52, 6.12) + both
    return {
      yaw: 180 + 36 * (right - left),
      pitch: 28 + 11 * (left + right),
      zoom: 1 + 1.44 * (left + right),
      focus: [((left - right) * 178) / (left + right || 1), 32, 14],
      weight: left + right,
      lt,
      rt,
    }
  }
  const swing = envelope(t, 0.15, 1.35, 3.52, 4.9)
  const second = envelope(t, 4.05, 5.31, 7.3, 8.85)
  const circle = (a, m) => [cos(a) * m, sin(a) * m]
  const r = envelope(t, 1.44, 1.8, 3.43, 3.89)
  const twin = envelope(t, 7.17, 7.67, 8.13, 8.59)
  const ls = circle(-PI / 2 + 2 * PI * ramp(t, 1.7, 3.56), r)
  const rs = circle(PI - 2 * PI * ramp(t, 5.08, 7.04), envelope(t, 4.73, 5.12, 6.87, 7.19))
  ls[0] += twin * 0.88
  ls[1] -= twin * 0.46
  rs[0] -= twin * 0.88
  rs[1] += twin * 0.46
  return {
    yaw: 29 * swing - 31 * second,
    pitch: 20 * swing + 26 * second,
    zoom: 1 + 1.32 * swing + 1.19 * second,
    weight: swing + second,
    focus: [
      (166 * swing - 77 * second) / (swing + second || 1),
      (127 * swing + 210 * second) / (swing + second || 1),
      -91,
    ],
    ls,
    rs,
  }
}
const dot = (x, y, r, fill = ink) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${r}" fill="${fill}"/>`
const line = (x, y, u, v, w = 2, alpha = 1) =>
  `<path d="M${fmt(x)} ${y}L${fmt(u)} ${v}" stroke="${ink}" stroke-width="${w}" opacity="${alpha}"/>`
const text = (x, y, s, size = 26, weight = 500, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-weight="${weight}" font-size="${size}" text-anchor="${anchor}" fill="${ink}">${s}</text>`
function hud(i, { yaw, ls = zero, rs = zero, lt = 0, rt = 0 }) {
  let a = text(68, 78, 'Switch Pro', 34, 600) + text(1852, 76, clips[i].label, 29, 500, 'end')
  if (!i) {
    a += line(70, 995, 1850, 995, 2, 0.22) + line(70, 995, 70 + (1780 * yaw) / 360, 995, 3)
    for (let j = 0; j < 5; j++) a += line(70 + j * 445, 989, 70 + j * 445, 1001, 2, 0.55)
    a +=
      dot(70 + (1780 * yaw) / 360, 995, 9) +
      text(70, 1040, '0°', 22) +
      text(1850, 1040, '360°', 22, 500, 'end')
  } else if (i === 1) {
    for (const [x, label, value] of [
      [70, 'ZR', rt],
      [1530, 'ZL', lt],
    ]) {
      a +=
        text(x, 978, label, 30, 600) +
        line(x, 1006, x + 320, 1006, 5, 0.17) +
        line(x, 1006, x + value * 320, 1006, 5) +
        dot(x + value * 320, 1006, 8)
    }
  } else {
    for (const [x, label, [dx, dy]] of [
      [122, 'L', ls],
      [1798, 'R', rs],
    ]) {
      a +=
        `<circle cx="${x}" cy="965" r="53" stroke="${ink}" stroke-opacity=".55" stroke-width="2" fill="none"/>` +
        line(x - 40, 965, x + 40, 965, 1.5, 0.26) +
        line(x, 925, x, 1005, 1.5, 0.26) +
        dot(x + dx * 39, 965 + dy * 39, 12) +
        text(x < 960 ? 200 : 1720, 975, label, 28, 600, x < 960 ? 'start' : 'end')
    }
  }
  return a
}
export function render(i, state) {
  const {
    yaw,
    pitch,
    zoom = 1,
    weight = 0,
    focus = [0, height / 2, 0],
    ls = zero,
    rs = zero,
    lt = 0,
    rt = 0,
  } = state
  const view = camera(180 - yaw, pitch)
  const project = ([x, y, z]) => view([x, y - height / 2, z])
  const facing = view([0, 0, -1])[2],
    top = view([0, -1, 0])[2]
  const trace = traceModel(posed(ls, rs), project, view, keys, facing, top, (id) =>
    id === 'lt' ? lt : rt,
  )
  const art =
    trace.shell +
    trace.controls
      .map(({ key, shape }) => `<g data-input="${key.id}" stroke-width="1.35">${shape}</g>`)
      .join('')
  const [fx, fy] = project(focus)
  const side = i === 0 ? sin(yaw * rad) ** 2 : 0
  const mag = (1.78 - side * 0.22) * zoom
  const x = 960 - fx * mag * weight,
    y = 530 - fy * mag * weight - side * 42
  const held = { ls: Math.hypot(...ls), rs: Math.hypot(...rs), lt, rt }
  // Both ends of the inversion use only the diagram's ink and paper.
  const drawing = art
    .replace(/<g data-input="([^"]+)"/g, (match, id) =>
      held[id] > 0.04 ? match + ` fill="${ink}" color="${paper}"` : match,
    )
    .replace(/<text x="([^"]+)" y="([^"]+)" ([^>]+)>/g, (_, a, b, attrs) => {
      const [u, v] = view([-1, 0, 0]),
        [h, k] = view([0, 1, 0])
      return `<text transform="matrix(${u} ${v} ${h} ${k} ${a} ${b})" opacity="${ramp(facing, 0.38, 0.62)}" ${attrs}>`
    })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="Helvetica Neue,Arial,sans-serif">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="${paper}"/><stop offset=".072" stop-color="${paper}"/><stop offset="0.155" stop-color="${paper}" stop-opacity="0"/>
      <stop offset=".79" stop-color="${paper}" stop-opacity="0"/><stop offset=".84" stop-color="${paper}"/>
    </linearGradient>
    <radialGradient id="spot"><stop offset=".46" stop-color="${paper}" stop-opacity="0"/><stop offset="1" stop-color="${paper}"/></radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="${paper}"/>
  <g transform="translate(${x} ${y}) scale(${mag})" text-anchor="middle" fill="${paper}" stroke="${ink}" color="${ink}" stroke-linejoin="round" stroke-linecap="round">${drawing}</g>
  <g opacity="${ramp(weight, 0, 0.15)}"><rect width="1920" height="1080" fill="url(#spot)"/><rect width="1920" height="1080" fill="url(#fade)"/></g>
  ${hud(i, state)}</svg>`
}
