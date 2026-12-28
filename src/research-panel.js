import { modern } from './modern.js'
import { pathTo, projectCost, prerequisites } from './technology.js'
import { icon } from './icons.js'
import { orderCommand, number, btn } from './controls.js'
import { quote } from './engine.js'

const glyphs = {
  magazines: 'Boxes',
  range: 'Plane',
  fabrication: 'Factory',
  payload: 'Target',
  swarm: 'ScanLine',
  bunkers: 'Shield',
  jamming: 'RadioTower',
  shelters: 'Warehouse',
  blackout: 'Lock',
  aegis: 'ShieldPlus',
  robotics: 'Cpu',
  logistics: 'Truck',
  medicine: 'HeartPulse',
  autonomy: 'Boxes',
  resupply: 'Package',
  sensors: 'Satellite',
  precision: 'Crosshair',
  drones: 'ScanLine',
  shields: 'ShieldPlus',
  fusion: 'RadioTower',
  grid: 'Zap',
  networks: 'Network',
  finance: 'Landmark',
  exchange: 'Handshake',
  materials: 'Factory',
  training: 'Medal',
  combined: 'Military',
  landing: 'Ship',
  siege: 'Target',
  mobility: 'Waypoints',
}
export function researchTracker(f, target, rate) {
  const next = pathTo(f.tech, target)[0]
  if (!next) return ''
  const gap = modern.tech[next][2] - f.science
  const status = gap <= 0 ? 'Ready' : Math.ceil(gap / rate) + 't'
  return btn(
    'panel:Research',
    icon('science', 15) + modern.tech[next][0] + '<b>' + status + '</b>',
    'goal-chip',
    'Next on the path to ' + modern.tech[target][0],
  )
}
export function researchPanel(s, target, rate) {
  const { tech: known, science } = s.factions[s.player]
  const path = pathTo(known, target)
  const cost = projectCost(known, target)
  const wait = Math.ceil(Math.max(0, cost - science) / rate)
  const title = (k) => modern.tech[k][0]
  const node = (key) => {
    const [name, desc, price] = modern.tech[key]
    const done = known.includes(key)
    const order = { kind: 'research', key }
    const check = quote(s, order)
    const missing = prerequisites(key)
      .filter((k) => !known.includes(k))
      .map(title)
    const unlocks = Object.values(modern.buildings)
      .filter((b) => b.upgrade.requires === key)
      .map((b) => b.name + ' II')
    const hint = missing.length
      ? 'Requires ' + missing.join(' and ')
      : done
        ? 'Researched'
        : check.ok
          ? 'Research now · ' + price + ' science'
          : price > science
            ? 'Need ' + (price - science) + ' more science'
            : check.reason
    const pin = 'pin:' + key
    return `<article data-tech="${key}" class="tech ${done ? 'learned' : check.ok ? 'ready' : ''} ${path.includes(key) ? 'planned' : ''}">
    <button class="discovery" data-act="${check.ok ? orderCommand(order) : pin}" title="${hint}" ${done ? 'disabled' : ''}>
     <span>${icon(glyphs[key], 17)}<b>${name}</b>${done ? icon('Check', 17) : number('science', price)}</span>
     <small>${check.ok ? '<b class="research-now">Research now</b> ' : ''}${desc}${unlocks.length ? ' Opens ' + unlocks.join(' and ') + '.' : ''}</small>
    </button>
    ${done ? '<strong>Researched</strong>' : `<button class="plan-tech" data-act="${pin}" aria-pressed="${key === target}" title="${key === target ? 'Clear goal' : 'Trace path to ' + name}">${icon(key === target ? 'Pin' : missing.length ? 'Lock' : 'Waypoints', 12)} ${key === target ? 'Tracked' : missing.length ? 'Trace path' : check.ok ? 'Set goal' : price > science ? 'Need ' + (price - science) + ' more' : 'Trace path'}</button>`}
   </article>`
  }
  const branches = modern.branches
    .map(
      ([name, glyph, color, keys]) => `<section class="branch" style="--branch:${color}">
    <div>${icon(glyph, 18)} ${name}<b>${keys.filter((k) => known.includes(k)).length} / ${keys.length}</b></div>
    <div class="nodes">${keys.map(node).join('')}</div>
 </section>`,
    )
    .join('')
  const jump = modern.branches
    .map(
      ([name, glyph, color], i) =>
        `<button data-act="branch:${i}" style="color:${color}">${icon(glyph, 15)}${name}</button>`,
    )
    .join('')
  const info = path.length
    ? `<b>${title(target)} · ${cost} science · ${wait ? wait + (wait === 1 ? ' turn' : ' turns') + ' at current income' : 'funded'}</b><span>${path.map(title).join(' → ')}</span><button data-act="pin:" aria-label="Clear goal">${icon('X', 16)}</button>`
    : '<span>Select a bright card to research immediately. Trace a path to plan ahead. Research costs no orders.</span>'
  return `<div class="lab-info"><b>${number('science', science)} +${rate} / turn</b><b>${known.length} / ${Object.keys(modern.tech).length} learned</b></div>
 <div class="lab-plan">${icon('Waypoints', 16)}${info}</div><div class="jump-tech">${jump}</div><div class="branches">${branches}</div>`
}
