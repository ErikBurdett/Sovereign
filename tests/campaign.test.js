import { setStrength } from '../src/divisions.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { ids, regions, modern, calendar } from '../src/modern.js'
import {
  fresh,
  quote,
  execute,
  power,
  owned,
  orders,
  income,
  pact,
  endTurn,
  visible,
  decide,
  ranking,
  continueWorld,
} from '../src/engine.js'
import { play } from './playthrough.js'

test('one connected world, including islands and the date line', () => {
  const visited = new Set(['FRA'])
  for (const id of visited) {
    for (const n of regions[id].near) {
      assert.ok(regions[n].near.includes(id))
      assert.notEqual(id, n)
      visited.add(n)
    }
  }
  assert.equal(ids.length, 177)
  assert.equal(visited.size, ids.length)
  assert.equal(calendar(13), 'January 2028')
})
test('every starting power has an opening move', () => {
  for (const p of Object.keys(modern.powers)) {
    const s = fresh(p)
    assert.equal(ranking(s).length, 20)
    assert.deepEqual(owned(s), [p])
    assert.ok(regions[p].near.some((id) => quote(s, { kind: 'attack', id, from: p, units: 8 }).ok))
  }
})
test('invalid and unaffordable orders are atomic', () => {
  const s = fresh()
  for (const a of [
    { kind: 'attack', from: 'FRA', id: 'BEL', units: 12 },
    { kind: 'attack', from: 'FRA', id: 'BEL', units: 0 },
    { kind: 'attack', from: 'FRA', id: 'BEL', units: 1.5 },
    { kind: 'attack', from: 'FRA', id: 'USA', units: 4 },
    { kind: 'move', id: 'DEU', from: 'FRA', units: 4 },
    { kind: 'join', id: 'DEU' },
    { kind: 'recruit', id: 'DEU' },
    { kind: 'build', id: 'FRA', key: 'missing' },
    { kind: 'research', key: 'shields' },
    { kind: 'trade', id: 'BEL' },
  ]) {
    const before = structuredClone(s)
    assert.equal(execute(s, a).ok, false)
    assert.deepEqual(s, before)
  }
  for (let i = 0; i < 3; i++) assert.ok(execute(s, { kind: 'recruit', id: 'FRA' }).ok)
  assert.equal(quote(s, { kind: 'scan', id: 'USA' }).ok, false)
})
test('recon and orbital imaging uncover distant forces, temporary boost expires', () => {
  const s = fresh()
  assert.equal(visible(s, 'USA'), false)
  const start = power(s, 'USA', 'FRA', 10).attack
  execute(s, { kind: 'scan', id: 'USA' })
  assert.ok(visible(s, 'USA'))
  assert.equal(power(s, 'USA', 'FRA', 10).attack, start * 1.25)
  for (let i = 0; i < 3; i++) endTurn(s)
  assert.equal(visible(s, 'USA'), false)
  assert.ok(execute(s, { kind: 'research', key: 'sensors' }).ok)
  assert.ok(visible(s, 'USA'))
})
test('peaceful integration retains troops and enables transfers', () => {
  const s = fresh(),
    n = s.map.CHE.units
  assert.ok(execute(s, { kind: 'join', id: 'CHE' }).ok)
  assert.equal(s.map.CHE.units, n)
  assert.ok(execute(s, { kind: 'move', id: 'CHE', from: 'FRA', units: 4 }).ok)
  assert.equal(s.map.CHE.units, n + 4)
  assert.equal(s.map.FRA.units, 8)
})
test('attacks resolve with garrisons and losses on both outcomes', () => {
  const s = fresh()
  assert.equal(execute(s, { kind: 'attack', id: 'DEU', from: 'FRA', units: 1 }).won, false)
  assert.equal(s.map.FRA.units, 11)
  assert.equal(execute(s, { kind: 'attack', id: 'BEL', from: 'FRA', units: 9 }).won, true)
  assert.equal(s.map.BEL.owner, 'FRA')
  assert.equal(s.map.FRA.units, 2)
  assert.ok(s.map.BEL.units > 0 && s.map.BEL.units < 9)
})
test('trade income and ceasefire are bilateral and expire', () => {
  const s = fresh(),
    n = income(s).credits
  execute(s, { kind: 'trade', id: 'GBR' })
  assert.equal(pact(s, 'GBR', 'FRA'), 5)
  assert.equal(income(s).credits, n + 8)
  assert.equal(income(s, 'GBR').credits, n + 8)
  assert.equal(quote(s, { kind: 'attack', from: 'GBR', id: 'FRA', units: 2 }, 'GBR').ok, false)
  for (let i = 0; i < 5; i++) {
    decide(s, 1)
    endTurn(s)
  }
  assert.equal(pact(s, 'GBR', 'FRA'), 0)
})
test('logistics removes the sea surcharge, operations expand', () => {
  const s = fresh(),
    f = s.factions.FRA
  const a = { kind: 'attack', id: 'GBR', from: 'FRA', units: 2 }
  assert.equal(quote(s, a).cost.credits, 22)
  f.science = 100
  for (const key of ['robotics', 'logistics']) assert.ok(execute(s, { kind: 'research', key }).ok)
  assert.equal(orders(f), 4)
  assert.equal(f.orders, 3)
  assert.equal(quote(s, a).cost.credits, 10)
})
test('building slots, incomes and research prerequisites matter', () => {
  const s = fresh()
  const n = income(s).industry
  for (const key of ['factory', 'fort', 'lab'])
    assert.ok(execute(s, { kind: 'build', id: 'FRA', key }).ok)
  assert.equal(income(s).industry, n)
  assert.equal(quote(s, { kind: 'build', id: 'FRA', key: 'bank' }).ok, false)
  endTurn(s)
  assert.equal(income(s).industry, n)
  assert.equal(income(s, s.player, true).industry, n + 6)
  endTurn(s)
  assert.equal(income(s).industry, n + 6)
  execute(s, { kind: 'research', key: 'grid' })
  assert.equal(income(s).industry, n + 12)
})
test('save and resume produce identical AI decisions with event required', () => {
  const a = fresh(),
    b = JSON.parse(JSON.stringify(a))
  for (let i = 0; i < 4; i++) {
    endTurn(a)
    endTurn(b)
  }
  assert.deepEqual(a, b)
  assert.equal(a.turn, 5)
  assert.equal(quote(a, { kind: 'recruit', id: 'FRA' }).reason, 'Resolve the cabinet decision')
  endTurn(a)
  assert.deepEqual(a, b)
  assert.ok(a.feed.some((e) => e.actor !== a.player))
  decide(a, 0)
  endTurn(a)
  assert.equal(a.turn, 6)
})
test('Spain’s research opening can also lose on standings to Nigeria at the deadline', () => {
  const s = play('ESP', 'Standard', 2027)
  assert.equal(s.turn, modern.turns)
  assert.equal(s.outcome.winner, 'NGA')
  assert.equal(ranking(s)[0].p, 'NGA')
})
test('the Spanish research opening takes the objective against coordinated rivals', () => {
  const s = play('ESP', 'Standard', 2030)
  assert.equal(s.turn, 35)
  assert.equal(s.outcome.winner, 'ESP')
  assert.equal(owned(s).length, modern.target)
})
test('complete legal standard campaign and optional continued play', () => {
  const s = play('ESP', 'Standard', 2027, 'air')
  assert.equal(s.turn, 25)
  assert.equal(s.outcome.winner, 'ESP')
  assert.equal(owned(s).length, modern.target)
  const snapshot = structuredClone(s)
  endTurn(s)
  assert.deepEqual(s, snapshot)
  assert.ok(continueWorld(s))
  assert.equal(s.outcome, null)
  endTurn(s)
  assert.equal(s.turn, snapshot.turn + 1)
})
test('turn limit scores standings and a losing power cannot continue', () => {
  const s = play('FRA')
  assert.equal(s.turn, modern.turns)
  assert.equal(s.outcome.winner, ranking(s)[0].p)
  assert.equal(continueWorld(s), false)
})
test('losing the last territory ends the campaign immediately', () => {
  const s = fresh()
  setStrength(s, 'FRA', 1)
  assert.equal(execute(s, { kind: 'attack', from: 'DEU', id: 'FRA', units: 11 }, 'DEU').won, true)
  assert.equal(s.outcome.winner, 'DEU')
  assert.equal(owned(s).length, 0)
})
