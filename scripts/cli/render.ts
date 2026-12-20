import '../../packages/core/dist/meshes.js'
import { describeControls, renderSvg } from '../../packages/core/dist/index.js'

// Bare JS engines lack the Web API used to decode the bundled mesh data.
// This decoder only sees the generated base64 constants from the mesh pack.
globalThis.atob ??= (input: string) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let bits = 0,
    count = 0,
    result = ''
  for (const ch of input) {
    if (ch === '=') break
    bits = (bits << 6) | alphabet.indexOf(ch)
    count += 6
    if (count >= 8) {
      count -= 8
      result += String.fromCharCode((bits >> count) & 255)
    }
  }
  return result
}

export function render(input: string, mode = 0) {
  const parsed = JSON.parse(input.replace(/^\uFEFF/, ''))
  const data = Array.isArray(parsed) ? { controls: parsed } : parsed
  if (!data || !Array.isArray(data.controls))
    throw Error('Expected a binding array or an object with a controls array.')
  if (
    data.options !== undefined &&
    (!data.options || typeof data.options !== 'object' || Array.isArray(data.options))
  )
    throw Error('Expected options to be an object.')
  if (!mode) return renderSvg(data.controls, data.options)
  const description = describeControls(data.controls, data.options)
  const alt = description.alt.replace(/[\u0000-\u001f]/g, ' ') + '\n'
  const json = JSON.stringify(description, null, 2) + '\n'
  if (mode === 1) return alt
  if (mode === 2) return json
  // Neither an XML document nor JSON strings can contain literal record separators.
  return json + '\x1e' + alt + '\x1e' + renderSvg(data.controls, data.options)
}
