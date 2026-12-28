import profiles from '../assets/personnel.json' with { type: 'json' }
import { modern } from './modern.js'

export const reality = 'Close(r) to Reality'
export const levels = ['Relaxed', 'Standard', 'Veteran', reality]
export function reference(id) {
  const data = profiles[id]
  return data
    ? '≈' + data[0].toLocaleString('en-US') + ' personnel · ' + data[1]
    : 'Scenario garrison · no comparable figure'
}
// No inferred personnel totals for missing profiles. Fallbacks are game units.
const fallback = (id) => ({ LBY: 5, SDN: 8, SYR: 5, YEM: 4, PSX: 3, SAH: 2 })[id] ?? 2
export const baseline = (id) =>
  profiles[id] ? Math.round(2 + Math.sqrt(profiles[id][0] / 2000)) : fallback(id)
export const headStart = (player, level) => level === 'Relaxed' && baseline(player) < 9
export function initialForce(id, player, level, roll = 0.5) {
  if (level === reality)
    return profiles[id] ? Math.max(2, Math.round(profiles[id][0] / 20000)) : fallback(id)
  const n = baseline(id)
  if (id === player) return Math.max(level === 'Relaxed' ? 10 : level === 'Standard' ? 6 : 5, n)
  const neutral = !modern.powers[id]
  const variance = neutral ? Math.floor(roll * 3) - 1 : 0
  const scale = level === 'Relaxed' ? (neutral ? 0.7 : 0.85) : level === 'Veteran' ? 1.1 : 1
  return Math.max(neutral ? 2 : 5, Math.round(n * scale) + variance)
}

// Service mentions guide the mix. Actual divisions, readiness and locations
// are game abstractions. Always retain a core of ordinary infantry.
export function initialMix(id, n) {
  const flags = profiles[id]?.[2] ?? []
  const roles = []
  if (flags.includes('marine')) roles.push('marines')
  if (flags.includes('air')) roles.push('aviation')
  if (flags.includes('guard') || !profiles[id]) roles.push('guards')
  if (flags.includes('sea')) roles.push('coastal')
  const cycle = ['artillery', 'armor', ...roles, 'engineers', 'armor', 'artillery']
  const out = []
  if (n >= 2 && roles.length) out.push(roles[0])
  if (n >= 5) out.push('armor')
  for (let i = 0; out.length < Math.floor(n * 0.55); i++) {
    const key = cycle[i % cycle.length]
    if (i < cycle.length && out.includes(key)) continue
    out.push(key)
  }
  return out
}
export function seedRoles(s, id) {
  const t = s.map[id],
    roles = initialMix(id, t.units)
  // Interleave specialists so every large formation has a mix.
  roles.forEach((role, i) => {
    s.roles[t.roster[Math.floor(((i + 0.5) * t.units) / roles.length)]] = role
  })
}
