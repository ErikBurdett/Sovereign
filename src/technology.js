import foundations from '../assets/foundations.json' with { type: 'json' }
import profiles from '../assets/personnel.json' with { type: 'json' }
import { reality } from './strength.js'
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
const byTech = new Map(modern.branches.flatMap(([branch, , , keys]) => keys.map((k) => [k, branch])))
export function foundation(s, p, branch) {
  if (!s || (!s.local && s.level !== reality)) return ''
  const { power, broadband } = foundations[p] || {}
  const profile = profiles[p]
  if (branch === 'Power' && power) return power[1] + '% ' + power[0] + ' · ' + power[2]
  if (branch === 'Networks' && broadband)
    return broadband[0] + ' fixed broadband lines per 100 · ' + broadband[1]
  if (branch === 'Maritime' && profile?.[2].includes('sea')) return 'Maritime service · ' + profile[1]
  return ''
}
export function sciencePrice(s, p, key) {
  const base = modern.tech[key][2]
  return foundation(s, p, byTech.get(key)) ? Math.ceil(base * 0.8) : base
}
export function projectCost(known, key, s) {
  return pathTo(known, key).reduce((total, k) => total + sciencePrice(s, s?.player, k), 0)
}
export function tradeYield(f) {
  return (
    modern.diplomacy.revenue +
    (f.tech.includes('exchange') ? 5 : 0) +
    (f.tech.includes('accord') ? 6 : 0)
  )
}
export const airStrength = (f, base) =>
  base ? base + (f.tech.includes('fusion') ? 15 : 0) + (f.tech.includes('holo') ? 10 : 0) : 0
export function scanBonus(f) {
  return (f.tech.includes('drones') ? 40 : 25) + (f.tech.includes('mirrors') ? 25 : 0)
}
