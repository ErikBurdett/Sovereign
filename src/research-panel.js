import { veilTier, sensorTier, quota } from './intel.js'
import { owned } from './world.js'
import { districts } from './provinces.js'
import { controlled, orderResearch, orderGain } from './orders.js'
import { modern } from './modern.js'
import { pathTo, projectCost, prerequisites, sciencePrice, foundation } from './technology.js'
import { icon } from './icons.js'
import { orderCommand, number, btn } from './controls.js'
import { quote } from './engine.js'

const glyphs = {
  camouflage: 'Shield',
  silence: 'Radio',
  multispectral: 'Satellite',
  adaptive: 'Eye',
  radar: 'Radar',
  storage: 'BatteryCharging',
  district: 'Sun',
  island: 'Zap',
  smallreactor: 'Orbit',
  stellar: 'Sun',
  fiber: 'Network',
  civic: 'Users',
  telemetry: 'Radar',
  cloud: 'Radio',
  holo: 'Waypoints',
  convoy: 'Ship',
  hydro: 'World',
  shipping: 'Boxes',
  landingcraft: 'Plane',
  dock: 'Factory',
  relay: 'Satellite',
  solar: 'Sun',
  lunar: 'Moon',
  skyhook: 'Orbit',
  mirrors: 'ScanLine',
  vertical: 'Wheat',
  carbon: 'Leaf',
  coral: 'Shield',
  mycelium: 'Network',
  accord: 'World',
  micro: 'Cpu',
  print: 'Factory',
  medbots: 'HeartPulse',
  ghost: 'Radar',
  command: 'Waypoints',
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
export function researchTracker(f, target, rate, s) {
  const next = pathTo(f.tech, target)[0]
  if (!next) return ''
  const gap = sciencePrice(s, s.player, next) - f.science
  const status = gap <= 0 ? 'Ready' : Math.ceil(gap / rate) + 't'
  return btn(
    'panel:Research',
    icon('science', 15) + modern.tech[next][0] + '<b>' + status + '</b>',
    'goal-chip',
    'Next on the path to ' + modern.tech[target][0],
  )
}
function intelligenceReport(s) {
  if (!s.local) return ''
  const f = s.factions[s.player],
    level = veilTier(f),
    counter = sensorTier(f)
  const sizes = owned(s).map((id) => districts[id].filter((i) => !s.local.held[i]).length)
  const total = (tier) => sizes.reduce((sum, n) => sum + quota(n, tier), 0)
  const tiers = ['camouflage', 'silence', 'adaptive']
  return `<aside class="coverage-plan"><h3>${icon('Shield', 18)} Protect your garrisons</h3>
 <p>Coverage against basic satellites across your ${sizes.reduce((n, c) => n + c, 0)} unoccupied provinces</p>
 ${tiers.map((key, i) => `<div class="coverage-line ${level === i + 1 ? 'current' : ''}"><b>${modern.tech[key][0]}</b><span>${total(i + 1)} provinces</span><progress max="4" value="${i + 1}"></progress></div>`).join('')}
 <p>Each country gets its own quota, rounded up. Choose priorities in Provincial command or leave protection to your governors.</p>
 ${s.outcome ? '' : btn('intelAtlas', icon('Satellite', 16) + 'Open Intel map' + icon('ChevronRight', 16), 'order')}</aside>
 <aside class="coverage-plan"><h3>${icon('Radar', 18)} See through camouflage</h3>
 <p>${!f.tech.includes('sensors') ? 'Unlock Orbital imaging first. Until then, foreign troop locations stay hidden.' : 'Your satellites reveal foreign garrisons outside the areas shown below.'}</p>
 <div class="coverage-line"><b>Enemy technology</b><span>Still hidden</span></div>
 ${tiers.map((key, i) => `<div class="coverage-line"><b>${modern.tech[key][0]}</b><span>${!f.tech.includes('sensors') ? '100' : 25 * Math.max(0, i + 1 - counter)}%</span></div>`).join('')}
 <p>Multispectral imaging removes one tier of concealment. Radar imaging removes two. With satellites, spend one order to scout a country and lift its remaining screen for ${f.tech.includes('telemetry') ? 4 : 3} turns.</p></aside>`
}
export function researchPanel(s, target, rate) {
  const { tech: known, science } = s.factions[s.player]
  const path = pathTo(known, target)
  const cost = projectCost(known, target, s)
  const wait = Math.ceil(Math.max(0, cost - science) / rate)
  const title = (k) => modern.tech[k][0]
  const n = controlled(s)
  const node = (key) => {
    const [name, effect] = modern.tech[key]
    const bonus = orderResearch[key]
    const gain = orderGain(key, n)
    const desc = !bonus
      ? effect
      : (gain === 2 ? '+2 orders' : '+1 order') +
        ' per turn' +
        (s.local
          ? gain === 2
            ? ' at ' + bonus + '+ provinces'
            : ', +2 at ' + bonus + ' provinces'
          : '') +
        '. ' +
        effect
    const price = sciencePrice(s, s.player, key)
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
     <small>${prerequisites(key).some((req) => !known.includes(req)) && modern.branches.slice(6).some((b) => b[3][0] === key) ? '<b class="tech-gate">' + missing.join(' + ') + ' → </b>' : ''}${check.ok ? '<b class="research-now">Research now</b> ' : ''}${desc}${unlocks.length ? ' Opens ' + unlocks.join(' and ') + '.' : ''}</small>
    </button>
    ${done ? '<strong>Researched</strong>' : `<button class="plan-tech" data-act="${pin}" aria-pressed="${key === target}" title="${key === target ? 'Clear goal' : 'Trace path to ' + name}">${icon(key === target ? 'Pin' : missing.length ? 'Lock' : 'Waypoints', 12)} ${key === target ? 'Tracked' : missing.length ? 'Trace path' : check.ok ? 'Set goal' : price > science ? 'Need ' + (price - science) + ' more' : 'Trace path'}</button>`}
   </article>`
  }
  const epochs = {
    0: 'Modern systems',
    6: 'National strengths',
    9: 'Near future',
    12: 'Provincial intelligence',
  }
  const foundationNote = (branch) => {
    const detail = foundation(s, s.player, branch)
    return detail ? '<small class="foundation">−20% science · ' + detail + '</small>' : ''
  }
  const branches = modern.branches
    .map(
      (
        [name, glyph, color, keys],
        i,
      ) => `${epochs[i] ? '<div class="epoch" id="era-' + i + '">' + epochs[i] + (i === 6 ? '<small>Factbook advantages reduce science costs where available.</small>' : i === 9 ? '<small>Speculative technologies · complete both paths to reach the final project.</small>' : i === 12 ? '<small>' + (s.local ? 'Concealment scales with territory. Satellite research counters it.' : 'Enable Provinces in the campaign menu for these effects.') + '</small>' : '') + '</div>' : ''}<section class="branch" style="--branch:${color}">
    <div>${icon(glyph, 18)} ${name}<b>${keys.filter((k) => known.includes(k)).length} / ${keys.length}</b></div>
    ${foundationNote(name)}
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
    ? `<b>${title(target)} · ${cost} science · ${wait ? wait + (wait === 1 ? ' turn' : ' turns') + ' at current income' : 'funded'}</b><span>${path.map(title).join(' → ')}</span><button class="jump-next" data-act="focusTech:${path[0]}">Next step ${icon('ArrowRight', 14)}</button><button data-act="pin:" aria-label="Clear goal">${icon('X', 16)}</button>`
    : '<span>Select a bright card to research immediately. Trace a path to plan ahead. Research costs no orders.</span>'
  return `<div class="lab-info"><b>${number('science', science)} +${rate} / turn</b><b>${known.length} / ${Object.keys(modern.tech).length} learned</b></div>
 <div class="lab-plan">${icon('Waypoints', 16)}${info}</div><div class="jump-tech">${jump}</div><div class="branches">${branches}${intelligenceReport(s)}</div>`
}
