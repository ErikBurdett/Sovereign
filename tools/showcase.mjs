// Render the opening globe using the same camera and projection as the game.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 })
  const out = process.argv[2] || 'evidence/nations'
  mkdirSync(out, { recursive: true })
  const views = []
  await page.goto(pathToFileURL('dist/index.html').href + '?view=eu01')
  await page.click('#picker [data-act=start]')
  await page.waitForSelector('body[data-ready]')
  await page.addStyleTag({
    content: 'main > :not(canvas,#map-lights,#flow-marks){visibility:hidden!important}',
  })
  for (const nation of ['FRA', 'JPN', 'ZAF']) {
    if (nation !== 'FRA')
      await page.evaluate((nation) => {
        for (const action of ['new', 'nation:' + nation, 'start'])
          document.querySelector('[data-act="' + action + '"]').click()
      }, nation)
    await page.waitForTimeout(750)
    const center = await page.locator('#coords').textContent()
    views.push({
      nation,
      center,
      camera: 'Opening campaign',
      width: 1440,
      height: 900,
      pixelRatio: 1.5,
    })
    await page.screenshot({ path: out + '/' + nation + '.jpg', quality: 89 })
  }
  writeFileSync(out + '/views.json', JSON.stringify(views, null, 2) + '\n')
  console.log(views)
} finally {
  await browser.close()
}
