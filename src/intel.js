import { districts, headquarters, posts } from './provinces.js'
import { ally } from './politics.js'
import { regions } from './modern.js'

// Coverage is a game rule. Geography, control and published national profiles stay public.
export const veilTier = (f) =>
  f?.tech.includes('adaptive')
    ? 3
    : f?.tech.includes('silence')
      ? 2
      : f?.tech.includes('camouflage')
        ? 1
        : 0
export const sensorTier = (f) =>
  f.tech.includes('radar') ? 2 : f.tech.includes('multispectral') ? 1 : 0
export const hasOrbit = (s, p = s.player) => s.factions[p].tech.includes('sensors')
export const quota = (n, tier) => Math.ceil((n * tier) / 4)
export function coverage(s, id, p = s.player) {
  const t = s.map[id],
    own = t.owner === p,
    f = s.factions[p]
  const scout = f.scans[id] > s.turn
  if (!s.local) {
    const partner = ally(s, p)
    const source = own
      ? 'Friendly'
      : scout
        ? 'Recon'
        : regions[id].near.some((n) => s.map[n].owner === p)
          ? 'Frontier'
          : hasOrbit(s, p)
            ? 'Orbital'
            : partner &&
                (t.owner === partner || regions[id].near.some((n) => s.map[n].owner === partner))
              ? 'Allied'
              : null
    return { source, own, tier: 0, blind: !source }
  }
  if (!own && !hasOrbit(s, p)) return { source: null, own, tier: 0, blind: true }
  const tier = veilTier(s.factions[t.owner])
  if (own) return { source: 'Friendly', own, tier, blind: false }
  const allied = !!t.owner && ally(s, p) === t.owner
  const effective = scout || allied ? 0 : Math.max(0, tier - sensorTier(f))
  return {
    source: effective ? null : scout ? 'Recon' : allied ? 'Allied' : 'Orbital',
    own,
    tier: effective,
    blind: false,
  }
}
export const intelligence = (s, id, p = s.player) => coverage(s, id, p).source
export const visible = (s, id, p = s.player) => !!intelligence(s, id, p)
export const hint = (s, id) =>
  coverage(s, id).blind
    ? 'Research Orbital imaging to see foreign units.'
    : 'Screened provinces · Scout to restore coverage.'
// Pinning comes first. Fill the rest from the HQ, staffed posts, industry and vacant land.
// A higher imaging tier removes the lowest-priority protection first.
export function protectedSites(s, id, tier, cache) {
  if (!tier || !s.local) return new Set()
  const key = 'veil:' + id + ':' + tier
  if (cache?.has(key)) return cache.get(key)
  const home = headquarters(s, id),
    local = districts[id].filter((i) => !s.local.held[i])
  const staff = posts(s, id)
  const rank = (i) =>
    s.local.priority?.[i] ? 0 : i === home ? 1 : staff.has(i) ? 2 : s.local.sites[i] ? 3 : 4
  const selected = new Set(local.sort((a, b) => rank(a) - rank(b)).slice(0, quota(local.length, tier)))
  cache?.set(key, selected)
  return selected
}
export function picture(s, id, p = s.player) {
  const meta = coverage(s, id, p)
  const masked = protectedSites(s, id, meta.tier)
  return { ...meta, masked, known: (i) => meta.own || (!meta.blind && !masked.has(i)) }
}
export function concealed(s, id, i, p, cache) {
  if (!s.local || i == null || !s.map[id].owner) return false
  const observer = s.factions[p]
  if (observer.scans[id] > s.turn && hasOrbit(s, p)) return false
  const tier = veilTier(s.factions[s.map[id].owner]) - sensorTier(observer)
  return tier > 0 && protectedSites(s, id, tier, cache).has(i)
}
export function hiddenPowers(s) {
  const hidden = new Set()
  if (s?.local && !s.outcome)
    for (const [id, t] of Object.entries(s.map)) if (t.owner && !visible(s, id)) hidden.add(t.owner)
  return hidden
}
