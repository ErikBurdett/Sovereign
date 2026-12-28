import { ids } from './modern.js'
export const owned = (s, p = s.player) => ids.filter((id) => s.map[id].owner === p)
export const capital = (s, p = s.player) =>
  s.map[p].owner === p ? p : ids.find((id) => s.map[id].owner === p)
export const pact = (s, p, q) => Math.max(0, (s.pacts[[p, q].sort().join('-')] ?? 0) - s.turn)
