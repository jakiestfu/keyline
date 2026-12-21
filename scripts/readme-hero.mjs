import { readFileSync } from 'node:fs'

const inter = 'apps/site/node_modules/@fontsource-variable/inter/'

// Run on the same built page as the social preview. The browser has already
// resolved the responsive positions, model transforms, font metrics and line breaks.
export function readmeHero(page) {
  return page.evaluate(
    ({ mark, font, license }) => {
      const ns = 'http://www.w3.org/2000/svg'
      const element = (name, attrs, value) => {
        const node = document.createElementNS(ns, name)
        for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val)
        if (value) node.textContent = value
        return node
      }
      const { width, height } = document.querySelector('.scene').getBoundingClientRect()
      const hero = element('svg', {
        width,
        height,
        viewBox: `0 0 ${width} ${height}`,
        role: 'img',
        color: getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(),
        'font-family': 'Inter Variable, system-ui, sans-serif',
      })
      const title = document.querySelector('.intro h1')
      const tagline = document.querySelector('.intro p')
      hero.append(element('title', {}, title.textContent.trim() + ' — ' + tagline.textContent.trim()))
      hero.append(element('metadata', {}, license))
      hero.append(
        element(
          'style',
          {},
          `
      @font-face { font-family: "Inter Variable"; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 100 900 }
    `,
        ),
      )

      // Black paper occludes hidden edges inside the luminance mask but leaves
      // the finished illustration transparent, including the key and button faces.
      const mask = element('mask', {
        id: 'devices',
        color: 'white',
        stroke: 'white',
        fill: 'black',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
        'text-anchor': 'middle',
      })
      for (const svg of document.querySelectorAll('.sway > svg')) {
        const { a, b, c, d, e, f } = svg.getScreenCTM()
        const group = element('g', {
          transform: `matrix(${[a, b, c, d, e, f].map((n) => +n.toFixed(6)).join(' ')})`,
          'stroke-width': parseFloat(getComputedStyle(svg).strokeWidth),
        })
        const copy = svg.cloneNode(true)
        const strokes = copy.querySelectorAll('[stroke-width]')
        svg.querySelectorAll('[stroke-width]').forEach((node, i) => {
          strokes[i].setAttribute('stroke-width', parseFloat(getComputedStyle(node).strokeWidth))
        })
        group.append(...copy.children)
        mask.append(group)
      }
      hero.append(mask, element('rect', { width, height, fill: 'currentColor', mask: 'url(#devices)' }))
      const logo = new DOMParser().parseFromString(mark, 'image/svg+xml').documentElement
      const box = title.querySelector('img').getBoundingClientRect()
      for (const attr of ['x', 'y', 'width', 'height']) logo.setAttribute(attr, box[attr])
      hero.append(logo)

      const ctx = document.createElement('canvas').getContext('2d')
      for (const block of [title, tagline]) {
        const style = getComputedStyle(block)
        ctx.font = style.font
        const descent = ctx.measureText('Mg').fontBoundingBoxDescent
        const node = [...block.childNodes].find(
          (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
        )
        const range = document.createRange()
        const lines = new Map()
        for (const word of node.textContent.matchAll(/\S+/g)) {
          range.setStart(node, word.index)
          range.setEnd(node, word.index + word[0].length)
          const { x, bottom } = range.getBoundingClientRect()
          if (!lines.has(bottom)) lines.set(bottom, { x, words: [] })
          lines.get(bottom).words.push(word[0])
        }
        for (const [bottom, { x, words }] of lines) {
          hero.append(
            element(
              'text',
              {
                x,
                y: bottom - descent,
                fill: 'currentColor',
                'font-size': style.fontSize,
                'font-weight': style.fontWeight,
                style: `font-variation-settings:'wght' ${style.fontWeight}`,
                'letter-spacing': style.letterSpacing,
              },
              words.join(' '),
            ),
          )
        }
      }
      return new XMLSerializer().serializeToString(hero) + '\n'
    },
    {
      mark: readFileSync('apps/site/public/mark.svg', 'utf8'),
      font: readFileSync(inter + 'files/inter-latin-wght-normal.woff2', 'base64'),
      license: readFileSync(inter + 'LICENSE', 'utf8'),
    },
  )
}
