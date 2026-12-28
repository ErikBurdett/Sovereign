import {
  goods,
  access,
  domestic,
  chains,
  deposits,
  deposit,
  partnerSite,
  produces,
} from './resources.js'
import { districts, localWorks, provinces, siteYield, grantTurn, eligibleGrant } from './provinces.js'
import { owned, capital } from './world.js'
import { name } from './modern.js'
import { icon } from './icons.js'
import { btn } from './controls.js'

// Suggest a missing input, preferring a completed pair and linked producers.
// Planning never changes construction or spends an order.
export function grantSuggestion(s) {
  const l = s.local
  if (!l || s.outcome || (!s.extended && grantTurn(s) + 3 > s.turnLimit)) return
  if (l.grant != null) return l.grant
  const { home, imports } = access(s)
  const available = new Set([...home, ...imports.keys()])
  const vacant = []
  for (const id of owned(s))
    for (const i of districts[id]) {
      if (eligibleGrant(s, i)) vacant.push(i)
      else if (l.jobs[i]?.key === deposit(i).site) available.add(deposits[i])
    }
  const missing = new Set(
    chains.flatMap((c) =>
      c.pair.filter((k) => !available.has(k) && c.pair.some((j) => available.has(j))),
    ),
  )
  let best,
    score = -1
  for (const i of vacant) {
    const k = deposits[i],
      g = deposit(i)
    const priority = (missing.has(k) ? 100 : available.has(k) ? 0 : 20) + siteYield(s, i, g.site)
    if (priority > score) {
      score = priority
      best = i
    }
  }
  return best
}
export function grantCard(s) {
  const i = grantSuggestion(s)
  if (i == null) return ''
  const g = deposit(i),
    label = s.local.grant === i ? 'Reserved' : 'Suggested',
    key = g.site
  return btn(
    'grantSite:' + provinces[i].country + ':' + i,
    `<span>Governor grant · Turn ${grantTurn(s)}<em>${label}</em></span><b>${icon(g.icon, 16)}${provinces[i].name} · ${localWorks[key][0]}${icon('ChevronRight', 16)}</b><small>+${siteYield(s, i, key)} ${localWorks[key][1]} per turn · No cost</small>`,
    'grant-card',
  )
}
export function resourceLedger(s) {
  const { home, imports, active } = access(s)
  const land = owned(s)
  const locations = {}
  const exporters = {}
  for (const p of Object.keys(s.factions)) {
    if (p !== s.player) for (const k of domestic(s, p)) exporters[k] ??= p
  }
  for (const id of land)
    for (const i of districts[id]) {
      if (s.local.held[i]) continue
      const k = deposits[i]
      if (locations[k] == null || produces(s, i)) locations[k] = i
    }
  const badge = (k) => {
    const g = goods[k]
    const i = locations[k]
    const contact = imports.get(k) ?? exporters[k]
    const source = home.has(k)
      ? 'Domestic'
      : imports.has(k)
        ? 'From ' + name(contact)
        : i != null
          ? 'Develop'
          : contact
            ? 'Trade · ' + name(contact)
            : 'Explore'
    const jump =
      i != null && !imports.has(k)
        ? 'resources:' + provinces[i].country + ':' + k
        : contact
          ? 'talk:' + contact
          : 'resources:' + provinces[deposits.indexOf(k)].country + ':' + k
    return btn(
      jump,
      `<i style="color:${g.color}">${icon(g.icon, 15)}</i><span>${g.name}<small>${source}</small></span>`,
      'good' + (home.has(k) || imports.has(k) ? ' supplied' : ''),
    )
  }
  return `<section class="trade-chains"><h3>Strategic resources <small>${active.size} / 4</small></h3>
 <p>Match a provincial site to its resource or trade with a producer. Each pair unlocks one bonus.</p>
 ${chains.map((c) => `<div class="chain ${active.has(c.key) ? 'active' : ''}"><b>${c.name} ${active.has(c.key) ? icon('Check', 16) : ''}</b><div>${c.pair.map(badge).join('')}</div><small>${c.effect}</small></div>`).join('')}
 ${btn('resources:' + capital(s), icon('World', 16) + 'Explore resource map', 'order')}</section>`
}
export function resourceCard(s, i, known) {
  const k = deposits[i],
    g = deposit(i),
    site = localWorks[g.site]
  const matched = known && produces(s, i)
  const neighbor = known && !s.local.held[i] ? partnerSite(s, i) : null
  const chain = chains.find((c) => c.pair.includes(k))
  const next = chain.pair.find((other) => other !== k)
  const held = s.local.held[i]
  const detail = held
    ? 'Production suspended'
    : !known
      ? 'Requires ' + site[0]
      : site[0] + ' · +' + siteYield(s, i, g.site) + ' ' + site[1] + '/turn'
  return `<div class="resource-info" style="--good:${g.color}"><div>${icon(g.icon, 19)}<b>${g.name}</b><small>${held ? 'Occupied' : matched ? 'Producing' : 'Potential'}</small></div>
 <p>${detail}${neighbor != null ? ' · Includes +1 from ' + provinces[neighbor].name : ''}</p>
 <small>+ ${goods[next].name} → ${chain.name}</small></div>`
}
