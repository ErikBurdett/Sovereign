import { play } from '../tests/playthrough.js'
import { owned, ranking } from '../src/engine.js'
import { modern } from '../src/modern.js'
const rows = []
for (const level of ['Relaxed', 'Standard', 'Veteran']) {
  for (const player of Object.keys(modern.powers)) {
    const s = play(player, level, 2027)
    if (!s.outcome) throw Error('Campaign did not terminate')
    rows.push({
      player,
      level,
      winner: s.outcome.winner,
      turn: s.turn,
      land: owned(s).length,
      rank: ranking(s).findIndex((x) => x.p === player) + 1,
      result: s.outcome.reason,
    })
  }
}
console.log(JSON.stringify({ seed: 2027, policy: 'tests/playthrough.js', rows }, null, 2))
