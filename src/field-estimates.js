import { initialForce } from './strength.js'
import { districts } from './provinces.js'
import { fatigue } from './readiness.js'
import { visible } from './intel.js'
import { scanBonus } from './technology.js'

// Reconnaissance affects planning only. Under fog, use a public opening
// estimate and territorial control. Never sample the actual hidden roster.
export function estimatedStrength(s, id, p, cache) {
  if (!s.local || visible(s, id, p)) return s.map[id].units
  const key = 'estimate:' + p + ':' + id
  if (cache?.has(key)) return cache.get(key)
  const resistance = initialForce(id, s.player, s.level)
  const held = districts[id].filter((i) => s.local.held[i]).length
  const guess = Math.max(2, resistance - 2 * held)
  cache?.set(key, guess)
  return guess
}

// Unknown forts, air cover, troop mix, posts and technology do not feed
// into this rough decision. Execution always resolves the real battle.
export function fieldOdds(s, p, a, cache) {
  const f = s.factions[p]
  const attack = [a, ...(a.support ?? [])].reduce(
    (total, c) => total + c.units * (1 - fatigue(s, c.from) / 100),
    0,
  )
  const boost =
    (f.tech.includes('precision') ? 30 : 0) +
    (f.scans[a.id] > s.turn ? scanBonus(f) : 0) +
    (a.tactic === 'breach' ? 25 : a.tactic === 'push' && !f.tech.includes('command') ? -15 : 0)
  const defense = estimatedStrength(s, a.id, p, cache) + (s.map[a.id].owner === a.id ? 3 : 0)
  return Math.max(0, Math.min(1, (1.35 - defense / (attack * (1 + boost / 100))) / 0.7))
}
