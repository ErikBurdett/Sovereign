import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, ranking, execute, endTurn, decide } from '../src/engine.js'
import { timeline, ordered, snapshot } from '../src/review-data.js'
import { openArchive } from '../src/log-store.js'
import { modern } from '../src/modern.js'
import { offlineHTML } from '../tools/html.mjs'
import { createHash } from 'node:crypto'
const strike = { kind: 'attack', id: 'BEL', from: 'FRA', units: 8 }
async function fixture(s = fresh()) {
  const archive = await openArchive(() => {})
  await archive.attach(s, 'New campaign')
  return { s, archive, frames: () => timeline(archive.current(), s) }
}
test('Opening, live turn, sorted leaderboard, capture, joint operation and casualties have independent totals', async () => {
  const { s, archive, frames } = await fixture()
  assert.equal(archive.persistent, false)
  assert.equal(frames()[0].owners.BEL, undefined)
  const first = execute(s, strike)
  assert.equal(first.won, true)
  const second = execute(s, {
    kind: 'attack',
    id: 'LUX',
    from: 'FRA',
    units: 3,
    support: [{ from: 'BEL', units: 4 }],
  })
  assert.equal(second.won, true)
  const before = structuredClone(s)
  const [start, last] = frames()
  assert.equal(last.fights.length, 2)
  assert.equal(last.fights[1].columns.length, 2)
  assert.equal(last.total.committed, 15)
  assert.equal(
    last.total.losses,
    first.contact.attackLoss +
      first.contact.defenseLoss +
      second.contact.attackLoss +
      second.contact.defenseLoss,
  )
  assert.equal(last.board[0].delta, 2)
  assert.equal(last.board[0].captures, 2)
  assert.equal(start.board[0].land, 1)
  assert.equal(last.owners.LUX, 'FRA')
  assert.notEqual(ordered(last.board, 'units')[0].p, 'FRA')
  assert.deepEqual(s, before)
  assert.deepEqual(
    last.board.map(({ p, land, tech, units }) => ({ p, land, units, tech })),
    ranking(s),
  )
})
test('Checkpoint rewind discards abandoned maps, battles and resources on the playable branch', async () => {
  const { s, archive } = await fixture()
  const checkpoint = { ...structuredClone(s), mapThrough: archive.current().length }
  execute(s, strike)
  endTurn(s)
  await archive.attach(checkpoint, 'Checkpoint restored', true)
  execute(checkpoint, { kind: 'join', id: 'CHE' })
  const frames = timeline(archive.current(), checkpoint)
  assert.equal(frames.length, 2)
  assert.equal(frames.at(-1).owners.CHE, 'FRA')
  assert.equal(frames.at(-1).owners.BEL, undefined)
  assert.equal(frames.at(-1).total.engaged, 0)
  assert.equal(frames.at(-1).total.joins, 1)
  assert.equal(frames.at(-1).wallet.influence, 3)
  assert.ok(archive.current().some((r) => r.contact))
})
test('Every monthly frame uses that month’s final standings. Preview never exposes hidden enemy rosters', async () => {
  const { s, archive, frames } = await fixture(fresh('ZAF', 'Standard', 2036))
  execute(s, { kind: 'build', id: 'ZAF', key: 'lab' })
  const byTurn = []
  while (!s.outcome) {
    if (s.event !== null) decide(s, 0)
    endTurn(s)
    byTurn.push(snapshot(s))
  }
  const album = frames(),
    rows = archive.current()
  assert.equal(album.length, 61)
  assert.equal(album.at(-1).winner, s.outcome.winner)
  assert.equal(archive.campaigns.get(archive.active).score.winner, s.outcome.winner)
  for (const [i, position] of byTurn.entries()) {
    const f = album[i + 1]
    assert.equal(f.turn, i + 1)
    assert.deepEqual(f.owners, position.owners)
    assert.deepEqual(
      f.board.map(({ p, land, units, tech }) => ({ p, land, units, tech })),
      position.board,
    )
    assert.ok(!JSON.stringify(f).includes('roster'))
    assert.equal(f.board.length, Object.keys(modern.powers).length)
  }
  const strikes = rows.filter((r) => r.impact)
  assert.ok(strikes.some((r) => r.action.kind === 'bomb'))
  assert.ok(strikes.some((r) => r.action.kind === 'drone'))
  assert.ok(strikes.every((r) => r.kind === 'ai' && r.cost.orders === 1))
  assert.equal(album.at(-1).total.strikes, strikes.length)
  assert.equal(album.at(-1).total.engaged, rows.filter((r) => r.battle).length)
  assert.deepEqual(timeline(rows).at(-1).board, album.at(-1).board)
  assert.ok(rows.some((e) => e.battle && !e.contact))
  assert.ok(!rows.some((e) => e.battle && !e.contact && (e.action.divisions || e.battle.sent)))
})
test('Earlier logs recover only known borders and never invent research, troops or unknown losses', () => {
  const rows = [
    { turn: 1, kind: 'system', text: 'New campaign · France' },
    {
      turn: 1,
      kind: 'ai',
      text: 'Germany captured Belgium with 6 divisions remaining.',
      actor: 'DEU',
      action: { ...strike, from: 'DEU' },
    },
    { turn: 1, kind: 'order', text: 'failed', actor: 'FRA', action: strike, failed: true },
    {
      turn: 2,
      kind: 'order',
      actor: 'FRA',
      action: { kind: 'join', id: 'CHE' },
      text: 'Switzerland joined France by treaty.',
    },
  ]
  const frames = timeline(rows)
  assert.equal(frames[1].board[0].p, 'DEU')
  assert.equal(frames[1].board[0].units, undefined)
  assert.equal(frames.at(-1).owners.BEL, 'DEU')
  assert.equal(frames.at(-1).total.unknown, true)
  assert.equal(frames.at(-1).total.joins, 1)
  assert.deepEqual(timeline(rows.slice(1)), [])
  const late = fresh()
  late.turn = 15
  const partial = timeline([{ turn: 15, kind: 'system', text: 'Imported earlier reports' }], late)
  assert.equal(partial.length, 1)
  assert.ok(partial[0].partial)
})
test('Offline documents allow only the bundled scripts and block network and form destinations', () => {
  const code = 'document.title="Sovereign"'
  const html = offlineHTML('<meta charset="utf-8"><script>' + code + '</script>')
  assert.ok(
    html.includes("script-src 'sha256-" + createHash('sha256').update(code).digest('base64') + "'"),
  )
  assert.ok(html.includes("connect-src 'none'"))
  assert.ok(html.includes("form-action 'none'"))
  assert.ok(!html.includes("script-src 'unsafe-inline'"))
})
