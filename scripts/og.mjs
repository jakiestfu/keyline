import { writeFileSync } from 'node:fs'
import { readmeHero } from './readme-hero.mjs'
import { captureCards } from './social-card.mjs'

await captureCards(async (page, suffix) => {
  const png = await page.screenshot({ animations: 'disabled', scale: 'css' })
  const svg = await readmeHero(page)
  for (const dir of ['apps/site/public', 'apps/site/dist']) {
    writeFileSync(`${dir}/og${suffix}.png`, png)
    writeFileSync(`${dir}/hero${suffix}.svg`, svg)
  }
  console.log('Rendered og' + suffix + '.png and transparent README header')
})
