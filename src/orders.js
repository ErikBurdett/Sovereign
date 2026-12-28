import { districts, provinces } from './provinces.js'
import { owned } from './world.js'

// Administrative boundaries vary widely. Limit the opening advantage of a
// finely subdivided country and space later increases further apart.
const steps = [25, 100, 300, 800]
export const orderResearch = { logistics: 50, autonomy: 150, command: 450 }
export const maxOrders = 4 + steps.length + 2 * Object.keys(orderResearch).length

export function controlled(s, p = s.player) {
  if (!s.local) return null
  let n = 0
  for (const id of owned(s, p)) n += districts[id].length
  // Count a partial occupation exactly once, before national ownership changes.
  for (const [i, governor] of Object.entries(s.local.held)) {
    if (governor === p) n++
    if (s.map[provinces[i].country].owner === p) n--
  }
  return n
}
export const orderGain = (key, n) => (n >= orderResearch[key] ? 2 : 1)
export function orderPlan(n, tech = []) {
  const base = n === null ? 3 : 4
  const size = steps.filter((t) => n >= t).length
  let research = 0
  let next = n === null ? undefined : steps[size]
  for (const [key, threshold] of Object.entries(orderResearch)) {
    if (!tech.includes(key)) continue
    research += orderGain(key, n)
    if (n !== null && n < threshold && (!next || threshold < next)) next = threshold
  }
  return { n, base, size, research, next, total: base + size + research }
}
export const forecastOrders = (s, p = s.player) => orderPlan(controlled(s, p), s.factions[p].tech)
export const orders = (s, p = s.player) => forecastOrders(s, p).total
