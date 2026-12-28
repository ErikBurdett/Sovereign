import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, restore, execute, decide, endTurn } from '../src/engine.js'
import { readEvent, validArchive } from '../src/records.js'
import { openArchive } from '../src/log-store.js'
import { offlineHTML } from '../tools/html.mjs'

test('Reload rejects invalid state and unexpected types without losing a working checkpoint', () => {
  const base = fresh()
  for (const mutation of [
    (s) => (s.level = 'Unknown'),
    (s) => (s.turn = 0),
    (s) => (s.turn = '1'),
    (s) => (s.startSeed = -2),
    (s) => (s.seed = 2 ** 32),
    (s) => (s.event = 900),
    (s) => (s.factions.FRA.credits = '12'),
    (s) => (s.factions.DEU.industry = -1),
    (s) => (s.factions.FRA.scans = { XYZ: 2 }),
    (s) => (s.feed[0].turn = {}),
    (s) => (s.history = [178]),
    (s) => (s.outcome = { winner: 'FRA', reason: [] }),
    (s) => (s.map.extra = {}),
  ]) {
    const bad = structuredClone(base)
    mutation(bad)
    assert.equal(restore(bad), undefined)
  }
  assert.deepEqual(restore(structuredClone(base)), base)
})

test('Archive reads keep valid text and retain the positions of unreadable records', async () => {
  const s = fresh()
  const archive = await openArchive(() => {})
  await archive.attach(s, 'New campaign')
  execute(s, { kind: 'attack', from: 'FRA', id: 'BEL', units: 8 })
  execute(s, { kind: 'attack', from: 'FRA', id: 'LUX', units: 3, support: [{ from: 'BEL', units: 4 }] })
  const rows = archive.current()
  const campaign = archive.campaigns.get(archive.active)
  assert.ok(validArchive(campaign))
  assert.ok(!validArchive({ ...campaign, latest: 0 }))
  assert.ok(!validArchive({ ...campaign, id: 'invalid id' }))
  const fight = rows.find((r) => r.contact)
  const text = 'Command <sample> & "notes"'
  const checked = [
    null,
    { ...fight, contact: { ...fight.contact, sent: [0] } },
    { ...fight, frame: { board: [] } },
    { ...fight, text },
  ].map(readEvent)
  assert.ok(checked.slice(0, 3).every((r) => r.kind === 'report' && !r.action))
  assert.equal(checked[3].text, text)
  assert.ok(rows.every((e) => readEvent(e) === e))
})

test('The complete 60-turn campaign remains readable through each validation step', async () => {
  const s = fresh('ZAF', 'Standard', 2036)
  const archive = await openArchive(() => {})
  await archive.attach(s, 'New campaign')
  execute(s, { kind: 'build', id: 'ZAF', key: 'lab' })
  while (!s.outcome) {
    if (s.event !== null) decide(s, 0)
    endTurn(s)
    assert.ok(restore(structuredClone(s)), 'turn ' + s.turn)
  }
  assert.equal(s.turn, 60)
  for (const row of archive.current())
    assert.ok(readEvent(row) === row, 'turn ' + row.turn + ' ' + row.kind + ' ' + row.action?.kind)
})

test('Only the configured hosted journal admits measurement. Active pages have a top-level guard', () => {
  const html = '<html><head><meta charset="utf-8"></head><body><script>void 0</script></body></html>'
  assert.throws(() => offlineHTML(html, { metrics: true }))
  const protectedPage = offlineHTML(html, { topLevel: true })
  assert.match(protectedPage, /window.self === window.top/)
  assert.doesNotMatch(protectedPage, /https:|unsafe-eval/)
  for (const directive of [
    'connect-src',
    'object-src',
    'frame-src',
    'worker-src',
    'base-uri',
    'form-action',
    'script-src-attr',
  ])
    assert.ok(protectedPage.includes(directive + " 'none'"))
  const hosted = offlineHTML(html, { hosted: true, metrics: true, topLevel: true })
  assert.doesNotMatch(hosted, /https:\/\/\*\.google\.com/)
})
