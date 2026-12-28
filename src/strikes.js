import { modern, name, regions } from './modern.js'
import { pact } from './world.js'
import { airfield, cover, reach, supply } from './logistics.js'
import { hostilities } from './politics.js'
import { setStrength } from './divisions.js'

export const strikeOrders = new Set(['drone', 'bomb'])
export const strikeName = (kind) => (kind === 'bomb' ? 'Bombing run' : 'Drone strike')
export function reserves(f, turn) {
  const { capacity } = modern.strikes
  const munitions = 1 + Number(f.tech.includes('magazines')) + Number(f.tech.includes('print'))
  const kits = Number(turn % 2 === 0 || f.tech.includes('fabrication'))
  return {
    munitions: Math.min(capacity.munitions - f.munitions, munitions),
    kits: Math.min(capacity.kits - f.kits, kits),
  }
}
export function validStrikes(s, powers) {
  if (
    !powers.every((p) =>
      Object.entries(modern.strikes.capacity).every(
        ([k, max]) =>
          Number.isInteger(s.factions[p][k]) && s.factions[p][k] >= 0 && s.factions[p][k] <= max,
      ),
    )
  )
    return false
  if (!Array.isArray(s.strikes)) return false
  const origins = new Set(),
    targets = new Set()
  for (const a of s.strikes) {
    if (
      !a ||
      !strikeOrders.has(a.kind) ||
      !powers.includes(a.actor) ||
      !(a.defender === null || powers.includes(a.defender)) ||
      typeof a.from !== 'string' ||
      typeof a.id !== 'string' ||
      !Object.hasOwn(regions, a.from) ||
      !Object.hasOwn(regions, a.id) ||
      a.from === a.id ||
      origins.has(a.from) ||
      targets.has(a.id) ||
      ![0, 10, 25].includes(a.suppression) ||
      (a.kind === 'drone' && a.suppression)
    )
      return false
    origins.add(a.from)
    targets.add(a.id)
  }
  return true
}
export function suppression(s, id, p) {
  return (
    s.strikes.find((a) => a.id === id && a.actor === p && a.defender === s.map[id].owner)
      ?.suppression || 0
  )
}
export function strikeRange(f, t, kind) {
  return kind === 'drone'
    ? 1 + Number(f.tech.includes('relay'))
    : 2 + Number(t.upgrades.includes('airfield')) + Number(f.tech.includes('range'))
}

// A launch slot belongs to the territory. Changing ownership cannot refill it.
export function priceStrike(s, { kind, from, id }, p, cost, visible, cache) {
  const f = s.factions[p],
    t = s.map[id],
    src = s.map[from]
  const bomb = kind === 'bomb'
  Object.assign(cost, modern.strikes[kind])
  if (t.owner === p) return 'Choose a foreign garrison'
  if (pact(s, p, t.owner)) return 'Treaty in force'
  if (typeof from !== 'string' || src?.owner !== p) return 'Choose a friendly origin'
  if (bomb && !airfield(src)) return 'Complete an airfield first'
  if (!supply(s, p, cache).has(from)) return 'Restore supply at the origin'
  if (!reach(from, strikeRange(f, src, kind)).has(id)) return 'Target out of range'
  if (!visible(s, id, p) && !(s.local && f.scans[id] > s.turn)) return 'Scout this territory first'
  if (s.strikes.some((a) => a.id === id)) return 'Target already struck this turn'
  if (s.strikes.some((a) => a.from === from)) return 'Origin already launched this turn'
  const tech = s.factions[t.owner]?.tech || []
  const shield = t.owner && cover(s, t.owner, id, supply(s, t.owner, cache))
  const resistance =
    Number(!!shield) +
    Number(tech.includes('aegis') && airfield(t)) +
    Number(bomb ? tech.includes('bunkers') && t.buildings.includes('fort') : tech.includes('jamming'))
  const strength = (bomb ? 2 : 1) + Number(f.tech.includes(bomb ? 'payload' : 'swarm'))
  const loss = Math.min(t.units - 1, Math.max(0, strength - resistance))
  const suppressed = bomb ? (tech.includes('shelters') ? 10 : 25) : 0
  const recon = !bomb && !tech.includes('blackout') && !(f.scans[id] >= s.turn + 2)
  if (!loss && !suppressed && !recon) return 'No effect against this garrison'
  return { loss, suppression: suppressed, recon, resistance, airCover: !!shield }
}

export function resolveStrike(s, { kind, from, id }, p, impact) {
  const t = s.map[id],
    f = s.factions[p]
  hostilities(s, p, t.owner)
  s.strikes.push({ kind, from, id, actor: p, defender: t.owner, suppression: impact.suppression })
  setStrength(s, id, t.units - impact.loss)
  if (impact.recon) f.scans[id] = s.turn + 2
  return (
    name(p) +
    ' · ' +
    strikeName(kind) +
    ' · ' +
    name(from) +
    ' → ' +
    name(id) +
    ' · ' +
    impact.loss +
    (impact.loss === 1 ? ' division lost.' : ' divisions lost.') +
    (impact.recon ? ' Recon active for two turns.' : '') +
    (impact.suppression
      ? ' Defense reduced by ' + impact.suppression + '% against ' + name(p) + ' this turn.'
      : '')
  )
}
