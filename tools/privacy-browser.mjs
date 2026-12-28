import assert from 'node:assert/strict'
import fs from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'

const base = 'https://sovereign.test/Sovereign/'
const choice = 'sovereign-site-analytics'
const start = '#picker [data-act=start]'
const game = base + 'play.html'
const settings = (p) => p.locator('[data-act=settings]:visible').first().click()
const fit = async (p) =>
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
async function policies(p) {
  for (const [file, title] of [
    ['privacy.html', 'Privacy policy'],
    ['terms.html', 'Terms of use'],
  ]) {
    const link = p.locator('a[href="' + file + '"]:visible').first()
    assert.match(await link.getAttribute('rel'), /noopener/)
    const [doc] = await Promise.all([p.waitForEvent('popup'), link.click()])
    try {
      await doc.waitForSelector('h1')
      assert.equal(await doc.innerText('h1'), title)
      assert.equal(await doc.locator('script').count(), 0)
      assert.ok(
        await doc.evaluate(() => getComputedStyle(document.body).fontFamily.includes('system-ui')),
      )
      await fit(doc)
    } finally {
      await doc.close()
    }
  }
}

export async function checkPrivacy(browser, page, screen) {
  const offline = await page(390, 844, { setup: true })
  try {
    await policies(offline)
    await offline.click(start)
    await offline.waitForSelector('body[data-ready]')
    await settings(offline)
    await policies(offline)
    await screen(offline, 'menu', true)
  } finally {
    await offline.close()
  }

  const dir = fs.mkdtempSync(join(tmpdir(), 'sovereign-privacy-'))
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: 'America/Chicago',
  })
  const errors = [],
    tags = []
  context.on('page', (p) => p.on('pageerror', (err) => errors.push(err.message)))
  try {
    // Build separately with example IDs. Never load the remote script.
    for (const path of [
      'dist',
      'package.json',
      'src/privacy.html',
      'src/terms.html',
      'src/metrics.js',
      'evidence/nations/FRA.jpg',
    ])
      fs.cpSync(path, join(dir, path), { recursive: true })
    execFileSync(process.execPath, [resolve('tools/pages.mjs'), 'G-XXXXXXXXXX', 'GTM-XXXXXXXX'], {
      cwd: dir,
    })
    await context.route('**/*', (route) => {
      const url = route.request().url()
      if (url.startsWith(base)) {
        const file = new URL(url).pathname.slice('/Sovereign/'.length) || 'index.html'
        if (!/^(media\/[a-z0-9]+\.jpg|[a-z-]+\.html)$/.test(file)) return route.abort()
        return route.fulfill({ path: join(dir, 'site', file) })
      }
      if (url.startsWith('https://www.googletagmanager.com/gtm.js?')) {
        tags.push(url)
        return route.fulfill({ contentType: 'application/javascript', body: '/* test stub */' })
      }
      errors.push('Unexpected request outside site')
      return route.abort()
    })
    const p = await context.newPage()
    p.setDefaultTimeout(15000)
    await p.goto(base)
    await p.waitForSelector('#analytics-choice')
    await fit(p)
    assert.equal(tags.length, 0)
    for (const name of ['privacy', 'terms'])
      assert.ok(await p.isVisible('footer a[href="' + name + '.html"]'))
    await p.click('[data-value=deny]')
    await p.reload()
    assert.equal(tags.length, 0)
    assert.ok(await p.isHidden('#analytics-choice'))
    await p.click('footer a[href="privacy.html"]')
    await p.waitForSelector('h1')
    await fit(p)
    await screen(p, 'privacy', true)
    await p.click('a[href="./#analytics"]')
    await p.click('[data-value=allow]')
    await p.waitForFunction(() => window.dataLayer?.length > 0)
    await p.waitForLoadState('networkidle')
    assert.equal(tags.length, 1)
    await p.evaluate(() => {
      document.cookie = 'sovereign_ga=example; Path=/Sovereign/'
      document.cookie = 'other_project=unchanged; Path=/'
    })
    await p.click('#privacy')
    await p.click('[data-value=deny]')
    assert.ok(
      await p.evaluate(
        () =>
          document.cookie.includes('other_project=unchanged') &&
          !document.cookie.includes('sovereign_ga='),
      ),
    )
    assert.equal(await p.locator('#metrics-off').count(), 1)
    await p.evaluate(
      (key) => localStorage.setItem(key, JSON.stringify({ value: 'allow', until: 1 })),
      choice,
    )
    await p.reload()
    await p.waitForSelector('#analytics-choice')
    assert.equal(tags.length, 1)
    await p.click('[data-value=deny]')
    await p.goto(base + 'terms.html')
    await p.setViewportSize({ width: 1440, height: 900 })
    await fit(p)
    await screen(p, 'terms', true)
    await p.goto(game)
    await p.waitForSelector(start)
    await p.click(start)
    await p.waitForSelector('body[data-ready]')
    await p.evaluate(() => localStorage.setItem('other-project-test', 'keep'))
    await settings(p)
    await p.click('[data-act=save]')
    await settings(p)
    await p.click('[data-act=manageData]')
    const erase = '[data-act=eraseData]'
    assert.ok(await p.isDisabled(erase))
    await p.fill('#erase-confirm', 'NO')
    assert.ok(await p.isDisabled(erase))
    await screen(p, 'controls', true)
    await p.click('dialog [data-act=settings]')
    assert.ok(await p.evaluate(() => localStorage.getItem('sovereign-modern-01auto')))
    await p.click('[data-act=manageData]')
    await p.fill('#erase-confirm', 'DELETE')
    await p.click(erase)
    await p.waitForSelector(start)
    assert.deepEqual(
      await p.evaluate(
        async (key) => [
          localStorage.getItem('sovereign-modern-01auto'),
          localStorage.getItem('sovereign-modern-01manual'),
          (await indexedDB.databases()).some((db) => db.name === 'sovereign-campaign-log'),
          localStorage.getItem('other-project-test'),
          JSON.parse(localStorage.getItem(key)).value,
        ],
        choice,
      ),
      [null, null, false, 'keep', 'deny'],
    )
    assert.equal(tags.length, 1)
    const frame = await context.newPage()
    await frame.setContent('<iframe src="' + game + '"></iframe>')
    const embedded = frame.frames().find((f) => f.url() === game)
    assert.ok(embedded)
    assert.ok(
      await embedded.evaluate(
        () => document.documentElement.hidden && !document.querySelector('#picker'),
      ),
    )
    await frame.close()
    await p.evaluate(
      (key) => localStorage.setItem(key, JSON.stringify({ value: 'allow', until: Date.now() + 60000 })),
      choice,
    )
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }),
    )
    await p.goto(base)
    await p.click('#privacy')
    assert.match(await p.innerText('#analytics-choice'), /privacy signal/)
    assert.ok(await p.isHidden('[data-value=allow]'))
    assert.equal(tags.length, 1)
    assert.deepEqual(errors, [])
    console.log(
      'Privacy and terms, top-level play, opt-in, withdrawal, expiry, GPC and scoped campaign removal passed.',
    )
  } finally {
    await context.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
