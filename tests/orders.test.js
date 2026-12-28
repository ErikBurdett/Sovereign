import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, execute, orders, restore, endTurn, quote } from '../src/engine.js'
import { forecastOrders, orderPlan, maxOrders, controlled } from '../src/orders.js'
import { districts } from '../src/provinces.js'
import { ids } from '../src/modern.js'
import { status } from '../src/commands.js'

const start = (id) => fresh(id, 'Standard', 2027, 400, true)
test('first-turn budgets match the picker for all nations and rivals, with diminishing growth', () => {
  for (const id of ids) {
    const s = start(id)
    for (const [p, f] of Object.entries(s.factions)) {
      const n = districts[p].length
      assert.equal(f.orders, 4 + Number(n >= 25) + Number(n >= 100), p)
      assert.equal(f.orders, orders(s, p))
    }
  }
  assert.equal(orders(fresh()), 3)
  assert.equal(orders(start('BEL')), 4)
  assert.equal(orders(start('JPN')), 5)
  assert.equal(orders(start('FRA')), 6)
  const tech = ['logistics', 'autonomy', 'command']
  for (const [index, n] of [25, 50, 100, 150, 300, 450, 800].entries()) {
    assert.equal(orderPlan(n - 1, tech).next, n)
    assert.equal(orderPlan(n, tech).total, 8 + index)
  }
  assert.equal(orderPlan(null, tech).total, 6)
  assert.equal(orderPlan(4271, tech).total, 14)
  assert.equal(maxOrders, 14)
})
test('holding and losing provinces changes the next budget without refunding spent orders', () => {
  const s = start('FRA')
  const f = s.factions.FRA
  const [a, b] = districts.FRA
  s.local.held[a] = s.local.held[b] = 'DEU'
  assert.equal(controlled(s), 99)
  assert.equal(controlled(s, 'DEU'), districts.DEU.length + 2)
  assert.equal(orders(s), 5)
  assert.equal(f.orders, 6)
  assert.ok(execute(s, { kind: 'liberate', id: 'FRA', province: a }).ok)
  assert.equal(orders(s), 6)
  assert.equal(f.orders, 5)
  assert.deepEqual(forecastOrders(s), { n: 100, base: 4, size: 2, research: 0, total: 6, next: 300 })
  assert.deepEqual(restore(structuredClone(s)), s)
})
test('order research scales on refresh, persists on reload and never waives invasion costs', () => {
  const s = start('FRA'),
    f = s.factions.FRA
  f.science = 1000
  f.orders = 1
  for (const key of ['robotics', 'logistics', 'autonomy'])
    assert.ok(execute(s, { kind: 'research', key }).ok)
  assert.equal(f.orders, 1)
  assert.equal(orders(s), 9)
  assert.equal(forecastOrders(s).next, 150)
  assert.match(status(s), /9 orders next turn/)
  s.map.BEL.owner = 'FRA'
  const action = {
    kind: 'attack',
    from: 'FRA',
    id: 'DEU',
    units: 2,
    support: [{ from: 'BEL', units: 1 }],
  }
  assert.equal(quote(s, action).reason, 'Need more orders')
  assert.equal(restore(structuredClone(s)).factions.FRA.orders, 1)
  endTurn(s)
  assert.equal(f.orders, 9)
  assert.equal(quote(s, action).cost.orders, 2)
  assert.ok(execute(s, action).ok)
  assert.equal(f.orders, 7)
})
test('older saves wait for the next refresh and high late-game budgets round-trip', () => {
  const old = fresh()
  old.version = 12
  old.factions.FRA.orders = 0
  const s = restore(old)
  assert.equal(s.factions.FRA.orders, 0)
  endTurn(s)
  assert.equal(s.factions.FRA.orders, 6)
  const f = s.factions.FRA
  f.orders = 14
  assert.equal(restore(structuredClone(s)).factions.FRA.orders, 14)
  f.orders = 15
  assert.equal(restore(structuredClone(s)), undefined)
  s.sandbox = true
  f.orders = 99
  assert.equal(restore(structuredClone(s)).factions.FRA.orders, 99)
})
