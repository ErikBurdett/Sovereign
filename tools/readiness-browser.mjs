import assert from 'node:assert/strict'
import { setStrength } from '../src/divisions.js'
import { provinces, districts, occupy } from '../src/provinces.js'
const store = 'sovereign-modern-01'
export async function checkReadiness(page, screen) {
  const p = await page(1440, 900, { setup: true })
  const act = (k) =>
    p
      .locator('[data-act="' + k + '"]:visible')
      .first()
      .click()
  const press = (k) => p.click('[data-local="' + k + '"]')
  const get = (slot = 'auto') =>
    p.evaluate((key) => JSON.parse(localStorage.getItem(key)), store + slot)
  const put = (s) =>
    p.evaluate(([key, s]) => localStorage.setItem(key, JSON.stringify(s)), [store + 'auto', s])
  const ready = () => p.waitForSelector('body[data-ready]')
  const reload = async () => {
    await p.reload()
    await ready()
  }

  const checkWidth = async (width, height = 844) => {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(150)
    const overflow = await p.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          '.local-desk,.defense-plan,.fatigue-card,.peace-plan,#battle-dock,.front-list,#panel',
        ),
      )
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className || e.id),
    )
    assert.deepEqual(overflow, [], width + 'px ' + overflow.join())
  }
  try {
    await act('start')
    await ready()
    const s = await get()
    s.map.BEL.owner = 'FRA'
    setStrength(s, 'BEL', 9)
    s.factions.FRA.tech.push('sensors')
    const nord = districts.FRA.find((i) => provinces[i].name === 'Nord')
    const adjacent = provinces[nord].near.find((i) => provinces[i].name === 'Pas-de-Calais')
    assert.ok(Number.isInteger(adjacent))
    occupy(s, { gains: [nord, adjacent] }, 'DEU')
    await put(s)
    await reload()
    await act('panel:Orders')
    await p.waitForSelector('.home-front')
    await screen(p, 'alert', true)
    await p.locator('.home-front .front-go').first().click()
    assert.match(await p.innerText('.defense-plan'), /Germany holds 2/)
    await p.locator('[data-local="counter"]').scrollIntoViewIfNeeded()
    await screen(p, 'defense', true)
    for (const width of [768, 320, 390]) await checkWidth(width)
    await press('counter')
    const back = await get()
    assert.deepEqual(back.local.held, {})
    assert.equal(back.factions.FRA.munitions, s.factions.FRA.munitions - 1)
    assert.equal(back.factions.FRA.orders, 5)
    await press('close')
    await p.setViewportSize({ width: 1440, height: 900 })
    await act('panel:Orders')
    assert.ok(await p.isHidden('.home-front'))
    await act('atlas:DEU')
    await press('share:25')
    await press('confirm')
    await press('nextPlan')
    assert.match(await p.innerText('.fatigue-card'), /FRA −15%/)
    await screen(p, 'rotate', true)
    await checkWidth(320)
    await checkWidth(390)
    await screen(p, 'phone', true)
    await press('rotate:BEL')
    assert.equal(await p.inputValue('#atlas-origin'), 'BEL')
    assert.ok(await p.isHidden('.fatigue-card'))
    await press('support:FRA')
    await checkWidth(390)
    assert.match(await p.innerText('.fatigue-card'), /FRA −15%/)
    await press('close')
    await reload()
    assert.equal((await get()).local.assaults.FRA, 1)
    await act('end')
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('sovereign-modern-01auto')).turn === 2,
    )
    assert.equal((await get()).local.assaults, undefined)
  } finally {
    await p.close()
  }
  const q = await page(1440, 900, { setup: true })
  try {
    await q.fill('#country-search', 'Suva')
    await q.waitForSelector('#country-summary')
    assert.match(await q.innerText('#country-summary'), /Island ferries/)
    await q.click('#picker [data-act=start]')
    await q.waitForSelector('body[data-ready]')
    await q.keyboard.press('p')
    await q.click('[data-local="neighbor:VUT"]')
    await q.click('.peace-plan summary')
    assert.match(await q.innerText('.ferry-tip'), /4 credits/)
    await screen(q, 'treaty', true)
    for (const width of [320, 390, 768, 1440]) {
      await q.setViewportSize({ width, height: width > 760 ? 900 : 844 })
      assert.ok(await q.locator('.local-desk').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    }
    await q.click('[data-local="join"]')
    await q.waitForSelector('.local-desk [role=status]')
    await q.click('[data-local=close]')
    await q.waitForSelector('#province-atlas', { state: 'detached' })
    await q.locator('[data-act="panel:Military"]:visible').first().click()
    await q.click('#panel [data-act=air]')
    await q.selectOption('#air-home', 'VUT', { timeout: 4500 })
    assert.match(await q.innerText('#panel'), /Island ferry/)
    await screen(q, 'ferry', true)
    console.log(
      'Verified counteroffensive, recovery of both provinces, relief costs, fatigue, rotation, reset, ferry supply and peaceful integration across four widths.',
    )
  } finally {
    await q.close()
  }
}
