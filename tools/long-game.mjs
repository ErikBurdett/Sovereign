import assert from 'node:assert/strict'
import { fresh, endTurn, execute, quote, decide, restore, ranking } from '../src/engine.js'
import { openArchive } from '../src/log-store.js'
import { timeline } from '../src/review-data.js'

// A reproducible defensive opening using the same orders available in the console.
// Guard the home territory while the AI pursues its own strategy.
export async function campaign(player, provincial = false) {
  const game = fresh(player, 'Relaxed', 2027, 400, provincial)
  const archive = await openArchive(() => {}) // Node exercises the in-memory fallback.
  await archive.attach(game, 'New campaign')
  const moves = [],
    timings = []
  const home = game.map[player]
  function order(kind, key) {
    const action = kind === 'research' ? { kind, key } : { kind, id: player, key }
    if (!quote(game, action).ok) return false
    assert.ok(execute(game, action).ok)
    moves.push([game.turn, [kind, action.id, key].filter(Boolean).join(' ')])
    return true
  }
  while (!game.outcome && timings.length < 400) {
    if (game.event !== null) decide(game, 0)
    if (game.turn === 1) {
      order('build', 'fort')
      order('build', 'factory')
      if (provincial) order('build', 'bank')
    }
    for (const key of [
      'grid',
      'robotics',
      'sensors',
      'precision',
      'shields',
      'bunkers',
      'shelters',
      'jamming',
      'blackout',
      'aegis',
      ...(provincial
        ? [
            'medicine',
            'vertical',
            'coral',
            'finance',
            'networks',
            'exchange',
            'logistics',
            'autonomy',
            'training',
            'micro',
            'print',
            'ghost',
            'medbots',
            'command',
          ]
        : []),
    ])
      if (order('research', key)) break
    if (game.turn > 3)
      for (const key of ['fort', 'factory']) if (!home.upgrades.includes(key)) order('upgrade', key)
    while (game.factions[player].orders && order('recruit')) {}
    const start = performance.now()
    endTurn(game)
    timings.push(performance.now() - start)
  }
  assert.equal(game.turn, 400)
  assert.match(game.outcome.reason, /Time limit/)
  assert.deepEqual(restore(JSON.parse(JSON.stringify(game))), JSON.parse(JSON.stringify(game)))
  const rows = archive.current()
  const then = performance.now()
  const frames = timeline(rows, game)
  const reviewMs = performance.now() - then
  assert.equal(frames.length, 401)
  assert.equal(frames[0].opening, true)
  assert.equal(frames[400].winner, game.outcome.winner)
  assert.equal(frames[400].board[0].land, ranking(game)[0].land)
  return { game, moves, timings, reviewMs, records: rows.length, frames: frames.length }
}
