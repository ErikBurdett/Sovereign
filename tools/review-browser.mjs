import assert from 'node:assert/strict'
export async function checkReview(page, screen) {
  const p = await page(1440, 900)
  try {
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
    const action = (key) =>
      p
        .locator('#review [data-history="' + key + '"]')
        .first()
        .click()
    const cmd = async (text) => {
      await p.keyboard.press('l')
      await p.fill('#console-input', text)
      await p.press('#console-input', 'Enter')
      await p.keyboard.press('Escape')
    }
    const snap = (key) => screen(p, key, true)
    const end = async (n) =>
      p.evaluate((n) => {
        for (let i = 0; i < n; i++) {
          document.querySelector('dialog[open] [data-act="decide:0"]')?.click()
          document.querySelector('.end').click()
        }
      }, n)
    const change = async (n) => {
      await p.fill('#review-cursor', String(n))
      assert.equal(await p.inputValue('#review-cursor'), String(n))
    }
    const fit = async (width) => {
      await p.setViewportSize({ width, height: width < 360 ? 660 : 844 })
      await p.waitForTimeout(180)
      const clips = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            '#review,.review-content,.review-field,.review-buttons,#review-summary,.review-tabs,.review-time,#review-list',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.id || el.className, el.scrollWidth, el.clientWidth]),
      )
      assert.deepEqual(clips, [], width + 'px ' + JSON.stringify(clips))
    }
    await p.click('#updates [data-act="updates"]')
    assert.equal(
      await p.getAttribute('dialog[open] a', 'href'),
      'https://github.com/ErikBurdett/Sovereign',
    )
    assert.match(await p.innerText('dialog[open]'), /Dharma Web Solutions/)
    await p.keyboard.press('Escape')
    await p.click('[data-act="hideUpdates"]')
    assert.ok(await p.isHidden('#updates'))
    await cmd('attack FRA BEL 8')
    await cmd('attack FRA LUX 3 BEL 4')
    await end(6)
    const live = await state()
    assert.equal(live.turn, 7)
    await p.keyboard.press('h')
    await p.waitForSelector('.ladder-row')
    assert.equal(await p.locator('.ladder-row').count(), 20)
    await p.keyboard.press('Home')
    assert.equal(await p.inputValue('#review-cursor'), '0')
    const pixels = () => p.evaluate(() => document.querySelector('#review-map').toDataURL().length)
    await snap('opening')
    const base = await pixels()
    await p.hover('#review-map')
    await p.mouse.wheel(0, 110)
    await p.waitForFunction(() => document.querySelector('#review-cursor').value === '1')
    assert.notEqual(await pixels(), base)
    await action('tab:Battles')
    await action('filter')
    assert.equal(await p.locator('#review-list .battle-row').count(), 2)
    await action('fight:1')
    assert.match(await p.innerText('#review-list'), /FRA × 3 \+ BEL × 4/)
    await snap('battle')
    await action('zoom')
    await action('tab:Events')
    assert.match(await p.innerText('#review-list'), /Income/)
    await action('tab:Leaderboard')
    await action('sort:units')
    const values = await p.locator('.ladder-row .highest').allTextContents()
    assert.deepEqual(
      values.map(Number),
      values.map(Number).sort((a, b) => b - a),
    )
    await action('sort:land')
    await change(6)
    await action('nation:ZAF')
    await snap('leaders')
    await p.selectOption('#review-speed', '350')
    await action('play')
    await p.waitForFunction(() => document.querySelector('#review-cursor').value === '7')
    await action('first')
    await action('play')
    await p.waitForFunction(() => Number(document.querySelector('#review-cursor').value) > 0)
    await action('play')
    const paused = await p.inputValue('#review-cursor')
    await p.waitForTimeout(490)
    assert.equal(await p.inputValue('#review-cursor'), paused)
    await change(4)
    for (const width of [1280, 980, 901, 768, 390, 320]) {
      await fit(width)
      if (width === 390) await snap('phone')
    }
    await action('close')
    assert.deepEqual(await state(), live)
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    await p.keyboard.press('h')
    await p.waitForSelector('.ladder-row')
    await change(1)
    await action('tab:Battles')
    assert.match(await p.innerText('#review-list'), /FRA × 3 \+ BEL × 4/)
    await action('close')
    await p.setViewportSize({ width: 1440, height: 900 })
    await end(60)
    const finished = await state()
    assert.ok(finished.outcome)
    await p.locator('dialog[open] [data-act="history"]').click()
    await p.waitForSelector('.ladder-row')
    assert.match(await p.innerText('#review-date'), /Winner/i)
    await snap('result')
    await action('tab:Records')
    assert.match(await p.innerText('#review-list'), /Victory|Defeat/)
    await action('close')
    assert.deepEqual(await state(), finished)
    console.log(
      'Campaign review passed live scrolling, leaderboard sorting, encounters, playback, six widths, persistence, results and return to unchanged state.',
    )
  } finally {
    await p.close()
  }
}
