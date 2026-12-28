import { modern } from '../src/modern.js'
import { setStrength } from '../src/divisions.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  fresh,
  execute,
  quote,
  restore,
  income,
  visible,
  power,
  pact,
  decide,
  endTurn,
  owned,
} from '../src/engine.js'
import { supply } from '../src/logistics.js'
import { terms, embargo, ally, coalition, mutualDefense, recovery } from '../src/politics.js'
import { diplomacy, domestic, selectContact } from '../src/politics-panel.js'
import { play } from './playthrough.js'

function order(s, a, p = s.player) {
  const q = quote(s, a, p)
  assert.ok(q.ok, q.reason)
  const result = execute(s, a, p)
  assert.ok(result.ok, result.reason)
  return result
}
function reject(s, a, reason, p = s.player) {
  const before = structuredClone(s)
  const q = quote(s, a, p)
  assert.equal(q.ok, false)
  assert.match(q.reason, reason)
  assert.deepEqual(execute(s, a, p), q)
  assert.deepEqual(s, before)
}
function advance(s, n = 1) {
  for (let i = 0; i < n; i++) {
    if (s.event !== null) decide(s, 0)
    endTurn(s)
  }
}
const meet = (id, key) => ({ kind: 'alliance', id, key })
const trade = (id) => ({ kind: 'trade', id })
const attack = (id, from, units) => ({ kind: 'attack', id, from, units })
const relief = (id) => ({ kind: 'relief', id })
function belgium() {
  const s = fresh()
  assert.ok(order(s, attack('BEL', 'FRA', 8)).won)
  return s
}

test('even a failed attack stops bilateral talks, another attack resets the wait', () => {
  const s = fresh()
  assert.equal(order(s, attack('DEU', 'FRA', 1)).won, false)
  reject(s, trade('DEU'), /suspended/)
  reject(s, meet('FRA'), /suspended/, 'DEU')
  assert.equal(embargo(s, 'DEU', 'FRA'), 3)
  advance(s)
  assert.equal(embargo(s, 'DEU', 'FRA'), 2)
  order(s, attack('DEU', 'FRA', 1))
  assert.equal(embargo(s, 'FRA', 'DEU'), 3)
  advance(s, 3)
  assert.equal(embargo(s, 'FRA', 'DEU'), 0)
  decide(s, 0)
  order(s, trade('DEU'))
})

test('alliances upgrade trade without double income and share frontier intelligence', () => {
  const s = fresh()
  const start = income(s)
  assert.equal(visible(s, 'POL'), false)
  order(s, trade('DEU'))
  assert.equal(quote(s, meet('DEU')).cost.influence, 16)
  order(s, meet('DEU'))
  assert.equal(income(s).credits, start.credits + 8)
  assert.equal(ally(s), 'DEU')
  assert.equal(ally(s, 'DEU'), 'FRA')
  assert.equal(pact(s, 'DEU', 'FRA'), 8)
  assert.equal(visible(s, 'POL'), true)
  assert.equal(visible(s, 'JPN'), false)
  reject(s, meet('ITA'), /Already allied/)
  reject(s, meet('DEU'), /allied/, 'ITA')
  reject(s, attack('DEU', 'FRA', 4), /alliance/)
  reject(s, attack('FRA', 'DEU', 4), /alliance/, 'DEU')
  assert.equal(power(s, 'FRA', 'ESP', 8, 'ESP').defense, 17.4)
  assert.equal(mutualDefense(s, 'DEU'), 20)
  s.map.GBR.owner = 'FRA'
  assert.equal(mutualDefense(s, 'GBR'), 0)
  assert.equal(supply(s).has('GBR'), false)
})

test('the alliance expires on schedule even after a saved checkpoint', () => {
  const s = fresh()
  order(s, meet('DEU'))
  const loaded = restore(structuredClone(s))
  advance(loaded, 7)
  assert.equal(pact(loaded, 'FRA', 'DEU'), 1)
  advance(loaded)
  assert.equal(pact(loaded, 'FRA', 'DEU'), 0)
  assert.equal(ally(loaded), null)
  assert.equal(ally(loaded, 'DEU'), null)
  assert.equal(mutualDefense(loaded, 'FRA'), 0)
  assert.ok(loaded.feed.some((line) => line.text.includes('Treaty with Germany expired')))
  advance(s, 8)
  assert.deepEqual(loaded, s)
})

test('an invited player can negotiate aid, decline for free, or let the offer lapse', () => {
  const s = belgium()
  advance(s)
  assert.deepEqual(s.proposal, { from: 'DEU', until: 4 })
  const base = structuredClone(s)
  assert.equal(quote(s, meet('DEU')).cost.influence, 12)
  assert.equal(quote(s, meet('DEU', 'aid')).cost.influence, 24)
  order(s, meet('DEU', 'aid'))
  assert.equal(s.proposal, null)
  assert.equal(s.factions.FRA.credits, base.factions.FRA.credits + 20)
  assert.equal(s.factions.DEU.credits, base.factions.DEU.credits - 20)
  const declined = restore(structuredClone(base))
  declined.factions.FRA.orders = 0
  order(declined, { kind: 'decline', id: 'DEU' })
  assert.equal(declined.proposal, null)
  reject(declined, meet('DEU', 'aid'), /invitation/)
  advance(base, 2)
  assert.equal(base.proposal, null)
  assert.equal(ally(base), null)
})

test('hostilities cancel invitations and counteroffers cannot overdraw a rival', () => {
  const s = belgium()
  advance(s)
  s.factions.DEU.credits = 19
  reject(s, meet('DEU', 'aid'), /fund aid/)
  order(s, attack('DEU', 'FRA', 1))
  assert.equal(s.proposal, null)
  reject(s, { kind: 'decline', id: 'DEU' }, /No offer/)
})

test('expansion and distance affect contributions, paid to the other treasury exactly once', () => {
  const s = fresh()
  assert.equal(terms(s, 'FRA', 'DEU').payment, 0)
  assert.equal(terms(s, 'FRA', 'JPN').payment, 24)
  for (const id of ['BEL', 'CHE', 'LUX']) s.map[id].owner = 'FRA'
  assert.equal(terms(s, 'FRA', 'DEU').payment, 36)
  reject(s, meet('DEU'), /contribution/)
  const cash = structuredClone(s)
  order(cash, meet('DEU', 'credits'))
  assert.equal(cash.factions.DEU.credits, 156)
  assert.equal(cash.factions.FRA.credits, 84)
  order(s, meet('DEU', 'industry'))
  assert.equal(s.factions.DEU.industry, 60)
  assert.equal(s.factions.FRA.industry, 36)
  assert.equal(s.factions.FRA.credits, 120)
})

test('rivals coordinate against a growing shared neighbor and dissolve a defeated alliance', () => {
  const s = fresh()
  s.turn = 4
  s.map.AUT.owner = 'ITA'
  assert.equal(coalition(s, 'DEU'), undefined)
  for (const id of ['BEL', 'CHE', 'LUX']) s.map[id].owner = 'FRA'
  const plan = coalition(s, 'DEU')
  assert.equal(plan.threat, 'FRA')
  order(s, plan.a, 'DEU')
  assert.equal(ally(s, 'ITA'), 'DEU')
  setStrength(s, 'FRA', 80)
  assert.ok(order(s, attack('DEU', 'FRA', 75)).won)
  assert.equal(ally(s, 'ITA'), null)
  assert.equal(pact(s, 'ITA', 'DEU'), 0)
  assert.deepEqual(restore(structuredClone(s)), s)
  const natural = fresh()
  advance(natural, 13)
  assert.ok(Object.keys(natural.allies).length >= 2)
})

test('occupation costs expire after income, while integration preserves stability immediately', () => {
  const s = belgium()
  const t = s.map.BEL
  assert.equal(t.unrest, 60)
  assert.equal(income(s).credits, 28)
  assert.equal(income(s, 'FRA', true).credits, 28)
  assert.equal(recovery(t, true).progress, 30)
  const funds = s.factions.FRA.credits
  advance(s)
  assert.equal(s.factions.FRA.credits, funds + 28)
  assert.equal(t.unrest, 30)
  advance(s)
  assert.equal(t.unrest, 0)
  assert.equal(income(s).credits, 32)
  assert.equal(s.factions.FRA.credits, funds + 56)
  reject(s, relief('BEL'), /recovering/)
  const peaceful = fresh()
  order(peaceful, { kind: 'join', id: 'CHE' })
  assert.equal(peaceful.map.CHE.unrest, 0)
})

test('isolated outposts can recover with local construction, a garrison or funded relief', () => {
  const s = fresh()
  const t = s.map.GBR
  t.owner = 'FRA'
  t.unrest = 60
  setStrength(s, 'GBR', 3)
  advance(s)
  assert.equal(t.unrest, 60)
  assert.equal(recovery(t, false).progress, 0)
  order(s, { kind: 'build', id: 'GBR', key: 'forum' })
  assert.match(domestic(s, 'GBR'), /Cultural center due/)
  advance(s)
  assert.equal(t.unrest, 40)
  setStrength(s, 'GBR', 4)
  assert.equal(recovery(t, false).progress, 30)
  assert.equal(recovery(t, true).progress, 40)
  reject(s, relief('DEU'), /recovering/)
  const f = structuredClone(s.factions.FRA)
  order(s, relief('GBR'))
  assert.equal(s.factions.FRA.credits, f.credits - 15)
  assert.equal(s.factions.FRA.influence, f.influence - 12)
  assert.equal(t.unrest, 0)
})

test('v4 preserves live trade and air missions and resumes with settled borders', () => {
  const s = fresh()
  s.map.FRA.buildings = ['airfield']
  order(s, trade('DEU'))
  order(s, { kind: 'cover', id: 'FRA', key: 'BEL' })
  const legacy = structuredClone(s)
  legacy.version = 4
  for (const t of Object.values(legacy.map)) delete t.unrest
  for (const k of ['allies', 'hostilities', 'proposal']) delete legacy[k]
  const migrated = restore(legacy)
  assert.ok(migrated.local)
  assert.deepEqual({ ...migrated, local: null }, { ...s, roles: {} })
  for (const mutate of [
    (v) => (v.map.FRA.unrest = 61),
    (v) => (v.map.BEL.unrest = 60),
    (v) => (v.allies.DEU = 'FRA'),
    (v) => (v.proposal = { from: 'FRA', until: 2 }),
    (v) => (v.hostilities['DEU-FRA'] = 3),
    (v) => (v.pacts['DEU-FRA'] = 'never'),
    (v) => (v.proposal = { from: 'DEU', until: 1 }),
  ]) {
    const bad = structuredClone(s)
    mutate(bad)
    assert.equal(restore(bad), undefined)
  }
})

test('contacts render for every live power, including governments that relocate', () => {
  const s = fresh()
  s.map.GBR.owner = 'FRA'
  s.map.IRL.owner = 'GBR'
  assert.equal(selectContact(s, 'GBR'), 'IRL')
  for (const q of Object.keys(s.factions).filter((n) => n !== s.player)) {
    const id = selectContact(s, q)
    assert.match(diplomacy(s, id, undefined, ['CHE']), /Sign alliance/)
  }
  order(s, meet('IRL'))
  assert.equal(ally(s), 'GBR')
})

test('Spain can take the objective earlier by accepting invitations with the same industry opening', () => {
  const solo = play('ESP', 'Standard', 2027, 'industry')
  const partner = play('ESP', 'Standard', 2027, 'cooperation')
  assert.equal(solo.outcome.winner, 'ESP')
  assert.equal(solo.turn, 47)
  assert.equal(partner.outcome.winner, 'ESP')
  assert.equal(partner.turn, 28)
  assert.equal(owned(partner).length, modern.target)
})

test('relief advances only the first local project, including the last turn of an upgrade', () => {
  const s = belgium()
  order(s, { kind: 'build', id: 'BEL', key: 'factory' })
  order(s, { kind: 'build', id: 'BEL', key: 'forum' })
  reject(s, relief('BEL'), /orders/)
  advance(s)
  assert.deepEqual(
    s.map.BEL.queue.map((job) => job.remaining),
    [1, 1],
  )
  const finished = order(s, relief('BEL'))
  assert.match(finished.text, /Industrial park completed/)
  assert.deepEqual(s.map.BEL.buildings, ['factory'])
  assert.deepEqual(s.map.BEL.queue, [{ key: 'forum', upgrade: false, remaining: 1 }])
  assert.equal(s.map.BEL.unrest, 0)
  const upgrade = belgium()
  upgrade.map.BEL.buildings.push('factory')
  upgrade.factions.FRA.tech.push('grid')
  order(upgrade, { kind: 'upgrade', id: 'BEL', key: 'factory' })
  assert.match(order(upgrade, relief('BEL')).text, /advanced by one turn/)
  assert.equal(upgrade.map.BEL.queue[0].remaining, 1)
  assert.equal(upgrade.map.BEL.unrest, 20)
  advance(upgrade)
  assert.deepEqual(upgrade.map.BEL.upgrades, ['factory'])
  assert.deepEqual(restore(structuredClone(upgrade)), upgrade)
})
