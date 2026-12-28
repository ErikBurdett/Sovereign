import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  execute,
  restore,
  quote,
  income,
  power,
  battlePower,
  recommend,
  endTurn,
  decide,
} from '../src/engine.js'
import { modern, ids } from '../src/modern.js'
import { composition, setStrength } from '../src/divisions.js'
import { pathTo, projectCost, prerequisites } from '../src/technology.js'
import { recovery } from '../src/politics.js'
import { observe } from '../src/activity.js'
import { plan } from '../src/signal-panel.js'
import { airLink } from '../src/air-panel.js'
import { parseCommand, inspect } from '../src/commands.js'
import { activityView, defaults } from '../src/flows.js'
import locations from '../assets/positions.json' with { type: 'json' }
const recruit = (key) => ({ kind: 'recruit', id: 'FRA', key })
const research = (key) => ({ kind: 'research', key })
function order(s, a, p) {
  const result = execute(s, a, p)
  assert.ok(result.ok, result.reason)
  return result
}
test('Modern roster is mixed for every power, unknown garrisons stay private and v8 loads as infantry', () => {
  const s = fresh()
  for (const id of ids) {
    assert.equal(locations[id].length, 48)
    if (s.map[id].owner)
      assert.deepEqual(composition(s.roles, s.map[id].roster), {
        infantry: 8,
        armor: 2,
        artillery: 1,
        marines: 1,
      })
  }
  assert.match(inspect(s, 'FRA'), /2 ARM/)
  assert.doesNotMatch(inspect(s, 'JPN'), /ARM/)
  assert.deepEqual(restore(structuredClone(s)), s)
  for (const [code, role] of [
    ['FRA-09', 'tank'],
    ['FRA-99', 'armor'],
    ['FRA-09', 'constructor'],
  ]) {
    const bad = structuredClone(s)
    bad.roles[code] = role
    assert.equal(restore(bad), undefined)
  }
  s.version = 8
  delete s.roles
  const old = restore(s)
  assert.deepEqual(composition(old.roles, old.map.FRA.roster), { infantry: 12 })
  order(old, recruit('guards'))
  assert.equal(old.roles['FRA-13'], 'guards')
})
test('Specialist recruitment uses the same quotes for commands, training and barracks', () => {
  for (const [key, t] of Object.entries(modern.troops)) {
    const s = fresh(),
      f = s.factions.FRA
    const a = parseCommand('/recruit FRA ' + key).action
    assert.deepEqual(a, recruit(key))
    assert.deepEqual(quote(s, a).cost, { orders: 1, credits: t.credits, industry: t.industry })
    order(s, research('training'))
    s.map.FRA.buildings.push('barracks')
    const result = order(s, a)
    assert.equal(result.cost.industry, t.industry - (key === 'infantry' ? 0 : 5))
    assert.equal(f.orders, 2)
    assert.equal(s.map.FRA.units, key === 'infantry' ? 17 : 15)
    assert.deepEqual(composition(s.roles, s.map.FRA.roster.slice(12)), {
      [key]: key === 'infantry' ? 5 : 3,
    })
  }
  const s = fresh(),
    before = structuredClone(s)
  for (const key of ['invalid', null, [], ['armor'], '__proto__'])
    assert.equal(execute(s, recruit(key)).ok, false)
  assert.deepEqual(s, before)
})
test('All thirteen research branches gate the final project on both routes and charge each project once', () => {
  const keys = modern.branches.flatMap((b) => b[3])
  assert.equal(keys.length, 65)
  assert.deepEqual(keys.slice().sort(), Object.keys(modern.tech).sort())
  const s = fresh(),
    f = s.factions.FRA
  f.science = 14000
  for (const [, , , [first, top, side, later, last]] of modern.branches) {
    const total = projectCost(f.tech, last),
      start = f.science
    assert.deepEqual(prerequisites(last), [later, side])
    assert.deepEqual(pathTo(f.tech, last), [first, top, later, side, last])
    for (const k of [first, top, later]) order(s, research(k))
    const prior = structuredClone(s)
    assert.equal(execute(s, research(last)).ok, false)
    assert.deepEqual(s, prior)
    assert.equal(projectCost(f.tech, last), modern.tech[side][2] + modern.tech[last][2])
    order(s, research(side))
    order(s, research(last))
    assert.equal(projectCost(f.tech, last), 0)
    assert.equal(f.science, start - total)
    assert.equal(quote(s, research(last)).ok, false)
    assert.equal(f.orders, 3)
  }
  assert.equal(restore(structuredClone(s)).factions.FRA.tech.length, 65)
  assert.equal(parseCommand('research rapid deployment').action.key, 'mobility')
})
test('Armor needs supplied land, marines need sea and combined arms checks actual tracks', () => {
  const s = fresh(),
    f = s.factions.FRA
  const land = (ids) => plan(s, 'BEL', 'FRA', ids).forecast
  const sea = (ids) => plan(s, 'GBR', 'FRA', ids).forecast
  assert.equal(land(['FRA-01', 'FRA-02']).attack, 2)
  assert.equal(land(['FRA-09', 'FRA-10']).attack, 4)
  assert.equal(sea(['FRA-09', 'FRA-10']).attack, 2)
  assert.equal(sea(['FRA-11', 'FRA-12']).attack, 4.5)
  assert.equal(land(['FRA-11', 'FRA-12']).attack, 2)
  f.tech.push('training', 'combined', 'landing', 'siege')
  assert.equal(sea(['FRA-11', 'FRA-12']).attack, 7)
  assert.equal(land(['FRA-01', 'FRA-09']).attack, 3.45)
  assert.equal(land(['FRA-09', 'FRA-10']).attack, 4)
  assert.ok(recommend(s, 'FRA', 'GBR', 6).includes('FRA-12'))
  assert.deepEqual(recommend(s, 'FRA', 'BEL', 6).slice(-2), ['FRA-09', 'FRA-10'])
})
test('Engineers open fortified approaches and speed recovery, guards defend and dead roles stay in the replay', () => {
  const s = fresh(),
    rows = []
  observe(s, (r) => rows.push(r))
  order(s, recruit('engineers'))
  s.map.BEL.buildings.push('fort')
  setStrength(s, 'BEL', 6, 'guards')
  const march = [
    'FRA-11',
    'FRA-01',
    'FRA-02',
    'FRA-03',
    'FRA-04',
    'FRA-05',
    'FRA-06',
    'FRA-09',
    'FRA-10',
    'FRA-13',
    'FRA-14',
  ]
  const a = { kind: 'attack', from: 'FRA', id: 'BEL', units: march.length, divisions: march }
  const preview = battlePower(s, a)
  assert.equal(preview.modifiers.guards, 1)
  assert.equal(preview.modifiers.engineers, 3)
  assert.equal(preview.modifiers.artillery, 1)
  assert.equal(preview.odds, 1)
  const { contact } = order(s, a)
  assert.deepEqual(contact.forecast, preview)
  assert.equal(s.roles['FRA-11'], undefined)
  assert.equal(contact.roles['FRA-11'], 'artillery')
  assert.equal(contact.roles['BEL-06'], 'guards')
  assert.equal(s.roles['BEL-06'], undefined)
  const t = s.map.BEL
  assert.equal(recovery(t, true, s.roles).progress, recovery(t, true, {}).progress + 15)
  const item = activityView(s, rows, defaults()).items.find((r) => r.type === 'attack')
  assert.deepEqual(item.sent, march)
  assert.equal(item.roles['FRA-11'], 'artillery')
  order(s, { kind: 'move', id: 'FRA', from: 'BEL', units: 1, divisions: ['FRA-14'] })
  assert.equal(s.map.FRA.roster.at(-1), 'FRA-14')
  assert.equal(restore(structuredClone(s)).roles['FRA-14'], 'engineers')
})
test('Medical care, resupply and rapid deployment preserve battle and order accounting', () => {
  const s = fresh(),
    f = s.factions.FRA
  assert.equal(power(s, 'BEL', 'FRA', 8, 'FRA').losses, 3)
  f.tech.push('medicine', 'mobility')
  assert.equal(power(s, 'BEL', 'FRA', 8, 'FRA').losses, 2)
  s.map.BEL.owner = 'FRA'
  const move = { kind: 'move', from: 'FRA', id: 'BEL', units: 1, divisions: ['FRA-09'] }
  assert.deepEqual(order(s, move).cost, { credits: 4, orders: 0 })
  const a = {
    kind: 'attack',
    id: 'DEU',
    from: 'FRA',
    units: 4,
    support: [{ from: 'BEL', units: 2, divisions: ['FRA-09', 'BEL-01'] }],
  }
  assert.equal(battlePower(s, a).modifiers.armor, 1)
  assert.deepEqual(order(s, a).cost, { orders: 2, credits: 20 })
  assert.equal(f.orders, 1)
  s.map.JPN.owner = 'FRA'
  const local = { kind: 'recruit', id: 'JPN', key: 'armor' }
  assert.equal(quote(s, local).cost.credits, 42)
  assert.equal(power(s, 'TWN', 'FRA', 8, 'JPN').modifiers.isolation, 20)
  assert.match(airLink(s, 'JPN'), /cost extra/)
  f.tech.push('resupply')
  assert.match(airLink(s, 'JPN'), /Rapid resupply active/)
  assert.equal(quote(s, local).cost.credits, 32)
  assert.equal(power(s, 'TWN', 'FRA', 8, 'JPN').modifiers.isolation, 0)
})
test('Drones reduce scout costs, fusion needs a wing and economic tech benefits only its owner', () => {
  const s = fresh(),
    f = s.factions.FRA
  f.tech.push('sensors', 'drones', 'fusion')
  assert.equal(order(s, { kind: 'scan', id: 'BEL' }).cost.credits, 4)
  assert.equal(power(s, 'BEL', 'FRA', 8, 'FRA').modifiers.air, 0)
  s.map.FRA.buildings = ['airfield', 'bank', 'factory']
  order(s, { kind: 'cover', id: 'FRA', key: 'BEL' })
  const m = power(s, 'BEL', 'FRA', 8, 'FRA').modifiers
  assert.equal(m.recon, 40)
  assert.equal(m.air, 40)
  order(s, { kind: 'trade', id: 'DEU' })
  const prior = income(s),
    other = income(s, 'DEU')
  f.tech.push('exchange', 'finance', 'materials')
  assert.equal(income(s).credits, prior.credits + 11)
  assert.equal(income(s).industry, prior.industry + 4)
  assert.deepEqual(income(s, 'DEU'), other)
})
test('Rivals buy specializations, research branches, preserve valid rosters and withhold unrelated tracks', () => {
  const s = fresh(),
    rows = []
  observe(s, (r) => rows.push(r))
  for (let i = 0; i < 13 && !s.outcome; i++) {
    if (s.event !== null) decide(s, 0)
    endTurn(s)
    assert.ok(restore(structuredClone(s)))
  }
  assert.ok(
    rows.some((r) => r.kind === 'ai' && r.action?.kind === 'recruit' && modern.troops[r.action.key]),
  )
  assert.ok(Object.values(s.factions).some((f) => f.tech.includes('training')))
  const foreign = rows.filter(
    (r) => r.kind === 'ai' && r.action?.kind === 'attack' && r.counterpart !== 'FRA',
  )
  assert.ok(foreign.length)
  assert.ok(
    foreign.every(
      (r) => !r.contact && !r.action.divisions && !r.action.support?.some((c) => c.divisions),
    ),
  )
})
