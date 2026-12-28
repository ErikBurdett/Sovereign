import assert from 'node:assert/strict'
import { fresh } from '../src/engine.js'

const auto = 'sovereign-modern-01auto'
const picker = 'dialog[open] #picker'
const start = '#picker [data-act=start]'
const ready = 'body[data-ready]'
const seed = '#campaign-seed'

export async function checkFirstVisit(page, screen) {
  const p = await page(1440, 900, { setup: true })
  const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), auto)
  const noCampaign = async () => {
    assert.equal(await saved(), null)
    assert.equal(await p.locator(ready).count(), 0)
    assert.ok(await p.isVisible(picker))
    assert.equal(await p.locator('dialog[open] [data-act=dismiss]').count(), 0)
    const dbs = await p.evaluate(() => indexedDB.databases())
    assert.ok(!dbs.some((db) => db.name === 'sovereign-campaign-log'))
  }
  try {
    await noCampaign()
    assert.equal(await p.locator('.choice').count(), 177)
    assert.equal(await p.inputValue('#difficulty'), 'Standard')
    assert.equal(await p.inputValue(seed), '2027')
    await screen(p, 'welcome', true)
    await p.keyboard.press('Escape')
    await p.keyboard.press('h')
    await noCampaign()
    await p.locator('.choice[aria-pressed=true]').press('ArrowDown')
    assert.match(await p.innerText(start), /Gabon/)
    await p.fill('#country-search', 'Brussels')
    await p.selectOption('#difficulty', 'Veteran')
    await p.reload()
    await p.waitForSelector(picker)
    await noCampaign()
    for (const value of ['-1', '1.5', '4294967296', '']) {
      await p.fill(seed, value)
      assert.ok(await p.isDisabled(start))
    }
    await p.click('[data-act=rollSeed]')
    assert.ok(await p.isEnabled(start))
    await p.fill(seed, '0')
    await p.fill('#country-search', 'no matching country')
    assert.ok(await p.isDisabled(start))
    await p.fill('#country-search', 'Brussels')
    await p.selectOption('#difficulty', 'Veteran')
    await p.fill(seed, '4301')
    assert.match(await p.innerText(start), /Belgium/)
    await noCampaign()
    await p.click(start)
    await p.waitForSelector(ready)
    const game = await saved()
    assert.equal(game.player, 'BEL')
    assert.equal(game.level, 'Veteran')
    assert.equal(game.startSeed, 4301)
    assert.deepEqual(game.map, fresh('BEL', 'Veteran', 4301,60,true).map)
    await p.click('[data-act=settings]')
    assert.match(await p.innerText('dialog[open]'), /Seed 4301/)
    await p.click('[data-act=save]')
    await p.click('.end')
    await p.reload()
    await p.waitForSelector(ready)
    assert.equal((await saved()).turn, 2)
    assert.equal((await saved()).archiveId, game.archiveId)
    assert.ok(await p.isHidden(picker))
    const campaigns = await p.evaluate(async () => {
      const open = indexedDB.open('sovereign-campaign-log')
      return new Promise((resolve, reject) => {
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const query = db.transaction('campaigns').objectStore('campaigns').getAll()
          query.onsuccess = () => resolve(query.result.map((entry) => entry.player))
          query.onerror = () => reject(query.error)
          db.close()
        }
      })
    })
    assert.deepEqual(campaigns, ['BEL'])
    await screen(p, 'resume', true)
    await p.evaluate((key) => localStorage.setItem(key, '{bad'), auto)
    await p.reload()
    await p.waitForSelector(picker)
    assert.match(await p.innerText(picker), /could not be opened/)
    assert.equal(await p.evaluate((key) => localStorage.getItem(key), auto), '{bad')
    await p.click('[data-act=resumeManual]')
    await p.waitForSelector(ready)
    assert.equal((await saved()).turn, 1)
    assert.equal((await saved()).archiveId, game.archiveId)
    await p.reload()
    await p.waitForSelector(ready)
    assert.equal((await saved()).player, 'BEL')
  } finally {
    await p.close()
  }

  const phone = await page(320, 640, { setup: true })
  try {
    for (const [width, height] of [
      [320, 640],
      [390, 844],
    ]) {
      await phone.setViewportSize({ width, height })
      await phone.reload()
      await phone.waitForSelector(picker)
      const fit = await phone
        .locator('dialog[open] .scroll')
        .evaluate(
          (node) => node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight + 1,
        )
      assert.ok(fit, 'Opening controls should fit at ' + width)
    }
    await phone.check('#minors')
    await phone.fill('#country-search', 'Suva')
    await phone.selectOption('#difficulty', 'Relaxed')
    await phone.fill(seed, '42')
    await screen(phone, 'suva', true)
    await phone.click(start)
    await phone.waitForSelector(ready)
    const state = await phone.evaluate((key) => JSON.parse(localStorage.getItem(key)), auto)
    assert.equal(state.player, 'FJI')
    assert.equal(state.level, 'Relaxed')
    assert.equal(state.startSeed, 42)
    await phone.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('Blocked')
        },
      })
      Object.defineProperty(window, 'indexedDB', {
        get() {
          throw new Error('Blocked')
        },
      })
    })
    await phone.reload()
    await phone.waitForSelector(picker)
    assert.match(await phone.innerText(picker), /Storage unavailable/)
    await phone.click(start)
    await phone.waitForSelector(ready)
    await phone.click('.end')
    assert.match(await phone.innerText('.date'), /February/)
  } finally {
    await phone.close()
  }
  console.log(
    'First visit, seed, keyboard controls, single archive, reload, checkpoint recovery, phone and blocked storage passed.',
  )
}
