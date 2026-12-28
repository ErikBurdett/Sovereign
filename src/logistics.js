import { homeWaters } from './navy.js'
import { modern, regions, name } from './modern.js'
import { capital, pact } from './world.js'
import { airStrength } from './technology.js'
import { bonus } from './construction.js'

export const airOrders = new Set(['cover', 'airlift', 'standDown'])
export const airfield = (t) => t.buildings.includes('airfield')
export const radius = (t, kind) =>
  (kind === 'airlift' ? 2 : 1) + Number(t.upgrades.includes('airfield'))

// The scenario graph counts crossings and land borders equally. Range measures
// hops, independent of political control. Supply follows friendly ground only.
const ranges = new Map()
export function reach(home, distance) {
  const key = home + distance
  if (!ranges.has(key)) {
    const seen = new Map([[home, 0]])
    for (const [at, n] of seen) {
      if (n === distance) continue
      for (const id of regions[at].near) if (!seen.has(id)) seen.set(id, n + 1)
    }
    ranges.set(key, seen)
  }
  return ranges.get(key)
}

// A planner can reuse routes while comparing candidates on one unchanged board.
export function supply(s, p = s.player, cache) {
  if (cache?.has(p)) return cache.get(p)
  const root = capital(s, p)
  const routes = new Map()
  cache?.set(p, routes)
  if (!root) return routes
  routes.set(root, { from: null, via: 'capital' })
  // Traverse from the source so that isolated airfields cannot supply each other.
  for (const [from] of routes) {
    const t = s.map[from]
    const connect = (id, via) => {
      if (!routes.has(id) && s.map[id].owner === p) routes.set(id, { from, via })
    }
    for (const id of regions[from].land) connect(id, 'land')
    for (const id of regions[from].sea) {
      if (t.patrol === id || s.map[id].patrol === from) connect(id, 'sea')
      else if (s.map[id].owner === p && homeWaters(s, p, from, id)) connect(id, 'ferry')
    }
    if (t.wing?.kind === 'airlift') connect(t.wing.to, 'air')
  }
  return routes
}
export function trace(routes, id) {
  const path = []
  while (routes.has(id)) {
    const edge = routes.get(id)
    path.push({ id, ...edge })
    id = edge.from
  }
  return path.reverse()
}
export function cover(s, p, id, routes) {
  if (!p) return 0
  let value = 0
  for (const home of routes.keys()) {
    const t = s.map[home]
    if (t.wing?.kind === 'cover' && t.wing.to === id) value = Math.max(value, bonus(t, 'airfield'))
  }
  return airStrength(s.factions[p], value)
}
export function validWing(t, id, map) {
  const wing = t.wing
  if (wing === null) return true
  if (!wing || !t.owner || !airfield(t) || !['cover', 'airlift'].includes(wing.kind)) return false
  if (!reach(id, radius(t, wing.kind)).has(wing.to)) return false
  return wing.kind === 'cover' || (wing.to !== id && map[wing.to]?.owner === t.owner)
}
export function priceFlight(s, { kind, id, key }, cost, cache) {
  const t = s.map[id]
  if (!airfield(t)) return 'Complete an airfield first'
  if (kind === 'standDown') {
    cost.orders = 0
    return t.wing ? undefined : 'Wing already on standby'
  }
  if (!supply(s, t.owner, cache).has(id)) return 'Restore supply to this airfield'
  if (!reach(id, radius(t, kind)).has(key)) return 'Destination out of range'
  if (kind === 'airlift' && (key === id || s.map[key].owner !== t.owner))
    return 'Choose another friendly territory'
  if (t.wing?.kind === kind && t.wing.to === key) return 'Wing already assigned'
  Object.assign(cost, modern.air.sortie)
}
export function fly(s, { kind, id, key }) {
  const t = s.map[id]
  if (kind === 'standDown') {
    t.wing = null
    return 'Air wing stood down in ' + name(id) + '.'
  }
  t.wing = { kind, to: key }
  return (
    name(id) +
    ' → ' +
    name(key) +
    (kind === 'cover' ? ' · Air cover assigned.' : ' · Airlift established.')
  )
}
export function clearAirlifts(s, id, old) {
  if (!old) return
  for (const home of reach(id, 3).keys()) {
    const base = s.map[home]
    if (base.owner === old && base.wing?.kind === 'airlift' && base.wing.to === id) base.wing = null
  }
}

// An AI wing supplies isolated positions first, then supports threatened fronts.
export function flightPlan(s, id, routes) {
  const base = s.map[id],
    p = base.owner
  if (!airfield(base) || !routes.has(id)) return
  const destinations = reach(id, radius(base, 'airlift'))
  for (const key of destinations.keys()) {
    if (s.map[key].owner === p && !routes.has(key) && base.wing?.kind !== 'airlift')
      return { kind: 'airlift', id, key }
  }
  if (base.wing) return
  const targets = [...reach(id, radius(base, 'cover')).keys()].filter((key) => {
    const owner = s.map[key].owner
    return owner === p
      ? regions[key].near.some(
          (n) => s.map[n].owner && s.map[n].owner !== p && !pact(s, p, s.map[n].owner),
        )
      : !pact(s, p, owner) && regions[key].near.some((n) => s.map[n].owner === p)
  })
  const key =
    targets.find((key) => s.map[key].owner === p && !cover(s, p, key, routes)) ||
    targets.find((key) => !cover(s, p, key, routes))
  if (key) return { kind: 'cover', id, key }
}
