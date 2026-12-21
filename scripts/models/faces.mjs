import { generate } from './profiles.mjs'

generate('faces', 'face', (name, rows) => {
  if (
    rows.length < 4 ||
    rows[0][1] !== 0 ||
    rows.at(-2)[0] !== 100 ||
    rows.at(-1)[0] !== 100 ||
    rows.some(([r, d], i) => i && (r < rows[i - 1][0] || d <= rows[i - 1][1]))
  )
    throw Error('Invalid button profile: ' + name)
})
