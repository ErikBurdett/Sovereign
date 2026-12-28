import test from 'node:test'
import assert from 'node:assert/strict'
import { modern, regions, ids, majorIds, activePowers } from '../src/modern.js'
import {
  fresh,
  quote,
  execute,
  endTurn,
  ranking,
  restore,
  income,
  owned,
  color,
} from '../src/engine.js'
import { objective } from '../src/objectives.js'
import { openArchive } from '../src/log-store.js'
import { timeline } from '../src/review-data.js'
import { activityView, defaults, readFilters } from '../src/flows.js'
import flags from '../assets/flags.json' with { type: 'json' }
import atlas from '../assets/borders.json' with { type: 'json' }

test('All 177 starts have a flag, a unique map color, connected objectives and legal moves', () => {
  const polygons = new Set(atlas.objects.land.geometries.map((g) => g.properties.id))
  assert.equal(new Set(ids.map(color)).size, 177)
  for (const p of ids) {
    assert.ok(flags[p] && polygons.has(p), p)
    assert.match(color(p), /^#[a-f0-9]{6}$/)
    const s = fresh(p)
    assert.equal(s.map[p].owner, p)
    assert.deepEqual(owned(s), [p])
    assert.equal(s.map[p].roster.length, 12)
    assert.equal(ranking(s).length, modern.powers[p] ? 20 : 21)
    assert.equal(s.factions[p].orders, 3)
    const [a, b, building] = modern.objectives.regions[p]
    assert.equal(new Set([p, a, b]).size, 3)
    assert.ok(regions[p].near.includes(a))
    assert.ok(regions[p].near.includes(b) || regions[a].near.includes(b))
    if (building === 'port') assert.ok(regions[a].sea.length)
    for (const key of ['develop', 'reach']) assert.equal(objective(s, key).ready, false)
    assert.ok(quote(s, { kind: 'attack', from: p, id: a, units: 8 }).ok, p)
    assert.ok(restore(structuredClone(s)), p)
  }
  assert.equal(majorIds.length, 20)
  assert.throws(() => fresh('ZZZ'), /Unknown nation/)
})
test('Every minor can build, receive income, refill orders and save after an AI turn', () => {
  for (const p of ids.filter((p) => !modern.powers[p])) {
    const s = fresh(p)
    assert.ok(execute(s, { kind: 'build', id: p, key: 'lab' }).ok, p)
    const before = s.factions[p].credits
    const earnings = income(s).credits
    endTurn(s)
    assert.equal(s.turn, 2, p)
    assert.ok(s.factions[p].credits >= before + earnings, p)
    assert.equal(s.factions[p].orders, 3, p)
    assert.ok(s.map[p].buildings.includes('lab'), p)
    assert.ok(restore(structuredClone(s)), p)
  }
})
test('Minor campaigns record ranked history, trade and active filters without altering other campaigns', async () => {
  const s = fresh('BEL')
  const archive = await openArchive(() => {})
  await archive.attach(s, 'New campaign')
  assert.ok(execute(s, { kind: 'trade', id: 'DEU' }).ok)
  assert.ok(execute(s, { kind: 'attack', from: 'BEL', id: 'LUX', units: 9 }).ok)
  const rows = archive.current()
  assert.equal(readFilters({ nation: 'BEL' }).nation, 'BEL')
  const map = activityView(s, rows, { ...defaults(), nation: 'BEL' })
  assert.ok(map.items.some((item) => item.type === 'attack'))
  const history = timeline(rows)
  assert.equal(history[0].owners.BEL, 'BEL')
  assert.equal(history[0].board.length, 21)
  assert.equal(history.at(-1).board.find((row) => row.p === 'BEL').engaged, 1)
  assert.ok(restore(structuredClone(s)))
  assert.equal(fresh().map.BEL.owner, null)
  assert.equal(activePowers('FRA').length, 20)
  const invalid = fresh()
  invalid.map.BEL.owner = 'BEL'
  assert.equal(restore(invalid), undefined)
  invalid.factions.BEL = s.factions.BEL
  assert.equal(restore(invalid), undefined)
})
