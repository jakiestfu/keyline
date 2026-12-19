import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 870 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(4000)
  for (const url of [
    pathToFileURL('artifacts/switch-pro/switch-pro.html').href,
    'http://localhost:5173/downloads/switch-pro.html',
  ]) {
    await page.goto(url)
    const title = page.getByRole('button', { name: 'Pause' })
    await title.click()
    const art = () => page.locator('main svg').innerHTML()
    const initial = await art()
    await page.mouse.move(540, 380)
    await page.mouse.down()
    await page.mouse.move(785, 355, { steps: 6 })
    await page.mouse.up()
    assert.notEqual(initial, await art())
    await page.getByRole('button', { name: 'Trigger squeeze' }).click()
    await page.keyboard.down('x')
    assert.equal(await page.locator('[data-input=rt]').getAttribute('fill'), '#121212')
    await page.keyboard.up('x')
    assert.equal(await page.locator('[data-input=rt]').getAttribute('fill'), null)
    await page.getByRole('button', { name: 'Joystick movement' }).click()
    await page.keyboard.down('w')
    const stick = () => page.locator('[data-input=ls] path').first().getAttribute('d')
    const up = await stick()
    await page.keyboard.up('w')
    assert.notEqual(up, await stick())
    await page.locator('input').fill('2.32')
    await page.mouse.move(1, 1)
    await page.locator('input').blur()
    await page.screenshot({ path: 'artifacts/switch-pro/interactive.png' })
    assert.deepEqual(errors, [])
    console.log('Passed drag, trigger, stick and scrub checks in ' + url)
  }
} finally {
  await browser.close()
}
