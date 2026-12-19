import { render, motion } from './scene.mjs'
import { writeFileSync } from 'node:fs'
const times = [
  [0, 1.6, 2.7, 4.7],
  [0, 1.5, 2.9, 4.93],
  [0, 1.7, 2.42, 5.8],
]
let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="810">'
for (const [i, row] of times.entries())
  for (const [j, t] of row.entries()) {
    const tag = 'A' + i + 'x' + j
    svg += render(i, motion(i, t))
      .replace('width="1920" height="1080"', `x="${480 * j}" y="${270 * i}" width="480" height="270"`)
      .replaceAll('fade', tag + 'fade')
      .replaceAll('spot', tag + 'spot')
  }
writeFileSync('/tmp/pro-review.svg', svg + '</svg>')
