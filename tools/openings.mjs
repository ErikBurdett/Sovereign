import fs from 'node:fs'
import { join } from 'node:path'
import { play, openings } from '../tests/playthrough.js'
import { modern, regions } from '../src/modern.js'
import { owned, ranking, restore } from '../src/engine.js'

const dir = process.argv[2]
if (!dir) throw Error('Choose a fresh evidence directory')
fs.mkdirSync(dir, { recursive: true })
const seeds = [2027, 2039, 2081]
const rows = [],
  runs = []
for (const player of Object.keys(modern.powers)) {
  for (const level of ['Relaxed', 'Standard', 'Veteran']) {
    for (const seed of level === 'Standard' ? seeds : [2027]) {
      for (const opening of level === 'Standard' ? Object.keys(openings) : ['research']) {
        if (opening === 'naval' && !regions[player].sea.length) continue
        const game = play(player, level, seed, opening)
        if (!game.outcome || !restore(structuredClone(game)))
          throw Error('Invalid campaign ' + [player, level, seed, opening])
        const { winner, reason } = game.outcome
        const land = owned(game).length,
          rank = ranking(game).findIndex((x) => x.p === player) + 1
        if (opening === 'research' && seed === 2027)
          rows.push({ player, level, winner, turn: game.turn, land, rank, result: reason })
        if (level === 'Standard') runs.push([opening, player, seed, winner, game.turn, land, rank])
      }
    }
  }
}
const summary = Object.keys(openings).map((opening) => {
  const set = runs.filter((r) => r[0] === opening)
  const results = (sample) => ({
    starts: sample.length,
    wins: sample.filter((r) => r[1] === r[3]).length,
    eliminated: sample.filter((r) => !r[5]).length,
  })
  return { opening, ...results(set), maritime: results(set.filter((r) => regions[r[1]].sea.length)) }
})
console.table(
  rows.reduce((totals, r) => {
    totals[r.level] = (totals[r.level] || 0) + Number(r.player === r.winner)
    return totals
  }, {}),
)
console.log(summary)
fs.writeFileSync(
  join(dir, 'balance.json'),
  JSON.stringify({ seed: 2027, policy: 'tests/playthrough.js', rows }, null, 2) + '\n',
)
fs.writeFileSync(
  join(dir, 'openings.json'),
  JSON.stringify(
    {
      level: 'Standard',
      seeds,
      openings,
      summary,
      columns: ['opening', 'player', 'seed', 'winner', 'turn', 'land', 'rank'],
    },
    null,
    2,
  ).slice(0, -2) +
    ',\n  "runs": [\n    ' +
    runs.map((r) => JSON.stringify(r)).join(',\n    ') +
    '\n  ]\n}\n',
)
