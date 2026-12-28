import { hint } from './intel.js'
import { invasionControls, columnsLabel, withSupport } from './invasion.js'
import { mix } from './force-panel.js'
import { scanBonus } from './technology.js'
import { formation, roleOf, snapshotRoles } from './divisions.js'
import { intelligence, owned, capital, quote, power, battlePower } from './engine.js'
import { regions, name, modern } from './modern.js'
import { flag, btn, number, orderCommand } from './controls.js'
import { icon } from './icons.js'
import { battleDetails } from './naval-panel.js'
import { supply } from './logistics.js'

const options = (s, list, current) =>
  list
    .map(
      (id) =>
        `<option value="${id}" ${id === current ? 'selected' : ''}>${name(id)} · ${intelligence(s, id) ? s.map[id].units : '?'}</option>`,
    )
    .join('')
export function plan(s, to, from, picked) {
  if (
    to &&
    s.map[to].owner !== s.player &&
    !regions[to].near.some((n) => s.map[n].owner === s.player)
  ) {
    const source = intelligence(s, to)
    return {
      from: to,
      to,
      kind: 'watch',
      defender: s.map[to].owner,
      source,
      roles: source ? snapshotRoles(s, s.map[to].roster) : {},
      target: source ? s.map[to].roster.slice() : null,
    }
  }
  if (s.map[from]?.owner !== s.player) from = null
  if (!from) {
    const near = regions[to]?.near.filter((id) => s.map[id].owner === s.player)
    from = near?.sort((a, b) => s.map[b].units - s.map[a].units)[0] || capital(s)
  }
  if (!from) return null
  const neighbors = regions[from].near
  if (!neighbors.includes(to)) {
    const target = modern.objectives.regions[s.player][0]
    to =
      neighbors.includes(target) && s.map[target].owner !== s.player
        ? target
        : neighbors.find((id) => !s.map[id].owner) ||
          neighbors.find((id) => s.map[id].owner !== s.player) ||
          neighbors[0]
  }
  if (!to) return null
  const n = Math.ceil((s.map[from].units - 1) * 0.65)
  const c = formation(s, {
    from,
    id: to,
    kind: s.map[to].owner === s.player ? 'move' : 'attack',
    units: n,
    divisions: picked,
  })
  if (c.kind === 'attack' && !intelligence(s, to)) {
    c.target = null
    c.roles = snapshotRoles(s, c.origin)
    return c
  }
  if (c.kind === 'attack' && c.sent.length)
    c.forecast = power(s, c.to, s.player, c.sent.length, c.from, c.sent)
  return c
}
// Appending reports should never rescan every previous month of peace.
const contacts = new WeakMap()
export function recentContact(rows) {
  const previous = contacts.get(rows)
  const start = previous?.length ?? 0
  if (start === rows.length) return previous?.last ?? -1
  let last = previous?.last ?? -1
  for (let i = rows.length - 1; i >= start; i--)
    if (rows[i].contact) {
      last = i
      break
    }
  contacts.set(rows, { length: rows.length, last })
  return last
}
export function reviewLink(c, index) {
  const label =
    c.result === 'transferred'
      ? 'Transfer'
      : c.result === 'captured'
        ? 'Captured'
        : c.result === 'advanced'
          ? 'Advanced'
          : 'Repelled'
  return btn(
    'review:' + index,
    icon('History') +
      `<span>${c.columns ? columnsLabel(c) : name(c.from)} → ${name(c.to)}<small>Turn ${c.turn} · ${label} · Review on map</small></span>` +
      icon('ChevronRight', 15),
    'order signal-link',
  )
}
export function reportTitle(c) {
  return (
    name(c.to) +
    ' ' +
    (c.result === 'advanced'
      ? '· Provincial advance'
      : c.result === 'repelled'
        ? 'held'
        : c.result === 'transferred'
          ? 'reinforced'
          : 'captured')
  )
}
function unitList(list) {
  return list.length ? list.join(' · ') : 'None'
}
export function signals(s, c, rows, page = 0, support = []) {
  if (!c) return '<p>No formations available.</p>'
  const { from, to, sent, origin, target, result } = c
  if (c.kind === 'watch') {
    const action = { kind: 'scan', id: to }
    const check = quote(s, action)
    const left = s.factions[s.player].scans[to] - s.turn
    const title =
      left > 0 && c.source
        ? 'Recon · ' + left + (left === 1 ? ' turn left' : ' turns left')
        : c.source || 'No signal'
    return `<div class="signal-note"><i></i> Contact · ${title}</div>
    <h3 class="outcome">${flag(c.defender || to)} ${name(to)}</h3>
    <p>${target ? target.length + ' divisions identified.' : s.local ? hint(s, to) : 'Unknown strength. Scout to identify the garrison for three turns.'} No adjacent friendly territory.</p>
    ${left > 0 ? '' : btn(orderCommand(action), icon('Satellite') + 'Scout' + number('orders', 1) + number('credits', check.cost.credits || 0), 'order strong', check.reason, !check.ok)}
    ${target ? mix(c.roles, target) + '<div class="roll">Identified divisions<b>' + unitList(target) + '</b></div>' : ''}
    ${btn('signals:' + capital(s), icon('Radar') + 'Return to friendly lines', 'order', '', !capital(s))}
    ${btn('go:' + to, 'Inspect ' + name(to) + icon('ChevronRight', 16), 'order')}`
  }
  const move = c.kind === 'move'
  const side = (id, owner) => flag(owner || id) + name(id)
  if (result) {
    const losses = c.attackLoss + c.defenseLoss
    const line = (id, owner, n, loss) =>
      `<div>${side(id, owner)} <b>${n} engaged</b><em>${loss ? '−' + loss : 'Intact'}</em></div>`
    const remaining = sent.slice(c.attackLoss)
    return `<div class="signal-note">${icon('History', 15)} Replay · Turn ${c.turn} · ${columnsLabel(c)} → ${to}</div>
      <h3 class="outcome">${reportTitle(c)}</h3>
      ${move ? '' : '<div class="signal-summary">' + (c.columns ? c.columns.map((col) => line(col.from, c.attacker, col.sent.length, col.attackLoss)).join('') : line(from, c.attacker, sent.length, c.attackLoss)) + line(to, c.defender, target.length, c.defenseLoss) + '</div>'}
      <p>${name(c.attacker)} sent ${sent.length}. ${remaining.length} ${result === 'repelled' || result === 'advanced' ? (c.columns ? 'returned to their origins' : 'returned to ' + name(from)) : 'arrived in ' + name(to)}. ${losses ? 'Red slashes mark losses.' : 'No losses.'}</p>
      ${mix(c.roles, sent)}<div class="signal-pair">
      ${btn('replay', icon('RotateCcw', 16) + 'Replay', 'order')}
      ${btn('signals:' + to, icon('Radar', 17) + 'Live map', 'order strong', 'Return to the current contact picture', !capital(s))}
      </div>
      <div class="signal-pair">
      ${btn('phase:losses', move ? 'Before' : 'Losses', 'order')}
      ${btn('phase:after', 'Final positions', 'order')}
      </div>
      ${c.forecast ? battleDetails(c.forecast, true) : ''}
      <h3>Division record</h3>
      <div class="roll">${c.columns ? 'Surviving divisions' : 'Survivors of the column'}<b>${unitList(remaining)}</b>
      ${c.attackLoss ? 'Attacker losses<b>' + unitList(sent.slice(0, c.attackLoss)) + '</b>' : ''}
      ${c.defenseLoss ? 'Defender losses<b>' + unitList(target.slice(0, c.defenseLoss)) + '</b>' : ''}
      ${result === 'repelled' || result === 'advanced' ? 'Remaining defenders<b>' + unitList(target.slice(c.defenseLoss)) + '</b>' : ''}</div>
      <p>Positions show this action on the current political map.</p>
      ${btn('go:' + to, 'Inspect ' + name(to) + ' now' + icon('ChevronRight', 16), 'order')}`
  }
  const action = withSupport(c, support)
  const check = quote(s, action)
  const attack = !target ? null : action.support ? battlePower(s, action) : c.forecast
  const selected = sent.concat(
    support.flatMap((col) => col.divisions || s.map[col.from].roster.slice(0, col.units)),
  )
  const total = selected.length
  const scan = s.factions[s.player].scans[to] - s.turn
  const scanned = scan > 0
  const supplyText = supply(s).has(from) ? 'Supplied' : 'Isolated'
  const obs = intelligence(s, to)
  const latest = recentContact(rows)
  const route = regions[from].sea.includes(to) ? 'Sea crossing' : 'Land border'
  const odds = move
    ? 'Transfer'
    : !target
      ? 'Odds unknown'
      : attack
        ? Math.round(attack.odds * 100) + '% victory'
        : 'No force'
  const chosen = new Set(sent)
  const size = 36
  const pages = Math.ceil(origin.length / size)
  const roster = origin
    .slice(page * size, (page + 1) * size)
    .map((id) => {
      const t = modern.troops[roleOf(c.roles, id)]
      return `<button class="unit-pick" style="--role:${t.tone}" title="${t.name} · ${t.effect}" data-act="pick:${id}" aria-pressed="${chosen.has(id)}">${id}<span>${t.short}</span></button>`
    })
    .join('')
  const scout = { kind: 'scan', id: to }
  const scouting = quote(s, scout)
  return `<div class="signal-note"><i></i> Live · ${route} · ${supplyText}</div>
   <div class="signal-select">
    <label>Origin<select id="sig-origin">${options(s, owned(s), from)}</select></label>
    ${icon('ArrowRight', 16)}
    <label>Contact<select id="sig-target">${options(s, regions[from].near, to)}</select></label>
   </div>
   <div class="signal-count"><strong>${support.length ? total + ' selected · ' + (support.length + 1) + ' fronts' : sent.length + ' of ' + origin.length + ' selected'}</strong><b>${odds}</b></div>
   ${origin.length > 1 ? `<input type="range" aria-label="Divisions selected" id="sig-count" min="1" max="${origin.length - 1}" value="${Math.max(sent.length, 1)}">` : ''}
   ${!move && sent.length ? invasionControls(s, to, from, support) : ''}
   ${btn(orderCommand(action), icon(move ? 'Waypoints' : 'Military') + (move ? 'Transfer divisions' : support.length ? 'Invade · ' + total + ' DIV' : 'Launch attack') + `<span class="cost">${number('orders', check.cost.orders)} ${number('credits', check.cost.credits || 0)}</span>`, 'order ' + (move ? 'strong' : 'warn'), check.reason, !check.ok)}
   ${check.ok ? '' : '<p class="signal-error">' + (origin.length === 1 ? 'Recruit at the origin first. One division must stay behind.' : check.reason) + '</p>'}
   <div class="signal-intel">${flag(c.defender || to)}<span>${name(to)} · ${target?.length ?? '?'} DIV<small>${obs || hint(s, to)} · ${scanned ? scan + ' turns left' : c.defender ? name(c.defender) : 'Independent'}</small></span>
   ${move || scanned ? '' : btn(orderCommand(scout), icon('Satellite', 15) + 'Scout', 'order', scouting.reason || scouting.cost.credits + ' credits · 1 order · +' + scanBonus(s.factions[s.player]) + '% attack', !scouting.ok)}</div>
   ${attack ? battleDetails(attack) : ''}
   <div class="march-mix">${mix(s.roles, selected)}${!move && sent.length ? btn('recommend', icon('Waypoints', 15) + ' Match troops to target', 'order', 'Keep the size of each column and select troops for the approach') : ''}</div>
   <h3>Order of march</h3>
   <p>Tap a division here or on the map to change the force. Dim symbols stay behind. Losses alternate between origins in order of march.</p>
   <div class="unit-picks">${roster}</div>
   ${pages > 1 ? `<div class="signal-pages">${btn('roster:' + (page - 1), icon('ChevronLeft'), 'tool', 'Previous divisions', !page)}${page + 1} / ${pages}${btn('roster:' + (page + 1), icon('ChevronRight'), 'tool', 'Next divisions', page === pages - 1)}</div>` : ''}
   <div class="roll">Marching first<b>${sent[0] || 'None'} · ${origin.length - sent.length} in reserve</b></div>
   ${btn('go:' + to, 'Inspect ' + name(to) + icon('ChevronRight', 15), 'order')}
   ${latest >= 0 ? '<h3>Latest action</h3>' + reviewLink(rows[latest].contact, latest) : ''}`
}
