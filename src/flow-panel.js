import { modern, name } from './modern.js'
import { capital } from './world.js'
import { btn, flag } from './controls.js'
import { icon } from './icons.js'
import { categories, types, routeLabel, direction } from './flows.js'
import { escapeText } from './log-panel.js'

const option = (key, label, current) =>
  `<option value="${key}" ${key === current ? 'selected' : ''}>${label}</option>`
function periodLabel(value) {
  return { live: 'Live + 5 turns', now: 'Live only', all: 'All orders' }[value] || 'Turn ' + value
}
export function filterBar({ items }, filters) {
  const count = (k) => items.filter((item) => item.type === k).length
  const wars = count('war'),
    attacks = count('attack')
  const label =
    [filters.nation, filters.period === 'live' ? null : periodLabel(filters.period)]
      .filter(Boolean)
      .join(' · ') || 'Filters'
  return btn(
    'panel:Layers',
    icon('SlidersHorizontal', 16) +
      label +
      `<span class="war-count">${icon('Flag', 14)}${wars}</span><span>${icon('Military', 15)}${attacks}</span>`,
    'flow-summary glass ' + (wars ? 'fighting' : ''),
    'Map filters (F) · ' + wars + ' wars · ' + attacks + ' attacks',
  )
}
function row(item, i) {
  const { actor, other, from, to, label, type, both, turn } = item
  const a = modern.powers[actor],
    b = modern.powers[other] || a
  const ends =
    flag(from) +
    '<span>' +
    name(from) +
    '</span>' +
    (from !== to ? '<i>' + direction(item) + '</i>' + flag(to) + '<span>' + name(to) + '</span>' : '')
  const when = turn ? 'T' + turn : 'LIVE'
  return btn(
    'focus:' + i,
    `<i style="--a:${a};--b:${both ? b : a}">${icon(categories[type][1], 16)}</i>
    <span><small>${label} · <b style="color:${a}">${actor}</b>${other && actor !== other ? direction(item) + '<b style="color:' + b + '">' + other + '</b>' : ''}</small>
    <span class="flow-ends">${ends}</span></span><em>${when}</em>`,
    'flow-row',
    label + ' · ' + routeLabel(item) + ' · ' + when,
  )
}
function inspector(s, item, index) {
  const { label, actor, other, to, from, type, turn, detail } = item
  const contact = actor === s.player ? other : actor
  const canTalk = contact && contact !== s.player && capital(s, contact)
  let actions = btn('go:' + to, icon('MapPin', 14) + 'Territory')
  if (item.replay) actions += btn('review:' + item.index, icon('Radar', 15) + 'Replay')
  else if (type === 'works' && s.map[to].owner === s.player) actions += btn('build:' + to, 'Build')
  else if (type === 'stability' && s.map[to].owner === s.player)
    actions += btn('stability:' + to, 'Recovery')
  else if (type === 'naval' && s.map[from].owner === s.player)
    actions += btn('navy:' + from + ':' + to, 'Fleet')
  else if (type === 'air' && s.map[from].owner === s.player) actions += btn('air:' + from, 'Air')
  if (canTalk) actions += btn('talk:' + contact, 'Talk · ' + contact)
  const when = turn ? 'Turn ' + turn + (item.age ? ' · ' + item.age + 't ago' : ' · This turn') : 'Live'
  return `<section class="flow-inspect" style="--a:${modern.powers[actor]}">
 <div><b>${icon(categories[type][1], 16)}${label}</b><small>${when}</small>${btn('unfocus', icon('X', 15), '', 'Clear focus')}</div>
 <strong>${routeLabel(item)}</strong>
 <p>${escapeText(detail)}</p><div>${btn('focus:' + index, icon('Crosshair', 15), '', 'Recenter activity')}${actions}</div></section>`
}
export function flowPanel(s, { counts, items }, filters, focused, limit, base) {
  const { active, nation, period } = filters
  const powers = Object.keys(modern.powers)
    .filter((p) => p !== s.player)
    .sort((a, b) => name(a).localeCompare(name(b)))
  const index = items.findIndex((i) => i.key === focused)
  const turns = Array.from({ length: Math.min(s.turn, 1000) }, (_, i) => String(s.turn - i))
  const periods = ['live', 'now', 'all', ...turns]
  const history =
    s.turn > 1 && active.includes('attack')
      ? `<div class="flow-timeline" aria-label="Attack history">${['live', ...turns.slice(0, 6).reverse()].map((t) => btn('period:' + t, t === 'live' ? 'Live' : 'T' + t, period === t ? 'chosen' : '', t === 'live' ? 'Active links and recent attacks' : 'Show orders on turn ' + t)).join('')}</div>`
      : ''
  return `<div class="flow-select">
 <label style="--tone:${modern.powers[nation] ?? '#9fbcd1'}"><select aria-label="Filter power" id="flow-power">
 ${option('', 'All powers', nation)}${option(s.player, name(s.player) + ' · You', nation)}${powers.map((p) => option(p, name(p), nation)).join('')}</select></label>
 <label><select aria-label="Activity period" id="flow-period">${periods.map((p) => option(p, periodLabel(p), period)).join('')}</select></label>
 </div>
 ${index >= 0 ? inspector(s, items[index], index) : ''}
 <div class="flow-presets">${btn('preset:all', 'All') + btn('preset:none', 'Clear') + btn('preset:war', icon('Military', 14) + 'Wars & attacks') + btn('preset:reset', 'Reset')}</div>
 ${history}
 <div class="flow-grid">${types
   .map((k) => {
     const [label, key] = categories[k]
     return `<button data-act="filter:${k}" aria-pressed="${active.includes(k)}">${icon(key, 16)}${label}<b>${counts[k]}</b></button>`
   })
   .join('')}</div>
 <div class="flow-key">${period === 'live' ? 'Active links and attacks from this turn and the previous five.' : period === 'now' ? 'Active links and this turn’s actions.' : 'Recorded orders on today’s borders. '} Arrows use the sender’s color. Two colors link both sides. Dotted radio links show available talks.</div>
 <div class="flow-heading"><b>Activity · ${items.length}</b>${btn('mapLog', icon('Terminal', 14) + 'Log')}${btn('jump:base', icon('Layers', 14) + 'Base map')}</div>
 <div class="flow-results">${items.slice(0, limit).map(row).join('') || '<p>No matches. Select a category or change the power or period.</p>'}
 ${items.length > limit ? btn('flowMore', 'Show more · ' + (items.length - limit), 'works-link') : ''}</div>
 <div id="flow-base"><div class="flow-heading"><b>Base map</b>${btn('jump:top', 'Back to filters')}</div>${base}</div>`
}
