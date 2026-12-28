import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  restore,
  execute,
  endTurn,
  quote,
  marchCost,
  battlePower,
  integration,
  integrationLoad,
} from '../src/engine.js'
import { setStrength } from '../src/divisions.js'
import { advancePlan, districts, provinces, gateways, occupy, reliefTargets } from '../src/provinces.js'
import { estimatedStrength, fieldOdds } from '../src/field-estimates.js'
import { homeFront, peacePlan } from '../src/front-panel.js'
import { supply, trace } from '../src/logistics.js'
import { fatigue } from '../src/readiness.js'
import { ids } from '../src/modern.js'
import { islandHome, homeWaters } from '../src/navy.js'

const game = (p = 'FRA') => fresh(p, 'Standard', 2027, 400, true)
const assault = { kind: 'attack', from: 'FRA', id: 'DEU', units: 1 }

test('fatigue includes failed assaults, persists on reload, caps at 30% and clears between turns', () => {
  let s = game()
  for (const percent of [15, 30, 30]) {
    const before = battlePower(s, assault)
    const r = execute(s, assault)
    assert.equal(r.contact.result, 'repelled')
    assert.deepEqual(r.contact.forecast, before)
    assert.equal(fatigue(s, 'FRA'), percent)
    s = restore(structuredClone(s))
    assert.equal(fatigue(s, 'FRA'), percent)
  }
  // Casualties can change the leading unit type. Compare the identical roster.
  const rested = structuredClone(s)
  delete rested.local.assaults
  assert.equal(battlePower(s, assault).attack, battlePower(rested, assault).attack * 0.7)
  assert.ok(execute(s, { kind: 'recruit', id: 'FRA' }).ok)
  assert.equal(fatigue(s, 'FRA'), 30)
  endTurn(s)
  assert.equal(s.local.assaults, undefined)
  assert.equal(fatigue(s, 'FRA'), 0)
})
test('only participating origins spend readiness. A fresh pincer gains one additional province', () => {
  const s = game()
  s.map.BEL.owner = 'FRA'
  setStrength(s, 'BEL', 8)
  const a = { ...assault, units: 6, support: [{ from: 'BEL', units: 3 }] }
  const first = advancePlan(s, a)
  assert.ok(first.freshPincer)
  assert.equal(first.gains.length, 3)
  const before = battlePower(s, a)
  s.local.assaults = { FRA: 1 }
  const plan = advancePlan(s, a)
  assert.ok(!plan.freshPincer)
  assert.equal(plan.pincer, 10)
  assert.equal(plan.gains.length, 2)
  const second = battlePower(s, a)
  assert.equal(second.columns[0].attack, before.columns[0].attack * 0.85)
  assert.equal(second.columns[1].attack, before.columns[1].attack)
  s.factions.FRA.orders = 1
  assert.equal(execute(s, a).ok, false)
  assert.deepEqual(s.local.assaults, { FRA: 1 })
  s.factions.FRA.orders = 2
  assert.ok(execute(s, a).ok)
  assert.deepEqual(s.local.assaults, { FRA: 2, BEL: 1 })
})
test('new conquests take time to reorganize, Classic keeps the original rules', () => {
  const s = game()
  setStrength(s, 'FRA', 26)
  for (let i = 0; i < 3; i++)
    assert.ok(execute(s, { ...assault, id: 'BEL', units: s.map.FRA.units - 1 }).ok)
  assert.equal(s.map.BEL.owner, 'FRA')
  assert.equal(fatigue(s, 'BEL'), 15)
  const old = fresh()
  assert.ok(execute(old, assault).ok)
  assert.equal(fatigue(old, 'FRA'), 0)
  assert.ok(!('fatigue' in battlePower(old, assault).modifiers))
})
test('reject malformed readiness maps and accept pre-readiness saves', () => {
  const s = game()
  assert.deepEqual(restore(structuredClone(s)), s)
  for (const assaults of [
    [],
    null,
    1,
    { FRA: 0 },
    { FRA: 3 },
    { FRA: 1.5 },
    { FRA: '1' },
    { BEL: 1 },
    { XYZ: 1 },
    { constructor: 1 },
  ]) {
    const bad = structuredClone(s)
    bad.local.assaults = assaults
    assert.equal(restore(bad), undefined)
  }
})
test('island routes supply connected coasts and never generate fleet income or grant free attacks', () => {
  const s = game('FJI')
  assert.equal(ids.filter(islandHome).length, 24)
  assert.equal(marchCost(s, 'FJI', 'FJI', 'VUT'), 14)
  assert.ok(execute(s, { kind: 'join', id: 'VUT' }).ok)
  assert.equal(s.map.FJI.patrol, null)
  assert.equal(fatigue(s, 'VUT'), 0)
  s.map.SLB.owner = 'FJI'
  assert.deepEqual(
    trace(supply(s), 'SLB').map((r) => r.via),
    ['capital', 'ferry', 'ferry'],
  )
  assert.equal(marchCost(s, 'FJI', 'VUT', 'FJI', true), 8)
  s.factions.FJI.tech.push('logistics')
  assert.equal(marchCost(s, 'FJI', 'VUT', 'FJI', true), 4)
  const continental = game()
  continental.map.GBR.owner = 'FRA'
  assert.equal(homeWaters(continental, 'FRA', 'FRA', 'GBR'), false)
  assert.equal(marchCost(continental, 'FRA', 'FRA', 'GBR'), 22)
  assert.equal(supply(continental).has('GBR'), false)
  assert.equal(marchCost(fresh('FJI'), 'FJI', 'FJI', 'VUT'), 22)
})
test('a blockade closes island ferries, an escort maintains its specific route', () => {
  const s = game('FJI')
  s.map.VUT.owner = 'FJI'
  s.map.USA.buildings.push('port')
  s.map.USA.patrol = 'FJI'
  assert.equal(supply(s).has('VUT'), false)
  assert.equal(marchCost(s, 'FJI', 'FJI', 'VUT', true), 16)
  s.map.VUT.buildings.push('port')
  s.map.VUT.patrol = 'FJI'
  assert.equal(supply(s).get('VUT').via, 'sea')
  assert.equal(marchCost(s, 'FJI', 'FJI', 'VUT', true), 4)
  s.map.VUT.patrol = null
  s.map.USA.patrol = null
  assert.equal(supply(s).get('VUT').via, 'ferry')
})
test('estimates use public baselines without revealing the actual hidden roster through odds or treaty prices', () => {
  const s = game()
  const a = { ...assault, units: 9 }
  const measure = () => [
    estimatedStrength(s, 'DEU', 'FRA'),
    fieldOdds(s, 'FRA', a),
    integration(s, 'BEL'),
    peacePlan(s, 'BEL'),
  ]
  const hidden = measure()
  setStrength(s, 'DEU', 73)
  setStrength(s, 'BEL', 44)
  assert.deepEqual(measure(), hidden)
  s.factions.FRA.tech.push('sensors')
  assert.equal(estimatedStrength(s, 'DEU', 'FRA'), 73)
  s.factions.DEU.tech.push('camouflage')
  assert.equal(estimatedStrength(s, 'DEU', 'FRA'), hidden[0])
  assert.ok(execute(s, { kind: 'scan', id: 'DEU' }).ok)
  assert.equal(estimatedStrength(s, 'DEU', 'FRA'), 73)
})
test('expansion fees apply above three countries, cap at 20 and preserve discounts', () => {
  const s = game(),
    base = integration(s, 'BEL')
  for (const id of ['ESP', 'ITA']) s.map[id].owner = 'FRA'
  assert.equal(integrationLoad(s), 0)
  s.map.CHE.owner = 'FRA'
  assert.equal(quote(s, { kind: 'join', id: 'BEL' }).cost.influence, base + 2)
  for (const id of ids.filter((n) => !s.map[n].owner && n !== 'BEL').slice(0, 14))
    s.map[id].owner = 'FRA'
  s.factions.FRA.tech.push('networks', 'civic')
  assert.equal(integration(s, 'BEL'), base + 20 - 18)
  s.local = null
  assert.equal(integrationLoad(s), 0)
})
test('a counteroffensive recovers two adjacent sites in one paid order and survives saving', () => {
  const s = game(),
    f = s.factions.FRA
  const i = districts.FRA.find((i) => provinces[i].name === 'Nord')
  const j = provinces[i].near.find((j) => provinces[j].name === 'Pas-de-Calais')
  occupy(s, { gains: [i, j] }, 'DEU')
  assert.ok(reliefTargets(s, i).includes(j))
  assert.match(homeFront(s), /Plan counteroffensive/)
  const a = { kind: 'liberate', id: 'FRA', province: i, second: j }
  for (const second of [i, -1, String(j), null, gateways('FRA', 'DEU')[0]])
    assert.equal(execute(s, { ...a, second }).ok, false)
  s.local.held[j] = 'ITA'
  assert.equal(execute(s, a).ok, false)
  s.local.held[j] = 'DEU'
  f.munitions = 0
  assert.equal(execute(s, a).ok, false)
  f.munitions = 1
  assert.deepEqual(execute(s, a).cost, { orders: 1, credits: 24, munitions: 1 })
  assert.deepEqual([f.credits, f.orders, f.munitions, s.map.FRA.units], [96, 5, 0, 10])
  assert.equal(homeFront(s), '')
  assert.ok(restore(structuredClone(s)))
  assert.equal(execute(s, a).ok, false)
})
