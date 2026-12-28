import assert from 'node:assert/strict'
export async function checkNations(page, screen) {
  const p = await page(1440, 900)
  try {
    const act = (op) =>
      p
        .locator('[data-act="' + op + '"]:visible')
        .first()
        .click()
    const snap = (name) => screen(p, name, true)
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
    const wait = (code) =>
      p.waitForFunction(
        (code) => JSON.parse(localStorage.getItem('sovereign-modern-01auto'))?.player === code,
        code,
      )
    const setup = async () => {
      await act('new')
      await p.waitForSelector('#picker')
    }
    const fit = async (width) => {
      await p.setViewportSize({ width, height: width === 320 ? 640 : 844 })
      await p.waitForTimeout(100)
      const overflow = await p.evaluate(() =>
        Array.from(
          document.querySelectorAll('#picker,.countries,.country-card,dialog[open] .scroll,#overview'),
        )
          .filter((el) => el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.className),
      )
      assert.deepEqual(overflow, [], String(width))
    }
    await setup()
    assert.equal(await p.locator('.choice').count(), 177)
    await p.check('#minors')
    assert.equal(await p.locator('.choice').count(), 157)
    await p.selectOption('#country-area', 'Europe')
    await act('nation:BEL')
    await snap('picker')
    await p.fill('#country-search', 'Brussels')
    assert.equal(await p.locator('.choice').count(), 1)
    await p.selectOption('#difficulty', 'Veteran')
    await act('start')
    await wait('BEL')
    assert.equal((await state()).level, 'Veteran')
    await snap('belgium')
    await act('settings')
    await act('save')
    await p.keyboard.press('l')
    await p.fill('#console-input', 'attack BEL LUX 9')
    await p.press('#console-input', 'Enter')
    await p.keyboard.press('Escape')
    await act('end')
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    assert.equal((await state()).turn, 2)
    await p.keyboard.press('h')
    await p.waitForSelector('.ladder-row')
    assert.equal(await p.locator('.ladder-row').count(), 21)
    assert.match(await p.innerText('#review-summary'), /Belgium/)
    await snap('review')
    await p.keyboard.press('Escape')
    await p.keyboard.press('/')
    await p.fill('#search', 'Fiji')
    await act('go:FJI')
    await act('new:FJI')
    assert.match(await p.innerText('#picker .strong'), /Fiji/)
    await p.keyboard.press('Escape')
    assert.equal((await state()).player, 'BEL')
    await p.keyboard.press('Escape')
    await setup()
    for (const width of [820, 701, 620, 320, 390]) await fit(width)
    await p.fill('#country-search', 'zzzzzz')
    assert.ok(await p.locator('#picker .strong').isDisabled())
    await p.fill('#country-search', 'Suva')
    assert.match(await p.innerText('#picker .strong'), /Fiji/)
    await act('nation:FJI')
    await snap('island')
    await act('start')
    await wait('FJI')
    await snap('fiji')
    await setup()
    await p.fill('#country-search', 'Central African Republic')
    await act('nation:CAF')
    await act('start')
    await wait('CAF')
    await fit(320)
    await act('settings')
    await act('load')
    await wait('BEL')
    assert.equal((await state()).turn, 1)
    console.log(
      '177 starts, 157 minor filters, map selection, Brussels search, battle, history, islands, narrow phone and cross-campaign checkpoint passed.',
    )
  } finally {
    await p.close()
  }
}
