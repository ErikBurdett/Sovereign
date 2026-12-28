import { setStrength } from '../src/divisions.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  restore,
  income,
  quote,
  execute,
  power,
  endTurn,
  decide,
  troopBatch,
} from '../src/engine.js'
import { modern as era } from '../src/modern.js'
import { siteCount, eta, bonus } from '../src/construction.js'

const action = (kind, key, id = 'FRA') => ({ kind, key, id })
function order(s, ...args) {
  const result = execute(s, action(...args))
  assert.ok(result.ok, result.reason)
  return result
}
function reject(s, reason, ...args) {
  const before = structuredClone(s)
  const a = action(...args),
    q = quote(s, a)
  assert.equal(q.ok, false)
  assert.match(q.reason, reason)
  assert.deepEqual(execute(s, a), q)
  assert.deepEqual(s, before)
}

test('projects reserve one site each, charge once and reject illegal orders atomically', () => {
  const s = fresh(),
    t = s.map.FRA,
    f = s.factions.FRA
  reject(s, /territory/, 'build', 'plant', 'ESP')
  reject(s, /Unknown facility/, 'build', 'constructor')
  reject(s, /facility first/, 'upgrade', 'lab')
  order(s, 'build', 'factory')
  assert.deepEqual([f.credits, f.industry, f.orders], [96, 40, 2])
  reject(s, /queue/, 'build', 'factory')
  reject(s, /first/, 'prioritize', 'factory')
  order(s, 'build', 'lab')
  reject(s, /first/, 'rush', 'lab')
  order(s, 'build', 'bank')
  assert.equal(siteCount(t), 3)
  assert.equal(eta(t.queue), 4)
  assert.equal(bonus(t, 'factory'), 0)
  reject(s, /reserved/, 'build', 'fort')
  f.credits = 0
  reject(s, /credits/, 'rush', 'factory')
  order(s, 'cancel', 'bank')
  assert.equal(f.orders, 0)
  reject(s, /orders/, 'build', 'bank')
})

test('territories develop concurrently, collect on completion and never advance a second job in one turn', () => {
  const s = fresh(),
    f = s.factions.FRA
  s.map.CHE.owner = 'FRA'
  order(s, 'build', 'factory')
  order(s, 'build', 'lab')
  order(s, 'build', 'bank', 'CHE')
  const before = structuredClone(s)
  const forecast = income(s, 'FRA', true)
  assert.deepEqual(s, before)
  assert.equal(forecast.credits, income(s).credits + 10)
  assert.equal(forecast.science, income(s).science)
  endTurn(s)
  assert.equal(f.credits, before.factions.FRA.credits + forecast.credits)
  assert.deepEqual(s.map.CHE.buildings, ['bank'])
  assert.deepEqual(
    s.map.FRA.queue.map((j) => j.remaining),
    [1, 1],
  )
  assert.match(s.feed[0].text, /Trade hub completed in Switzerland/)
  const expected = income(s, 'FRA', true),
    science = f.science,
    industry = f.industry
  endTurn(s)
  assert.equal(f.industry, industry + expected.industry)
  assert.equal(f.science, science + expected.science)
  assert.deepEqual(s.map.FRA.buildings, ['factory'])
  assert.equal(s.map.FRA.queue[0].remaining, 1)
})

test('priority preserves partial work and cancellation refunds the unspent portion rounded down', () => {
  const s = fresh(),
    f = s.factions.FRA,
    t = s.map.FRA
  order(s, 'build', 'plant')
  order(s, 'build', 'bank')
  endTurn(s)
  order(s, 'prioritize', 'bank')
  assert.deepEqual(
    t.queue.map((j) => j.remaining),
    [1, 2],
  )
  const { credits, industry, orders } = f
  order(s, 'cancel', 'bank')
  assert.equal(f.credits, credits + 30)
  assert.equal(f.industry, industry + 6)
  order(s, 'cancel', 'plant')
  assert.equal(f.credits, credits + 30 + 32)
  assert.equal(f.industry, industry + 6 + 13)
  assert.equal(f.orders, orders)
  assert.equal(siteCount(t), 0)
  reject(s, /No project/, 'cancel', 'bank')
})

test('rush charges only outstanding turns and the next job can progress normally', () => {
  const s = fresh(),
    f = s.factions.FRA
  order(s, 'build', 'factory')
  order(s, 'build', 'lab')
  endTurn(s)
  const { credits, industry, orders } = f
  order(s, 'rush', 'factory')
  assert.deepEqual([f.credits, f.industry, f.orders], [credits - 18, industry - 5, orders])
  assert.equal(income(s).industry, 17)
  assert.equal(income(s, 'FRA', true).science, 13)
  endTurn(s)
  assert.deepEqual(s.map.FRA.buildings, ['factory', 'lab'])
})

test('every facility can upgrade at capacity, remain productive and be demolished', () => {
  for (const [key, { base, upgrade }] of Object.entries(era.buildings)) {
    const s = fresh(),
      f = s.factions.FRA,
      t = s.map.FRA
    f.credits = f.industry = 500
    order(s, 'build', key)
    order(s, 'rush', key)
    t.buildings.push(
      ...Object.keys(era.buildings)
        .filter((k) => k !== key)
        .slice(0, 2),
    )
    reject(s, /Requires/, 'upgrade', key)
    f.tech = Object.keys(era.tech)
    order(s, 'upgrade', key)
    assert.equal(siteCount(t), 3)
    assert.equal(bonus(t, key), base.bonus)
    reject(s, /queue/, 'demolish', key)
    order(s, 'rush', key)
    assert.equal(bonus(t, key), upgrade.bonus)
    reject(s, /maximum/, 'upgrade', key)
    order(s, 'demolish', key)
    assert.equal(siteCount(t), 2)
    assert.equal(bonus(t, key), 0)
    assert.deepEqual(t.upgrades, [])
  }
})

test('an upgrade changes the forecast only when due and cancellation keeps the original', () => {
  const s = fresh(),
    t = s.map.FRA,
    f = s.factions.FRA
  t.buildings.push('factory')
  f.tech.push('grid')
  order(s, 'upgrade', 'factory')
  assert.equal(income(s, 'FRA', true).industry, 23)
  endTurn(s)
  assert.equal(income(s).industry, 23)
  assert.equal(income(s, 'FRA', true).industry, 31)
  const restored = restore(structuredClone(s))
  endTurn(restored)
  assert.equal(income(restored).industry, 31)
  const credits = f.credits
  order(s, 'cancel', 'factory')
  assert.equal(f.credits, credits + 22)
  assert.equal(income(s, 'FRA', true).industry, 23)
  assert.deepEqual(t.buildings, ['factory'])
})

test('power stations multiply only the host territory’s facility yields, including grid technology', () => {
  const s = fresh(),
    f = s.factions.FRA,
    t = s.map.FRA
  s.map.CHE.owner = 'FRA'
  s.map.CHE.buildings = ['lab', 'factory']
  t.buildings = ['plant', 'factory', 'forum']
  const totals = income(s)
  assert.equal(totals.industry, 12 + 6 + 9)
  assert.equal(totals.science, 8 + 6)
  assert.equal(totals.influence, 6 + 7)
  f.tech.push('grid')
  t.upgrades = ['factory', 'plant']
  assert.equal(income(s).industry, 12 + 12 + 40)
  assert.equal(income(s).influence, 6 + 10)
})

test('naval bases apply to sea attacks from that territory, training and forts are local', () => {
  const s = fresh(),
    t = s.map.FRA,
    f = s.factions.FRA
  s.map.CHE.owner = 'FRA'
  reject(s, /sea route/, 'build', 'port', 'CHE')
  t.buildings = ['port', 'barracks', 'fort']
  assert.equal(power(s, 'GBR', 'FRA', 8, 'FRA').attack, 10)
  assert.equal(power(s, 'DEU', 'FRA', 8, 'FRA').attack, 8)
  assert.equal(power(s, 'FRA', 'DEU', 8, 'DEU').defense, 20)
  assert.equal(troopBatch(f, s.map.CHE), 3)
  order(s, 'recruit')
  assert.equal(t.units, 17)
  f.tech.push('robotics')
  t.upgrades = [...t.buildings]
  assert.equal(troopBatch(f, t), 9)
  assert.equal(power(s, 'GBR', 'FRA', 10, 'FRA').attack, 14.5)
  assert.equal(power(s, 'FRA', 'DEU', 8, 'DEU').defense, 29)
})

test('occupation transfers upgraded sites, destroys work in progress and pays no refund', () => {
  const s = fresh(),
    t = s.map.FRA
  s.map.CHE.owner = 'FRA'
  t.buildings = ['bank', 'lab']
  t.upgrades = ['bank']
  s.factions.FRA.tech.push('sensors')
  order(s, 'upgrade', 'lab')
  order(s, 'build', 'fort')
  const credits = s.factions.FRA.credits
  setStrength(s, 'DEU', 70)
  const result = execute(s, { kind: 'attack', id: 'FRA', from: 'DEU', units: 60 }, 'DEU')
  assert.equal(t.owner, 'DEU')
  assert.match(result.text, /Unfinished construction/)
  assert.deepEqual(t.queue, [])
  assert.equal(bonus(t, 'lab'), 6)
  assert.equal(bonus(t, 'bank'), 20)
  assert.equal(s.factions.FRA.credits, credits)
})

test('legacy saves retain their operating sites and v7 rejects impossible queues', () => {
  const legacy = fresh()
  legacy.version = 1
  for (const t of Object.values(legacy.map)) {
    delete t.queue
    delete t.upgrades
  }
  legacy.map.FRA.buildings = ['lab', 'bank']
  const s = restore(legacy)
  assert.equal(s.version, 12)
  assert.equal(income(s).science, 13)
  order(s, 'build', 'factory')
  const copy = restore(JSON.parse(JSON.stringify(s)))
  endTurn(s)
  endTurn(copy)
  assert.deepEqual(s, copy)
  for (const invalid of [
    { remaining: 0 },
    { remaining: 3 },
    { key: 'lab' },
    { key: 'Fake' },
    { upgrade: true },
  ]) {
    const bad = structuredClone(s)
    Object.assign(bad.map.FRA.queue[0], invalid)
    assert.equal(restore(bad), undefined)
  }
})

test('rivals construct and improve facilities while respecting local capacity', () => {
  const s = fresh('FRA', 'Standard', 2028)
  let started = false,
    improved = false
  for (let i = 0; i < 18 && !s.outcome; i++) {
    if (s.event !== null) decide(s, 0)
    endTurn(s)
    if (i === 15)
      assert.ok(
        Object.values(s.map).some(
          (t) =>
            t.owner && t.owner !== s.player && (t.upgrades.length || t.queue.some((j) => j.upgrade)),
        ),
      )
    for (const t of Object.values(s.map)) {
      assert.ok(siteCount(t) <= era.sites)
      if (t.owner && t.owner !== s.player) {
        if (t.queue.length) started = true
        if (t.upgrades.length) improved = true
      }
    }
  }
  assert.ok(started && improved)
})
