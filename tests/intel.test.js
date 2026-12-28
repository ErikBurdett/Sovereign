import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, execute, restore, quote, visible, battlePower } from '../src/engine.js'
import { picture, quota, hiddenPowers } from '../src/intel.js'
import { plan } from '../src/signal-panel.js'
import { districts, frontline, headquarters } from '../src/provinces.js'
import { newer, validRelease } from '../src/game-updates.js'
const campaign = () => fresh('FRA', 'Standard', 2027, 400, true)
test('The whole atlas is available while foreign unit locations need satellites', () => {
  const s = campaign()
  assert.equal(Object.keys(districts).length, 177)
  assert.equal(Object.values(districts).flat().length, 4271)
  for (const [id, list] of Object.entries(districts)) {
    assert.ok(list.length)
    assert.equal(visible(s, id), s.map[id].owner === 'FRA')
    const view = picture(s, id)
    assert.ok(list.every((i) => view.known(i) === view.own))
  }
  assert.ok(hiddenPowers(s).has('DEU'))
  assert.ok(execute(s, { kind: 'scan', id: 'DEU' }).ok)
  const before = plan(s, 'DEU', 'FRA')
  assert.equal(before.target, null)
  assert.equal(before.forecast, undefined)
  assert.equal(plan(s, 'JPN').target, null)
  s.factions.FRA.science = 100
  assert.ok(execute(s, { kind: 'research', key: 'sensors' }).ok)
  assert.deepEqual(plan(s, 'DEU', 'FRA').target, s.map.DEU.roster)
  assert.equal(visible(s, 'JPN'), true)
  assert.equal(hiddenPowers(s).size, 0)
  assert.equal(visible(fresh(), 'DEU'), true)
})
test('Screening scales with territory, prioritizes HQ and responds to imaging and temporary scouting', () => {
  const s = campaign()
  s.factions.FRA.tech.push('sensors')
  const def = s.factions.DEU
  def.tech.push('sensors')
  for (const [index, key] of ['camouflage', 'silence', 'adaptive'].entries()) {
    def.tech.push(key)
    const view = picture(s, 'DEU')
    assert.ok(!visible(s, 'DEU'))
    assert.equal(view.masked.size, Math.ceil((districts.DEU.length * (index + 1)) / 4))
    assert.ok(view.masked.has(headquarters(s, 'DEU')))
    assert.equal(view.known(headquarters(s, 'DEU')), false)
    assert.ok(districts.DEU.some((i) => view.known(i)))
  }
  const province = frontline(s, 'FRA', 'FRA', 'DEU')[0]
  assert.ok(execute(s, { kind: 'priority', id: 'DEU', province }, 'DEU').ok)
  const a = { kind: 'attack', from: 'FRA', id: 'DEU', units: 3, province }
  assert.equal(battlePower(s, a).modifiers.screen, 15)
  s.factions.FRA.tech.push('camouflage', 'multispectral')
  assert.equal(picture(s, 'DEU').tier, 2)
  s.factions.FRA.tech.push('silence', 'adaptive', 'radar')
  assert.equal(picture(s, 'DEU').tier, 1)
  assert.ok(execute(s, { kind: 'scan', id: 'DEU' }).ok)
  assert.equal(battlePower(s, a).modifiers.screen, 0)
  assert.equal(picture(s, 'DEU').tier, 0)
  s.turn += 3
  assert.equal(picture(s, 'DEU').tier, 1)
  assert.equal(battlePower(s, a).modifiers.screen, 15)
  assert.equal(quota(1, 1), 1)
})
test('Priorities use only friendly, unoccupied slots, cost no orders and persist in the save', () => {
  const s = campaign()
  const first = s.factions.FRA.orders
  const list = districts.FRA.slice().reverse()
  const pin = (province, id = 'FRA') => ({ kind: 'priority', id, province })
  assert.ok(!quote(s, pin(list[0])).ok)
  s.factions.FRA.tech.push('sensors', 'camouflage')
  assert.ok(!quote(s, pin(districts.DEU[0], 'DEU')).ok)
  assert.ok(!quote(s, pin(-1)).ok)
  const n = quota(list.length, 1)
  for (const i of list.slice(0, n)) assert.ok(execute(s, pin(i)).ok)
  assert.ok(!quote(s, pin(list[n])).ok)
  assert.ok(execute(s, pin(list[0])).ok)
  assert.ok(execute(s, pin(list[n])).ok)
  assert.equal(s.factions.FRA.orders, first)
  const view = picture(s, 'FRA')
  assert.ok(view.masked.has(list[n]) && view.known(list[n]))
  assert.deepEqual(restore(structuredClone(s)), s)
  s.local.priority[-1] = true
  assert.equal(restore(s), undefined)
})
test('Version comparisons are numeric and malformed save versions cannot enter the update dialog', () => {
  assert.ok(newer('1.10.0', '1.9.99'))
  for (const bad of ['1.1', 'v2.0.0', '0.17.0/evil', '<b>1.1.1</b>', 42, null]) {
    assert.equal(validRelease(bad), false)
    assert.equal(newer(bad, '0.16.0'), false)
    assert.equal(restore({ ...campaign(), release: bad }), undefined)
  }
  assert.ok(!newer('0.16.1', '0.17.0'))
  const old = campaign()
  delete old.release
  assert.ok(restore(old))
})
