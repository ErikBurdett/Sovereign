import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ids } from '../src/modern.js'
import {
  fresh,
  income,
  quote,
  execute,
  battlePower,
  restore,
  orders,
  marchCost,
} from '../src/engine.js'
import {
  assignments,
  posts,
  provinces,
  districts,
  siteYield,
  localWorks,
  advancePlan,
  gateways,
} from '../src/provinces.js'
import { access, chains, deposit, deposits, goods, partnerSite, produces } from '../src/resources.js'
import {
  sciencePrice,
  foundation,
  projectCost,
  pathTo,
  airStrength,
  tradeYield,
  scanBonus,
} from '../src/technology.js'
import { reality, levels, initialForce } from '../src/strength.js'
import { reserves, strikeRange } from '../src/strikes.js'
import { composition } from '../src/divisions.js'
import profiles from '../assets/personnel.json' with { type: 'json' }
const game = (id = 'FRA', level = 'Standard') => fresh(id, level, 2027, 400, true)
const research = (key) => ({ kind: 'research', key })
test('all 177 nations have multiple regional resources, deploy only available units and preserve the entire save', () => {
  assert.equal(Object.keys(profiles).length, 167)
  assert.equal(new Set(deposits).size, 8)
  for (const level of levels) {
    const s = game('BEL', level)
    for (const id of ids) {
      const group = districts[id]
      assert.ok(new Set(group.map((i) => deposits[i])).size >= 2)
      const counts = posts(s, id)
      assert.ok(counts.size >= 2)
      assert.equal(
        [...counts.values()].reduce((a, b) => a + b, 0),
        s.map[id].units,
      )
      const roster = assignments(s, id)
      assert.equal(roster.length, s.map[id].roster.length)
      assert.ok(roster.every((i) => group.includes(i)))
      if (level === reality) assert.equal(s.map[id].units, initialForce(id, 'BEL', level))
    }
    assert.deepEqual(restore(structuredClone(s)), s)
  }
})
test('the Factbook scale treats players and independents equally, and specializations reflect the profile', () => {
  const s = game('USA', reality)
  assert.equal(s.map.USA.units, 64)
  assert.equal(s.map.CHN.units, 100)
  assert.equal(s.map.LUX.units, 2)
  assert.equal(s.map.FRA.units, 10)
  assert.equal(s.map.TWN.units, game('TWN', reality).map.TWN.units)
  const roles = composition(s.roles, s.map.USA.roster)
  for (const k of [
    'infantry',
    'armor',
    'artillery',
    'guards',
    'aviation',
    'coastal',
    'marines',
    'engineers',
  ])
    assert.ok(roles[k])
  assert.equal(composition(s.roles, s.map.CHE.roster).marines, undefined)
  const easy = game('BEL', 'Relaxed'),
    hard = game('BEL', 'Veteran')
  assert.ok(easy.map.BEL.units > hard.map.BEL.units)
  assert.ok(easy.factions.BEL.credits > hard.factions.BEL.credits)
  assert.ok(easy.map.NLD.units <= hard.map.NLD.units)
  assert.ok(quote(easy, { kind: 'join', id: 'LUX' }).ok)
})
test('v12 conversion preserves established stations, works, archives and rosters and only runs once', () => {
  for (const active of [false, true]) {
    const s = fresh('BEL', 'Veteran', 17, 400, active)
    s.version = 12
    s.turn = 32
    if (active) {
      const i = Object.keys(s.local.posts).find((i) => provinces[i].country === 'FRA')
      s.local.posts[i] = 1
      s.local.sites[i] = 'mill'
    }
    const migrated = restore(structuredClone(s))
    assert.ok(migrated.local)
    if (active) assert.deepEqual(migrated.local, s.local)
    assert.deepEqual({ ...migrated, local: s.local, version: 12 }, s)
    assert.deepEqual(restore(structuredClone(migrated)), migrated)
  }
  assert.equal(restore(fresh()).local, null)
})
test('matched sites gain yield, different neighbors link once and occupation suspends both output and access', () => {
  const s = game(),
    i = districts.FRA.find(
      (i) =>
        deposits[i] === 'iron' &&
        provinces[i].near.some((j) => provinces[j].country === 'FRA' && deposits[j] !== 'iron'),
    )
  const j = provinces[i].near.find((j) => provinces[j].country === 'FRA' && deposits[j] !== 'iron')
  const base = income(s)
  s.local.jobs[i] = { key: 'mill', remaining: 1 }
  assert.equal(income(s).industry, base.industry)
  assert.equal(income(s, 'FRA', true).industry, base.industry + 4)
  delete s.local.jobs[i]
  s.local.sites[i] = 'mill'
  assert.equal(income(s).industry, base.industry + 4)
  s.local.sites[j] = deposit(j).site
  assert.equal(partnerSite(s, i), j)
  assert.equal(siteYield(s, i, 'mill'), 5)
  s.local.held[j] = 'DEU'
  assert.equal(siteYield(s, i, 'mill'), 4)
  s.local.held[i] = 'DEU'
  assert.equal(income(s).industry, base.industry)
  assert.equal(access(s).home.size, 0)
  assert.equal(produces(s, i), false)
})
test('direct pacts complete supply chains without duplicating local yields, re-export or stale bonuses', () => {
  const s = game()
  const recruit = { kind: 'recruit', id: 'FRA' }
  const attack = { kind: 'attack', from: 'FRA', id: 'BEL', units: 10 }
  const base = quote(s, recruit).cost.credits,
    initial = income(s)
  for (const key of Object.keys(goods)) {
    const i = deposits.indexOf(key)
    const id = provinces[i].country
    assert.notEqual(id, 'FRA')
    s.map[id].owner = 'DEU'
    s.local.sites[i] = deposit(i).site
  }
  s.pacts['DEU-FRA'] = 3
  assert.deepEqual(
    [...access(s).active],
    chains.map((c) => c.key),
  )
  assert.equal(income(s).science, initial.science + 5)
  assert.equal(income(s).influence, initial.influence + 4)
  assert.equal(quote(s, recruit).cost.credits, base - 4)
  assert.equal(battlePower(s, attack).modifiers.motor, 15)
  s.pacts['FRA-JPN'] = 4
  assert.equal(access(s, 'JPN').imports.size, 0)
  s.turn = 3
  assert.equal(access(s).active.size, 0)
  assert.equal(quote(s, recruit).cost.credits, base)
})
test('each resource specialization has a tech upgrade and each data discount feeds both the plan and actual price', () => {
  const s = game()
  for (const key of Object.keys(goods)) {
    const i = deposits.indexOf(key)
    s.map[provinces[i].country].owner = 'FRA'
    const x = deposit(i),
      before = siteYield(s, i, x.site)
    assert.equal(before, localWorks[x.site][2] + x.bonus)
    s.factions.FRA.tech = [x.tech]
    assert.equal(siteYield(s, i, x.site), before + 1)
    s.factions.FRA.tech = []
  }
  assert.match(foundation(s, 'FRA', 'Power'), /63.9% nuclear/)
  assert.match(foundation(s, 'FRA', 'Networks'), /49 fixed/)
  assert.equal(sciencePrice(s, 'FRA', 'storage'), 76)
  assert.equal(sciencePrice(s, 'FRA', 'convoy'), 68)
  for (const p of ['FRA', 'DEU']) {
    const f = s.factions[p]
    f.science = 30000
    for (const target of [
      'stellar',
      'holo',
      'dock',
      'mirrors',
      'accord',
      'command',
      'resupply',
      'fusion',
      'materials',
      'mobility',
      'swarm',
      'aegis',
    ]) {
      const before = f.science,
        total = projectCost(f.tech, target, { ...s, player: p })
      for (const k of pathTo(f.tech, target)) assert.ok(execute(s, research(k), p).ok)
      assert.equal(before - f.science, total)
    }
    assert.equal(orders(s, p), p === 'FRA' ? 11 : 7)
    assert.equal(reserves({ ...f, munitions: 0 }, 2).munitions, 3)
    assert.equal(strikeRange(f, s.map[p], 'drone'), 2)
    assert.equal(marchCost(s, p, 'FRA', 'BEL'), 5)
    assert.ok(scanBonus(f) >= 50 && airStrength(f, 25) >= 35 && tradeYield(f) >= 14)
  }
})
test('provincial tactics have meaningful costs, require research and agree with the invasion replay', () => {
  const s = game()
  const a = { kind: 'attack', id: 'BEL', from: 'FRA', units: 11, province: gateways('FRA', 'BEL')[0] }
  const push = { ...a, tactic: 'push' },
    breach = { ...a, tactic: 'breach' }
  assert.equal(quote(s, push).ok, false)
  assert.equal(quote(s, { ...a, tactic: 'anything' }).ok, false)
  assert.equal(quote(s, { ...a, tactic: 'breach', kind: 'move' }).ok, false)
  s.factions.FRA.tech.push('training', 'combined')
  assert.ok(advancePlan(s, push).gains.length > advancePlan(s, a).gains.length)
  assert.ok(battlePower(s, push).attack < battlePower(s, a).attack)
  s.factions.FRA.tech.push('command')
  assert.equal(battlePower(s, push).attack, battlePower(s, a).attack)
  const forecast = battlePower(s, breach)
  assert.ok(forecast.attack > battlePower(s, a).attack)
  assert.equal(advancePlan(s, breach).gains.length, 1)
  const result = execute(s, breach)
  assert.deepEqual(result.contact.forecast, forecast)
  assert.equal(result.cost.munitions, 2)
  assert.equal(s.factions.FRA.munitions, 2)
  assert.equal(s.factions.FRA.orders, 5)
  s.factions.FRA.munitions = 1
  assert.ok(!quote(s, { ...breach, province: gateways('FRA', 'BEL')[1], units: 2 }).ok)
})
