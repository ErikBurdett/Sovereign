import { strikeLink } from './strike-panel.js'
import { airStrength } from './technology.js'
import { name, regions, modern } from './modern.js'
import { owned, capital } from './world.js'
import { airfield, supply, trace, reach, radius } from './logistics.js'
import { bonus } from './construction.js'
import { hasPort } from './navy.js'
import { quote } from './engine.js'
import { btn, flag, number, orderCommand } from './controls.js'
import { icon } from './icons.js'

const label = { cover: 'Air cover', airlift: 'Airlift' }
const via = { capital: 'Capital', land: 'Land', sea: 'Escort', ferry: 'Island ferry', air: 'Airlift' }
const glyph = { capital: 'Crown', land: 'Truck', sea: 'Ship', ferry: 'Ship', air: 'Plane' }
const byName = (a, b) => name(a).localeCompare(name(b))
const option = (id, selected, meta = '') =>
  `<option value="${id}" ${id === selected ? 'selected' : ''}>${name(id)}${meta ? ' · ' + meta : ''}</option>`
const assignment = (t) => label[t.wing.kind] + ' → ' + name(t.wing.to)

export function chooseBase(s, id) {
  const list = owned(s),
    routes = supply(s)
  if (list.includes(id)) return id
  return list.find((n) => !routes.has(n)) || list.find((n) => airfield(s.map[n])) || capital(s)
}
export function airLink(s, id) {
  const routes = supply(s),
    lost = owned(s).length - routes.size
  const t = s.map[id]
  const alert = id ? !routes.has(id) : lost > 0
  const destination = id ? ':' + id : ''
  const status = id
    ? alert
      ? s.factions[s.player].tech.includes('resupply')
        ? 'Isolated · Rapid resupply active'
        : 'Isolated · Reinforcements cost extra'
      : t.wing
        ? assignment(t)
        : 'Supplied · ' + via[routes.get(id).via]
    : alert
      ? lost + ' isolated · Restore supply'
      : routes.size + ' supplied · View routes and airfields'
  return btn(
    'air' + destination,
    icon('Plane') +
      '<span>Air &amp; supply<small>' +
      status +
      '</small></span>' +
      icon('ChevronRight', 16),
    'order ' + (alert ? 'warn' : ''),
  )
}

function issue(s, a, text, shape = 'Plane', style = 'strong') {
  const q = quote(s, a)
  const costs = Object.entries(q.cost)
    .filter(([, n]) => n)
    .map(([k, n]) => number(k, n))
    .join('')
  return btn(
    orderCommand(a),
    icon(shape, 16) +
      `<span>${text}${q.ok ? '' : '<small>' + q.reason + '</small>'}</span><span class="cost">${costs}</span>`,
    'order air-order ' + style,
    '',
    !q.ok,
  )
}

function reconnect(s, id, routes) {
  // A single connection can feed a whole pocket, including inland positions.
  const pocket = new Set([id])
  for (const at of pocket) {
    for (const n of regions[at].near) {
      if (
        s.map[n].owner === s.player &&
        !routes.has(n) &&
        (regions[at].land.includes(n) || s.map[at].patrol === n || s.map[n].patrol === at)
      )
        pocket.add(n)
    }
  }
  const offers = []
  const build = new Set()
  for (const home of routes.keys()) {
    const t = s.map[home]
    const target = [...pocket].find((n) => reach(home, radius(t, 'airlift')).has(n))
    if (target) {
      if (airfield(t)) {
        const a = { kind: 'airlift', id: home, key: target }
        const title = 'Airlift from ' + name(home) + (target === id ? '' : ' via ' + name(target))
        offers.push(issue(s, a, title) + (t.wing ? `<small>Replaces ${assignment(t)}</small>` : ''))
      } else build.add(home)
    }
    for (const n of regions[home].sea) {
      if (!pocket.has(n)) continue
      for (const [port, key] of [
        [home, n],
        [n, home],
      ]) {
        const base = s.map[port]
        if (hasPort(base))
          offers.push(
            issue(s, { kind: 'deploy', id: port, key }, 'Escort from ' + name(port), 'Ship') +
              (base.patrol ? `<small>Leaves the route to ${name(base.patrol)}</small>` : ''),
          )
        else build.add(port)
      }
    }
  }
  const construction = [...build]
    .slice(0, 3)
    .map((at) =>
      btn(
        'build:' + at,
        icon('Build', 15) + 'Build in ' + name(at) + icon('ChevronRight', 14),
        'works-link',
      ),
    )
    .join('')
  const gap = offers.length
    ? offers.join('')
    : '<p>Reconnect friendly land, escort a sea crossing or fly supplies from a connected airfield.</p>' +
      construction
  return `<section class="cutoff"><b>${icon('TriangleAlert', 16)}Supply cut</b>
 <p>${s.factions[s.player].tech.includes('resupply') ? 'Rapid resupply protects attack strength and recruitment costs. Local wings remain grounded.' : `−${modern.air.isolatedAttack}% attack from here. Recruitment costs ${modern.air.extraRecruit.credits} extra credits and ${modern.air.extraRecruit.industry} extra industry.`}</p>
 ${gap}</section>`
}
function supplyPath(routes, id) {
  const steps = trace(routes, id)
  return `<div class="path-list">${steps
    .map(({ id: at, via: mode }) =>
      btn(
        'air:' + at,
        flag(at) +
          '<span>' +
          name(at) +
          '</span>' +
          icon(glyph[mode], 15) +
          '<small>' +
          via[mode] +
          '</small>',
        'path-stop ' + mode,
      ),
    )
    .join('')}</div>`
}

export function flightOptions(s, id, draft) {
  const t = s.map[id]
  const kind = draft.kind || t.wing?.kind || 'cover'
  const distance = radius(t, kind)
  const targets = [...reach(id, distance).keys()]
    .filter((n) => kind === 'cover' || (n !== id && s.map[n].owner === s.player))
    .sort(byName)
  const current = draft.to || t.wing?.to
  const routes = supply(s)
  const to = targets.includes(current)
    ? current
    : targets.find((n) => (kind === 'cover' ? s.map[n].owner !== s.player : !routes.has(n))) ||
      targets[0]
  return { kind, distance, targets, to }
}
function sortie(s, id, draft) {
  const t = s.map[id]
  if (!airfield(t)) {
    const building = t.queue.some((j) => j.key === 'airfield')
    return btn(
      'build:' + id,
      icon('airfield') +
        '<span>' +
        (building ? 'Airfield under construction' : 'Build an airfield') +
        '<small>One wing for combat or supply</small></span>' +
        icon('ChevronRight', 15),
      'order',
    )
  }
  const active = t.wing
    ? `<div class="current-wing"><span>${icon('Plane', 16)}${assignment(t)}</span>${btn(orderCommand({ kind: 'standDown', id }), 'Recall', 'works-link')}</div>`
    : ''
  const { kind, distance, targets, to } = flightOptions(s, id, draft)
  const tabs = Object.entries(label)
    .map(([key, title]) =>
      btn(
        'task:' + key,
        icon(key === 'cover' ? 'Shield' : 'Package', 16) + title,
        key === kind ? 'chosen' : '',
      ),
    )
    .join('')
  const opts = targets
    .map((n) =>
      option(
        n,
        to,
        s.map[n].owner === s.player ? 'Friendly' : s.map[n].owner ? 'Rival' : 'Independent',
      ),
    )
    .join('')
  const details =
    kind === 'cover'
      ? '+' +
        airStrength(s.factions[s.player], bonus(t, 'airfield')) +
        '% strength when attacking or defending the destination. Only the strongest wing applies.'
      : 'Restore supply to the destination and its connected territory while this wing stays assigned.'
  return `<h3>Airfield${t.upgrades.includes('airfield') ? ' II' : ''}<small>${distance} ${distance === 1 ? 'hop' : 'hops'} in range</small></h3>
 <section class="flight-card">${active}
 <div class="flight-tabs">${tabs}</div>
 ${
   to
     ? `<label class="flight-target">${flag(to)}<select id="air-target" aria-label="Mission destination">${opts}</select></label>
 <p>${details}</p>
 ${t.wing?.kind === kind && t.wing.to === to ? '<div class="on-station">' + icon('Check', 15) + 'Mission active</div>' : issue(s, { kind, id, key: to }, kind === 'cover' ? 'Assign cover' : 'Start airlift')}
 ${btn('go:' + to, 'View ' + name(to) + icon('ArrowRight', 15), 'crossing-link')}`
     : '<p>No other friendly territory in range.</p>'
 }
 </section>`
}

export function airCommand(s, id, draft) {
  if (!id) return '<p>No friendly territory.</p>'
  const t = s.map[id],
    list = owned(s).sort(byName),
    routes = supply(s)
  const bases = list.filter((n) => airfield(s.map[n]))
  const isolated = list.filter((n) => !routes.has(n))
  const deployed = bases.filter((n) => s.map[n].wing && routes.has(n))
  const options = list
    .map((n) => option(n, id, !routes.has(n) ? 'Isolated' : airfield(s.map[n]) ? 'Airfield' : ''))
    .join('')
  const metric = (val, text, cls) =>
    `<div><strong class="${cls}">${val}</strong><small>${text}</small></div>`
  const ok = routes.has(id)
  const status = ok ? supplyPath(routes, id) : reconnect(s, id, routes)
  const orders = ok
    ? sortie(s, id, draft)
    : t.wing
      ? issue(s, { kind: 'standDown', id }, 'Recall grounded wing', 'RotateCcw', '')
      : ''
  const overview = list
    .filter((n) => n !== id)
    .sort((a, b) => Number(routes.has(a)) - Number(routes.has(b)))
  const row = (n) => {
    const at = s.map[n],
      up = routes.has(n)
    return btn(
      'air:' + n,
      flag(n) +
        '<span>' +
        name(n) +
        '<small>' +
        (!up ? 'Isolated' : at.wing ? assignment(at) : via[routes.get(n).via] + ' · Supplied') +
        '</small></span>' +
        (airfield(at) ? icon('Plane', 15) : '') +
        icon('ChevronRight', 16),
      'row ' + (up ? '' : 'hostile'),
    )
  }
  return `<div class="naval-stats">
 ${metric(routes.size, 'Supplied', 'connected')}${metric(isolated.length, 'Isolated', isolated.length ? 'hostile' : '')}${metric(deployed.length + ' / ' + bases.length, 'Wings active', 'cyan')}
 </div>
 <div class="location-row">
 <label class="location">${flag(id)}<select id="air-home" aria-label="Supply territory">${options}</select></label>
 ${btn('go:' + id, icon('MapPin', 15) + 'Details', 'works-link')}
 </div>
 <h3>Supply route${ok ? '<small class="connected">Connected</small>' : ''}</h3>
 ${status}${orders}
 ${strikeLink(s, '', id)}
 ${overview.length ? '<h3>Other territories</h3>' + overview.map(row).join('') : ''}
 <p class="air-help">Supply starts at the capital. Each border or sea crossing counts as one hop. Friendly land connects automatically. Cross water with an escort or use an airlift. ${s.local ? 'Island nations can also use ferries. Blockades suspend ferries at either end. ' : ''} Isolated wings stay grounded until supply returns.</p>`
}
