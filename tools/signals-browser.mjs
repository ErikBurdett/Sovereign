import assert from 'node:assert/strict'
export async function checkSignals(page, screen) {
  const p = await page(1440, 900)
  const snap = async (key) => {
    await p.mouse.move(0, 0)
    await screen(p, key, true)
  }
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
  const click = (key) =>
    p
      .locator('[data-act="' + key + '"]:visible')
      .first()
      .click()
  const cmd = async (line) => {
    await p.keyboard.press('l')
    await p.fill('#console-input', line)
    await p.press('#console-input', 'Enter')
  }
  const stable = () =>
    p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
    )
  const checkView = async (label) => {
    await stable()
    const metrics = await p.evaluate(() => {
      const rect = (el) => {
        const { x, y, right, bottom } = el.getBoundingClientRect()
        return [x, y, right, bottom].map(Math.round)
      }
      const ids = [...document.querySelectorAll('.track-stack')].map(rect)
      const panel = document.querySelector('#panel')
      const [a, b] = ids
      const [l, t, r] = rect(panel)
      return {
        visible: !document.querySelector('#tracks').hidden,
        clear: ids.every(
          ([x, y, X, Y]) =>
            x >= 0 && X <= innerWidth && y >= 100 && (innerWidth <= 700 ? Y < t : x > r),
        ),
        distinct: !b || a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3],
        fits:
          panel.scrollWidth <= panel.clientWidth + 1 &&
          panel.querySelector('.scroll').scrollWidth <= panel.querySelector('.scroll').clientWidth + 1,
        ids,
      }
    })
    assert.ok(
      metrics.visible && metrics.clear && metrics.distinct && metrics.fits,
      label + ' ' + JSON.stringify(metrics),
    )
  }
  await snap('overview')
  await p.keyboard.press('s')
  await p.locator('.track-cell').first().waitFor()
  assert.equal(await p.inputValue('#sig-target'), 'BEL')
  assert.equal(await p.locator('.track-cell').count(), 17)
  assert.equal(await p.locator('.track-cell.standby').count(), 4)
  await checkView('Opening')
  await snap('contact')
  for (const width of [320, 360, 390, 700, 768, 900, 1024, 1280, 1440]) {
    await p.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
    await checkView(width)
    if (width === 390) await snap('phone')
  }
  await p.selectOption('#sig-target', 'GBR')
  await p.locator('#sig-count').fill('10')
  await checkView('Crossing')
  assert.match(await p.innerText('.signal-note'), /Sea crossing/i)
  await click('flat')
  await checkView('Flat Channel')
  await snap('channel')
  await click('flat')
  await p.selectOption('#sig-target', 'BEL')
  await p.locator('.track-cell[data-act="pick:FRA-02"]').click()
  await p.locator('.track-cell[data-act="pick:FRA-10"]').click()
  assert.match(await p.innerText('.signal-count'), /8 of 12/)
  await p.locator('#panel .warn').click()
  const captured = await state()
  assert.deepEqual(captured.map.BEL.roster, ['FRA-05', 'FRA-06', 'FRA-07', 'FRA-08', 'FRA-10'])
  assert.equal(captured.map.FRA.units, 4)
  await p.locator('.marcher').first().waitFor({ state: 'attached' })
  await p.locator('#tracks[data-phase=after]').waitFor()
  await checkView('After')
  assert.equal(await p.locator('.track-cell').count(), 9)
  await snap('positions')
  await click('phase:losses')
  await p.locator('.casualty').first().waitFor()
  assert.equal(await p.locator('.casualty').count(), 8)
  await snap('losses')
  await click('replay')
  await p.locator('#tracks[data-phase=replay]').waitFor()
  await click('close')
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.keyboard.press('l')
  await p.selectOption('#log-group', 'combat')
  await p.fill('#log-search', 'FRA-10')
  await p.locator('.log-row').first().click()
  assert.match(await p.innerText('.outcome'), /Belgium captured/)
  assert.deepEqual(await state(), captured)
  await click('close')
  await cmd('/sigint JPN')
  await p.locator('.unknown').waitFor()
  await checkView('Unknown')
  assert.equal(await p.locator('.track-cell').count(), 0)
  assert.doesNotMatch(await p.innerText('#panel'), /JPN-01/)
  await snap('unknown')
  await p.locator('#panel .order.strong').click()
  await p.locator('.track-cell').first().waitFor()
  assert.equal(await p.locator('.track-cell').count(), 12)
  assert.match(await p.innerText('#panel'), /JPN-12/)
  await snap('recon')
  await click('close')
  await cmd('/sigint FRA')
  await p.selectOption('#sig-target', 'BEL')
  await p.locator('#sig-count').fill('2')
  await p.locator('#panel .strong').first().click()
  assert.equal((await state()).map.BEL.units, 7)
  await click('close')
  await cmd('/replay')
  assert.match(await p.innerText('.outcome'), /Belgium reinforced/)
  await click('close')
  await click('new')
  await click('start')
  await p.waitForFunction(
    () => JSON.parse(localStorage.getItem('sovereign-modern-01auto')).map.BEL.owner === null,
  )
  await p.keyboard.press('l')
  const issue = async (order) => {
    await p.fill('#console-input', order)
    await p.press('#console-input', 'Enter')
  }
  await issue('/build FRA port')
  await issue('/rush FRA port')
  await p.locator('dialog [data-act^="do:"]').click()
  await issue('/deploy FRA GBR')
  await issue('/sigint GBR')
  await p.locator('#sig-count').fill('10')
  await p.locator('.signal-support').waitFor()
  assert.match(await p.innerText('.signal-support'), /30%/)
  await p.waitForSelector('#notification.show', { state: 'detached' })
  await snap('blockade')
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.locator('#sig-count').fill('2')
  await p.locator('#panel .warn').click()
  await p.locator('#tracks[data-phase=after]').waitFor()
  assert.equal(await p.locator('.marcher').count(), 0)
  assert.match(await p.innerText('.outcome'), /held/)
  await p.close()
  console.log(
    'SIGINT passed. Nine widths, sea and land targets, rosters, losses, replays, recon, transfers, log search and reload.',
  )
}
