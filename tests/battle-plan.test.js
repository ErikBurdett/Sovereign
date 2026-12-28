import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, restore, execute, quote, battlePower, marchCost } from '../src/engine.js'
import { ids } from '../src/modern.js'
import { districts, gateways, advancePlan, develop, eligibleGrant, occupy } from '../src/provinces.js'
import { setStrength } from '../src/divisions.js'
import { openArchive } from '../src/log-store.js'
import { timeline } from '../src/review-data.js'
import { grantSuggestion } from '../src/resource-panel.js'
import { deposit } from '../src/resources.js'
import { previewAttack } from '../src/battle-plan.js'

const game = (player = 'FRA') => fresh(player, 'Standard', 2027, 400, true)
const reserve = (province) => ({ kind: 'grant', id: 'FRA', province })
const front = () => {
  const s = game()
  s.map.BEL.owner = 'FRA'
  setStrength(s, 'BEL', 8)
  const a = {
    kind: 'attack',
    from: 'FRA',
    id: 'DEU',
    units: 9,
    province: gateways('FRA', 'DEU')[0],
    support: [{ from: 'BEL', units: 6, province: gateways('BEL', 'DEU').at(-1) }],
  }
  return { s, a }
}
test('separate crossings apply one pincer bonus and preserve the chosen routes and costs in history', async () => {
  const { s, a } = front()
  const archive = await openArchive(() => {})
  await archive.attach(s, 'New campaign')
  const { entries, gains } = advancePlan(s, a)
  assert.deepEqual(gains.slice(0, 2), [a.province, a.support[0].province])
  assert.equal(gains.length, 3)
  const { attack, columns, modifiers } = battlePower(s, a)
  assert.equal(modifiers.pincer, 10)
  assert.equal(attack, 1.1 * columns.reduce((sum, c) => sum + c.attack, 0))
  const price = quote(s, a)
  assert.deepEqual(price.cost, {
    orders: 2,
    credits: entries.reduce((sum, c) => sum + marchCost(s, 'FRA', c.from, a.id), 0),
  })
  assert.ok(execute(s, a).ok)
  const fight = timeline(archive.current(), s).at(-1).fights[0]
  assert.deepEqual(fight.columns, entries)
  assert.equal(fight.forecast.modifiers.pincer, 10)
  assert.ok(restore(structuredClone(s)))
})
test('converging columns, token detachments and Classic get no pincer bonus', () => {
  const { s, a } = front()
  const joint = gateways('BEL', 'DEU').find((i) => gateways('FRA', 'DEU').includes(i))
  a.province = joint
  a.support[0].province = joint
  assert.ok(quote(s, a).ok)
  assert.equal(battlePower(s, a).modifiers.pincer, 0)
  delete a.support[0].province
  assert.equal(advancePlan(s, a).pincer, 10)
  a.support[0].units = 1
  assert.equal(advancePlan(s, a).pincer, 0)
  delete a.province
  a.support[0].units = 4
  s.local = null
  assert.ok(quote(s, a).ok)
  assert.equal(battlePower(s, a).modifiers.pincer, undefined)
})
test('invalid entries, mixed tactics, missing divisions and insufficient orders are atomic', () => {
  const { s, a } = front()
  const f = s.factions.FRA
  const invalid = [
    { ...a, support: [{ from: 'BEL', units: 2, province: a.province }] },
    { ...a, support: [{ from: 'FRA', units: 1 }] },
    { ...a, support: [{ from: 'BEL', units: 8 }] },
    { ...a, support: [{ from: 'BEL', units: 1, divisions: ['unknown'] }] },
    { ...a, tactic: 'breach' },
  ]
  for (const invalidOrder of invalid) assert.equal(execute(s, invalidOrder).ok, false)
  assert.equal(f.orders, 6)
  f.orders = 1
  assert.equal(execute(s, a).ok, false)
  assert.deepEqual([f.orders, f.credits, s.map.BEL.units, s.map.FRA.units], [1, 120, 8, 12])
  assert.deepEqual(s.local.held, {})
})
test('without orbital imaging, changing hidden strength never changes the attack preview', () => {
  const { s, a } = front()
  const preview = previewAttack(s, a, false)
  setStrength(s, 'DEU', 44)
  assert.deepEqual(previewAttack(s, a, false), preview)
  assert.match(preview.dock, /Odds unknown/)
  s.factions.FRA.tech.push('sensors')
  assert.match(previewAttack(s, a, false).dock, /victory chance/)
})
test('a reservation moves, releases, persists and uses the existing single free grant', () => {
  const s = game(),
    f = s.factions.FRA
  const first = grantSuggestion(s),
    second = districts.FRA.find((i) => i !== first && eligibleGrant(s, i))
  f.orders = 0
  for (const i of [first, second]) assert.ok(execute(s, reserve(i)).ok)
  assert.equal(grantSuggestion(s), second)
  assert.ok(execute(s, reserve(second)).ok)
  assert.equal(s.local.grant, undefined)
  assert.ok(execute(s, reserve(first)).ok)
  assert.deepEqual(restore(structuredClone(s)), s)
  s.turn = 3
  develop(s)
  assert.deepEqual(
    districts.FRA.filter((i) => s.local.jobs[i]),
    [first],
  )
  assert.equal(s.local.grant, undefined)
  assert.deepEqual(s.local.jobs[first], { key: deposit(first).site, remaining: 2 })
  assert.equal(quote(s, reserve(first)).ok, false)
  for (const turn of [4, 5]) {
    s.turn = turn
    develop(s)
  }
  assert.equal(s.local.sites[first], deposit(first).site)
  assert.deepEqual([f.credits, f.orders, f.industry], [120, 0, 48])
})
test('construction, manual management and occupation cancel the reservation and prevent stale grants', () => {
  for (const kind of ['develop', 'govern', 'occupy']) {
    const s = game(),
      province = grantSuggestion(s)
    assert.ok(execute(s, reserve(province)).ok)
    if (kind === 'occupy') occupy(s, { gains: [province] }, 'DEU')
    else
      assert.ok(
        execute(s, {
          kind,
          id: 'FRA',
          province,
          key: kind === 'develop' ? 'school' : 'manual',
          ...(kind === 'govern' ? { all: true } : {}),
        }).ok,
      )
    assert.equal(s.local.grant, undefined)
    assert.equal(quote(s, reserve(province)).ok, false)
    s.local.grant = province
    assert.equal(restore(s), undefined)
  }
})
test('opening grant suggestions are valid in every start and respect the campaign deadline', () => {
  for (const id of ids) {
    const s = game(id)
    const province = grantSuggestion(s)
    assert.ok(quote(s, { kind: 'grant', id, province }).ok, id)
    s.turn = 399
    assert.equal(grantSuggestion(s), undefined)
    assert.equal(quote(s, { kind: 'grant', id, province }).ok, false)
  }
})
