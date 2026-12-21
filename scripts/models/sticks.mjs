import { generate } from './profiles.mjs'

generate('sticks', 'stick', (name, rows) => {
  if (
    rows.length !== 12 ||
    rows[7][0] !== rows[8][0] ||
    rows[8][1] <= rows[7][1] ||
    Math.max(...rows.slice(0, 8).map(([r]) => r)) !== 100 ||
    Math.min(...rows.map(([, z]) => z)) !== 0
  )
    throw Error('Invalid section: ' + name)
})
