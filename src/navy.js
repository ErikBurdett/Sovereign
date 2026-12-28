import { modern as era, regions, ids, name } from './modern.js'
import { pact } from './world.js'

const { navy } = era
export const lanes = ids.flatMap((id) => regions[id].sea.filter((to) => to > id).map((to) => [id, to]))
export const hasPort = (t) => t.buildings.includes('port')
export const ports = (s, p = s.player) =>
  ids.filter((id) => s.map[id].owner === p && regions[id].sea.length)
export const patrolOrders = new Set(['deploy', 'recall'])

// Store the assignment only. A change of control or a new pact immediately changes its effects.
export function mission(s, home, to, preview = false) {
  const a = s.map[home],
    b = s.map[to]
  if (!to || (!preview && a.patrol !== to)) return null
  if (!b.owner || a.owner === b.owner || pact(s, a.owner, b.owner)) return 'escort'
  return b.patrol === home ? 'contested' : 'blockade'
}
export const blockaders = (s, id) =>
  regions[id].sea.filter((other) => mission(s, other, id) === 'blockade')
export const escortIncome = (s, id) =>
  navy.escort + (s.factions[s.map[id].owner]?.tech.includes('shipping') ? 4 : 0)
// Island powers have local shipping between their islands and adjacent coasts. A blockade
// on either coast suspends civilian traffic. Fleets remain independent.
export const islandHome = (id) => regions[id].land.length === 0 && regions[id].sea.length > 0
export function homeWaters(s, p, from, to) {
  if (!s.local || !p || s.map[p].owner !== p || !islandHome(p)) return false
  if (!islandHome(from) && !(s.map[to].owner === p && islandHome(to))) return false
  if (!regions[from].sea.includes(to)) return false
  return !blockaders(s, from).length && !blockaders(s, to).length
}
export function seaIncome(s, id) {
  if (!regions[id].sea.length) return 0
  const outgoing = mission(s, id, s.map[id].patrol)
  return (outgoing === 'escort' ? escortIncome(s, id) : 0) - blockaders(s, id).length * navy.penalty
}
export function crossing(s, from, to) {
  if (!from || !regions[from].sea.includes(to)) return null
  const outward = mission(s, from, to),
    inward = mission(s, to, from)
  const covered =
    outward === 'blockade' ||
    outward === 'escort' ||
    (s.map[from].owner === s.map[to].owner && inward === 'escort')
  return {
    covered,
    contested: outward === 'contested',
    attack: outward === 'blockade' ? navy.support : 0,
    defense: inward === 'blockade' ? navy.support : 0,
  }
}
export function pricePatrol(s, { kind, id, key }, cost) {
  const t = s.map[id]
  if (!hasPort(t)) return 'Complete a naval base first'
  if (kind === 'recall') {
    cost.orders = 0
    return t.patrol ? undefined : 'Fleet already in port'
  }
  if (!regions[id].sea.includes(key)) return 'Choose a sea route from this base'
  if (t.patrol === key) return 'Fleet already on station'
  const other = s.map[key]
  if (other.owner === t.owner && other.patrol === id) return 'Already covered from ' + name(key)
  Object.assign(cost, navy.deploy)
  if (s.factions[t.owner]?.tech.includes('convoy')) cost.credits -= 8
}
export function assign(s, { kind, id, key }) {
  const t = s.map[id]
  if (kind === 'recall') {
    t.patrol = null
    return 'Fleet recalled to ' + name(id) + '.'
  }
  t.patrol = key
  const route = name(id) + ' → ' + name(key)
  switch (mission(s, id, key)) {
    case 'escort':
      return route + ' · Escort earning ' + escortIncome(s, id) + ' credits per turn.'
    case 'contested':
      return route + ' · Rival fleets contest the crossing. The blockade is lifted.'
    case 'blockade':
      return route + ' · Blockade cuts rival income by ' + navy.penalty + ' credits per turn.'
  }
}
