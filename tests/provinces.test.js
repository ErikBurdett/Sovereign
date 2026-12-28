import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, restore, execute, quote, income, endTurn, battlePower } from '../src/engine.js'
import { ids, regions } from '../src/modern.js'
import {
  provinces,
  districts,
  seats,
  gateways,
  frontline,
  threshold,
  posts,
  advancePlan,
  develop,
} from '../src/provinces.js'
import { geometry } from '../src/province-map.js'
import { setStrength } from '../src/divisions.js'
import { openArchive } from '../src/log-store.js'
import { timeline } from '../src/review-data.js'
import { campaign } from '../tools/long-game.mjs'

const game = () => fresh('FRA', 'Standard', 2027, 400, true)
const nord = districts.FRA.find((i) => provinces[i].name === 'Nord')
test('all playable countries have selectable geography and legal border or sea entries', () => {
  assert.equal(provinces.length, 4271)
  assert.equal(districts.USA.length, 51)
  assert.equal(districts.JPN.length, 47)
  for (const id of ids) {
    const geo = geometry(id)
    assert.ok(districts[id].length >= 2)
    assert.deepEqual(
      districts[id].filter((i) => provinces[i].seat),
      [seats[id]],
    )
    for (const i of districts[id]) {
      const d = provinces[i]
      assert.ok(d.name && d.kind && geo.shapes[i] && geo.pt[i].every(Number.isFinite))
      assert.ok(!/[<>&"]/.test(d.name + d.kind))
      for (const n of d.near) assert.ok(provinces[n].near.includes(i))
    }
    for (const from of regions[id].near) {
      const entries = gateways(from, id)
      assert.ok(entries.length)
      for (const i of entries) assert.equal(provinces[i].country, id)
    }
  }
})
test('local projects draw resources, mature independently and generate income', () => {
  const s = game(),
    f = s.factions.FRA
  const build = { kind: 'develop', province: nord, id: 'FRA', key: 'school' }
  assert.ok(execute(s, build).ok)
  assert.equal(f.credits, 104)
  assert.equal(f.industry, 42)
  assert.equal(f.orders, 5)
  assert.equal(s.local.manual[nord], true)
  assert.ok(!execute(s, build).ok)
  assert.ok(execute(s, { ...build, province: seats.FRA, key: 'market' }).ok)
  const before = income(s)
  endTurn(s)
  assert.equal(s.local.jobs[nord].remaining, 1)
  endTurn(s)
  assert.equal(s.local.sites[nord], 'school')
  assert.equal(income(s).science, before.science + 2)
  assert.equal(income(s).credits, before.credits + 3)
  assert.deepEqual(restore(structuredClone(s)), s)
})
test('governors only fund empty auto sites and never spend player orders or money', () => {
  const s = game()
  const policy = { kind: 'govern', id: 'FRA', province: nord, key: 'manual', all: true }
  s.turn = 3
  assert.ok(execute(s, policy).ok)
  develop(s)
  assert.ok(!districts.FRA.some((i) => s.local.jobs[i]))
  assert.ok(execute(s, { kind: 'govern', id: 'FRA', province: nord, key: 'auto' }).ok)
  const wallet = structuredClone(s.factions.FRA)
  s.turn = 6
  develop(s)
  assert.ok(s.local.jobs[nord])
  assert.deepEqual(s.factions.FRA, wallet)
  const project = s.local.jobs[nord].key
  for (s.turn = 7; s.turn <= 12; s.turn++) develop(s)
  assert.equal(s.local.sites[nord], project)
  assert.equal(s.local.jobs[nord], undefined)
})
test('provincial troop allocations are conserved and influence adjacent battles', () => {
  const s = game()
  s.local.posts = {}
  const order = { kind: 'post', id: 'FRA', origin: seats.FRA, province: nord, units: 7 }
  assert.ok(execute(s, order).ok)
  assert.equal(posts(s, 'FRA').get(nord), 7)
  assert.equal(posts(s, 'FRA').get(seats.FRA), 5)
  assert.ok(!execute(s, order).ok)
  const attack = {
    kind: 'attack',
    from: 'FRA',
    id: 'BEL',
    units: 10,
    province: gateways('FRA', 'BEL').find((i) => provinces[i].near.includes(nord)),
  }
  assert.equal(battlePower(s, attack).modifiers.flank, 15)
  assert.ok(execute(s, attack).won)
  assert.equal(
    [...posts(s, 'FRA').values()].reduce((a, b) => a + b, 0),
    s.map.FRA.units,
  )
})
test('only reachable fronts accept orders and territorial wins retain garrisons until majority control', async () => {
  const s = game()
  const archive = await openArchive(() => {})
  await archive.attach(s, 'New campaign')
  const attack = { kind: 'attack', from: 'FRA', id: 'BEL', units: 11 }
  assert.ok(!quote(s, { ...attack, province: seats.BEL }).ok)
  const expected = advancePlan(s, attack)
  const result = execute(s, attack)
  assert.equal(result.contact.result, 'advanced')
  assert.equal(s.map.BEL.owner, null)
  assert.equal(s.factions.FRA.orders, 5)
  assert.deepEqual(result.contact.gains, expected.gains)
  assert.ok(!quote(s, { kind: 'join', id: 'BEL' }).ok)
  assert.ok(!frontline(s, 'FRA', 'FRA', 'BEL').includes(expected.start))
  const first = timeline(archive.current(), s).at(-1)
  assert.equal(first.held[expected.start], 'FRA')
  assert.equal(first.owners.BEL, undefined)
  assert.equal(first.total.captures, 0)
  assert.equal(threshold('BEL'), 6)
  for (let i = 0; i < 2; i++) assert.ok(execute(s, { ...attack, units: s.map.FRA.units - 1 }).won)
  assert.equal(s.map.BEL.owner, 'FRA')
  assert.equal(s.factions.FRA.orders, 3)
  assert.deepEqual(s.local.held, {})
  assert.equal(timeline(archive.current(), s).at(-1).total.captures, 1)
  assert.ok(restore(structuredClone(s)))
})
test('each column spends its own order, a counterattack costs a division and a local redoubt adds defense', () => {
  const s = game()
  s.map.BEL.owner = 'FRA'
  setStrength(s, 'BEL', 15)
  setStrength(s, 'FRA', 22)
  const province = gateways('FRA', 'DEU')[0]
  s.local.sites[province] = 'fort'
  const a = {
    kind: 'attack',
    from: 'FRA',
    id: 'DEU',
    units: 21,
    province,
    support: [{ from: 'BEL', units: 14 }],
  }
  const { columns, modifiers } = battlePower(s, a)
  assert.ok(columns[0].modifiers.field >= 3)
  assert.notEqual(columns[1].province, province)
  assert.equal(
    modifiers.field,
    Number(((21 * columns[0].modifiers.field + 14 * columns[1].modifiers.field) / 35).toFixed(1)),
  )
  const hit = execute(s, a)
  assert.equal(hit.contact.result, 'advanced')
  assert.equal(s.factions.FRA.orders, 4)
  assert.equal(s.local.held[province], 'FRA')
  setStrength(s, 'DEU', 5)
  assert.ok(execute(s, { kind: 'liberate', id: 'DEU', province }, 'DEU').ok)
  assert.equal(s.map.DEU.units, 4)
  assert.equal(s.local.held[province], undefined)
  assert.equal(s.local.sites[province], 'fort')
})
test('v11 campaigns automatically gain provinces and malformed regional orders and saves fail closed', () => {
  const old = game()
  old.version = 11
  delete old.local
  assert.deepEqual(restore(old).local, game().local)
  for (const patch of [
    { sites: { 0: 'bad' } },
    { held: { 99999: 'FRA' } },
    { manual: { 0: 'true' } },
    { jobs: { 0: { key: 'mill', remaining: 9 } } },
    { posts: { [nord]: 22 } },
  ]) {
    const s = game()
    Object.assign(s.local, patch)
    assert.equal(restore(s), undefined)
  }
  const s = game()
  for (const province of [-1, '0', null, 0.3, 99999, seats.DEU]) {
    assert.ok(!quote(s, { kind: 'develop', id: 'FRA', province, key: 'market' }).ok)
  }
})
test('provincial Japan reaches April 2060 with a reloadable save and complete history', async () => {
  const { game, records } = await campaign('JPN', true)
  assert.ok(records > 30000)
  assert.ok(Object.keys(game.local.sites).length > 100)
  assert.ok(Buffer.byteLength(JSON.stringify(game)) < 500000)
})
