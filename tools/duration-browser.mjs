import assert from 'node:assert/strict'
import { campaign } from './long-game.mjs'

const auto = 'sovereign-modern-01auto'
const ready = 'body[data-ready]'
const getGame = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), auto)
export async function checkLength(page, screen) {
  const phone = await page(390, 844, { setup: true })
  try {
    assert.equal(await phone.inputValue('#turn-limit'), '60')
    await phone.selectOption('#turn-limit', '400')
    await phone.fill('#country-search', 'Tokyo')
    await screen(phone, 'phone', true)
    await phone.selectOption('#turn-limit', '100')
    await phone.click('#picker [data-act=start]')
    await phone.waitForSelector(ready)
    assert.equal((await getGame(phone)).turnLimit, 100)
    const command = async (id) => phone.click('[data-act="' + id + '"]')
    await command('settings')
    await command('save')
    await command('settings')
    await command('extend')
    assert.equal(await phone.locator('#longer option').count(), 6)
    await phone.selectOption('#longer', '400')
    await command('applyLimit')
    await phone.reload()
    await phone.waitForSelector(ready)
    assert.equal((await getGame(phone)).turnLimit, 400)
    await command('settings')
    assert.equal(await phone.locator('[data-act=extend]').count(), 0)
    await command('load')
    await phone.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).turnLimit === 100, auto)
    await command('settings')
    await phone.click('dialog[open] [data-act=new]')
    assert.equal(await phone.inputValue('#turn-limit'), '60')
    await phone.selectOption('#turn-limit', '300')
    await phone.click('#picker [data-act=start]')
    await phone.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).turnLimit === 300, auto)
    console.log('Turn choices, extension, checkpoint deadline, reload and new campaign passed.')
  } finally {
    await phone.close()
  }
}

export async function checkDistance(page, screen, provincial = false) {
  const { game, moves } = await campaign('JPN', provincial)
  const p = await page(1440, 900, { setup: true })
  try {
    await p.selectOption('#map-rules', provincial ? 'provinces' : 'classic')
    await p.fill('#country-search', 'Tokyo')
    await p.selectOption('#difficulty', 'Relaxed')
    await p.selectOption('#turn-limit', '400')
    assert.match(await p.innerText('#victory-rule'), /April 2060/)
    await p.fill('#country-search', '')
    await p.locator('#turn-limit').focus()
    await screen(p, 'setup', true)
    await p.click('#picker [data-act=start]')
    await p.waitForSelector(ready)
    const id = (await getGame(p)).archiveId
    const samples = []
    for (let first = 1; first <= 400; first += 10) {
      const times = await p.evaluate(
        ({ moves, first }) => {
          const times = []
          const click = (selector) => {
            const el = document.querySelector(selector)
            if (!el)
              throw Error('Missing ' + selector + ' on ' + document.querySelector('.date').textContent)
            el.click()
          }
          for (let turn = first; turn < first + 10; turn++) {
            document.querySelector('dialog[open] [data-act="decide:0"]')?.click()
            const orders = moves.filter(([n]) => n === turn)
            if (orders.length) {
              click('[data-act="panel:Reports"]')
              for (const [, line] of orders) {
                document.querySelector('#console-input').value = line
                document.querySelector('#console-form').requestSubmit()
              }
              click('#panel [data-act=close]')
            }
            const start = performance.now()
            click('.end')
            times.push(performance.now() - start)
          }
          return times
        },
        { first, moves },
      )
      samples.push(...times)
      const state = await getGame(p)
      assert.equal(state.turn, Math.min(400, first + 10))
      assert.equal(state.turnLimit, 400)
      assert.equal(state.archiveId, id)
      if (first === 191) {
        await p.reload()
        await p.waitForSelector(ready)
        assert.deepEqual(await getGame(p), state)
      }
      if (first === 381) {
        await p.waitForSelector('#notification.show', { state: 'detached' })
        await screen(p, 'late', true)
      }
    }
    const result = await getGame(p)
    assert.equal(result.sandbox, false)
    assert.deepEqual(result, JSON.parse(JSON.stringify({ ...game, archiveId: id })))
    const count = await p.evaluate(
      (id) =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open('sovereign-campaign-log')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const db = open.result
            const q = db.transaction('events').objectStore('events').index('campaign').count(id)
            q.onsuccess = () => resolve(q.result)
            q.onerror = () => reject(q.error)
            db.close()
          }
        }),
      id,
    )
    assert.ok(count > 38000)
    await p.reload()
    await p.waitForSelector(ready)
    await p.click('dialog[open] [data-act=history]')
    await p.waitForFunction(() => document.querySelector('#review-cursor')?.max === '400')
    for (const turn of [0, 60, 200, 399, 400]) {
      await p.fill('#review-cursor', String(turn))
      assert.match(await p.innerText('#review-date'), turn ? new RegExp('Turn 0?' + turn) : /Opening/)
    }
    assert.match(await p.innerText('#review-date'), /April 2060/)
    await screen(p, 'review', true)
    await p.click('[data-history="tab:Records"]')
    assert.match(await p.innerText('#review-list'), /400 turns/)
    await p.keyboard.press('Escape')
    if (await p.isVisible('dialog[open] [data-act=dismiss]'))
      await p.click('dialog[open] [data-act=dismiss]')
    await p.keyboard.press('l')
    await p.selectOption('#log-turn', '400')
    await p.fill('#log-search', 'campaign ended')
    assert.match(await p.innerText('#log-rows'), /won/)
    await p.fill('#log-search', '')
    await p.selectOption('#log-turn', '1')
    assert.match(await p.innerText('#log-rows'), /Turn 1/)
    assert.deepEqual(await getGame(p), result)
    const timing = (list) => {
      const sorted = list.slice().sort((a, b) => a - b)
      return {
        median: sorted[Math.floor(sorted.length / 2)],
        p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
      }
    }
    console.log(
      '400 turns in Chromium including ' + moves.length + ' orders and two reloads.',
      JSON.stringify(
        {
          events: count,
          first50Ms: timing(samples.slice(0, 50)),
          last50Ms: timing(samples.slice(-50)),
          allMs: timing(samples),
        },
        (_, x) => (typeof x === 'number' ? +x.toFixed(2) : x),
      ),
    )
  } finally {
    await p.close()
  }
}
