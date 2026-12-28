import { name, regions } from './modern.js'
import { flag } from './controls.js'
import { snapshotRoles, formation } from './divisions.js'
import { battlePower } from './engine.js'

export function invasionControls(s, to, lead, support = []) {
  const others = regions[to].near.filter((id) => id !== lead && s.map[id].owner === s.player)
  if (!others.length) return ''
  const rows = others
    .map((id) => {
      const n = support.find((c) => c.from === id)?.units ?? 0
      const max = s.map[id].units - 1
      return `<label>${flag(id)}<span>${name(id)}<small>${max ? (regions[id].sea.includes(to) ? 'Sea crossing' : 'Land border') : 'No spare divisions'}</small></span>
   <input type="range" min="0" max="${max}" value="${n}" aria-label="Divisions from ${name(id)}" data-join="${id}" ${max ? '' : 'disabled'}>
   <output>${n}</output></label>`
    })
    .join('')
  return `<section class="invasion"><strong>Additional fronts</strong><small>One order per origin · ${s.factions[s.player].orders} left</small>${rows}</section>`
}
export function withSupport(c, support) {
  const a = { kind: c.kind, from: c.from, id: c.to, units: c.sent.length, divisions: c.sent }
  if (support?.length && c.kind === 'attack') a.support = support
  return a
}
export function deployment(s, c, support) {
  if (!c || c.result || !support?.length || c.kind !== 'attack') return c
  const a = withSupport(c, support)
  const group = formation(s, a)
  if (!c.target)
    return {
      ...group,
      target: null,
      roles: snapshotRoles(
        s,
        group.columns.flatMap((col) => col.origin),
      ),
    }
  return { ...group, forecast: battlePower(s, a) }
}
export const columnsLabel = (c) => c.columns?.map((col) => col.from).join(' + ') || c.from
