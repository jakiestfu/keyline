// Pure Node. Generate a standalone artifact for every case, independent of browser fonts and state.
import '../packages/core/dist/meshes.js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { boards, pads, renderSvg } from '../packages/core/dist/index.js'
import { snapshotCases } from './snapshot-cases.mjs'
const base = new URL('../snapshots/', import.meta.url)
const baseline = new URL('../tests/snapshots.json', import.meta.url)
const project = JSON.parse(readFileSync(new URL('../project.json', import.meta.url)))
const files = {}
const html = []
const start = performance.now()
for (const device of ['keyboard', 'gamepad']) {
  const catalog = device === 'keyboard' ? boards : pads
  for (const [id, name] of Object.entries(catalog)) {
    const dir = new URL(device + '/' + id + '/', base)
    mkdirSync(dir, { recursive: true })
    html.push('<section id="' + device + '-' + id + '"><h2>' + name + '</h2><div>')
    for (const { file, title, theme, controls, colors, options } of snapshotCases(device, id)) {
      const svg = renderSvg(controls, options)
      if (!svg.startsWith('<svg ') || /NaN|undefined|Infinity/.test(svg))
        throw new Error('Invalid output ' + file)
      files[file] = createHash('sha256').update(svg).digest('hex')
      writeFileSync(new URL(file, base), svg)
      html.push(
        '<a style="background:' +
          colors.paper +
          ';color:' +
          colors.ink +
          '" href="' +
          file +
          '"><img loading="lazy" src="' +
          file +
          '" alt="' +
          name +
          ' ' +
          title +
          '">' +
          title +
          ' · ' +
          theme +
          '</a>',
      )
    }

    html.push('</div></section>')
  }
}
const json = JSON.stringify(files, null, 2) + '\n'
writeFileSync(new URL('manifest.json', base), json)
const title =
  project.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
  ' · ' +
  Object.keys(files).length +
  ' snapshots'
const nav = html
  .filter((s) => s.startsWith('<section'))
  .map((s) => s.replace('<section id="', '<a href="#').replace('<h2>', '').replace('</h2><div>', '</a>'))
  .join(' ')
writeFileSync(
  new URL('index.html', base),
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    title +
    '</title><style>body{font:14px system-ui;color:#121212;background:#faf9f5;margin:4vw}section div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:1px;background:#deddd8}a{color:inherit;display:inline-block;margin:4px}section a{margin:0;padding:24px;text-decoration:none}img{display:block;width:100%;height:250px;margin:0 auto 18px;object-fit:contain}h2{margin:40px 0 12px}</style><h1>' +
    title +
    '</h1><nav>' +
    nav +
    '</nav>' +
    html.join('') +
    '</html>',
)
console.log(
  Object.keys(files).length +
    ' SVGs in ' +
    Math.round(performance.now() - start) +
    ' ms · ' +
    fileURLToPath(new URL('index.html', base)),
)
if (process.argv.includes('--update')) writeFileSync(baseline, json)
if (process.argv.includes('--check')) {
  const expected = JSON.parse(readFileSync(baseline))
  const changes = [...new Set([...Object.keys(expected), ...Object.keys(files)])].filter(
    (key) => files[key] !== expected[key],
  )
  if (changes.length) {
    console.error('Review changed SVGs before updating snapshots', changes)
    process.exitCode = 1
  } else console.log('All SVGs match the baseline.')
}
