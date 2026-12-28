import { campaign } from './long-game.mjs'
import { ranking } from '../src/engine.js'

const round = (n) => +n.toFixed(2)
for (const player of ['JPN', 'ISL', 'FJI', 'JPN (provinces)']) {
  const { game, moves, timings, reviewMs, records, frames } = await campaign(
    player.slice(0, 3),
    player.includes('provinces'),
  )
  const summary = (samples) => {
    const sorted = [...samples].sort((a, b) => a - b)
    return {
      median: round(sorted[Math.floor(sorted.length / 2)]),
      p95: round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
    }
  }
  console.log(
    JSON.stringify({
      player,
      turns: game.turn,
      orders: moves.length,
      records,
      frames,
      leader: ranking(game)[0],
      finalSeed: game.seed,
      saveBytes: Buffer.byteLength(JSON.stringify(game)),
      simulationMs: summary(timings),
      first50Ms: summary(timings.slice(0, 50)),
      last50Ms: summary(timings.slice(-50)),
      reviewMs: round(reviewMs),
    }),
  )
}
