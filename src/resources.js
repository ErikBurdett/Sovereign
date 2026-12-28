import foundations from '../assets/foundations.json' with { type: 'json' }
import atlas from '../assets/provinces.json' with { type: 'json' }
import { owned, pact } from './world.js'

// A fictional scenario layer. The atlas supplies location and adjacency only.
// Slots within each pair are complementary. Imports grant access, never local yields.
export const goods = {
  grain: { name: 'Grain', site: 'market', bonus: 2, color: '#f6cf70', icon: 'Wheat', tech: 'vertical' },
  timber: { name: 'Timber', site: 'mill', bonus: 1, color: '#62d6a6', icon: 'Trees', tech: 'lunar' },
  iron: { name: 'Iron', site: 'mill', bonus: 2, color: '#ff9576', icon: 'Anvil', tech: 'lunar' },
  oil: { name: 'Oil', site: 'market', bonus: 2, color: '#a99cfe', icon: 'Droplet', tech: 'carbon' },
  silicon: { name: 'Silicon', site: 'school', bonus: 1, color: '#68ceff', icon: 'Cpu', tech: 'micro' },
  lithium: {
    name: 'Lithium',
    site: 'school',
    bonus: 2,
    color: '#60f1de',
    icon: 'BatteryCharging',
    tech: 'micro',
  },
  luxury: {
    name: 'Luxury goods',
    site: 'council',
    bonus: 1,
    color: '#f399c9',
    icon: 'Gem',
    tech: 'accord',
  },
  spices: { name: 'Spices', site: 'council', bonus: 2, color: '#ffb05a', icon: 'Leaf', tech: 'accord' },
}
export const chains = [
  {
    key: 'provisions',
    name: 'Field supplies',
    pair: ['grain', 'timber'],
    effect: 'Recruitment costs 4 fewer credits',
  },
  {
    key: 'motor',
    name: 'Motor pool',
    pair: ['iron', 'oil'],
    effect: '+15% attack with supplied land armor',
  },
  { key: 'cells', name: 'Battery labs', pair: ['silicon', 'lithium'], effect: '+5 science per turn' },
  {
    key: 'culture',
    name: 'Cultural exchange',
    pair: ['luxury', 'spices'],
    effect: '+4 influence per turn',
  },
]
const featured = {
  grain: [
    'Iowa',
    'Kansas',
    'Nebraska',
    'Saskatchewan',
    'Buenos Aires',
    'Punjab',
    'Henan',
    'Beauce',
    'Somme',
  ],
  timber: ['British Columbia', 'Oregon', 'Amazonas', 'Hokkaido', 'Lapland', 'Landes'],
  iron: ['Western Australia', 'Minas Gerais', 'Minnesota', 'Nord', 'Lorraine', 'Liaoning', 'Odisha'],
  oil: ['Texas', 'Alberta', 'Alaska', 'Khuzestan', 'Oklahoma', 'Basra', 'Zulia', 'Rivers', 'Kuwait'],
  silicon: [
    'California',
    'Taiwan',
    'Tokyo',
    'Seoul',
    'Hsinchu',
    'Bavaria',
    'Zürich',
    'Gyeonggi',
    'Massachusetts',
  ],
  lithium: ['Nevada', 'Antofagasta', 'Jujuy', 'Potosí', 'Qinghai', 'Sichuan', 'Salta', 'Atacama'],
  luxury: ['Paris', 'New York', 'Lombardy', 'Tuscany', 'Kyoto', 'Greater London', 'Dubai', 'Geneva'],
  spices: ['Kerala', 'Maluku', 'Gujarat', 'Zanzibar', 'Aceh', 'North Maluku', 'Goa'],
}
const named = new Map(Object.entries(featured).flatMap(([k, places]) => places.map((n) => [n, k])))
const basins = new Set(
  'USA CAN MEX VEN BRA GBR NOR RUS KAZ AZE NGA AGO LBY DZA IRQ IRN ARE KWT SAU QAT IDN CHN EGY'.split(
    ' ',
  ),
)
const brines = new Set('USA CAN MEX CHL ARG BOL AUS CHN ZWE PRT ESP DEU SRB BRA NAM FIN'.split(' '))
function assign(d) {
  const [x, y] = d.at
  const special = named.get(d.name)
  if (special) return special
  if (d.seat) return Math.abs(y) < 23 ? 'spices' : 'luxury'
  const pool = ['iron', 'silicon', 'grain', 'luxury', Math.abs(y) > 48 ? 'timber' : 'grain']
  if (Math.abs(y) < 30) pool.push('spices', 'spices')
  if (Math.abs(y) > 37 || Math.abs(y) < 14) pool.push('timber', 'timber')
  if (basins.has(d.country)) pool.push('oil', 'oil')
  if (brines.has(d.country)) pool.push('lithium')
  pool.push(...(foundations[d.country]?.goods || []))
  // Stable under atlas reordering and world seed changes.
  let hash = Math.round(x * 1000) + Math.round(y * 1000) * 31
  for (const c of d.country + d.name) hash = Math.imul(hash, 31) + c.charCodeAt(0)
  return pool[(hash >>> 0) % pool.length]
}
export const deposits = atlas.map(assign)
const groups = {}
for (const [i, d] of atlas.entries()) (groups[d.country] ??= []).push(i)
for (const group of Object.values(groups)) {
  if (group.every((i) => deposits[i] === deposits[group[0]])) {
    const other = group.find((i) => !atlas[i].seat)
    if (other != null) deposits[other] = deposits[group[0]] === 'grain' ? 'timber' : 'grain'
  }
}
export const deposit = (i) => goods[deposits[i]]
export const siteAt = (s, i, forecast = false) =>
  forecast && s.local.jobs[i]?.remaining === 1 ? s.local.jobs[i].key : s.local.sites[i]
export const produces = (s, i, forecast = false) =>
  !s.local.held[i] && siteAt(s, i, forecast) === deposit(i).site
export function partnerSite(s, i, forecast = false) {
  return atlas[i].near.find(
    (j) =>
      atlas[i].country === atlas[j].country && deposits[i] !== deposits[j] && produces(s, j, forecast),
  )
}
export function extraYield(s, i, tech, forecast = false) {
  const g = deposit(i)
  return g.bonus + Number(tech.includes(g.tech)) + Number(partnerSite(s, i, forecast) != null)
}
// Cache only within an individual AI decision. Crossing borders, treaty changes,
// upgrades and liberation immediately affect the next order.
export function domestic(s, p, cache, forecast = false) {
  const key = 'goods:' + p + ':' + forecast
  if (cache?.has(key)) return cache.get(key)
  const out = new Set()
  if (s.local)
    for (const id of owned(s, p))
      for (const i of groups[id]) if (produces(s, i, forecast)) out.add(deposits[i])
  cache?.set(key, out)
  return out
}
export function access(s, p = s.player, cache, forecast = false) {
  const key = 'access:' + p + ':' + forecast
  if (cache?.has(key)) return cache.get(key)
  const home = domestic(s, p, cache, forecast)
  const imports = new Map()
  if (s.local)
    for (const q of Object.keys(s.factions)) {
      if (q === p || !pact(s, p, q)) continue
      for (const k of domestic(s, q, cache, forecast))
        if (!home.has(k) && !imports.has(k)) imports.set(k, q)
    }
  const active = new Set(
    chains.filter((c) => c.pair.every((k) => home.has(k) || imports.has(k))).map((c) => c.key),
  )
  const result = { home, imports, active }
  cache?.set(key, result)
  return result
}
