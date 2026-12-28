import assert from 'node:assert/strict'
import { modern } from '../src/modern.js'
import { projectCost } from '../src/technology.js'
export async function checkBeacons(page, screen) {
  const p = await page(1440, 900)
  try {
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
    const act = (key) =>
      p
        .locator('[data-act="' + key + '"]:visible')
        .first()
        .click()
    const snap = (key) => screen(p, key, true)
    const fit = async (width, height = 844) => {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(170)
      const bad = await p.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            '#panel,.scroll,.tech,.tech button,.recruits,.recruits button,.lab-plan,.branch',
          ),
        )
          .filter((el) => el.clientWidth + 2 < el.scrollWidth)
          .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
      )
      assert.deepEqual(bad, [], width + 'px ' + JSON.stringify(bad))
    }
    await p.locator('.point.ours').first().waitFor()
    assert.equal(await p.locator('.point.ours').count(), 12)
    assert.equal(await p.locator('.point[data-site="POL"]').count(), 0)
    assert.equal(await p.locator('.point.ours[data-role=armor]').count(), 2)
    const point = p.locator('.point[data-unit="FRA-09"]')
    const { x, y, width, height } = await point.boundingBox()
    await p.mouse.move(x + width / 2, y + height / 2)
    assert.match(await p.innerText('#tip'), /FRA-09 · Armor/)
    await p.mouse.click(x + width / 2, y + height / 2)
    assert.match(await p.innerText('.battle-stats'), /\+1 armor/)
    assert.equal(await p.locator('.unit-pick[aria-pressed=true]').count(), 1)
    await p.selectOption('#sig-target', 'GBR')
    assert.doesNotMatch(await p.innerText('.battle-stats'), /armor/)
    assert.equal(
      await p.locator('.unit-pick[aria-pressed=true]').getAttribute('data-act'),
      'pick:FRA-09',
    )
    await p.fill('#sig-count', '8')
    await act('recommend')
    assert.match(await p.innerText('.battle-stats'), /\+1.5 marines/)
    await snap('channel')
    await p.selectOption('#sig-target', 'BEL')
    await act('recommend')
    assert.match(await p.innerText('.battle-stats'), /\+2 armor/)
    await snap('column')
    await p.locator('.signals .warn').click()
    await p.locator('.marcher').first().waitFor({ state: 'attached' })
    assert.equal(await p.locator('.marcher circle').count(), 32)
    await act('phase:after')
    const held = await state()
    assert.deepEqual(held.map.BEL.roster.slice(-2), ['FRA-09', 'FRA-10'])
    assert.equal(held.factions.FRA.orders, 2)
    await act('close')
    await p.locator('.moving-point').first().waitFor({ state: 'attached' })
    assert.equal(await p.locator('.moving-point').count(), 8)
    await snap('arrival')
    await p.keyboard.press('f')
    await act('filter:moves')
    await p.waitForSelector('.point', { state: 'detached' })
    await act('filter:moves')
    await act('toggle:lights')
    await p.waitForSelector('.point', { state: 'detached' })
    await act('toggle:lights')
    await act('close')
    await act('flat')
    await p.locator('.point.ours').first().waitFor()
    await snap('flat')
    await act('flat')
    await p.keyboard.press('r')
    assert.equal(await p.locator('.tech').count(), Object.keys(modern.tech).length)
    assert.equal(await p.locator('.branch').count(), modern.branches.length)
    assert.equal(await p.locator('.tech.ready').count(), 1)
    await act('pin:mobility')
    assert.equal(await p.locator('.tech.planned').count(), 5)
    assert.ok((await p.innerText('.lab-plan')).includes(projectCost([], 'mobility') + ' science'))
    assert.equal((await state()).factions.FRA.science, 24)
    await snap('research')
    for (const width of [1280, 1121, 1024, 720, 700, 390, 320]) {
      await fit(width)
      if (width === 390) {
        await snap('research-phone')
        await act('branch:3')
        assert.ok(await p.locator('.scroll').evaluate((el) => el.scrollTop > 0))
      }
    }
    await p.locator('[data-tech="training"] .discovery').click()
    assert.equal(await p.locator('.tech.planned').count(), 4)
    const science = (await state()).factions.FRA
    assert.equal(science.orders, 2)
    assert.equal(science.science, 4)
    assert.deepEqual(science.tech, ['training'])
    await act('close')
    await act('panel:Military')
    await act('go:FRA')
    assert.equal(await p.locator('.recruits button').count(), Object.keys(modern.troops).length)
    await act('role:engineers')
    await fit(320)
    await fit(390)
    await p.waitForSelector('#notification.show', { state: 'detached' })
    await p.locator('.recruits').scrollIntoViewIfNeeded()
    await snap('recruit-phone')
    await fit(1440, 900)
    await p.locator('#panel .scroll').evaluate((el) => (el.scrollTop = 0))
    await snap('recruit')
    await p.locator('#panel button').filter({ hasText: 'Recruit 2 engineers' }).click()
    const game = await state()
    assert.equal(game.factions.FRA.industry, 38)
    assert.equal(game.factions.FRA.orders, 1)
    assert.equal(game.roles['FRA-14'], 'engineers')
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    assert.equal((await state()).roles['FRA-14'], 'engineers')
    assert.match(await p.innerText('.goal-chip'), /Combined arms/)
    await p.keyboard.press('r')
    assert.equal(await p.locator('.tech.learned').count(), 1)
    await act('close')
    await p.keyboard.press('s')
    await p.selectOption('#sig-target', 'DEU')
    await act('recommend')
    await act('go:DEU')
    await act('match')
    assert.match(await p.innerText('#commit'), /armor|artillery/)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await act('close')
    await p.keyboard.press('l')
    await p.fill('#console-input', '/replay')
    await p.press('#console-input', 'Enter')
    await p.waitForSelector('#tracks[data-phase=after]')
    assert.equal(await p.locator('.marcher').count(), 0)
    assert.equal(await p.locator('.track-cell[title*="Armor"]').count(), 2)
    console.log(
      'Division lights, filtering, target changes, replay, recruitment, research paths, reload, reduced motion and responsive layouts passed.',
    )
  } finally {
    await p.close()
  }
}
