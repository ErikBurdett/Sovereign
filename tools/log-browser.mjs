import assert from 'node:assert/strict'
import fs from 'node:fs'

export async function checkLog(page, screen) {
  const p = await page(1440, 900)
  p.on('pageerror', (e) => console.log(String(e).slice(0, 260)))
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
  const click = (key) =>
    p
      .locator('[data-act="' + key + '"]:visible')
      .first()
      .click()
  const event = (key) =>
    p
      .locator('[data-log="' + key + '"]:visible')
      .first()
      .click()
  const command = async (text) => {
    await p.fill('#console-input', text)
    await p.press('#console-input', 'Enter')
  }
  const capture = async (key) => {
    await p.waitForSelector('#notification.show', { state: 'detached', timeout: 5600 })
    await screen(p, key, true)
  }
  const download = async () => {
    const [file] = await Promise.all([p.waitForEvent('download'), event('export')])
    return JSON.parse(fs.readFileSync(await file.path(), 'utf8'))
  }
  await p.keyboard.press('l')
  assert.ok(await p.evaluate(() => document.activeElement.id === 'console-input'))
  await event('help')
  assert.match(await p.innerText('#log-rows'), /admin give credits/)
  await p.locator('.log-example').filter({ hasText: '/status' }).click()
  assert.equal(await p.inputValue('#console-input'), '/status')
  await p.locator('#console-form button').click()
  assert.match(await p.innerText('#log-rows'), /120 credits/)
  await command('/objective develop')
  await p.locator('dialog .strong').click()
  await command('attack FRA BEL 8')
  await command('build BEL factory')
  assert.equal((await state()).map.BEL.queue[0].key, 'factory')
  await command('/inspect BEL')
  assert.match(await p.innerText('#log-rows'), /Building Industrial park/)
  await capture('log')
  await command('save')
  const manual = await state()
  await click('close')
  await click('panel:Standings')
  assert.match(await p.innerText('.regional'), /Restore stability/)
  await capture('objective')
  await click('close')
  await click('panel:Reports')
  await command('end')
  await command('end')
  assert.equal((await state()).objective.earned, 2)
  await p.fill('#log-search', 'Belgium')
  assert.equal(await p.locator('.secret').count(), 0)
  assert.match(await p.innerText('#log-rows'), /Industrial park completed/)
  await capture('search')
  await p.selectOption('#log-turn', '1')
  await p.selectOption('#log-group', 'order')
  assert.ok((await p.locator('.log-row').count()) >= 2)
  await event('clear')
  await command('admin give credits 100')
  assert.match(await p.innerText('.log-row.failed'), /locked/)
  const safe = await state()
  await command('/admin on')
  await click('dismiss')
  assert.deepEqual(await state(), safe)
  await event('role')
  await event('enable')
  assert.equal((await state()).sandbox, true)
  await command('/admin give credits 100')
  assert.equal((await state()).factions.FRA.credits, safe.factions.FRA.credits + 100)
  await command('admin units BEL 15')
  assert.equal((await state()).map.BEL.units, 15)
  await p.press('#console-input', 'ArrowUp')
  assert.equal(await p.inputValue('#console-input'), 'admin units BEL 15')
  await p.fill('#console-input', '')
  await p.selectOption('#log-group', 'admin')
  await capture('admin')
  const full = await download()
  assert.ok(full.privateEvents)
  assert.ok(full.events.some((r) => r.hidden && r.actor !== 'FRA'))
  await command('/admin off')
  const pub = await download()
  assert.ok(!pub.events.some((r) => r.hidden))
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.keyboard.press('l')
  await command('admin orders 5')
  assert.match(await p.locator('.failed').first().innerText(), /locked/)
  await command('/load')
  await p.locator('dialog [data-act="load"]').click()
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')).turn === 1)
  assert.deepEqual(await state(), manual)
  await p.keyboard.press('l')
  assert.match(await p.innerText('#log-rows'), /Checkpoint restored/)
  await command('<img src=x onerror=alert(1)>')
  assert.equal(await p.locator('#log-rows img:not(.flag)').count(), 0)
  await p.selectOption('#log-group', 'order')
  for (const width of [320, 360, 390, 700, 768, 1280, 390]) {
    await p.setViewportSize({ width, height: 844 })
    assert.ok(
      await p.evaluate(() =>
        ['#panel', '#log-rows', '.log-filters', '#console-form'].every((k) => {
          const el = document.querySelector(k)
          return el.scrollWidth <= el.clientWidth + 1
        }),
      ),
      width + ' log overflow',
    )
  }
  await capture('mobile')
  await p.locator('.log-row[data-act="go:BEL"]').first().click()
  assert.match(await p.innerText('#panel'), /Belgium/)
  await click('settings')
  await p.locator('dialog [data-act="new"]').click()
  await click('nation:JPN')
  await click('start')
  await p.waitForFunction(
    () => JSON.parse(localStorage.getItem('sovereign-modern-01auto')).player === 'JPN',
  )
  await click('panel:Reports')
  // Reload immediately, without an intervening read or timeout. The queue
  // and its command and result must survive together, each exactly once.
  await command('/user build JPN lab')
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.keyboard.press('l')
  assert.equal((await state()).map.JPN.queue[0].key, 'lab')
  assert.equal(await p.locator('.log-row').filter({ hasText: '/user build JPN lab' }).count(), 1)
  assert.equal(await p.locator('.log-row').filter({ hasText: 'Research campus started' }).count(), 1)
  await p.selectOption('#log-archive', manual.archiveId)
  await p.locator('[data-log="return"]').waitFor()
  assert.equal(await p.locator('#console-input').count(), 0)
  const old = await download()
  assert.ok(old.events.some((r) => r.text.includes('Checkpoint restored')))
  assert.ok(old.events.some((r) => r.input === 'admin units BEL 15'))
  await event('return')
  assert.ok(await p.locator('#console-input').isVisible())
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.mouse.move(800, 400)
  await p.mouse.wheel(0, 80)
  await p.locator('#log-rows').getByText('Zoomed the map.').waitFor()
  await p.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.keyboard.press('l')
  await p.locator('.storage-alert').waitFor()
  await command('/status')
  const temp = await download()
  assert.ok(temp.events.some((r) => r.input === '/status'))
  await p.close()
  console.log(
    'Commands, objective, admin confirmation and locks, private activity, checkpoint rewind, history, export, earlier campaigns and mobile log passed.',
  )
}

// Start from the same deterministic save used by the simulation stress test.
export async function checkFullArchive(page) {
  const { fresh } = await import('../src/engine.js')
  const p = await page(1280, 800)
  await p.evaluate(
    (game) => localStorage.setItem('sovereign-modern-01auto', JSON.stringify(game)),
    fresh('ZAF', 'Standard', 2028),
  )
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.keyboard.press('l')
  await p.fill('#console-input', 'build ZAF lab')
  await p.press('#console-input', 'Enter')
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    for (let i = 0; i < 60; i++) {
      document.querySelector('dialog[open] [data-act="decide:0"]')?.click()
      document.querySelector('.end').click()
    }
  })
  const game = await p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
  assert.equal(game.turn, 60)
  assert.ok(game.outcome)
  assert.equal(game.feed.length, 250)
  // Wait for the pending append transaction through a read of the same object store.
  const stored = await p.evaluate(
    (id) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('sovereign-campaign-log')
        open.onsuccess = () => {
          const db = open.result
          const count = db.transaction('events').objectStore('events').index('campaign').count(id)
          count.onsuccess = () => {
            db.close()
            resolve(count.result)
          }
          count.onerror = () => reject(count.error)
        }
        open.onerror = () => reject(open.error)
      }),
    game.archiveId,
  )
  assert.ok(stored > 6000)
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.getByRole('button', { name: 'Review map' }).click()
  await p.keyboard.press('l')
  await p.locator('[data-log="older"]').click()
  assert.equal(await p.locator('.log-row').count(), 60)
  await p.locator('[data-log="role"]').click()
  await p.locator('[data-log="enable"]').click()
  assert.equal(await p.locator('dialog[open]').count(), 0)
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    p.locator('[data-log="export"]').click(),
  ])
  const { events } = JSON.parse(fs.readFileSync(await file.path(), 'utf8'))
  assert.ok(events.length > stored)
  assert.ok(events.some((e) => e.turn === 1 && e.action?.key === 'lab' && e.actor === 'ZAF'))
  assert.ok(events.some((e) => e.turn === 60 && e.text.includes('Campaign ended')))
  assert.ok(events.some((e) => e.turn === 60 && e.hidden))
  await p.close()
  console.log(
    'Full campaign · ' +
      stored +
      ' records in IndexedDB. Reload and JSON export retained first and final turns.',
  )
}
