import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, execute, quote, endTurn, restore, power } from '../src/engine.js'
import { parseCommand } from '../src/commands.js'
import { setStrength } from '../src/divisions.js'
import { openArchive } from '../src/log-store.js'
import { timeline } from '../src/review-data.js'
import { activityView, defaults } from '../src/flows.js'
import { fronts, slots } from '../src/formations.js'
import { reserves, strikeRange } from '../src/strikes.js'
import { hostilities } from '../src/politics.js'

const drone = parseCommand('/drone FRA DEU').action
const bomb = parseCommand('/bomb FRA DEU').action
function runway() {
  const s = fresh()
  s.map.FRA.buildings.push('airfield')
  return s
}
function refused(s, a, why) {
  const before = structuredClone(s)
  assert.match(execute(s, a).reason, why)
  assert.deepEqual(s, before)
}

test('A drone strike spends exactly the previewed stores, removes a track and supports recon', () => {
  const s = fresh(),
    f = s.factions.FRA
  assert.deepEqual(drone, { kind: 'drone', from: 'FRA', id: 'DEU' })
  const q = quote(s, drone)
  assert.deepEqual(q.cost, { orders: 1, kits: 1, munitions: 1, credits: 6 })
  assert.equal(q.impact.loss, 1)
  assert.deepEqual(execute(s, drone).impact, q.impact)
  assert.deepEqual([f.orders, f.credits, f.munitions, f.kits], [2, 114, 3, 1])
  assert.equal(s.map.DEU.roster.length, 11)
  assert.equal(s.map.DEU.owner, 'DEU')
  assert.equal(f.scans.DEU, s.turn + 2)
  assert.equal(power(s, 'DEU', 'FRA', 5, 'FRA').modifiers.recon, 25)
  refused(s, { ...drone, id: 'BEL' }, /Origin already/)
  assert.ok(execute(s, { kind: 'join', id: 'CHE' }).ok)
  refused(s, { ...drone, from: 'CHE' }, /Target already/)
  endTurn(s)
  assert.deepEqual([f.munitions, f.kits], [4, 1])
  assert.ok(quote(s, drone).ok)
  endTurn(s)
  assert.equal(f.kits, 2)
  assert.equal(power(s, 'DEU', 'FRA', 5, 'FRA').modifiers.recon, 0)
})
test('Bombing weakens only the launching side’s target for the current turn and leaves the final defender', () => {
  const s = runway()
  const q = quote(s, bomb)
  assert.deepEqual(q.cost, { orders: 1, munitions: 3, credits: 14 })
  assert.equal(q.impact.loss, 2)
  assert.deepEqual(execute(s, bomb).impact, q.impact)
  assert.equal(s.map.DEU.units, 10)
  const defense = (state) => power(state, 'DEU', 'FRA', 6, 'FRA').defense
  assert.equal(defense(s), defense({ ...s, strikes: [] }) * 0.75)
  assert.equal(power(s, 'DEU', 'ITA', 6, 'ITA').modifiers.suppression, 0)
  assert.deepEqual(restore(structuredClone(s)), s)
  endTurn(s)
  assert.equal(defense(s), defense({ ...s, strikes: [] }))
  setStrength(s, 'BEL', 1)
  s.factions.FRA.munitions = 3
  assert.equal(execute(s, { ...bomb, id: 'BEL' }).impact.loss, 0)
  assert.equal(s.map.BEL.owner, null)
  assert.equal(s.map.BEL.units, 1)
})
test('Launches respect visibility, range, airfield, supply, agreements and affordability without side effects', () => {
  const s = fresh()
  refused(s, bomb, /airfield/)
  refused(s, { ...drone, from: 'DEU' }, /origin/)
  refused(s, { ...drone, from: ['FRA'] }, /origin/)
  refused(s, { ...drone, id: 'FRA' }, /foreign/)
  refused(s, { ...drone, id: 'POL' }, /range/)
  s.map.FRA.buildings.push('airfield')
  const far = { ...bomb, id: 'POL' }
  refused(s, far, /Scout/)
  assert.ok(execute(s, { kind: 'scan', id: 'POL' }).ok)
  assert.ok(quote(s, far).ok)
  s.map.AUS.owner = 'FRA'
  refused(s, { ...drone, from: 'AUS', id: 'NZL' }, /supply/)
  assert.ok(execute(s, { kind: 'trade', id: 'GBR' }).ok)
  refused(s, { ...bomb, id: 'GBR' }, /Treaty/)
  for (const [key, a] of [
    ['munitions', bomb],
    ['kits', drone],
    ['credits', bomb],
    ['orders', drone],
  ]) {
    const copy = structuredClone(s)
    copy.factions.FRA[key] = 0
    refused(copy, a, new RegExp(key))
  }
})
test('New research changes strike range, output, protection, reconnaissance and capped production', () => {
  const s = runway(),
    f = s.factions.FRA
  assert.equal(strikeRange(f, s.map.FRA, 'bomb'), 2)
  f.science = 1000
  assert.equal(quote(s, { kind: 'research', key: 'swarm' }).ok, false)
  for (const key of ['magazines', 'range', 'payload', 'fabrication', 'swarm'])
    assert.ok(execute(s, { kind: 'research', key }).ok)
  assert.equal(strikeRange(f, s.map.FRA, 'bomb'), 3)
  s.map.FRA.upgrades.push('airfield')
  assert.equal(strikeRange(f, s.map.FRA, 'bomb'), 4)
  assert.equal(strikeRange(f, s.map.FRA, 'drone'), 1)
  assert.deepEqual(reserves(f, 1), { munitions: 2, kits: 1 })
  f.munitions = 7
  f.kits = 3
  assert.deepEqual(reserves(f, 1), { munitions: 1, kits: 0 })
  assert.equal(quote(s, bomb).impact.loss, 3)
  assert.equal(quote(s, drone).impact.loss, 2)
  const t = s.map.DEU
  t.buildings.push('airfield', 'fort')
  t.wing = { kind: 'cover', to: 'DEU' }
  assert.equal(quote(s, bomb).impact.loss, 2)
  s.factions.DEU.tech.push('bunkers', 'jamming', 'shelters')
  assert.equal(quote(s, bomb).impact.loss, 1)
  assert.equal(quote(s, bomb).impact.suppression, 10)
  assert.equal(quote(s, drone).impact.loss, 0)
  assert.ok(quote(s, drone).impact.recon)
  s.factions.DEU.tech.push('blackout', 'aegis')
  assert.equal(quote(s, bomb).impact.loss, 0)
  refused(s, drone, /No effect/)
})
test('Old saves receive stores once, current saves preserve spent slots and reject corrupt stock or duplicate flights', () => {
  const s = fresh()
  s.version = 9
  delete s.strikes
  for (const f of Object.values(s.factions)) {
    delete f.munitions
    delete f.kits
  }
  assert.equal(restore(s).version, 13)
  assert.ok(Object.values(s.factions).every((f) => f.munitions === 4 && f.kits === 2))
  assert.equal(quote(s, drone).ok, false)
  s.factions.FRA.tech.push('sensors')
  assert.ok(execute(s, drone).ok)
  const fromDisk = restore(JSON.parse(JSON.stringify(s)))
  assert.equal(fromDisk.factions.FRA.kits, 1)
  refused(fromDisk, { ...drone, id: 'BEL' }, /Origin already/)
  for (const bad of [
    (s) => (s.factions.DEU.kits = -1),
    (s) => (s.factions.FRA.munitions = 9),
    (s) => s.strikes.push(s.strikes[0]),
    (s) => (s.strikes[0].suppression = 25),
    (s) => (s.strikes[0].id = ['DEU']),
  ]) {
    const copy = structuredClone(s)
    bad(copy)
    assert.equal(restore(copy), undefined)
  }
})
test('Both sides’ strike records feed history and five-turn attack trails without inflating battle victories', async () => {
  const s = fresh(),
    archive = await openArchive(() => {})
  await archive.attach(s, 'New campaign')
  assert.ok(execute(s, drone).ok)
  assert.ok(execute(s, { ...drone, from: 'DEU', id: 'FRA' }, 'DEU').ok)
  const rows = archive.current()
  const frame = timeline(rows, s).at(-1)
  assert.equal(frame.total.losses, 2)
  assert.equal(frame.total.strikes, 2)
  assert.equal(frame.total.engaged, 0)
  assert.equal(frame.total.wins, 0)
  assert.equal(frame.wallet.kits, 1)
  assert.equal(frame.fights[0].strike, 'drone')
  const attacks = () => activityView(s, rows, { ...defaults(), active: ['attack'] }).items
  s.turn = 6
  assert.equal(attacks().length, 2)
  assert.ok(attacks().every((i) => i.strike === 'drone' && !i.replay))
  s.turn++
  assert.equal(attacks().length, 0)
})
test('Fronts follow hostile owners on multiple borders and disappear as hostilities expire', () => {
  const s = fresh()
  assert.deepEqual(fronts(s, 'FRA'), [])
  hostilities(s, 'FRA', 'DEU')
  hostilities(s, 'FRA', 'ESP')
  assert.deepEqual(fronts(s, 'FRA').sort(), ['DEU', 'ESP'])
  assert.deepEqual(fronts(s, 'DEU'), ['FRA'])
  s.map.DEU.owner = 'FRA'
  assert.deepEqual(fronts(s, 'FRA'), ['ESP'])
  s.turn += 3
  assert.deepEqual(fronts(s, 'FRA'), [])
  const rank = [...slots([[100, 200, 1, 0]], 'DEU')]
  assert.deepEqual(
    rank.slice(0, 3).map((r) => r.slice(0, 2)),
    [
      [115, 200],
      [115, 182],
      [115, 218],
    ],
  )
  assert.deepEqual(rank[7].slice(0, 2), [132, 209])
})
