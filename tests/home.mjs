// Check the static build against the public renderer, including its real mesh pack.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { sep } from 'node:path'
import project from '../project.json' with { type: 'json' }
import { homeFeatures, featureLink } from '../apps/site/src/home/features.ts'
import { derive, initial } from '../apps/site/src/playground.ts'
import { devices } from '../apps/site/src/home/devices.ts'
import '../packages/core/dist/meshes.js'
import { renderSvg } from '../packages/core/dist/index.js'

const site = 'apps/site/dist'
assert.deepEqual(
  readdirSync(site, { recursive: true })
    .filter((path) => path.endsWith('.html'))
    .sort(),
  [
    'docs' + sep + 'index.html',
    'editor' + sep + 'index.html',
    'examples' + sep + 'index.html',
    'index.html',
    'integrate' + sep + 'index.html',
  ],
)
const light = readFileSync(site + '/og.png')
const dark = readFileSync(site + '/og-dark.png')
for (const png of [light, dark]) {
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
}
assert(!light.equals(dark), 'The social previews need distinct palettes')
const readme = readFileSync('README.md', 'utf8')
const hero = readFileSync(site + '/hero.svg', 'utf8')
const darkHero = readFileSync(site + '/hero-dark.svg', 'utf8')
assert.match(
  readme,
  /media="\(prefers-color-scheme: dark\)" srcset="apps\/site\/public\/hero-dark\.svg"/,
)
assert.match(readme, /<img src="apps\/site\/public\/hero\.svg"/)
assert.match(hero, /viewBox="0 0 1200 630"/)
assert.match(hero, /<g stroke="currentColor" fill="none"/)
assert.doesNotMatch(hero, /<(?:mask|filter|image|foreignObject)\b|data:image\//)
assert.equal(
  hero.match(/<g transform="matrix\([^"]+" stroke-width=/g)?.length,
  Object.keys(devices).length,
)
assert(
  hero.includes('color="#121212"') && hero.replace('color="#121212"', 'color="#faf9f5"') === darkHero,
  'The two transparent headers should share all geometry and text',
)
for (const path of ['', 'docs/', 'editor/', 'examples/', 'integrate/']) {
  const head = readFileSync(site + '/' + path + 'index.html', 'utf8').split('</head>')[0]
  assert(head.includes(`property="og:url" content="${project.homepage}${path}"`))
  assert(head.includes(`property="og:image" content="${project.homepage}og.png"`))
  assert(head.includes('property="og:image:width" content="1200"'))
  assert(head.includes('property="og:image:height" content="630"'))
  assert.match(head, /property="og:image:alt" content="[^"]+"/)
  assert(head.includes('name="twitter:card" content="summary_large_image"'))
  assert(head.includes(`name="twitter:image" content="${project.homepage}og.png"`))
}
let home = readFileSync(site + '/index.html', 'utf8')
for (const [name, { bindings, options }] of Object.entries(devices)) {
  assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  const svg = renderSvg(bindings, options)
  assert.match(svg, /data-yaw=/)
  assert.doesNotMatch(svg, /data-pressed=/)
  if (options.device === 'keyboard') {
    assert.equal(svg.match(/data-kind="cap"/g)?.length, 1)
  }
  if (name === 'pro') {
    assert.equal(options.controller, 'switch-2')
    assert.doesNotMatch(svg, /data-input="[lr]t"/)
  }
  assert(home.includes(svg), name + ' must use the exact Keyline render')
  home = home.replace(svg, '')
}
for (const feature of homeFeatures(initial)) {
  const { config, actions, id } = feature
  const section = home.split('data-feature="' + id + '"')[1].split('</section>')[0]
  assert(section.includes('href="' + featureLink(feature).replaceAll('&', '&amp;') + '"'), id)
  assert(section.includes(feature.link.label), id)
  for (const action of actions ?? [config.action]) {
    const options = derive({ ...config, action }).options
    const svg = renderSvg(config.bindings, options)
    assert.match(svg, /role="img" aria-label="[^"]+"/)
    assert(home.includes(svg), id + ' must use the exact Keyline render')
    home = home.replace(svg, '')
  }
}
const footer = home.match(/<footer[^>]*>([\s\S]+?)<\/footer>/)?.[1]
assert(footer?.includes('href="' + project.repository + '"'))
assert(footer.includes(project.repository + '/blob/main/CONTRIBUTING.md'))
assert(footer.includes(project.repository + '/blob/main/LICENSE'))
assert(footer.includes('./docs/#quick-start') && footer.includes('./docs/#feature-matrix'))
assert.deepEqual(
  [...home.matchAll(/data-feature="([^"]+)"/g)].map((m) => m[1]),
  ['angles', 'prompts', 'layouts', 'views'],
)
assert.match(home, /viewport-fit=cover/)
// Only the theme control uses icons. All diagrams have already been matched.
home = home.replace(/<button class="theme-toggle"[^>]*>[\s\S]*?<\/button>/, '')
const marks = home.match(/<img\b[^>]*>/g) ?? []
assert.equal(marks.length, 2)
const [mark, footerMark] = marks
assert.equal(footerMark, mark)
assert(footer.includes(footerMark))
assert(mark?.includes(`src="${new URL('mark.svg', project.homepage).pathname}"`))
assert(mark.includes('alt=""'))
assert.doesNotMatch(home.replaceAll(mark, ''), /<(?:img|svg|canvas|picture)\b/)
assert.match(readFileSync(site + '/editor/index.html', 'utf8'), /class="drawing"><svg/)
const docs = readFileSync(site + '/docs/index.html', 'utf8')
for (const [, title] of readFileSync('docs.md', 'utf8').matchAll(/^## (.+)$/gm)) {
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  assert(docs.includes(`href="#${id}"`) && docs.includes(`id="${id}"`), title)
}
assert.match(docs, /<h1[^>]*>Documentation<\/h1>/)
assert.match(home, /href="\.\/docs\/"/)
assert.match(home, /href="\.\/integrate\/"/)
assert.match(readFileSync(site + '/integrate/index.html', 'utf8'), /When do you need the graphics/)
console.log(
  'Five static pages with social previews. All hero and feature diagrams match Keyline output.',
)
