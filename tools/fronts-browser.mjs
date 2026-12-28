import assert from 'node:assert/strict'
export async function checkFronts(page, screen) {
  const p = await page(1440, 900)
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
  const act = (key) =>
    p
      .locator('[data-act="' + key + '"]:visible')
      .first()
      .click()
  const aim = async () => {
    await act('panel:Military')
    await act('strike::')
    await p.selectOption('#strike-to', 'DEU')
  }
  const mission = (kind) => '[data-mission=' + kind + '] button'
  const ready = () => p.waitForSelector('#notification.show', { state: 'detached', timeout: 6600 })
  const own = '.point.ours.deployed[data-front=DEU]'
  const opposing = '.point[data-site=DEU][data-front=FRA]'
  try {
    const ids = () => p.locator('.point.ours').evaluateAll((xs) => xs.map((x) => x.dataset.unit).sort())
    const opening = await ids()
    assert.equal(opening.length, 12)
    assert.equal(await p.locator(own).count(), 0)
    await p.evaluate(() => {
      window.marches = []
      const animate = Element.prototype.animate
      Element.prototype.animate = function (frames, timing) {
        if (this.matches('.point') && frames[0].translate) window.marches.push(this.dataset.unit)
        return animate.call(this, frames, timing)
      }
    })
    await aim()
    assert.match(await p.innerText('[data-mission=drone]'), /1 of 12 divisions/)
    assert.ok(await p.isDisabled(mission('bomb')))
    await p.click(mission('drone'))
    await p.waitForSelector('.sortie.drone')
    await p.waitForFunction(() => document.querySelectorAll('.point.ours.deployed').length === 12)
    assert.ok((await p.evaluate(() => window.marches)).some((id) => opening.includes(id)))
    await ready()
    assert.deepEqual(await ids(), opening)
    assert.equal(await p.locator(own).count(), 12)
    assert.equal(await p.locator(opposing).count(), 11)
    const geometry = await p.evaluate(
      (selectors) =>
        selectors.map((sel) =>
          [...document.querySelectorAll(sel)].map((el) => [el.offsetLeft, el.offsetTop]),
        ),
      [own, opposing],
    )
    for (const rank of geometry) {
      for (const [i, [x, y]] of rank.entries())
        for (const [u, v] of rank.slice(i + 1)) assert.ok(Math.hypot(u - x, v - y) >= 14)
    }
    await screen(p, 'front', true)
    await p.reload()
    await p.waitForSelector(own)
    assert.equal((await state()).factions.FRA.munitions, 3)
    await aim()
    assert.match(await p.innerText(mission('drone')), /already struck/i)
    await p.keyboard.press('Escape')
    await p.keyboard.press('l')
    await p.fill('#console-input', '/build FRA airfield')
    await p.press('#console-input', 'Enter')
    assert.equal((await state()).map.FRA.queue[0].key, 'airfield')
    await p.keyboard.press('Escape')
    await act('end')
    await act('end')
    assert.ok((await state()).map.FRA.buildings.includes('airfield'))
    await ready()
    await aim()
    assert.ok(await p.isEnabled(mission('bomb')))
    assert.match(await p.innerText('[data-mission=bomb]'), /25% defense/)
    await screen(p, 'forecast', true)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    for (const width of [320, 390]) {
      await p.setViewportSize({ width, height: 844 })
      const bad = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            'dialog,.strike-console,.strike-inputs,.strike-stores,.strike-card,.strike-card button',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className),
      )
      assert.deepEqual(bad, [])
    }
    await screen(p, 'phone', true)
    await p.click(mission('bomb'))
    assert.equal((await state()).factions.FRA.munitions, 2)
    assert.equal((await state()).strikes[0].kind, 'bomb')
    await p.waitForSelector('.sortie.bomb')
    await p.waitForSelector('.point.deployed')
    assert.match(await p.innerText('#coords'), /°N/)
    await ready()
    await screen(p, 'phone-front', true)
    // A resize replaces the route layer. Read the live marker and its
    // computed style in the same frame so a detached icon cannot pass.
    const staticBomb = () =>
      p.waitForFunction(() => {
        const marker = document.querySelector('.sortie.bomb')
        return marker && getComputedStyle(marker).animationName === 'none'
      })
    await staticBomb()
    await p.setViewportSize({ width: 1440, height: 900 })
    await p.waitForFunction(() => document.querySelector('#map').width === 1440)
    await staticBomb()
    await p.keyboard.press('h')
    await p.click('[data-history="tab:Battles"]')
    assert.match(await p.innerText('#review-list'), /Bombing run/)
    await p.keyboard.press('Escape')
    await p.keyboard.press('r')
    await act('branch:4')
    await act('pin:swarm')
    assert.match(await p.innerText('.lab-plan'), /Drone swarms/)
    assert.equal((await state()).researchGoal, 'swarm')
    await act('branch:4')
    await ready()
    await screen(p, 'aviation', true)
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    assert.equal((await state()).researchGoal, 'swarm')
    assert.equal((await state()).strikes[0].suppression, 25)
    console.log(
      'Front formations, division movement, both air strikes, research, history, phone, reduced motion and reload passed.',
    )
  } finally {
    await p.close()
  }
}
