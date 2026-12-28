import { deposit, siteAt, extraYield } from './resources.js'
import atlas from '../assets/provinces.json' with { type: 'json' }
import { ids, name, regions } from './modern.js'
import { record } from './activity.js'

// Indices are stable in the pinned atlas. Only differences from national rule
// are saved. Coordinates and adjacency stay in the read-only game bundle.
export const provinces = atlas
export const districts = Object.fromEntries(ids.map((id) => [id, []]))
export const seats = {}
for (const [i, d] of atlas.entries()) {
  districts[d.country].push(i)
  if (d.seat) seats[d.country] = i
}
export const localWorks = {
  market: ['Market', 'credits', 3, 'credits per turn'],
  mill: ['Workshop', 'industry', 2, 'industry per turn'],
  school: ['Academy', 'science', 2, 'science per turn'],
  council: ['Council', 'influence', 1, 'influence per turn'],
  fort: ['Redoubt', null, 3, 'defense here'],
}
export const newDistricts = () => ({ sites: {}, jobs: {}, manual: {}, posts: {}, held: {} })
export const localOrders = new Set(['develop', 'govern', 'post', 'liberate'])
export const threshold = (id) => Math.floor(districts[id].length / 2) + 1
export const governor = (s, i) => s.local?.held[i] || s.map[atlas[i].country].owner
export function headquarters(s, id) {
  const seat = seats[id]
  return s.local?.held[seat] ? districts[id].find((i) => !s.local.held[i]) : seat
}
export function posts(s, id) {
  const counts = new Map()
  if (!s.local) return counts
  let reserve = s.map[id].units
  const home = headquarters(s, id)
  for (const i of districts[id]) {
    if (i === home || s.local.held[i] || !s.local.posts[i]) continue
    const n = Math.min(reserve, s.local.posts[i])
    if (n) counts.set(i, n)
    reserve -= n
  }
  if (reserve && home != null) counts.set(home, reserve)
  return counts
}
// Use adjacency and spacing to distribute the roster across fictional posts.
const deploymentOrder = new Map()
export function deployPosts(s, id) {
  const group = districts[id]
  if (!s.local || group.some((i) => s.local.posts[i])) return
  const home = headquarters(s, id)
  const units = s.map[id].units
  if (units < 2 || home == null) return
  const stationed = Math.max(1, Math.floor(units * 0.6))
  const count = Math.min(group.length - 1, Math.ceil(Math.sqrt(stationed * 2)), stationed, 16)
  if (!deploymentOrder.has(id)) {
    const available = group.filter((i) => i !== seats[id])
    const chosen = [seats[id]]
    const score = (i) => {
      const border = atlas[i].near.filter((j) => atlas[j].country !== id).length
      const gap = Math.min(...chosen.map((j) => distance(atlas[i].at, atlas[j].at)))
      return (
        Math.min(4, Math.sqrt(gap)) * 3 + Math.min(2, border) * 2 + Math.min(6, atlas[i].near.length)
      )
    }
    while (available.length && chosen.length <= 16) {
      let best = -1,
        index
      for (const [j, i] of available.entries()) {
        const weight = score(i)
        if (weight > best) {
          best = weight
          index = j
        }
      }
      chosen.push(available.splice(index, 1)[0])
    }
    deploymentOrder.set(id, chosen)
  }
  const candidates = deploymentOrder
    .get(id)
    .filter((i) => i !== home && !s.local.held[i])
    .slice(0, count)
  if (!candidates.length) return
  for (let k = 0; k < stationed; k++) {
    const i = candidates[k % candidates.length]
    s.local.posts[i] = (s.local.posts[i] || 0) + 1
  }
}
// Interleave posts for visibility even at the globe's detail cap.
export function assignments(s, id, limit = s.map[id].units) {
  const queue = [...posts(s, id)].map(([i, n]) => ({ i, n }))
  const result = []
  while (result.length < limit && queue.length) {
    for (let j = 0; j < queue.length && result.length < limit;) {
      const post = queue[j]
      result.push(post.i)
      if (--post.n === 0) queue.splice(j, 1)
      else j++
    }
  }
  return result
}
export function regroup(s, id) {
  if (!s.local || !id) return
  const units = posts(s, id)
  const home = headquarters(s, id)
  for (const i of districts[id])
    if (s.local.posts[i]) {
      if (i === home || !units.has(i)) delete s.local.posts[i]
      else s.local.posts[i] = units.get(i)
    }
}
export function validDistricts(s, powers) {
  const l = s.local
  if (l === null) return true
  if (!l || typeof l !== 'object' || Array.isArray(l)) return false
  const site = (k) => typeof k === 'string' && Object.hasOwn(localWorks, k)
  const valid = (map, fn) =>
    map &&
    typeof map === 'object' &&
    !Array.isArray(map) &&
    Object.entries(map).every(
      ([key, v]) => String(+key) === key && Number.isInteger(+key) && !!atlas[key] && fn(v, +key),
    )
  if (
    !valid(l.held, (v, i) => powers.includes(v) && v !== s.map[atlas[i].country].owner) ||
    !valid(l.jobs, (v, i) => site(v?.key) && [1, 2].includes(v.remaining) && !!governor(s, i)) ||
    !valid(l.sites, site) ||
    (l.priority !== undefined &&
      !valid(l.priority, (v, i) => v === true && !l.held[i] && !!s.map[atlas[i].country].owner)) ||
    !valid(l.manual, (v) => v === true) ||
    !valid(
      l.posts,
      (v, i) => Number.isSafeInteger(v) && v > 0 && !l.held[i] && v <= s.map[atlas[i].country].units,
    )
  )
    return false
  for (const id of ids) {
    let n = 0
    const occupied = {}
    for (const i of districts[id]) {
      n += l.posts[i] || 0
      const p = l.held[i]
      if (p && (occupied[p] = (occupied[p] || 0) + 1) >= threshold(id)) return false
    }
    if (n > s.map[id].units || !districts[id].some((i) => !l.held[i])) return false
  }
  return true
}
const distance = (a, b) => {
  const dx = Math.abs(a[0] - b[0])
  return (Math.min(dx, 360 - dx) * Math.cos(((a[1] + b[1]) * Math.PI) / 360)) ** 2 + (a[1] - b[1]) ** 2
}
const entries = new Map()
export function gateways(from, id) {
  const key = from + id
  if (!entries.has(key)) {
    const border = districts[id].filter((i) => atlas[i].near.some((j) => atlas[j].country === from))
    // A scenario sea lane or a land link omitted at a different map scale
    // enters through the closest district. Never invent new national links.
    if (!border.length) border.push(nearest(districts[id], [regions[from].anchor]))
    entries.set(key, border)
  }
  return entries.get(key)
}
function nearest(indices, points) {
  let best,
    min = Infinity
  for (const i of indices)
    for (const pt of points) {
      const score = distance(atlas[i].at, pt)
      if (score < min) {
        min = score
        best = i
      }
    }
  return best
}
export function frontline(s, p, from, id) {
  const legal = new Set(gateways(from, id))
  const footholds = []
  for (const i of districts[id])
    if (s.local.held[i] === p) {
      legal.delete(i)
      footholds.push(atlas[i].at)
      for (const j of atlas[i].near) if (atlas[j].country === id && s.local.held[j] !== p) legal.add(j)
    }
  if (!legal.size)
    legal.add(
      nearest(
        districts[id].filter((i) => s.local.held[i] !== p),
        footholds,
      ),
    )
  return [...legal]
}
export function advancePlan(s, a, p = s.player) {
  const { id, from } = a
  const line = frontline(s, p, from, id)
  const start = a.province ?? line[0]
  const all = districts[id],
    majority = threshold(id)
  const held = all.filter((i) => s.local.held[i] === p).length
  const count = a.units + (a.support || []).reduce((n, c) => n + c.units, 0)
  const base = Math.min(5, 1 + Math.floor(count / 5), Math.ceil(all.length / 10))
  const budget = Math.min(
    majority - held,
    a.tactic === 'breach' ? 1 : base + (a.tactic === 'push' ? 2 : 0),
  )
  const next = new Set([start])
  for (const col of a.support || []) next.add(frontline(s, p, col.from, id)[0])
  const gains = []
  for (const i of next) {
    gains.push(i)
    if (gains.length >= budget) break
    for (const j of atlas[i].near) if (atlas[j].country === id && s.local.held[j] !== p) next.add(j)
  }
  const takes =
    held + gains.length >= majority || all.every((i) => s.local.held[i] || gains.includes(i))
  return { start, gains, takes, held, majority }
}
export function lineBonus(s, id, p, from, province) {
  if (!s.local || !from || !districts[id] || !regions[from].near.includes(id) || s.map[id].owner === p)
    return { field: 0, flank: 0 }
  const target = province ?? frontline(s, p, from, id)[0]
  const field =
    (s.local.sites[target] === 'fort'
      ? 3 + Number(!!s.factions[s.map[id].owner]?.tech.includes('coral'))
      : 0) + Math.min(4, (posts(s, id).get(target) || 0) * 0.5)
  const flank = atlas[target].near.some((i) => atlas[i].country === from && s.local.posts[i]) ? 15 : 0
  return { field, flank }
}
function transfer(l, i) {
  delete l.jobs[i]
  delete l.posts[i]
  delete l.manual[i]
  if (l.priority) delete l.priority[i]
}
export function occupy(s, plan, p) {
  for (const i of plan.gains) {
    transfer(s.local, i)
    s.local.held[i] = p
  }
}
export function settle(s, id, fallen) {
  if (!s.local) return
  for (const i of districts[id]) {
    transfer(s.local, i)
    delete s.local.held[i]
  }
  if (fallen)
    for (const [i, owner] of Object.entries(s.local.held))
      if (owner === fallen) {
        transfer(s.local, i)
        delete s.local.held[i]
      }
}
export function siteYield(s, i, key, forecast = false) {
  const tech = s.factions[s.map[atlas[i].country].owner]?.tech || []
  const base = localWorks[key][2]
  if (key === 'fort') return base + Number(tech.includes('coral'))
  return base + (deposit(i).site === key ? extraYield(s, i, tech, forecast) : 0)
}
export function provincialIncome(s, id, totals, forecast = false) {
  if (!s.local) return
  for (const i of districts[id]) {
    const key = siteAt(s, i, forecast)
    const resource = localWorks[key]?.[1]
    if (resource && !s.local.held[i]) totals[resource] += siteYield(s, i, key, forecast)
  }
}
export function priceLocal(s, a, p, cost) {
  const l = s.local,
    { id, province: i, kind, key } = a
  if (!l || s.map[id]?.owner !== p || !Number.isInteger(i) || atlas[i]?.country !== id)
    return 'Select your own province'
  if (kind === 'liberate') {
    if (!l.held[i]) return 'No occupation here'
    if (s.map[id].units < 3) return 'Need three divisions to counterattack'
    cost.credits = 12
    return
  }
  if (l.held[i]) return 'Liberate this province first'
  if (kind === 'develop') {
    if (typeof key !== 'string' || !Object.hasOwn(localWorks, key)) return 'Unknown provincial project'
    if (l.jobs[i]) return 'Already under construction'
    if (l.sites[i] === key) return 'Already built'
    cost.credits = 16
    cost.industry = 6
  } else if (kind === 'govern') {
    if (!['auto', 'manual'].includes(key) || (a.all !== undefined && a.all !== true))
      return 'Unknown management policy'
    cost.orders = 0
  } else if (kind === 'post') {
    if (
      !Number.isInteger(a.origin) ||
      atlas[a.origin]?.country !== id ||
      i === a.origin ||
      l.held[a.origin]
    )
      return 'Choose a different home province'
    if (!Number.isInteger(a.units) || a.units < 1 || a.units > (posts(s, id).get(a.origin) || 0))
      return 'Insufficient divisions'
  }
}
export function localAction(s, a, p) {
  const l = s.local,
    { id, province: i, key } = a,
    label = atlas[i].name
  if (a.kind === 'develop') {
    l.jobs[i] = { key, remaining: 2 }
    l.manual[i] = true
    return label + ' · ' + localWorks[key][0] + ' started. Ready in two turns.'
  }
  if (a.kind === 'govern') {
    for (const j of a.all ? districts[id] : [i]) {
      if (l.held[j]) continue
      if (key === 'manual') l.manual[j] = true
      else delete l.manual[j]
    }
    return (
      (a.all ? name(id) : label) +
      ' · ' +
      (key === 'manual' ? 'Manual development.' : 'Governor enabled.')
    )
  }
  if (a.kind === 'liberate') {
    delete l.held[i]
    return name(p) + ' liberated ' + label + '.'
  }
  const home = headquarters(s, id)
  if (a.origin !== home) {
    l.posts[a.origin] -= a.units
    if (!l.posts[a.origin]) delete l.posts[a.origin]
  }
  if (i !== home) l.posts[i] = (l.posts[i] || 0) + a.units
  return atlas[a.origin].name + ' → ' + label + ' · ' + a.units + ' divisions redeployed.'
}
export function develop(s) {
  const l = s.local
  if (!l) return
  for (const [key, job] of Object.entries(l.jobs)) {
    if (--job.remaining > 0) continue
    const d = atlas[key],
      actor = governor(s, +key)
    l.sites[key] = job.key
    delete l.jobs[key]
    record(s, 'construction', d.name + ' · ' + localWorks[job.key][0] + ' completed.', {
      actor,
      id: d.country,
      hidden: actor !== s.player,
    })
  }
  // Each power has one quarterly public works grant. Governors only use
  // grants and empty sites, never national resources or player orders.
  if (s.turn % 3 !== 0) return
  const funded = new Set()
  const offset = (Math.floor(s.turn / 3) * 37) % ids.length
  for (let k = 0; k < ids.length; k++) {
    const id = ids[(k + offset) % ids.length]
    const p = s.map[id].owner
    if (!p || funded.has(p)) continue
    const pool = districts[id]
    const start = Math.floor(s.turn / 3) % pool.length
    for (let j = 0; j < pool.length; j++) {
      const i = pool[(j + start) % pool.length]
      if (l.manual[i] || l.held[i] || l.sites[i] || l.jobs[i]) continue
      const key = atlas[i].near.some(
        (k) => atlas[k].country !== id && governor(s, k) && governor(s, k) !== p,
      )
        ? 'fort'
        : deposit(i).site
      l.jobs[i] = { key, remaining: 2 }
      funded.add(p)
      record(
        s,
        'construction',
        atlas[i].name + ' · Governor funded a ' + localWorks[key][0].toLowerCase() + '.',
        { actor: p, id, hidden: p !== s.player },
      )
      break
    }
  }
}
