import {
  fresh,
  execute,
  quote,
  decide,
  endTurn,
  ranking,
  owned,
  battlePower,
  visible,
} from '../src/engine.js'
import { regions } from '../src/modern.js'
import { levels } from '../src/strength.js'
import { observe } from '../src/activity.js'
import { districts } from '../src/provinces.js'

// A simple, repeatable player. Both openings use the same visibility, builds and
// reserve rules. Only research priority and the order of expansion choices differ.
function play(s, policy) {
  const player = s.player,
    f = s.factions[player]
  if (s.event !== null) decide(s, 0)
  const act = (a) => quote(s, a).ok && execute(s, a).ok
  const projects =
    policy === 'treaty'
      ? ['grid', 'networks', 'robotics', 'sensors', 'precision']
      : ['sensors', 'precision', 'robotics', 'grid', 'networks']
  const tech = [...projects, 'logistics', 'medicine', 'autonomy', 'shields', 'fiber', 'civic'].find(
    (key) => !f.tech.includes(key),
  )
  if (tech) act({ kind: 'research', key: tech })
  const key = ['lab', 'factory', 'bank'][s.turn - 1]
  if (key) act({ kind: 'build', id: player, key })
  while (f.orders && !s.outcome) {
    const choices = []
    const offer = (a, score) => {
      if (quote(s, a).ok) choices.push({ a, score })
    }
    for (const from of owned(s)) {
      const border = regions[from].near.filter((n) => s.map[n].owner !== player)
      if (!border.length) continue
      const units = s.map[from].units - 2
      for (const id of border) {
        const t = s.map[id]
        if (!t.owner)
          offer(
            { kind: 'join', id },
            (policy === 'treaty' ? 11 : 7) + Math.min(1, districts[id].length / 100),
          )
        if (units < 3 || !visible(s, id)) continue
        const a = { kind: 'attack', from, id, units }
        if (!quote(s, a).ok) continue
        const odds = battlePower(s, a).odds
        if (odds >= 0.82) offer(a, 9 + odds - Math.min(0.8, t.units * 0.02))
      }
      offer(
        { kind: 'recruit', id: from },
        4 + Math.min(1, border.length * 0.1) - Math.min(1, s.map[from].units * 0.05),
      )
    }
    if (!choices.length || !execute(s, choices.sort((a, b) => b.score - a.score)[0].a).ok) break
  }
}
function trial(player, level, seed, policy) {
  const s = fresh(player, level, seed, 60, true)
  const ai = {
      joins: 0,
      captures: 0,
      attacks: 0,
      advances: 0,
      repelled: 0,
      joinedProvinces: 0,
      neutralCaptures: 0,
      lateAttacks: 0,
      lateCaptures: 0,
      joints: 0,
      pincers: 0,
    },
    human = { ...ai }
  const stop = observe(s, (e) => {
    if (!e.action || e.failed) return
    const tally = e.actor === player ? human : ai
    if (e.action.kind === 'join') {
      tally.joins++
      tally.joinedProvinces += districts[e.id].length
    }
    if (e.action.kind !== 'attack') return
    tally.attacks++
    if (s.turn > 30) tally.lateAttacks++
    if (e.action.support) tally.joints++
    if (e.text.includes('Pincer')) tally.pincers++
    if (!e.battle.won) tally.repelled++
    else if (e.battle.gains) tally.advances++
    else {
      tally.captures++
      if (!e.counterpart) tally.neutralCaptures++
      if (s.turn > 30) tally.lateCaptures++
    }
  })
  const checkpoints = []
  while (!s.outcome && s.turn <= 60) {
    play(s, policy)
    if (!s.outcome) endTurn(s)
    if (s.outcome || [11, 31].includes(s.turn)) {
      const board = ranking(s)
      checkpoints.push({
        turn: s.turn,
        independent: Object.values(s.map).filter((t) => !t.owner).length,
        held: Object.keys(s.local.held).length,
        leader: board[0].land,
        land: owned(s).length,
        alive: board.filter((r) => r.land).length,
        rank: board.findIndex((r) => r.p === player) + 1,
      })
    }
  }
  stop()
  return { player, level, seed, policy, ai, human, checkpoints }
}
const cases = []
const verify = process.argv.includes('--verify')
const countries = verify ? ['ISL', 'CUB', 'POL', 'BRA'] : ['FJI', 'BEL', 'FRA', 'IND']
const seeds = verify ? [41, 901, 3901] : [2027, 73, 511]
for (const level of levels)
  for (const player of countries)
    for (const seed of seeds)
      for (const policy of ['treaty', 'assault']) cases.push([player, level, seed, policy])
const args = process.argv.slice(2).filter((arg) => arg !== '--verify')
const part = Number(args[0] ?? 0),
  parts = Number(args[1] ?? 1)
if (!Number.isInteger(parts) || parts < 1 || !Number.isInteger(part) || part < 0 || part >= parts)
  throw Error('Choose a zero-based shard index and positive shard count')
for (let i = part; i < cases.length; i += parts) console.log(JSON.stringify(trial(...cases[i])))
