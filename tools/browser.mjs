import { checkReadiness } from './readiness-browser.mjs'
import { checkBattlePlans } from './battle-browser.mjs'
import { checkIntel } from './intel-browser.mjs'
import { checkResources } from './resources-browser.mjs'
import { checkProvinces } from './province-browser.mjs'
import { checkLength, checkDistance } from './duration-browser.mjs'
import { checkPrivacy } from './privacy-browser.mjs'
import { checkFronts } from './fronts-browser.mjs'
import { checkFirstVisit } from './first-browser.mjs'
import { checkNations } from './nations-browser.mjs'
import { checkReview } from './review-browser.mjs'
import { checkBeacons } from './beacons-browser.mjs'
import { checkFlows } from './flows-browser.mjs'
import { checkSignals } from './signals-browser.mjs'
import { checkLog, checkFullArchive } from './log-browser.mjs'
import { checkJournal } from './journal-browser.mjs'
import { checkPolitics } from './politics-browser.mjs'
import { checkAir } from './air-browser.mjs'
import { checkNavy } from './naval-browser.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const root = pathToFileURL(process.cwd() + '/dist/').href
const errors = [],
  requests = []
const capture = process.argv.indexOf('--capture')
const shots = capture >= 0
const path = shots ? process.argv[capture + 1] : fs.mkdtempSync(join(tmpdir(), 'sovereign-check-'))
if (!path || path.startsWith('--')) throw Error('Choose a dedicated directory after --capture')
fs.mkdirSync(path, { recursive: true })
const group = process.argv.find((a) => a.startsWith('--group='))?.slice(8)
if (
  group &&
  ![
    'log',
    'legacy',
    'campaign',
    'operations',
    'signals',
    'flows',
    'beacons',
    'review',
    'nations',
    'first',
    'fronts',
    'privacy',
    'duration',
    'provinces',
    'readiness',
    'plans',
    'intel',
    'resources',
    'provincial-duration',
  ].includes(group)
)
  throw Error('Unknown browser group')
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = async (width, height, { setup = false } = {}) => {
  const p = await b.newPage({ viewport: { width, height } })
  p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 250))
  })
  p.on('request', (req) => {
    if (req.url().startsWith('http')) requests.push(req.url())
  })
  await p.goto(root + 'index.html')
  await p.waitForSelector('dialog[open] #picker')
  if (setup) return p
  await p.selectOption('#map-rules', 'classic')
  await p.click('#picker [data-act=start]')
  await p.waitForSelector('body[data-ready]')
  return p
}
const screen = async (p, name, latest = false) => {
  if (shots && !latest) return
  await p.mouse.move(-5, -5)
  await p.waitForTimeout(300)
  await p.screenshot({ path: path + '/' + name + '.jpg', quality: 93 })
}
async function checkLegacy(version) {
  const scratch = fs.mkdtempSync(join(tmpdir(), 'legacy-'))
  const index = join(scratch, 'index.html')
  try {
    fs.writeFileSync(
      index,
      execFileSync('unzip', ['-p', 'Sovereign-v0.' + version + '.zip', 'index.html'], {
        maxBuffer: 16000000,
      }),
    )
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
    const click = (k) =>
      p
        .locator('[data-act="' + k + '"]:visible')
        .first()
        .click()
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
    await p.goto(pathToFileURL(index).href)
    await p.waitForSelector('body[data-ready]')
    await click('panel:Economy')
    await click('build:FRA')
    await p.locator('#panel button').filter({ hasText: 'Research campus' }).click()
    assert.equal((await state()).version, Math.min(version, 9))
    if (version >= 2) await p.locator('.catalog').filter({ hasText: 'Naval base' }).click()
    await click('settings')
    await click('save')
    await click('end')
    const previous = await state()
    assert.equal(previous.turn, 2)
    fs.copyFileSync('dist/index.html', index)
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    await click('panel:Build')
    assert.match(await p.innerText('.installed'), /Research campus/)
    await p.locator('.catalog').filter({ hasText: 'Industrial park' }).click()
    const next = await state()
    assert.equal(next.version, 13)
    assert.ok(next.local)
    assert.equal(next.turnLimit, 60)
    assert.deepEqual(next.sanctions, {})
    assert.equal(next.seed, previous.seed)
    assert.equal(next.turn, previous.turn)
    assert.deepEqual(next.map.FRA.buildings, ['lab'])
    assert.deepEqual(
      next.map.FRA.queue.map((j) => j.key),
      version >= 2 ? ['port', 'factory'] : ['factory'],
    )
    assert.equal(next.map.FRA.patrol, null)
    assert.deepEqual(next.allies, previous.allies ?? {})
    assert.deepEqual(next.proposal, previous.proposal ?? null)
    assert.deepEqual(next.hostilities, previous.hostilities ?? {})
    for (const [id, t] of Object.entries(next.map)) {
      assert.equal(t.unrest, previous.map[id].unrest ?? 0)
    }
    assert.equal(next.objective, null)
    assert.equal(next.sandbox, false)
    assert.match(next.archiveId, /^[a-zA-Z0-9-]{10,60}$/)
    for (const [id, t] of Object.entries(next.map)) {
      assert.equal(t.roster.length, previous.map[id].units)
      if (version >= 7) assert.deepEqual(t.roster, previous.map[id].roster)
      else assert.equal(t.roster[0], id + '-01')
    }
    await click('settings')
    await click('load')
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('sovereign-modern-01auto')).turn === 1,
    )
    const checkpoint = await state()
    assert.equal(checkpoint.version, 13)
    assert.ok(checkpoint.local)
    assert.equal(checkpoint.turnLimit, 60)
    assert.equal(checkpoint.turn, 1)
    assert.deepEqual(checkpoint.map.FRA.buildings, version >= 2 ? [] : ['lab'])
    assert.deepEqual(
      checkpoint.map.FRA.queue.map((j) => j.key),
      version >= 2 ? ['lab', 'port'] : [],
    )
    await p.close()
    console.log(
      'Original v0.' +
        version +
        ' archive loaded a real campaign. Both its autosave and checkpoint migrated.',
    )
  } finally {
    fs.rmSync(index, { force: true })
    fs.rmdirSync(scratch)
  }
}
async function checkConstruction() {
  const p = await page(1440, 900)
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
  const click = (k) =>
    p
      .locator('[data-act="' + k + '"]:visible')
      .first()
      .click()
  const confirm = () => p.locator('dialog button[data-act^="do:"]').click()
  const build = (k) => p.locator('.catalog').filter({ hasText: k }).click()
  await p.mouse.click(610, 450)
  await click('build:FRA')
  assert.equal(await p.inputValue('#construction-country'), 'FRA')
  assert.equal(await p.locator('.catalog').count(), 9)
  await screen(p, 'catalog')
  await build('Industrial park')
  await build('Research campus')
  assert.equal(await p.innerText('.works-count'), '2')
  assert.match(await p.innerText('.waiting'), /April 2027/)
  await click('end')
  assert.equal((await state()).map.FRA.queue[0].remaining, 1)
  await p.waitForSelector('#notification.show', { state: 'detached', timeout: 5500 })
  await screen(p, 'queue')
  await click('manage:prioritize:lab')
  await confirm()
  await click('works')
  assert.match(await p.innerText('#panel'), /Research campus/)
  await p.locator('.row[data-act="build:FRA"]').click()
  await click('manage:prioritize:factory')
  await confirm()
  const before = await state()
  await p.reload()
  await p.waitForSelector('body[data-ready]')
  await p.keyboard.press('b')
  assert.match(await p.innerText('.working'), /1 turn left/)
  await click('manage:rush:factory')
  await confirm()
  let game = await state()
  assert.equal(game.factions.FRA.credits, before.factions.FRA.credits - 18)
  assert.deepEqual(game.map.FRA.buildings, ['factory'])
  await click('manage:facility:factory')
  assert.match(await p.innerText('dialog'), /Requires Smart grids/)
  await click('dismiss')
  await click('panel:Research')
  await p.locator('[data-tech="grid"] .discovery:enabled').click()
  await click('panel:Build')
  await click('manage:facility:factory')
  await p.waitForSelector('#notification.show', { state: 'detached', timeout: 5500 })
  await screen(p, 'upgrade')
  await confirm()
  await click('manage:cancel:lab')
  await confirm()
  game = await state()
  assert.deepEqual(game.map.FRA.queue, [{ key: 'factory', upgrade: true, remaining: 2 }])
  await click('manage:rush:factory')
  await confirm()
  assert.deepEqual((await state()).map.FRA.upgrades, ['factory'])
  await click('manage:facility:factory')
  await click('manage:demolish:factory')
  await click('dismiss')
  assert.deepEqual((await state()).map.FRA.buildings, ['factory'])
  await click('manage:facility:factory')
  await click('manage:demolish:factory')
  await confirm()
  assert.deepEqual((await state()).map.FRA.buildings, [])
  await p.close()
  console.log(
    'Territory construction, queue, priority, all projects, reload, rush, research, upgrade, cancellation and demolition passed.',
  )
}
try {
  if (group === 'provincial-duration') {
    await checkDistance(page, screen, true)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'readiness') {
    await checkReadiness(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'plans') {
    await checkBattlePlans(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'intel') {
    await checkIntel(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'resources') {
    await checkResources(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'provinces') {
    await checkProvinces(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'duration') {
    await checkLength(page, screen)
    if (group === 'duration') await checkDistance(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'privacy') {
    await checkPrivacy(b, page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'fronts') {
    await checkFronts(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'first') {
    await checkFirstVisit(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'nations') {
    await checkNations(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'review') {
    await checkReview(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'beacons') {
    await checkBeacons(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'flows') {
    await checkFlows(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'signals') {
    await checkSignals(page, screen)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'log') {
    await checkLog(page, screen)
    await checkFullArchive(page)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (!group || group === 'operations') {
    await checkPolitics(page, (p, name) => screen(p, name))
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
    await checkAir(page, (p, name) => screen(p, name))
    assert.deepEqual(errors, [])
    await checkNavy(page, (p, name) => screen(p, name))
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
  }
  if (group === 'legacy' || (!group && process.argv.includes('--legacy')))
    for (const version of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) await checkLegacy(version)
  if (!group || group === 'campaign') {
    await checkConstruction()
    const p = await page(1440, 900)
    const click = (k) =>
      p
        .locator('[data-act="' + k + '"]:visible')
        .first()
        .click()
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sovereign-modern-01auto')))
    const text = (txt) => p.locator('#panel button').filter({ hasText: txt }).first().click()
    const go = async (id) => {
      await p.keyboard.press('/')
      await p.fill('#search', id)
      await click('go:' + id)
    }
    assert.equal(await p.locator('#earth').isVisible(), true)
    await screen(p, 'opening')
    await p.mouse.click(817, 434)
    assert.match(await p.innerText('#panel'), /Switzerland/)
    await screen(p, 'switzerland')
    await text('Integrate peacefully')
    assert.equal((await state()).map.CHE.owner, 'FRA')
    await go('BEL')
    await p.locator('#units').fill('8')
    await text('Launch attack')
    assert.equal((await state()).map.BEL.owner, 'FRA')
    await click('panel:Economy')
    await click('build:FRA')
    await text('Research campus')
    assert.equal((await state()).map.FRA.queue[0].key, 'lab')
    assert.deepEqual((await state()).map.FRA.buildings, [])
    await click('end')
    assert.deepEqual((await state()).map.FRA.buildings, ['lab'])
    assert.equal((await state()).turn, 2)
    assert.ok((await state()).feed.length > 10)
    await click('panel:Research')
    await p.locator('[data-tech="robotics"] .discovery:enabled').click()
    await click('panel:Military')
    await click('go:FRA')
    await text('Recruit 5')
    await click('home')
    await p.waitForSelector('#notification.show', { state: 'detached', timeout: 5500 })
    await screen(p, 'frontier')
    await click('settings')
    assert.equal(await p.getAttribute('dialog a[href="licenses.html"]', 'target'), '_blank')
    await click('save')
    const before = await state()
    await click('end')
    await p.reload()
    await p.waitForSelector('body[data-ready]')
    assert.match(await p.innerText('.date'), /March/)
    await click('settings')
    await click('load')
    assert.deepEqual(await state(), before)
    await click('panel:Layers')
    await click('mode:Strength')
    await click('toggle:routes')
    await click('toggle:lit')
    await click('close')
    await click('flat')
    await p.locator('#earth').waitFor({ state: 'hidden' })
    await click('flat')
    await click('home')
    await click('in')
    await click('out')
    const start = await p.innerText('#coords')
    await p.mouse.move(710, 410)
    await p.mouse.down()
    await p.mouse.move(400, 330, { steps: 6 })
    await p.mouse.up()
    await p.waitForFunction((x) => document.querySelector('#coords').innerText !== x, start)
    for (let i = 0; i < 3; i++) await click('end')
    await click('decide:0')
    assert.equal((await state()).event, null)
    await click('panel:Standings')
    assert.ok(await p.locator('#panel svg[role="img"]').count())
    await click('settings')
    await p.locator('dialog [data-act="new"]').click()
    await click('nation:JPN')
    await p.selectOption('#difficulty', 'Veteran')
    await click('start')
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('sovereign-modern-01auto')).player === 'JPN',
    )
    assert.equal((await state()).player, 'JPN')
    assert.equal((await state()).level, 'Veteran')
    await click('panel:Diplomacy')
    await text('Sign trade pact')
    assert.equal(Object.keys((await state()).pacts).length, 1)
    await click('guide')
    await click('dismiss')
    console.log(
      'Desktop passed · map pick, integration, battle, construction, rivals, research, recruitment, autosave, checkpoint, layers, navigation, event, standings, restart, diplomacy',
    )
    if (fs.existsSync('dist/journal.html')) await checkJournal(p, screen)
    await p.close()
    const m = await page(390, 844)
    await screen(m, 'mobile')
    for (const [width, height] of [
      [390, 844],
      [360, 740],
      [320, 660],
      [811, 720],
      [981, 730],
      [1151, 720],
      [1261, 800],
      [768, 1024],
      [1280, 720],
      [1920, 1080],
    ]) {
      await m.setViewportSize({ width, height })
      await m.waitForTimeout(200)
      const clips = await m.evaluate(() =>
        [
          ...document.querySelectorAll(
            'header button,header a,footer button,#wallet button,#controls button,#overview button',
          ),
        ]
          .filter((b) => {
            const r = b.getBoundingClientRect()
            return r.x < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.y < 0
          })
          .map((b) => b.outerHTML.slice(0, 75)),
      )
      assert.deepEqual(clips, [], width + 'px ' + clips)
      assert.ok(
        await m.evaluate(() => {
          const rect = (s) => document.querySelector(s).getBoundingClientRect()
          const n = rect('nav')
          const free =
            n.y >= rect('.brand').bottom || (n.x >= rect('.brand').right && n.right <= rect('.tools').x)
          return (
            free &&
            [...document.querySelectorAll('.tab')].every((t) => t.scrollWidth <= t.clientWidth + 1)
          )
        }),
        width + 'px navigation overlap',
      )
      await m.locator('[data-act="panel:Build"]').click()
      assert.ok(
        await m.evaluate(() => {
          const el = document.querySelector('#panel .scroll')
          return el.scrollWidth <= el.clientWidth + 1
        }),
        width + 'px construction overflow',
      )
      await m.locator('[data-act="close"]').click()
    }
    await m.setViewportSize({ width: 390, height: 844 })
    await m.locator('.actions [data-act="panel:Orders"]').click()
    await m.locator('[data-act="go:CHE"]').click()
    await m.locator('#panel button').filter({ hasText: 'Integrate' }).click()
    await m.locator('[data-act="panel:Build"]').click()
    assert.equal(await m.inputValue('#construction-country'), 'CHE')
    await m.selectOption('#construction-country', 'FRA')
    await m.locator('.catalog').filter({ hasText: 'Industrial park' }).click()
    await m.selectOption('#construction-country', 'CHE')
    assert.ok(await m.locator('.catalog').filter({ hasText: 'Naval base' }).isDisabled())
    await m.locator('.catalog').filter({ hasText: 'Trade hub' }).click()
    await m.locator('[data-act="works"]').click()
    assert.match(await m.innerText('#panel'), /Building · 2/)
    await m.locator('.row[data-act="build:CHE"]').click()
    await m.locator('.end').click()
    assert.match(await m.innerText('.installed'), /Trade hub/)
    await m.selectOption('#construction-country', 'FRA')
    assert.match(await m.innerText('.working'), /1 turn left/)
    await m.waitForSelector('#notification.show', { state: 'detached', timeout: 5500 })
    await screen(m, 'phone')
    assert.match(await m.innerText('.date'), /February/)
    await m.close()
    const fallback = await b.newPage({ viewport: { width: 1100, height: 720 } })
    await fallback.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args)
      }
    })
    await fallback.goto(root + 'index.html')
    await fallback.click('#picker [data-act=start]')
    await fallback.locator('body[data-ready]').waitFor()
    assert.ok(await fallback.locator('#earth').isHidden())
    await fallback.mouse.click(500, 360)
    await fallback.locator('#panel').waitFor()
    assert.match(await fallback.innerText('#panel'), /France/)
    await fallback.locator('[data-act="build:FRA"]').click()
    await fallback.locator('.catalog').filter({ hasText: 'Fortifications' }).click()
    await fallback.locator('.end').click()
    assert.match(await fallback.innerText('.working'), /1 turn left/)
    await fallback.keyboard.press('a')
    assert.equal(await fallback.inputValue('#air-home'), 'FRA')
    assert.match(await fallback.innerText('.path-list'), /Capital/)
    await fallback.keyboard.press('d')
    assert.ok(await fallback.locator('#contact').isVisible())
    await fallback.keyboard.press('l')
    await fallback.fill('#console-input', 'status')
    await fallback.press('#console-input', 'Enter')
    assert.match(await fallback.innerText('#log-rows'), /credits/)
    await fallback.keyboard.press('Escape')
    await fallback.keyboard.press('s')
    await fallback.locator('.track-cell').first().waitFor()
    assert.equal(await fallback.inputValue('#sig-target'), 'BEL')
    await fallback.close()
    console.log('Canvas fallback passed without WebGL.')
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
    console.log('Ten viewport checks and mobile orders passed. No external requests or page errors.')
  }
} finally {
  await b.close()
  if (!shots) fs.rmSync(path, { recursive: true, force: true })
}
