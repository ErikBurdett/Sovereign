import { modern } from './modern.js'

export const prerequisites = (key) => [modern.tech[key][3]].flat().filter(Boolean)
export function pathTo(known, key) {
  const path = new Set()
  function add(k) {
    if (!k || known.includes(k) || path.has(k)) return
    for (const req of prerequisites(k)) add(req)
    path.add(k)
  }
  add(key)
  return [...path]
}
export function projectCost(known, key) {
  return pathTo(known, key).reduce((total, k) => total + modern.tech[k][2], 0)
}
export function tradeYield(f) {
  return modern.diplomacy.revenue + (f.tech.includes('exchange') ? 5 : 0)
}
export const airStrength = (f, base) => (base && f.tech.includes('fusion') ? base + 15 : base)
export function scanBonus(f) {
  return f.tech.includes('drones') ? 40 : 25
}
