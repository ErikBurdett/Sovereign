import assert from 'node:assert/strict'
import { reality, initialForce } from '../src/strength.js'
import { districts, provinces } from '../src/provinces.js'
import { deposits, deposit } from '../src/resources.js'
import { projectCost } from '../src/technology.js'
const save = 'sovereign-modern-01auto'
const get = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), save)
export async function checkResources(page, screen) {
  const p = await page(1440, 900, { setup: true })
  const act = (key) =>
    p
      .locator('[data-act="' + key + '"]:visible')
      .first()
      .click()
  const press = (key) => p.click('[data-local="' + key + '"]')
  async function fit(...widths) {
    for (const width of widths) {
      await p.setViewportSize({ width, height: width < 700 ? 844 : 900 })
      const overflow = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            '#picker, .country-card,#province-atlas,.local-desk,.local-tactics,.atlas-layers,.goods-key,.trade-chains,.branch,.tech,.lab-plan,.scroll',
          ),
        ]
          .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className || el.id),
      )
      assert.deepEqual(overflow, [], width + 'px ' + overflow)
    }
  }
  try {
    await p.selectOption('#difficulty', reality)
    assert.match(await p.innerText('#country-summary'), /200,000 personnel/)
    await fit(320, 390, 1440)
    await screen(p, 'reality', true)
    await act('start')
    await p.waitForSelector('body[data-ready]')
    const start = await get(p)
    assert.equal(start.map.FRA.units, initialForce('FRA', 'FRA', reality))
    await p.waitForSelector('.point.ours[data-province]')
    const visible = await p
      .locator('.point.ours[data-province]')
      .evaluateAll((nodes) => nodes.map((n) => +n.dataset.province))
    assert.ok(visible.every((i) => provinces[i].country === 'FRA'))
    assert.equal(start.factions.FRA.orders, 6)
    await screen(p, 'globe', true)
    await act('panel:Orders')
    assert.match(await p.innerText('.order-forecast'), /6 orders next turn/)
    assert.match(await p.innerText('.order-forecast'), /101 provinces controlled · \+1 at 300/)
    await fit(320, 390, 1440)
    await screen(p, 'orders', true)
    await act('orderStudy:logistics')
    assert.equal(await p.locator('[data-tech=logistics] .discovery:focus').count(), 1)
    await act('close')
    await p.keyboard.press('p')
    await p.waitForSelector('#local-map')
    await press('goods')
    assert.equal(await p.locator('[data-good]').count(), 101)
    await press('find:iron')
    assert.equal(deposits[+(await p.inputValue('#local-province'))], 'iron')
    await p.selectOption(
      '#local-province',
      String(districts.FRA.find((j) => provinces[j].name === 'Nord')),
    )
    const i = Number(await p.inputValue('#local-province'))
    assert.ok(districts.FRA.includes(i))
    assert.equal(deposits[i], 'iron')
    assert.match(await p.innerText('.resource-info'), /Workshop/)
    await p.selectOption('#goods-filter', 'all')
    await press('fit')
    await screen(p, 'materials', true)
    await press('work:' + deposit(i).site)
    await press('neighbor:BEL')
    await press('goods')
    await press('tactic:push')
    assert.ok(await p.isDisabled('[data-local=confirm]'))
    await press('tactic:breach')
    await press('share:100')
    assert.match(await p.innerText('#local-estimate'), /2 munitions/)
    await fit(320, 390, 768, 1440)
    await screen(p, 'tactics', true)
    await press('confirm')
    const hit = await get(p)
    assert.equal(hit.factions.FRA.munitions, 2)
    assert.equal(hit.factions.FRA.orders, 4)
    assert.equal(Object.keys(hit.local.held).length, 1)
    await press('home')
    await press('end')
    await press('end')
    await p.selectOption('#local-province', String(i))
    assert.match(await p.innerText('.resource-info'), /Producing/)
    await fit(390)
    await screen(p, 'production-phone', true)
    await press('close')
    await p.waitForSelector('#province-atlas', { state: 'detached' })
    await act('panel:Economy')
    await p.waitForSelector('.trade-chains')
    await fit(320, 390, 1440)
    await p.locator('.trade-chains').scrollIntoViewIfNeeded()
    await screen(p, 'goods', true)
    await p.locator('.chain .supplied').first().click()
    await p.waitForSelector('#local-map')
    assert.equal(await p.inputValue('#goods-filter'), 'iron')
    await press('close')
    await p.waitForSelector('#province-atlas', { state: 'detached' })
    await p.keyboard.press('r')
    assert.equal(await p.locator('.tech').count(), 65)
    assert.equal(await p.locator('.foundation').count(), 3)
    assert.match(await p.innerText('[data-tech=logistics]'), /\+2 orders/)
    assert.match(await p.innerText('[data-tech=autonomy]'), /\+1 order/)
    await act('pin:stellar')
    assert.ok((await p.innerText('.lab-plan')).includes(projectCost([], 'stellar', start) + ' science'))
    await act('branch:6')
    await screen(p, 'research', true)
    await fit(320, 390, 768, 1440)
    await act('branch:9')
    await screen(p, 'future', true)
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    const current = await get(p)
    assert.equal(current.level, reality)
    assert.equal(current.researchGoal, 'stellar')
    assert.equal(current.local.sites[i], 'mill')
    // Mimic a v12 non-provincial save. Keep the same army, funds and history.
    await p.evaluate((k) => {
      const g = JSON.parse(localStorage.getItem(k))
      g.version = 12
      g.local = null
      localStorage.setItem(k, JSON.stringify(g))
    }, save)
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    const migrated = await get(p)
    assert.ok(migrated.local)
    assert.equal(migrated.version, 13)
    for (const field of ['map', 'turn', 'roles', 'factions', 'seed', 'archiveId'])
      assert.deepEqual(migrated[field], current[field])
    console.log(
      'Reality, provincial lights, goods, breach, forecasts, research, save migration and four widths passed.',
    )
  } finally {
    await p.close()
  }
}
