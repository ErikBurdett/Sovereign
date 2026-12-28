import { modern, name } from './modern.js'
import { owned, quote, visible, pact } from './engine.js'
import { airfield, reach, supply } from './logistics.js'
import { reserves, strikeName, strikeRange } from './strikes.js'
import { btn, flag, orderCommand } from './controls.js'
import { icon } from './icons.js'

export function strikeLink(s, target = '', from = '') {
  const f = s.factions[s.player]
  return btn(
    'strike:' + target + ':' + from,
    icon('Plane') +
      `<span>Air strikes<small>${f.munitions} munitions · ${f.kits} drone kits</small></span>` +
      icon('ChevronRight', 16),
    'order strike-link',
  )
}

function stores(s) {
  const f = s.factions[s.player],
    next = reserves(f, s.turn)
  return `<div class="strike-stores">${['munitions', 'kits']
    .map(
      (k) =>
        `<div>${icon(k, 17)} ${k === 'kits' ? 'Drone kits' : 'Munitions'}<strong>${f[k]} / ${modern.strikes.capacity[k]}</strong>
    <small>${next[k] ? '+' + next[k] + ' next turn' : f[k] === modern.strikes.capacity[k] ? 'At capacity' : 'Every other turn'}</small></div>`,
    )
    .join('')}</div>`
}
const options = (list, current, suffix = () => '') =>
  list
    .map(
      (id) =>
        `<option value="${id}" ${current === id ? 'selected' : ''}>${name(id)}${suffix(id)}</option>`,
    )
    .join('')

function mission(s, kind, from, id) {
  const order = { kind, from, id }
  const { ok, cost, reason, impact } = quote(s, order)
  const title = strikeName(kind)
  const fx = impact
    ? [
        visible(s, id)
          ? impact.loss + ' of ' + s.map[id].units + ' divisions lost'
          : 'Garrison unidentified',
        impact.airCover ? 'Air cover active' : '',
        impact.resistance ? impact.resistance + ' damage blocked' : '',
        impact.recon ? 'Recon for 2 turns' : '',
        impact.suppression ? '−' + impact.suppression + '% defense this turn' : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : ''
  const price = Object.entries(cost)
    .map(
      ([key, n]) =>
        n +
        ' ' +
        ({ kits: 'drone kit', orders: 'order', munitions: n === 1 ? 'munition' : 'munitions' }[key] ||
          key),
    )
    .join(' · ')
  return `<section class="strike-card" data-mission="${kind}">
    <h3>${icon(kind === 'drone' ? 'ScanLine' : 'Plane', 18)} ${title}</h3>
    <p>${kind === 'drone' ? 'Range ' + strikeRange(s.factions[s.player], s.map[from], kind) + ' · Damage and reconnaissance' : 'Supplied airfield · Damage and suppression'}</p>
    ${fx ? '<div class="strike-effect">' + fx + '</div>' : ''}
    <div class="strike-cost">${price}</div>
    ${btn(orderCommand(order), ok ? 'Launch ' + title.toLowerCase() : reason, 'order', '', !ok)}
    </section>`
}

export function strikePanel(s, target, origin) {
  const f = s.factions[s.player],
    routes = supply(s)
  const bases = owned(s).sort(
    (a, b) =>
      Number(routes.has(b)) - Number(routes.has(a)) ||
      Number(airfield(s.map[b])) - Number(airfield(s.map[a])) ||
      name(a).localeCompare(name(b)),
  )
  const targets = (from) =>
    [
      ...reach(
        from,
        airfield(s.map[from])
          ? strikeRange(f, s.map[from], 'bomb')
          : strikeRange(f, s.map[from], 'drone'),
      ).keys(),
    ]
      .filter((id) => s.map[id].owner !== s.player)
      .sort((a, b) => Number(visible(s, b)) - Number(visible(s, a)) || name(a).localeCompare(name(b)))
  const from = bases.includes(origin)
    ? origin
    : bases.find((n) => targets(n).includes(target)) || bases.find((n) => targets(n).length) || bases[0]
  if (!from) return '<p>No territory available.</p>'
  const list = targets(from)
  if (Object.hasOwn(s.map, target) && s.map[target].owner !== s.player && !list.includes(target))
    list.unshift(target)
  const id = list.includes(target)
    ? target
    : list.find((n) => !pact(s, s.player, s.map[n].owner)) || list[0]
  const field = s.map[from]
  const distance = strikeRange(f, field, 'bomb')
  const rival = s.map[id]?.owner
  return `<div class="strike-console">
    ${stores(s)}
    <div class="strike-inputs">
    <label>Launch from<select id="strike-from">${options(bases, from, (n) => (!routes.has(n) ? ' · Isolated' : airfield(s.map[n]) ? ' · Airfield' : ''))}</select></label>
    <label>Target<select id="strike-to">${list.length ? options(list, id, (n) => (!visible(s, n) && !(f.scans[n] > s.turn) ? ' · Scout first' : '')) : '<option>No foreign targets</option>'}</select></label></div>
    <p>${flag(from)} ${name(from)} · ${airfield(field) ? 'Bombing range ' + distance + ' hops' : 'Build an airfield for bombing runs'}</p>
    ${
      id
        ? `<div class="strike-notice">${flag(id)} ${name(id)} · ${rival ? (pact(s, s.player, rival) ? 'Protected by treaty' : 'Hostilities with ' + name(rival) + ' for ' + modern.diplomacy.embargoTurns + ' turns') : 'Independent territory'}</div>
    ${['drone', 'bomb'].map((kind) => mission(s, kind, from, id)).join('')}`
        : '<p>Choose another launch territory.</p>'
    }
    <p>One launch per origin and one hit per target each turn. Strikes leave at least one division and never take territory. Air cover blocks one loss. Bombing helps only your follow-up attack.</p>
  </div>`
}
