import { supply, flightPlan } from '../src/logistics.js'
import { regions, modern } from '../src/modern.js'
import { owned, fresh, endTurn, quote, execute, decide, power, capital } from '../src/engine.js'
import { terms } from '../src/politics.js'

// Hold expansion and research priorities fixed while varying the opening build orders.
export const openings = {
  research: ['lab', 'factory', 'bank'],
  industry: ['factory', 'lab', 'bank'],
  cooperation: ['factory', 'lab', 'bank'],
  defense: ['fort', 'lab', 'factory'],
  air: ['airfield', 'lab', 'factory'],
  naval: ['port', 'lab', 'factory'],
}

export function play(
  player = 'FRA',
  level = 'Standard',
  seed = 2027,
  opening = 'research',
  turnLimit = modern.turns,
) {
  const s = fresh(player, level, seed, turnLimit)
  const f = s.factions[player]
  const order = (a) => execute(s, a).ok
  for (let turn = 0; turn < s.turnLimit && !s.outcome; turn++) {
    decide(s, 0)
    for (const key of [
      'robotics',
      'logistics',
      'autonomy',
      'sensors',
      'precision',
      'shields',
      'grid',
      'networks',
    ]) {
      if (!f.tech.includes(key)) {
        order({ kind: 'research', key })
        break
      }
    }
    if (opening === 'naval' && s.map[player].buildings.includes('port') && !s.map[player].patrol) {
      const routes = regions[player].sea
      const key = routes.find((id) => s.map[id].owner && s.map[id].owner !== player) || routes[0]
      order({ kind: 'deploy', id: player, key })
    }
    if (opening === 'air' && s.map[player].owner === player) {
      const plan = flightPlan(s, player, supply(s))
      if (plan) order(plan)
    }
    const project = openings[opening][turn]
    if (project) order({ kind: 'build', id: player, key: project })
    if (opening === 'cooperation' && s.proposal) {
      const q = s.proposal.from
      const key = terms(s, player, q).payment ? 'credits' : undefined
      order({ kind: 'alliance', id: capital(s, q), key })
    }
    for (let i = 0; i < 6 && f.orders && !s.outcome; i++) {
      const actions = []
      const offer = (action, n) => {
        if (quote(s, action).ok) actions.push([action, n])
      }
      for (const from of owned(s)) {
        const src = s.map[from],
          near = regions[from].near.filter((n) => s.map[n].owner !== player)
        if (!near.length) continue
        const units = src.units - (near.some((x) => s.map[x].owner) ? 4 : 1)
        for (const id of near) {
          const t = s.map[id]
          if (!t.owner) offer({ kind: 'join', id }, 10 + t.units * 0.1)
          if (units > 0 && power(s, id, player, units, from).odds >= 0.93)
            offer(
              { kind: 'attack', id, from, units },
              9 + Number(!!t.owner) - t.units * 0.05 + (t.owner === id ? 3 : 0),
            )
        }
        offer(
          { kind: 'recruit', id: from },
          4 + Math.min(2, near.length * 0.23) + Math.min(1, units * 0.1),
        )
      }
      if (!actions.length) break
      order(actions.sort((a, b) => b[1] - a[1])[0][0])
    }
    endTurn(s)
  }
  return s
}
