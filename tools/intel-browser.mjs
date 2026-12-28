import assert from 'node:assert/strict'
import project from '../package.json' with { type: 'json' }
import { districts } from '../src/provinces.js'
const store = 'sovereign-modern-01'
export async function checkIntel(page, screen) {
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
  const size = (width) => p.setViewportSize({ width, height: width < 760 ? 844 : 900 })
  try {
    await act('start')
    await ready()
    await p.waitForSelector('.point.ours[data-province]')
    assert.equal(await p.locator('.point:not(.ours)').count(), 0)
    await p.keyboard.press('p')
    await press('intel')
    await press('neighbor:DEU')
    assert.equal(await p.locator('#local-country option').count(), 177)
    assert.equal(await p.locator('[data-coverage=unknown]').count(), districts.DEU.length)
    assert.doesNotMatch(await p.innerText('#local-province'), / DIV/)
    assert.match(await p.innerText('#local-estimate'), /Odds unknown/)
    await screen(p, 'no-imagery', true)
    await press('study:sensors')
    await p.waitForSelector('[data-tech=sensors] .discovery:focus')
    await act('close')
    const s = await get()
    s.factions.FRA.tech.push('sensors', 'camouflage')
    s.factions.DEU.tech.push('sensors', 'camouflage', 'silence', 'adaptive')
    await put(s)
    await reload()
    await p.keyboard.press('r')
    await act('branch:12')
    await p.waitForSelector('[data-tech=radar]')
    await screen(p, 'research', true)
    await act('close')
    await p.keyboard.press('p')
    await press('intel')
    const locked = () => p.locator('[data-coverage=screened]').count()
    assert.equal(await locked(), 26)
    const pick = await p.locator('[data-coverage=clear]').first().getAttribute('data-area')
    await p.selectOption('#local-province', pick)
    await press('priority')
    assert.ok((await get()).local.priority[pick])
    await press('fit')
    await screen(p, 'priorities', true)
    await press('neighbor:DEU')
    assert.equal(await locked(), Math.ceil(districts.DEU.length * 0.75))
    await screen(p, 'screen', true)
    for (const w of [320, 390]) {
      await size(w)
      assert.ok(
        await p.evaluate(() =>
          [...document.querySelectorAll('.atlas-layers,.intel-card,.local-desk')].every(
            (el) => el.scrollWidth <= el.clientWidth + 1,
          ),
        ),
      )
    }
    await screen(p, 'phone', true)
    await press('scan')
    assert.equal(await locked(), 0)
    assert.match(await p.innerText('#local-province'), / DIV/)
    assert.match(await p.innerText('#local-estimate'), /victory chance/)
    await press('close')
    await size(1440)
    await act('settings')
    await act('save')
    const manual = await get('manual')
    const prior = await get()
    delete prior.release
    await put(prior)
    await reload()
    await p.waitForSelector('#game-update:visible')
    await screen(p, 'update', true)
    for (const w of [320, 390, 1440]) {
      await size(w)
      assert.ok(
        await p.evaluate(() => {
          const bar = document.querySelector('#game-update')
          return (
            bar.scrollHeight <= bar.clientHeight + 1 &&
            bar.scrollWidth <= innerWidth &&
            bar.getBoundingClientRect().bottom <=
              document.querySelector('header').getBoundingClientRect().top
          )
        }),
      )
    }
    await act('laterUpdate')
    await act('settings')
    await act('gameUpdate')
    await screen(p, 'upgrade', true)
    await act('install:new')
    await p.waitForSelector('#picker')
    await act('dismiss')
    assert.deepEqual(await get(), prior)
    await act('settings')
    await act('gameUpdate')
    await act('install:keep')
    assert.deepEqual(await get(), { ...prior, release: project.version })
    assert.deepEqual((await get('recovery')).map, prior.map)
    assert.deepEqual(await get('manual'), manual)
    assert.ok(await p.isHidden('#game-update'))
    await p.click('.end')
    await act('settings')
    await act('gameUpdate')
    await act('restoreUpdate')
    await act('confirmRecovery')
    await p.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).turn === 1, store + 'auto')
    assert.deepEqual((await get()).map, prior.map)
    assert.deepEqual(await get('manual'), manual)
    await put(prior)
    await reload()
    await act('gameUpdate')
    await put({ ...prior, turn: 2 })
    await act('install:keep')
    assert.match(await p.innerText('#version-status'), /autosave changed/)
    assert.equal((await get()).turn, 2)
    console.log(
      'Intel, priority, scouting, update, start cancellation, recovery, stale tabs and three widths passed.',
    )
  } finally {
    await p.close()
  }
}
