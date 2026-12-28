import test from 'node:test'
import assert from 'node:assert/strict'
import { observe, record } from '../src/activity.js'
import { parseCommand, inspect, adminCommand, playerCommand, examples } from '../src/commands.js'
import { filterRows, escapeText } from '../src/log-panel.js'
import { objective, rewardObjective } from '../src/objectives.js'
import { fresh, execute, quote, endTurn, decide, restore, supplyRisk } from '../src/engine.js'
import { modern, regions } from '../src/modern.js'

function observeCampaign(s = fresh()) {
  const rows = []
  const stop = observe(s, (e) => rows.push(e))
  return { rows, s, stop }
}
function send(s, input) {
  const { action } = parseCommand(input)
  playerCommand(s, action)
  const r = execute(s, action)
  assert.ok(r.ok, r.reason)
  return r
}
function advance(s, n = 1) {
  for (let i = 0; i < n && !s.outcome; i++) {
    if (s.event !== null) decide(s, 0)
    endTurn(s)
  }
}
test('game-only command grammar supports examples, codes, quoted names and optional user prefix', () => {
  for (const [example] of examples) assert.doesNotThrow(() => parseCommand('/' + example))
  assert.deepEqual(parseCommand(' /user ATTACK Paris "United Kingdom" 5 ').action, {
    kind: 'attack',
    from: 'FRA',
    id: 'GBR',
    units: 5,
  })
  assert.deepEqual(parseCommand('build France Industrial park').action, {
    kind: 'build',
    id: 'FRA',
    key: 'factory',
  })
  assert.deepEqual(parseCommand('/research smart grids').action, { kind: 'research', key: 'grid' })
  for (const line of [
    '',
    'run rm',
    'adminx',
    '/user admin on',
    'end now',
    'give credits 10',
    'attack FRA BEL -1',
    'attack FRA BEL 1.5',
    'move FRA BEL 2e4',
    'recruit XXX',
    'objective constructor',
    'build FRA __proto__',
    'research toString',
    '/status; end',
    '/goto "United Kingdom',
  ]) {
    assert.throws(() => parseCommand(line), line)
  }
  assert.equal(
    escapeText('<img src="x" onerror="foo">&'),
    '&lt;img src=&quot;x&quot; onerror=&quot;foo&quot;&gt;&amp;',
  )
})
test('buttons and commands cost the same, respect trade and leave rejected orders atomic', () => {
  const a = fresh(),
    b = fresh()
  send(a, 'trade DEU')
  execute(b, { kind: 'trade', id: 'DEU' })
  assert.deepEqual(a, b)
  assert.throws(() => send(a, 'attack FRA DEU 8'), /pact/)
  assert.throws(() => send(a, 'build GBR lab'), /territory/)
  assert.deepEqual(a, b)
  assert.match(inspect(a, 'JPN'), /unknown/)
  assert.match(inspect(a, 'JPN', true), /12 divisions/)
})
test('recording is outside the save and follows completed actions only, including rejection details', () => {
  const { s, rows, stop } = observeCampaign()
  send(s, 'build FRA airfield')
  send(s, 'rush FRA airfield')
  s.map.GBR.owner = 'FRA'
  send(s, 'airlift FRA GBR')
  assert.equal(rows[0].action.key, 'airfield')
  assert.equal(rows[0].cost.credits, 38)
  assert.equal(rows.at(-1).kind, 'supply')
  const count = rows.length
  quote(s, { kind: 'trade', id: 'ITA' })
  assert.deepEqual(supplyRisk(s, { kind: 'standDown', id: 'FRA' }), ['GBR'])
  assert.equal(rows.length, count)
  const before = structuredClone(s)
  execute(s, { kind: 'attack', from: 'FRA', id: 'JPN', units: 2 })
  assert.ok(rows.at(-1).failed)
  assert.deepEqual(s, before)
  stop()
  record(s, 'system', 'not connected')
  assert.equal(rows.length, count + 1)
})
test('history beyond 250 reports keeps rival actions, decisions, project completions, income and outcomes', () => {
  const { s, rows } = observeCampaign(fresh('ZAF', 'Standard', 2036))
  const replay = structuredClone(s)
  for (const game of [s, replay]) {
    send(game, 'build ZAF lab')
    advance(game, 60)
  }
  assert.deepEqual(s, replay)
  assert.ok(s.outcome)
  assert.equal(s.turn, 60)
  assert.equal(s.feed.length, 250)
  assert.ok(filterRows(rows).length > 250)
  assert.equal(rows[0].action.key, 'lab')
  assert.equal(rows.at(-1).kind, 'system')
  assert.match(rows.at(-1).text, /Campaign ended/)
  assert.ok(rows.some((e) => e.kind === 'construction' && e.id === 'ZAF' && e.turn === 1))
  assert.ok(rows.some((e) => e.kind === 'economy' && e.actor === 'ZAF'))
  assert.ok(rows.some((e) => e.kind === 'ai' && e.hidden))
  assert.ok(rows.some((e) => e.text.includes('Cabinet decision')))
  assert.ok(rows.some((e) => e.text.includes('selected. Gained')))
  assert.ok(!filterRows(rows, { query: '', turn: '1' }).some((e) => e.hidden || e.turn !== 1))
  assert.ok(filterRows(rows, { admin: true, group: 'ai', query: 'research' }).some((e) => e.hidden))
  assert.equal(filterRows(rows, { group: 'order', query: 'South Africa' })[0].action.key, 'lab')
  assert.equal(filterRows(rows, { admin: true }).length, rows.length)
})
test('admin actions need both an enabled session and sandbox save, enforce bounds and never evaluate input', () => {
  const s = fresh()
  const run = (args, on = true) => adminCommand(s, args.split(' '), on)
  assert.throws(() => run('give credits 1'), /locked/)
  s.sandbox = true
  assert.throws(() => run('orders 2', false), /locked/)
  const before = structuredClone(s)
  for (const input of [
    'orders -1',
    'orders 100',
    'orders 1.5',
    'give units 30',
    'give credits 10001',
    'give credits 4 BEL',
    'units BEL 0',
    'units XYZ 5',
    'finish FRA',
    'stabilize CHE',
    'give credits 5 FRA extra',
    'give __proto__ 2',
    'eval alert()',
    'inspect JPN now',
  ])
    assert.throws(() => run(input), input)
  assert.deepEqual(s, before)
  run('give science 90')
  run('give credits 40 ESP')
  run('orders 7')
  run('units BEL 25')
  assert.equal(s.factions.FRA.science, 114)
  assert.equal(s.factions.ESP.credits, 160)
  assert.equal(s.factions.FRA.orders, 7)
  assert.equal(s.map.BEL.units, 25)
  send(s, 'build FRA port')
  run('finish FRA')
  assert.deepEqual(s.map.FRA.buildings, ['port'])
  assert.equal(s.map.FRA.queue.length, 0)
  s.map.FRA.unrest = 40
  run('stabilize FRA')
  assert.deepEqual(restore(structuredClone(s)), s)
  s.event = 0
  assert.throws(() => run('give industry 5'), /decision/)
})
test('all twenty powers can choose two valid regional plans with reachable destinations', () => {
  for (const p of Object.keys(modern.powers)) {
    const [a, b, key] = modern.objectives.regions[p]
    assert.notEqual(a, b)
    assert.ok(regions[p].near.includes(a) && regions[p].near.includes(b))
    const s = fresh(p)
    assert.equal(s.map[a].owner, null)
    assert.equal(s.map[b].owner, null)
    assert.ok(modern.buildings[key])
    if (modern.buildings[key].requiresSea) assert.ok(regions[a].sea.length)
    for (const k of ['reach', 'develop']) {
      assert.ok(quote(s, { kind: 'objective', key: k }).ok)
      assert.equal(objective(s, k).ready, false)
    }
  }
})
test('local development pays after construction and recovery, after rival orders, only once', () => {
  const { s, rows } = observeCampaign()
  send(s, 'objective develop')
  assert.equal(s.factions.FRA.orders, 3)
  assert.throws(() => send(s, 'objective reach'), /one regional/)
  send(s, 'attack FRA BEL 8')
  send(s, 'build BEL factory')
  const other = structuredClone(s)
  other.objective = null
  advance(s)
  assert.equal(s.objective.earned, null)
  assert.equal(objective(s).steps[1].details, 'Restore stability')
  advance(s)
  advance(other, 2)
  assert.equal(s.objective.earned, 2)
  assert.equal(s.factions.FRA.industry, other.factions.FRA.industry + 30)
  assert.equal(s.factions.FRA.science, other.factions.FRA.science + 30)
  assert.ok(
    rows.findIndex((r) => r.kind === 'construction' && r.id === 'BEL') <
      rows.findIndex((r) => r.text.startsWith('Local development completed')),
  )
  const clone = restore(structuredClone(s))
  rewardObjective(s, () => assert.fail('paid twice'))
  assert.deepEqual(s, clone)
})
test('overseas objectives require a supply link and possession of each target', () => {
  const s = fresh('GBR')
  send(s, 'objective reach')
  for (const id of ['IRL', 'ISL']) s.map[id].owner = 'GBR'
  assert.equal(objective(s).steps[2].details, 'Restore supply')
  s.map.GBR.buildings = ['port']
  send(s, 'deploy GBR ISL')
  assert.ok(objective(s).ready)
  s.map.IRL.owner = 'FRA'
  assert.equal(objective(s).ready, false)
  rewardObjective(s, () => assert.fail('lost a target'))
  s.map.IRL.owner = 'GBR'
  rewardObjective(s, () => {})
  assert.equal(s.factions.GBR.credits, 168)
  assert.equal(s.factions.GBR.influence, 65)
})
test('v5 migration starts clean and rejects broken objective records or malformed session metadata', () => {
  const current = fresh()
  const old = structuredClone(current)
  old.version = 5
  delete old.sandbox
  delete old.objective
  const migrated = restore(old)
  assert.ok(migrated.local)
  assert.deepEqual({ ...migrated, local: null }, { ...current, roles: {} })
  for (const bad of [
    { sandbox: 'true' },
    { objective: { key: 'reach', earned: 2 } },
    { objective: { key: 'absent', earned: null } },
    { archiveId: '<b>bad' },
  ])
    assert.equal(restore({ ...structuredClone(current), ...bad }), undefined)
})
