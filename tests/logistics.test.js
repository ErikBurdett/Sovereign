import { setStrength } from '../src/divisions.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { execute, quote, fresh, restore, power, supplyRisk, endTurn, decide } from '../src/engine.js'
import { supply, trace, reach, flightPlan } from '../src/logistics.js'

function campaign() {
  const s = fresh()
  s.map.FRA.buildings = ['airfield', 'port']
  return s
}
const fly = (kind, key, id = 'FRA') => ({ kind, id, key })
const move = (s, a, actor = s.player) => {
  const result = execute(s, a, actor)
  assert.ok(result.ok, result.reason)
  return result
}
const illegal = (s, a, message) => {
  const before = structuredClone(s)
  const q = quote(s, a)
  assert.ok(!q.ok)
  assert.match(q.reason, message)
  assert.deepEqual(execute(s, a), q)
  assert.deepEqual(s, before)
}
function islands() {
  const s = campaign()
  for (const id of ['GBR', 'IRL']) s.map[id].owner = 'FRA'
  return s
}
test('an unescorted landing isolates a garrison until a supply line opens', () => {
  const s = islands()
  const recruit = { kind: 'recruit', id: 'GBR' }
  assert.deepEqual([...supply(s).keys()], ['FRA'])
  assert.deepEqual(quote(s, recruit).cost, { orders: 1, credits: 30, industry: 16 })
  assert.equal(power(s, 'ISL', 'FRA', 10, 'GBR').attack, 8)
  move(s, fly('deploy', 'GBR'))
  assert.deepEqual(
    trace(supply(s), 'IRL').map((x) => x.via),
    ['capital', 'sea', 'land'],
  )
  assert.deepEqual(quote(s, recruit).cost, { orders: 1, credits: 20, industry: 12 })
  assert.equal(power(s, 'ISL', 'FRA', 10, 'GBR').attack, 10)
  move(s, fly('recall'))
  assert.equal(supply(s).has('IRL'), false)
})
test('an escort can supply an island from either shore, while unconnected cycles stay isolated', () => {
  const s = islands()
  s.map.GBR.buildings = ['port', 'airfield']
  s.map.IRL.buildings = ['airfield']
  s.map.IRL.wing = { kind: 'airlift', to: 'GBR' }
  s.map.GBR.wing = { kind: 'airlift', to: 'IRL' }
  assert.deepEqual([...supply(s).keys()], ['FRA'])
  illegal(s, fly('cover', 'IRL', 'GBR'), /Restore supply/)
  move(s, fly('deploy', 'FRA', 'GBR'))
  assert.deepEqual(
    trace(supply(s), 'IRL').map((x) => x.id),
    ['FRA', 'GBR', 'IRL'],
  )
  move(s, fly('cover', 'IRL', 'GBR'))
  s.map.ISL.owner = 'USA'
  assert.equal(power(s, 'IRL', 'USA', 3, 'ISL').modifiers.intercept, 25)
  move(s, fly('recall', undefined, 'GBR'))
  assert.equal(power(s, 'IRL', 'USA', 3, 'ISL').modifiers.intercept, 0)
})
test('supply reroutes across land and follows the relocated seat of government', () => {
  const s = campaign()
  for (const id of ['BEL', 'DEU', 'NLD']) s.map[id].owner = 'FRA'
  const first = trace(supply(s), 'NLD')
  assert.equal(first.length, 3)
  s.map[first[1].id].owner = null
  const alternate = trace(supply(s), 'NLD')
  assert.equal(alternate.length, 3)
  assert.notEqual(first[1].id, alternate[1].id)
  s.map.FRA.owner = 'ESP'
  assert.equal(supply(s).size, 2)
  assert.equal(trace(supply(s), 'NLD')[0].via, 'capital')
})
test('assignments require a completed friendly airfield, an eligible destination and resources', () => {
  const s = fresh()
  move(s, fly('build', 'airfield'))
  illegal(s, fly('cover', 'BEL'), /Complete/)
  move(s, fly('rush', 'airfield'))
  illegal(s, fly('cover', 'FRA', 'DEU'), /your territory/)
  illegal(s, fly('cover', 'XXX'), /range/)
  illegal(s, fly('cover', 'NLD'), /range/)
  illegal(s, fly('airlift', 'GBR'), /friendly/)
  illegal(s, fly('airlift', 'FRA'), /friendly/)
  illegal(s, fly('standDown'), /standby/)
  const f = s.factions.FRA
  f.industry = 3
  illegal(s, fly('cover', 'BEL'), /industry/)
  f.industry = 10
  const credits = f.credits
  move(s, fly('cover', 'BEL'))
  assert.deepEqual([f.credits, f.industry, f.orders], [credits - 10, 6, 1])
  illegal(s, fly('cover', 'BEL'), /already/)
  f.orders = 0
  illegal(s, fly('cover', 'FRA'), /orders/)
  move(s, fly('standDown'))
  assert.equal(f.orders, 0)
})
test('air cover works over contested waters and switches to defense after a landing', () => {
  const s = campaign()
  s.map.GBR.buildings = ['port']
  move(s, fly('deploy', 'FRA', 'GBR'), 'GBR')
  move(s, fly('deploy', 'GBR'))
  move(s, fly('cover', 'GBR'))
  setStrength(s, 'FRA', 30)
  const b = power(s, 'GBR', 'FRA', 20, 'FRA')
  assert.equal(b.route.contested, true)
  assert.equal(b.modifiers.support, 0)
  assert.equal(b.modifiers.marines, 1.5)
  assert.equal(b.modifiers.artillery, 1)
  assert.equal(b.attack, 33.75)
  assert.equal(b.odds, 1)
  assert.equal(move(s, { kind: 'attack', from: 'FRA', id: 'GBR', units: 20 }).won, true)
  assert.equal(s.map.GBR.units, 20 - b.losses)
  assert.equal(power(s, 'GBR', 'DEU', 5, 'NLD').modifiers.intercept, 25)
  assert.equal(power(s, 'BEL', 'FRA', 5, 'FRA').modifiers.air, 0)
})
test('upgrading an airfield improves range and only the strongest wing applies', () => {
  const s = campaign()
  s.map.BEL.owner = 'FRA'
  s.map.BEL.buildings = ['airfield']
  assert.equal(reach('FRA', 2).get('NLD'), 2)
  illegal(s, fly('cover', 'NLD'), /range/)
  s.map.FRA.upgrades = ['airfield']
  move(s, fly('cover', 'NLD'))
  move(s, fly('cover', 'NLD', 'BEL'))
  assert.equal(power(s, 'NLD', 'FRA', 10, 'BEL').attack, 14)
  move(s, fly('standDown'))
  assert.equal(power(s, 'NLD', 'FRA', 10, 'BEL').attack, 12.5)
})
test('one airlift feeds connected territory and warns before recall, reassignment or demolition', () => {
  const s = islands()
  move(s, fly('airlift', 'GBR'))
  assert.deepEqual(
    trace(supply(s), 'IRL').map((a) => a.via),
    ['capital', 'air', 'land'],
  )
  const original = structuredClone(s)
  for (const a of [fly('standDown'), fly('cover', 'GBR'), fly('demolish', 'airfield')]) {
    assert.deepEqual(supplyRisk(s, a), ['GBR', 'IRL'])
  }
  assert.deepEqual(s, original)
  assert.deepEqual(supplyRisk(s, fly('airlift', 'IRL')), [])
  move(s, fly('deploy', 'GBR'))
  assert.deepEqual(supplyRisk(s, fly('standDown')), [])
  move(s, fly('demolish', 'airfield'))
  assert.equal(s.map.FRA.wing, null)
  assert.deepEqual(supplyRisk(s, fly('recall')), ['GBR', 'IRL'])
})
test('capturing an airlift destination ends incoming cargo missions and grounds the captured wing', () => {
  const s = islands()
  s.map.GBR.buildings = ['airfield']
  move(s, fly('airlift', 'GBR'))
  move(s, fly('cover', 'IRL', 'GBR'))
  s.map.NLD.owner = 'DEU'
  setStrength(s, 'NLD', 80)
  assert.equal(move(s, { kind: 'attack', id: 'GBR', from: 'NLD', units: 75 }, 'DEU').won, true)
  assert.equal(s.map.FRA.wing, null)
  assert.equal(s.map.GBR.wing, null)
  assert.equal(supply(s).has('IRL'), false)
  assert.deepEqual(restore(structuredClone(s)), s)
})
test('v3 preserves active fleets and new saves validate the route and replay decisions', () => {
  const s = fresh()
  s.map.FRA.buildings = ['port']
  move(s, fly('deploy', 'GBR'))
  const old = structuredClone(s)
  old.version = 3
  for (const t of Object.values(old.map)) delete t.wing
  const migrated = restore(old)
  assert.ok(migrated.local)
  assert.deepEqual({ ...migrated, local: null }, { ...s, roles: {} })
  s.map.FRA.buildings.push('airfield')
  move(s, fly('cover', 'GBR'))
  const loaded = restore(JSON.parse(JSON.stringify(s)))
  for (let n = 0; n < 6; n++) {
    for (const game of [s, loaded]) {
      if (game.event !== null) decide(game, 0)
      endTurn(game)
    }
  }
  assert.deepEqual(loaded, s)
  for (const wing of [
    { kind: 'cover', to: 'JPN' },
    { kind: 'airlift', to: 'FRA' },
    { kind: 'invalid', to: 'GBR' },
    {},
  ]) {
    const bad = campaign()
    bad.map.FRA.wing = wing
    assert.equal(restore(bad), undefined)
  }
})
test('AI wings prioritize isolated positions and are assigned in a regular campaign', () => {
  const s = islands()
  const plan = flightPlan(s, 'FRA', supply(s))
  assert.equal(plan.kind, 'airlift')
  move(s, plan)
  assert.equal(supply(s).size, 3)
  const run = fresh()
  for (let i = 0; i < 14; i++) {
    if (run.event !== null) decide(run, 0)
    endTurn(run)
  }
  assert.ok(Object.values(run.map).some((t) => t.owner !== run.player && t.wing))
})
