import assert from 'node:assert/strict'
import { setStrength } from '../src/divisions.js'
import { gateways } from '../src/provinces.js'
const store = 'sovereign-modern-01'
export async function checkBattlePlans(page, screen) {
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
  try {
    await act('start')
    await ready()

    await act('panel:Orders')
    const card = p.locator('.grant-card')
    await card.waitFor()
    await screen(p, 'orders', true)
    const province = Number((await card.getAttribute('data-act')).split(':')[2])
    await card.click()
    assert.equal(Number(await p.inputValue('#local-province')), province)
    await press('grant')
    const saved = await get()
    assert.equal(saved.local.grant, province)
    await screen(p, 'grant', true)
    await press('close')
    saved.map.BEL.owner = 'FRA'
    setStrength(saved, 'BEL', 8)
    saved.factions.FRA.tech.push('sensors')
    await put(saved)
    await reload()
    await act('panel:Orders')
    assert.match(await card.innerText(), /Reserved/i)
    await act('atlas:DEU')
    await press('support:BEL')
    const entry = p.locator('[data-entry=BEL]')
    const routes = p.locator('[data-route]')
    assert.equal(await routes.count(), 2)
    await entry.selectOption(String(gateways('BEL', 'DEU').at(-1)))
    const change = async (n) =>
      p.locator('[data-troops=BEL]').evaluate((el, n) => {
        el.value = n
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }, n)
    await change(1)
    assert.match(await p.innerText('#local-estimate'), /Pincer needs/)
    await change(7)
    await press('share:100')
    assert.match(await p.innerText('#local-estimate'), /Pincer · \+10%/)
    assert.match(await p.innerText('#battle-dock'), /2 fronts/)
    assert.ok(await p.locator('[data-local="tactic:breach"]').isDisabled())
    await p.locator('.local-desk').evaluate((e) => (e.scrollTop = 0))
    for (const [width, height, shot] of [
      [1440, 900, 'pincer'],
      [768, 900],
      [667, 375],
      [320, 640],
      [390, 844, 'phone'],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(180)
      const issues = await p.evaluate(() => {
        const problems = []
        const box = (selector) => document.querySelector(selector).getBoundingClientRect()
        const dock = box('.commit.assault')
        const foot = box('.atlas-footer')
        if (!dock.width || dock.top < 0 || dock.bottom > Math.min(foot.top, innerHeight) + 1)
          problems.push({ dock, foot })
        for (const el of document.querySelectorAll(
          '.desk-stack,.local-desk,#battle-dock,.local-tactics,.support-plan',
        )) {
          if (el.scrollWidth > el.clientWidth + 1)
            problems.push([el.className, el.clientWidth, el.scrollWidth])
        }
        return problems
      })
      assert.deepEqual(issues, [], width + 'px ' + JSON.stringify(issues))
      if (shot) await screen(p, shot, true)
    }
    const before = (await get()).factions.FRA
    await press('confirm')
    await p.waitForSelector('.battle-report')
    assert.equal(await p.locator('[data-local=confirm]').count(), 0)
    assert.match(await p.innerText('.battle-report'), /Pincer \+10%/)
    const after = await get()
    assert.equal(after.factions.FRA.orders, before.orders - 2)
    assert.ok(after.factions.FRA.credits < before.credits)
    await p.setViewportSize({ width: 1440, height: 900 })
    await screen(p, 'result', true)
    await press('nextPlan')
    assert.equal(await p.locator('.battle-report').count(), 0)
    assert.equal((await get()).factions.FRA.orders, before.orders - 2)
    await press('close')
    await reload()
    assert.equal((await get()).local.grant, province)
    await p.keyboard.press('h')
    await p.click('#review [data-history="tab:Battles"]')
    assert.match(
      await p.innerText('#review-list'),
      /Pincer \+10% · FRA → Baden-Württemberg · BEL → Rhineland-Palatinate/,
    )
    await screen(p, 'history', true)
    console.log(
      'Battle plans, route controls, pincer, result, order costs, grant reservation, reload and five viewports passed.',
    )
  } finally {
    await p.close()
  }
}
