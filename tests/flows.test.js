import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, execute, income, quote, restore, endTurn } from '../src/engine.js'
import { observe } from '../src/activity.js'
import { defaults, types, activityView, readFilters } from '../src/flows.js'
import { arcPoints, plotFlows } from '../src/flow-map.js'
import { nextDiplomacy, withdraw, hostilities } from '../src/politics.js'
import { parseCommand } from '../src/commands.js'

function game() {
  const s = fresh(),
    rows = []
  observe(s, (r) => rows.push(r))
  const view = (options = {}) => activityView(s, rows, { ...defaults(), active: types, ...options })
  const run = (cmd, p) => {
    const result = execute(s, parseCommand(cmd).action, p)
    assert.ok(result.ok, result.reason)
  }
  return { s, rows, view, run }
}
test('A power can impose and lift one sanction, including during a war. An invitation cannot bypass the restriction', () => {
  const { s, run, view } = game()
  const a = income(s).credits,
    b = income(s, 'DEU').credits
  s.proposal = { from: 'DEU', until: 3 }
  run('sanction DEU')
  assert.equal(s.proposal, null)
  assert.equal(s.factions.FRA.orders, 2)
  assert.equal(s.factions.FRA.influence, 28)
  assert.equal(income(s).credits, a - 2)
  assert.equal(income(s, 'DEU').credits, b - 8)
  assert.equal(view({ nation: 'DEU' }).counts.sanctions, 1)
  for (const command of ['trade DEU', 'alliance DEU', 'sanction ESP', 'sanction FRA', 'lift ITA'])
    assert.ok(!quote(s, parseCommand(command).action).ok)
  assert.deepEqual(restore(structuredClone(s)), s)
  run('lift DEU')
  assert.equal(s.factions.FRA.orders, 2)
  assert.equal(income(s).credits, a)
  run('trade DEU')
  assert.ok(!quote(s, { kind: 'sanction', id: 'DEU' }).ok)
  assert.equal(view().counts.trade, 1)
})
test('Sanctioned opponents can respond, measures expire after four collections or on defeat', () => {
  const { s, run, rows } = game()
  run('attack FRA DEU 2')
  run('sanction DEU')
  endTurn(s)
  assert.equal(s.sanctions.DEU.target, 'FRA')
  assert.equal(s.sanctions.FRA.until, 5)
  assert.ok(rows.some((r) => r.actor === 'DEU' && r.action?.kind === 'sanction' && !r.hidden))
  const copy = structuredClone(s)
  withdraw(copy, 'DEU')
  assert.deepEqual(copy.sanctions, {})
  for (s.turn = 2; s.turn <= 5; s.turn++) {
    nextDiplomacy(s, () => {})
    assert.equal(!!s.sanctions.FRA, s.turn < 5)
    assert.equal(Object.keys(s.hostilities).length, s.turn < 4 ? 1 : 0)
  }
  assert.ok(rows.some((r) => /Ceasefire/.test(r.text)))
})
test('Sanctions validate on load and migrate v7 without renumbering formations', () => {
  const s = fresh()
  s.version = 7
  delete s.sanctions
  const next = restore(s)
  assert.deepEqual(next.sanctions, {})
  for (const order of [
    null,
    { target: 'DEU', until: 6 },
    { target: 'DEU', until: 1 },
    { target: 'FRA', until: 2 },
    { target: 'BEL', until: 3 },
  ]) {
    const copy = structuredClone(next)
    copy.sanctions.FRA = order
    assert.equal(restore(copy), undefined)
  }
})
test('Wars follow borders and the ceasefire clock. Strike visibility includes age five, drops at six and survives capture', () => {
  const { s, run, rows, view } = game()
  run('attack FRA DEU 1')
  run('attack FRA BEL 8')
  assert.equal(s.map.BEL.owner, 'FRA')
  assert.equal(view().counts.attack, 2)
  const items = view({ nation: 'DEU', active: ['war', 'attack'] }).items
  assert.equal(items.length, 2)
  assert.equal(items[0].from, 'FRA')
  assert.equal(items[0].other, 'DEU')
  const plot = plotFlows(s, items)
  assert.ok(plot.borders.some((path) => path.length > 10))
  assert.equal(plot.routes.length, 2)
  s.turn = 3
  hostilities(s, 'FRA', 'DEU')
  assert.equal(s.hostilities['DEU-FRA'], 6)
  s.turn = 6
  nextDiplomacy(s, () => {})
  assert.equal(view().counts.war, 0)
  assert.equal(view().counts.attack, 2)
  assert.equal(view({ period: 'now' }).counts.attack, 0)
  assert.equal(view().items[0].age, 5)
  s.turn = 7
  assert.equal(view().counts.attack, 0)
  assert.equal(view({ period: '1' }).counts.attack, 2)
  assert.ok(rows.some((r) => r.contact))
})
test('Current branch excludes abandoned orders, hidden intelligence, failed proposals and UI noise', () => {
  const { s, run, rows, view } = game()
  assert.ok(view().counts.channels > 0)
  run('attack FRA DEU 1')
  const first = rows.length
  run('scan BEL')
  run('scan POL', 'DEU')
  execute(s, { kind: 'attack', from: 'FRA', id: 'JPN', units: 3 })
  assert.equal(view({ period: 'all' }).items.length, 2)
  rows.push({ kind: 'system', rewindTo: first })
  const second = rows.length
  run('build FRA lab')
  rows.push({ kind: 'system', rewindTo: second })
  const list = view({ period: 'all' }).items
  assert.equal(list.length, 1)
  assert.equal(list[0].type, 'attack')
  assert.equal(rows[list[0].index].contact.to, 'DEU')
  assert.equal(view({ active: [] }).items.length, 0)
  assert.deepEqual(readFilters({ active: ['war', 'bogus', 'war'], nation: 'NOPE' }), {
    active: ['war'],
    nation: '',
    period: 'live',
  })
})
test('Repeated orders retain distinct replays and nation filtering follows the defending power after a capture', () => {
  const { s, run, view } = game()
  run('attack FRA DEU 1')
  run('attack FRA DEU 1')
  run('attack ESP FRA 1', 'ESP')
  const items = view({ active: ['attack'], nation: 'DEU' }).items
  assert.equal(items.length, 2)
  const group = plotFlows(s, items, items[1].key).routes
  assert.equal(group.length, 1)
  assert.equal(group[0].count, 2)
  assert.equal(group[0].index, 1)
  assert.equal(view({ active: ['attack'], nation: 'FRA' }).items.length, 3)
  s.map.DEU.owner = 'FRA'
  assert.equal(view({ period: 'all', nation: 'DEU' }).counts.attack, 2)
})
test('Map includes real supply, construction, recovery, proposals, agreements and missions, without private rival projects', () => {
  const { s, run, view } = game()
  run('attack FRA BEL 8')
  run('build FRA lab')
  run('scan CHE')
  s.map.DEU.queue = structuredClone(s.map.FRA.queue)
  s.proposal = { from: 'ITA', until: 3 }
  s.map.FRA.patrol = 'GBR'
  s.map.FRA.wing = { kind: 'cover', to: 'BEL' }
  const before = structuredClone(s)
  const { counts } = view()
  for (const k of ['works', 'stability', 'supply', 'attack', 'naval', 'air', 'intel', 'diplomacy'])
    assert.equal(counts[k], 1, k)
  assert.deepEqual(s, before)
  assert.equal(view({ nation: 'GBR' }).counts.naval, 1)
  assert.equal(view({ nation: 'DEU' }).counts.works, 0)
})
test('Geodesics cross the date line on the short side', () => {
  const points = arcPoints([179, 20], [-175, 21])
  assert.ok(points.every(([x, y]) => Math.abs(x) > 174 && y >= 19 && y <= 22))
  assert.ok(Math.abs(points.at(-1)[0] + 175) < 1e-6)
})
