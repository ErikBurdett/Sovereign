import test from 'node:test'
import assert from 'node:assert/strict'
import { observe } from '../src/activity.js'
import { afterAction, setStrength, validRosters } from '../src/divisions.js'
import { fresh, execute, restore, quote, endTurn, intelligence } from '../src/engine.js'
import { plan, signals } from '../src/signal-panel.js'
import { filterRows } from '../src/log-panel.js'
import { parseCommand, adminCommand } from '../src/commands.js'
import { affiliation } from '../src/signal-map.js'
import { modern } from '../src/modern.js'

const attack = (from, id, units, divisions) => ({ kind: 'attack', from, id, units, divisions })
test('division IDs survive capture and transfer and do not recycle after casualties or disbanding', () => {
  const s = fresh()
  const rows = []
  observe(s, (r) => rows.push(r))
  const sent = ['FRA-05', 'FRA-09', 'FRA-12', 'FRA-03', 'FRA-08', 'FRA-07', 'FRA-02', 'FRA-01']
  const { contact } = execute(s, attack('FRA', 'BEL', 8, sent))
  assert.equal(contact.result, 'captured')
  assert.equal(contact.attackLoss, 3)
  assert.equal(contact.defenseLoss, 5)
  assert.deepEqual(s.map.BEL.roster, sent.slice(3))
  assert.deepEqual(s.map.FRA.roster, ['FRA-04', 'FRA-06', 'FRA-10', 'FRA-11'])
  const before = structuredClone(contact)
  const transfer = execute(s, {
    kind: 'move',
    from: 'BEL',
    id: 'FRA',
    units: 2,
    divisions: ['FRA-08', 'FRA-01'],
  })
  assert.deepEqual(s.map.FRA.roster.slice(-2), ['FRA-08', 'FRA-01'])
  assert.equal(transfer.contact.result, 'transferred')
  assert.deepEqual(before, contact)
  assert.deepEqual(afterAction(contact).target, sent.slice(3))
  assert.equal(filterRows(rows, { group: 'combat', query: 'FRA-08' }).length, 2)
  assert.equal(filterRows(rows, { group: 'combat', query: 'BEL-01' }).length, 1)
  s.sandbox = true
  adminCommand(s, ['units', 'BEL', '1'], true)
  assert.ok(execute(s, { kind: 'recruit', id: 'BEL' }).ok)
  assert.deepEqual(s.map.BEL.roster, ['FRA-03', 'BEL-06', 'BEL-07', 'BEL-08'])
  assert.deepEqual(restore(structuredClone(s)), s)
})
test('failed attacks return surviving units and use actual defender losses, including the last defender rule', () => {
  const s = fresh()
  const r = execute(s, attack('FRA', 'DEU', 6))
  assert.equal(r.won, false)
  assert.equal(r.contact.attackLoss, 3)
  assert.equal(r.contact.defenseLoss, 2)
  assert.equal(s.map.FRA.roster[0], 'FRA-04')
  assert.deepEqual(afterAction(r.contact).origin, s.map.FRA.roster)
  assert.deepEqual(afterAction(r.contact).target, s.map.DEU.roster)
  setStrength(s, 'DEU', 1)
  const x = execute(s, attack('FRA', 'DEU', 3))
  assert.equal(x.contact.defenseLoss, 0)
  assert.equal(s.map.DEU.units, 1)
  assert.ok(validRosters(s))
})
test('duplicate, foreign, stale and invalid division choices are atomic rejections', () => {
  const s = fresh(),
    before = structuredClone(s)
  for (const invalid of [
    ['FRA-01', 'FRA-01'],
    ['FRA-01', 'DEU-01'],
    ['FRA-50', 'FRA-04'],
    ['FRA-02'],
    [{}, 1],
    'FRA-02',
  ]) {
    const a = attack('FRA', 'BEL', 2, invalid)
    assert.ok(!quote(s, a).ok)
    assert.ok(!execute(s, a).ok)
    assert.deepEqual(s, before)
  }
})
test('only actions involving the player expose full snapshots and incoming attacks replay from the defender perspective', () => {
  const s = fresh(),
    rows = []
  observe(s, (e) => rows.push(e))
  execute(s, attack('DEU', 'POL', 8), 'DEU')
  assert.equal(filterRows(rows, { group: 'combat' }).length, 0)
  const incoming = execute(s, attack('GBR', 'FRA', 5), 'GBR')
  assert.equal(incoming.won, false)
  const [record] = filterRows(rows, { group: 'combat' })
  assert.deepEqual(record.contact, incoming.contact)
  assert.match(signals(s, record.contact, rows), /France held/)
  const before = structuredClone(s)
  afterAction(record.contact)
  assert.deepEqual(s, before)
})
test('unobserved SIGINT contacts hide rosters until scouted, then expire and respond to orbital coverage', () => {
  const s = fresh()
  const remote = () => plan(s, 'JPN')
  assert.equal(affiliation(s, 'JPN', false), 'unknown')
  assert.equal(remote().target, null)
  assert.equal(intelligence(s, 'JPN'), null)
  assert.doesNotMatch(signals(s, remote(), []), /JPN-01|12 divisions/)
  execute(s, { kind: 'scan', id: 'JPN' })
  assert.equal(remote().source, 'Recon')
  assert.deepEqual(remote().target, s.map.JPN.roster)
  for (let i = 0; i < 3; i++) endTurn(s)
  assert.equal(remote().target, null)
  s.factions.FRA.tech.push('sensors')
  assert.equal(remote().source, 'Orbital')
  assert.deepEqual(parseCommand('/sigint Tokyo'), { op: 'sigint', id: 'JPN' })
  assert.equal(parseCommand('/replay').op, 'replay')
})
test('v6 migration assigns unique IDs without modifying counts and rejects corrupt v7 rosters', () => {
  const prior = fresh()
  prior.version = 6
  for (const t of Object.values(prior.map)) {
    delete t.issued
    delete t.roster
  }
  prior.map.FRA.units = 19
  const s = restore(prior)
  assert.equal(s.version, 10)
  assert.equal(s.map.FRA.roster.at(-1), 'FRA-19')
  assert.ok(validRosters(s))
  for (const corrupt of [
    (t) => t.units++,
    (t) => (t.issued = 2),
    (t) => (t.roster[1] = 'FRA-01'),
    (t) => (t.roster[1] = 'DEU-02'),
    (t) => (t.roster[0] = 'FRA-001'),
    (t) => (t.roster[0] = 'FRA-99'),
    (t) => (t.roster[0] = 'XXX-01'),
  ]) {
    const invalid = structuredClone(s)
    corrupt(invalid.map.FRA)
    assert.equal(restore(invalid), undefined)
  }
})
test('all powers open on a visible frontier and panel construction has no simulation effects', () => {
  for (const p of Object.keys(modern.powers)) {
    const s = fresh(p),
      before = structuredClone(s)
    const c = plan(s)
    assert.equal(c.from, p)
    assert.equal(c.sent.length, 8)
    assert.equal(intelligence(s, c.to), 'Frontier')
    assert.match(signals(s, c, []), /Launch attack/)
    assert.deepEqual(s, before)
  }
})
