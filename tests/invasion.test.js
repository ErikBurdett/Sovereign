import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, execute, battlePower, power, quote, restore, endTurn } from '../src/engine.js'
import { observe } from '../src/activity.js'
import { activityView, defaults } from '../src/flows.js'
import { parseCommand } from '../src/commands.js'
import { afterAction, setStrength, validRosters } from '../src/divisions.js'

function prepare() {
  const s = fresh(),
    rows = []
  observe(s, (r) => rows.push(r))
  s.map.BEL.owner = 'FRA'
  setStrength(s, 'BEL', 9)
  const action = parseCommand('/attack FRA DEU 8 BEL 6').action
  return { s, rows, action }
}
test('One combined battle, one cost per origin, one roll, one defending formation, one capture', () => {
  const { s, rows, action } = prepare()
  setStrength(s, 'DEU', 6)
  const seed = s.seed
  const battle = battlePower(s, action)
  assert.equal(battle.attack, 14)
  assert.equal(battle.defense, 9)
  assert.equal(battle.odds, 1)
  assert.deepEqual(quote(s, action), { ok: true, cost: { orders: 2, credits: 20 } })
  const result = execute(s, action)
  assert.ok(result.won)
  assert.equal(s.seed, (Math.imul(seed, 1664525) + 1013904223) >>> 0)
  assert.equal(s.factions.FRA.orders, 1)
  assert.equal(s.factions.FRA.credits, 100)
  assert.equal(s.map.DEU.units, 9)
  assert.equal(s.map.FRA.units, 4)
  assert.equal(s.map.BEL.units, 3)
  assert.equal(s.map.DEU.owner, 'FRA')
  const c = result.contact
  assert.deepEqual(
    c.columns.map((col) => col.attackLoss),
    [3, 2],
  )
  assert.deepEqual(c.sent.slice(0, 4), ['FRA-01', 'BEL-01', 'FRA-02', 'BEL-02'])
  assert.deepEqual(s.map.DEU.roster, c.sent.slice(5))
  assert.deepEqual(afterAction(c).target, s.map.DEU.roster)
  assert.ok(validRosters(s))
  assert.deepEqual(restore(structuredClone(s)), s)
  const hits = activityView(s, rows, defaults()).items.filter((r) => r.type === 'attack')
  assert.deepEqual(
    hits.map((r) => r.from),
    ['FRA', 'BEL'],
  )
  assert.equal(hits[0].index, hits[1].index)
  assert.equal(rows[hits[0].index].cost.orders, 2)
})
test('Repelled columns lose their own lead divisions, retain their reserves and honor named detachments', () => {
  const { s, action } = prepare()
  action.units = 2
  action.divisions = ['FRA-09', 'FRA-06']
  action.support = [{ from: 'BEL', units: 2, divisions: ['BEL-07', 'BEL-03'] }]
  const result = execute(s, action)
  assert.equal(result.won, false)
  assert.equal(result.contact.forecast.modifiers.armor, 1)
  assert.equal(s.map.DEU.units, 10)
  assert.ok(!s.map.FRA.roster.includes('FRA-09') && s.map.FRA.roster.includes('FRA-06'))
  assert.ok(!s.map.BEL.roster.includes('BEL-07') && s.map.BEL.roster.includes('BEL-03'))
  assert.equal(s.map.FRA.units, 11)
  assert.equal(s.map.BEL.units, 8)
  assert.ok(validRosters(s))
})
test('Mixed land and sea attacks charge crossing costs only where applicable and retain supply penalties', () => {
  const s = fresh('GBR')
  s.map.BEL.owner = 'GBR'
  setStrength(s, 'BEL', 8)
  const a = parseCommand('attack GBR FRA 7 BEL 4').action
  const forecast = battlePower(s, a)
  assert.deepEqual(quote(s, a).cost, { orders: 2, credits: 32 })
  assert.equal(
    forecast.attack,
    power(s, 'FRA', 'GBR', 7, 'GBR').attack + power(s, 'FRA', 'GBR', 4, 'BEL').attack,
  )
  assert.equal(forecast.columns[1].modifiers.isolation, 20)
  s.factions.GBR.tech = ['logistics']
  assert.equal(quote(s, a).cost.credits, 20)
})
test('Invalid origins, duplicates, pacts, empty reserves and insufficient aggregate funding are atomic', () => {
  const { s, action } = prepare()
  const reject = (a) => {
    const before = structuredClone(s)
    assert.equal(execute(s, a).ok, false)
    assert.deepEqual(s, before)
  }
  for (const support of [
    null,
    [null],
    [{ from: 'FRA', units: 2 }],
    [{ from: 'ESP', units: 2 }],
    [{ from: 'BEL', units: 9 }],
    [{ from: 'BEL', units: 1, divisions: ['FRA-02'] }],
  ])
    reject({ ...action, support })
  reject({ ...action, kind: 'move' })
  s.pacts['DEU-FRA'] = 4
  reject(action)
  s.pacts = {}
  s.factions.FRA.orders = 1
  reject(action)
  s.factions.FRA.orders = 2
  s.factions.FRA.credits = 19
  reject(action)
  assert.throws(() => parseCommand('attack FRA DEU 8 BEL'))
})
test('Three legal approaches require all three orders', () => {
  const { s } = prepare()
  s.map.CHE.owner = 'FRA'
  setStrength(s, 'CHE', 5)
  const a = parseCommand('attack FRA DEU 8 BEL 7 CHE 4').action
  assert.equal(battlePower(s, a).attack, 19)
  assert.ok(execute(s, a).ok)
  assert.equal(s.factions.FRA.orders, 0)
  assert.equal(s.factions.FRA.credits, 90)
  assert.ok(validRosters(s))
})
test('An AI nation launches a joint invasion when a single approach cannot beat the defenders', () => {
  const s = fresh('DEU', 'Veteran'),
    rows = []
  s.turn = 6
  s.map.BEL.owner = 'FRA'
  setStrength(s, 'BEL', 13)
  observe(s, (r) => rows.push(r))
  endTurn(s)
  const joint = rows.find((r) => r.actor === 'FRA' && r.action?.support)
  assert.ok(joint)
  assert.equal(joint.id, 'DEU')
  assert.equal(joint.cost.orders, 2)
  assert.equal(joint.contact.columns.length, 2)
  assert.ok(validRosters(s))
})
