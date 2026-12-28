import { setStrength } from '../src/divisions.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { quote, execute, power, fresh, income, endTurn, decide, restore, pact } from '../src/engine.js'
import { mission, lanes, seaIncome, blockaders } from '../src/navy.js'
import { regions } from '../src/modern.js'
import { endpoints, laneCamera } from '../src/sea-map.js'

const attack = { kind: 'attack', from: 'FRA', id: 'GBR', units: 6 }
const deploy = (id = 'FRA', key = 'GBR') => ({ kind: 'deploy', id, key })
const channel = () => {
  const s = fresh()
  s.map.FRA.buildings.push('port')
  return s
}
const order = (s, a, actor = s.player) => {
  const q = quote(s, a, actor)
  assert.ok(q.ok, q.reason)
  const r = execute(s, a, actor)
  assert.ok(r.ok)
  return r
}
const reject = (s, a, reason) => {
  const previous = structuredClone(s)
  const r = execute(s, a)
  assert.equal(r.ok, false)
  assert.match(r.reason, reason)
  assert.deepEqual(previous, s)
}
test('all 69 lanes have reversible endpoints, including the date line', () => {
  assert.equal(lanes.length, 69)
  for (const [a, b] of lanes) {
    assert.ok(regions[b].sea.includes(a))
    assert.deepEqual(endpoints(a, b), endpoints(b, a).reverse())
    const camera = laneCamera(a, b, 1440, 900, false)
    assert.ok(Math.abs(camera.lon) <= 180 && Math.abs(camera.lat) < 90 && camera.alt > 0)
  }
  assert.ok(Math.abs(laneCamera('RUS', 'USA', 1440, 900, false).lon) > 145)
})
test('deployment requires a completed friendly base, a sea link, resources and an order', () => {
  const s = fresh()
  order(s, { kind: 'build', id: 'FRA', key: 'port' })
  reject(s, deploy(), /Complete/)
  order(s, { kind: 'rush', id: 'FRA', key: 'port' })
  reject(s, deploy('GBR', 'FRA'), /territory/)
  reject(s, deploy('FRA', 'DEU'), /sea route/)
  const f = s.factions.FRA
  f.industry = 2
  reject(s, deploy(), /industry/)
  f.industry = 20
  const before = structuredClone(f)
  order(s, deploy())
  assert.deepEqual([f.credits, f.industry, f.orders], [before.credits - 12, 16, before.orders - 1])
  reject(s, deploy(), /station/)
  f.orders = 0
  order(s, { kind: 'recall', id: 'FRA' })
  assert.equal(f.orders, 0)
  assert.equal(s.map.FRA.patrol, null)
  reject(s, { kind: 'recall', id: 'FRA' }, /already/)
  reject(s, deploy(), /orders/)
})
test('blockade affects exactly one route and the receiving economy, with matching combat and preview', () => {
  const s = channel()
  const credits = income(s, 'GBR').credits
  setStrength(s, 'GBR', 7)
  const old = income(s, 'GBR').credits
  assert.ok(old > credits)
  order(s, deploy())
  assert.equal(mission(s, 'FRA', 'GBR'), 'blockade')
  assert.equal(income(s, 'GBR').credits, old - 8)
  assert.equal(quote(s, attack).cost.credits, 10)
  const plan = power(s, 'GBR', 'FRA', 6, 'FRA')
  assert.equal(plan.attack, 9.3)
  assert.equal(plan.defense, 10)
  assert.equal(plan.losses, 5)
  assert.equal(power(s, 'FRA', 'GBR', 6, 'GBR').defense, 18.6)
  assert.equal(power(s, 'FRA', 'DEU', 6, 'DEU').defense, 15)
  assert.equal(power(s, 'BEL', 'FRA', 6, 'FRA').attack, 6)
  const result = order(s, { ...attack, units: 11 })
  assert.equal(result.won, true)
  assert.equal(s.map.GBR.units, 11 - plan.losses)
  assert.equal(mission(s, 'FRA', 'GBR'), 'escort')
  assert.equal(seaIncome(s, 'FRA'), 6)
  assert.equal(quote(s, { kind: 'move', id: 'FRA', from: 'GBR', units: 2 }).cost.credits, 4)
})
test('a responding fleet contests a blockade until recall or a change of station', () => {
  const s = channel()
  s.map.GBR.buildings = ['port']
  order(s, deploy('GBR', 'FRA'), 'GBR')
  assert.deepEqual(blockaders(s, 'FRA'), ['GBR'])
  assert.equal(s.feed[0].urgent, true)
  order(s, deploy())
  assert.deepEqual(blockaders(s, 'FRA'), [])
  assert.equal(mission(s, 'FRA', 'GBR'), 'contested')
  assert.equal(quote(s, attack).cost.credits, 22)
  assert.equal(power(s, 'GBR', 'FRA', 6, 'FRA').attack, 7.5)
  assert.deepEqual(restore(structuredClone(s)), s)
  order(s, deploy('GBR', 'ISL'), 'GBR')
  assert.equal(mission(s, 'FRA', 'GBR'), 'blockade')
  assert.equal(seaIncome(s, 'GBR'), 6 - 8)
  assert.equal(mission(s, 'GBR', 'FRA'), null)
})
test('a trade pact replaces hostile effects with escort income and expires on schedule', () => {
  const s = channel()
  order(s, deploy())
  order(s, { kind: 'trade', id: 'GBR' })
  assert.equal(mission(s, 'FRA', 'GBR'), 'escort')
  assert.equal(seaIncome(s, 'GBR'), 0)
  assert.equal(seaIncome(s, 'FRA'), 6)
  reject(s, attack, /pact/)
  s.turn += 5
  assert.equal(pact(s, 'FRA', 'GBR'), 0)
  assert.equal(mission(s, 'FRA', 'GBR'), 'blockade')
  assert.equal(seaIncome(s, 'GBR'), -8)
})
test('escort income is paid at turn end, with no double coverage between friendly ports', () => {
  const s = channel()
  s.map.GBR.owner = 'FRA'
  s.map.GBR.buildings = ['port']
  order(s, deploy())
  reject(s, deploy('GBR', 'FRA'), /Already covered/)
  const forecast = income(s, 'FRA', true)
  const f = s.factions.FRA,
    before = f.credits
  endTurn(s)
  assert.equal(f.credits, before + forecast.credits)
  assert.equal(mission(s, 'FRA', 'GBR'), 'escort')
  assert.equal(quote(s, { kind: 'move', id: 'GBR', from: 'FRA', units: 2 }).cost.credits, 4)
})
test('a fleet stands down if its base falls or is demolished, even during a base upgrade', () => {
  const s = channel()
  order(s, deploy())
  const captured = structuredClone(s)
  order(s, { kind: 'demolish', id: 'FRA', key: 'port' })
  assert.equal(s.map.FRA.patrol, null)
  assert.equal(seaIncome(s, 'GBR'), 0)
  captured.factions.FRA.tech.push('precision')
  order(captured, { kind: 'upgrade', key: 'port', id: 'FRA' })
  assert.equal(mission(captured, 'FRA', 'GBR'), 'blockade')
  setStrength(captured, 'DEU', 90)
  order(captured, { kind: 'attack', id: 'FRA', from: 'DEU', units: 80 }, 'DEU')
  assert.equal(captured.map.FRA.patrol, null)
  assert.deepEqual(captured.map.FRA.buildings, ['port'])
  assert.equal(seaIncome(captured, 'GBR'), 0)
})
test('legacy construction queues survive migration and malformed fleet assignments are rejected', () => {
  const s = channel()
  order(s, { kind: 'build', key: 'factory', id: 'FRA' })
  const archived = structuredClone(s)
  archived.version = 2
  for (const site of Object.values(archived.map)) delete site.patrol
  const migrated = restore(archived)
  assert.ok(migrated.local)
  assert.deepEqual({ ...migrated, local: null }, { ...s, roles: {} })
  order(s, deploy())
  const copy = restore(JSON.parse(JSON.stringify(s)))
  endTurn(s)
  endTurn(copy)
  assert.deepEqual(copy, s)
  for (const bad of ['DEU', 'FRA', 'XXX', false, undefined]) {
    const invalid = structuredClone(s)
    invalid.map.FRA.patrol = bad
    assert.equal(restore(invalid), undefined)
  }
  s.map.FRA.buildings = []
  assert.equal(restore(s), undefined)
})
test('an AI power can counter a blockade with a fleet from its own shore', () => {
  const s = channel()
  s.map.GBR.buildings = ['port']
  order(s, deploy())
  endTurn(s)
  assert.equal(mission(s, 'GBR', 'FRA'), 'contested')
  const copy = restore(structuredClone(s))
  for (let i = 0; i < 8; i++) {
    for (const g of [s, copy]) {
      if (g.event !== null) decide(g, 1)
      endTurn(g)
    }
  }
  assert.deepEqual(s, copy)
})
