import { tradeYield } from './technology.js'
import { ids, modern, name, regions } from './modern.js'
import { capital, owned, pact } from './world.js'
import { ally, embargo, invited, restricted } from './politics.js'
import { supply } from './logistics.js'
import { mission } from './navy.js'
import { facilityName, jobName } from './construction.js'
import { objective } from './objectives.js'

// One taxonomy for the map, count buttons, inspector and order history.
export const categories = {
  war: ['Wars', 'Flag', [12, 4]],
  attack: ['Attacks', 'Military', []],
  sanctions: ['Sanctions', 'Ban', [10, 5, 2, 5]],
  diplomacy: ['Diplomacy', 'Diplomacy', [9, 4]],
  trade: ['Trade', 'credits', [2, 5]],
  moves: ['Divisions', 'Shield', [5, 4]],
  naval: ['Fleets', 'Ship', [12, 4]],
  air: ['Air wings', 'Plane', [4, 5]],
  supply: ['Supply', 'Truck', [2, 4]],
  intel: ['Recon', 'Satellite', [2, 6]],
  works: ['Construction', 'Build'],
  stability: ['Recovery', 'Users'],
  goals: ['Objectives', 'Target'],
  channels: ['Open talks', 'Radio', [1, 6]],
  research: ['Research', 'Research'],
}
export const types = Object.keys(categories)
export const defaults = () => ({
  active: ['war', 'attack', 'sanctions', 'diplomacy', 'trade', 'moves', 'naval', 'air', 'channels'],
  nation: '',
  period: 'live',
})
export function readFilters(raw) {
  const settings = defaults()
  if (Array.isArray(raw?.active)) settings.active = types.filter((k) => raw.active.includes(k))
  if (typeof raw?.nation === 'string' && Object.hasOwn(modern.colors, raw.nation))
    settings.nation = raw.nation
  return settings
}
const orders = {
  attack: ['attack', 'Attack'],
  drone: ['attack', 'Drone strike'],
  bomb: ['attack', 'Bombing run'],
  sanction: ['sanctions', 'Sanctions imposed'],
  lift: ['sanctions', 'Sanctions lifted'],
  trade: ['trade', 'Trade pact'],
  alliance: ['diplomacy', 'Alliance'],
  decline: ['diplomacy', 'Offer declined'],
  join: ['diplomacy', 'Integration'],
  move: ['moves', 'Transfer'],
  recruit: ['moves', 'Recruited'],
  deploy: ['naval', 'Deployment'],
  recall: ['naval', 'Recall'],
  cover: ['air', 'Air cover'],
  airlift: ['air', 'Airlift'],
  standDown: ['air', 'Stand down'],
  scan: ['intel', 'Recon'],
  relief: ['stability', 'Relief'],
  research: ['research', 'Technology'],
  objective: ['goals', 'Objective'],
  build: ['works', 'Construction'],
  upgrade: ['works', 'Upgrade'],
  cancel: ['works', 'Cancelled'],
  prioritize: ['works', 'Prioritized'],
  rush: ['works', 'Rushed'],
  demolish: ['works', 'Demolished'],
}
const bilateral = ['trade', 'alliance']
const fromCapital = [...bilateral, 'sanction', 'lift', 'decline', 'join', 'scan']
const sorties = ['cover', 'airlift', 'deploy']
const recent = ['attack', 'bomb', 'drone', 'join', 'move', 'recruit', 'decline', 'lift']
const ongoing = (n) => n + (n === 1 ? ' turn left' : ' turns left')
function link(type, label, actor, other, from, to, detail, both = false) {
  return {
    type,
    label,
    actor,
    other,
    from,
    to,
    detail,
    both,
    key: [type, actor, from, to, label].join('/'),
  }
}

// Walk only the current branch. The archive itself still includes every rewind.
export function* lineage(rows) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]
    yield [row, i]
    if (Number.isSafeInteger(row.rewindTo) && row.rewindTo >= 0 && row.rewindTo <= i) {
      i = row.rewindTo
      continue
    }
    if (row.kind === 'system' && row.text.startsWith('Checkpoint restored')) break
  }
}
export function* branch(rows, earliest = 0) {
  for (const [row, i] of lineage(rows)) {
    if (row.turn < earliest && (row.action || row.closedTurn)) break
    if (row.action && !row.hidden && !row.failed) yield [row, i]
  }
}
function orderLink(row, index) {
  const { actor, action: a, turn, text } = row
  if (!Object.hasOwn(orders, a.kind) || !Object.hasOwn(modern.colors, actor)) return
  const [type, label] = orders[a.kind]
  const site = a.id || row.source || actor
  const to = sorties.includes(a.kind) ? a.key : site
  const from = fromCapital.includes(a.kind) ? row.source || actor : a.from || site
  if (
    typeof from !== 'string' ||
    typeof to !== 'string' ||
    !Object.hasOwn(regions, from) ||
    !Object.hasOwn(regions, to)
  )
    return
  const other = row.counterpart ?? row.contact?.defender
  return {
    ...link(type, label, actor, other, from, to, text, bilateral.includes(a.kind)),
    turn,
    index,
    key: 'order/' + index,
    strike: row.impact ? a.kind : undefined,
    replay: !!row.contact,
    sent: row.contact?.sent,
    roles: row.contact?.roles,
  }
}

function network(s) {
  const p = s.player,
    home = capital(s),
    list = owned(s),
    links = []
  const add = (...args) => links.push(link(...args))
  const d = modern.diplomacy
  for (const [issuer, { target, until }] of Object.entries(s.sanctions)) {
    add(
      'sanctions',
      'Sanctions',
      issuer,
      target,
      capital(s, issuer),
      capital(s, target),
      `${name(issuer)} −${d.sanctionUpkeep} · ${name(target)} −${d.sanctionPenalty} credits per turn. Talks blocked · ${ongoing(until - s.turn)}.`,
    )
  }
  for (const [pair, until] of Object.entries(s.pacts)) {
    const [a, b] = pair.split('-')
    if (until <= s.turn) continue
    const alliance = ally(s, a) === b
    add(
      alliance ? 'diplomacy' : 'trade',
      alliance ? 'Alliance' : 'Trade pact',
      a,
      b,
      capital(s, a),
      capital(s, b),
      (alliance ? 'Mutual defense, shared intelligence and trade. ' : 'Peace and trade. ') +
        (tradeYield(s.factions[a]) === tradeYield(s.factions[b])
          ? '+' + tradeYield(s.factions[a]) + ' credits each'
          : name(a) +
            ' +' +
            tradeYield(s.factions[a]) +
            ' · ' +
            name(b) +
            ' +' +
            tradeYield(s.factions[b]) +
            ' credits') +
        ' · ' +
        ongoing(until - s.turn) +
        '.',
      true,
    )
  }
  for (const [pair, until] of Object.entries(s.hostilities)) {
    const [a, b] = pair.split('-')
    add(
      'war',
      'At war',
      a,
      b,
      capital(s, a),
      capital(s, b),
      'Talks suspended. Ceasefire on turn ' + until + ' unless either side attacks again.',
      true,
    )
  }
  if (s.proposal) {
    const { from, until } = s.proposal
    add(
      'diplomacy',
      'Alliance offer',
      from,
      p,
      capital(s, from),
      home,
      'Review the proposed defensive alliance · ' + ongoing(until - s.turn) + '.',
    )
  }
  for (const id of ids) {
    const { owner, patrol, wing } = s.map[id]
    if (patrol && (owner === p || s.map[patrol].owner === p)) {
      const kind = mission(s, id, patrol)
      add(
        'naval',
        { blockade: 'Blockade', escort: 'Escort', contested: 'Contested' }[kind],
        owner,
        s.map[patrol].owner,
        id,
        patrol,
        'Fleet assigned to the crossing from ' + name(id) + ' to ' + name(patrol) + '.',
      )
    }
    if (wing && (owner === p || s.map[wing.to].owner === p)) {
      const flight = wing.kind === 'cover' ? 'Air cover' : 'Airlift'
      add(
        'air',
        flight,
        owner,
        s.map[wing.to].owner,
        id,
        wing.to,
        flight + ' assigned from ' + name(id) + '.',
      )
    }
    const scan = s.factions[p].scans[id]
    if (home && scan > s.turn)
      add('intel', 'Recon', p, owner, home, id, 'Scouted · ' + ongoing(scan - s.turn) + '.')
  }
  const routes = supply(s)
  for (const id of list) {
    const t = s.map[id],
      route = routes.get(id)
    if (route?.from)
      add(
        'supply',
        'Supply · ' + route.via,
        p,
        p,
        route.from,
        id,
        'Connected to ' + name(home) + ' via ' + name(route.from) + '.',
      )
    if (!route) add('supply', 'Isolated', p, p, id, id, 'No supply route to the capital.')
    if (t.unrest)
      add(
        'stability',
        'Recovery',
        p,
        p,
        id,
        id,
        100 - t.unrest + '% stable · −' + modern.recovery.upkeep + ' credits per turn.',
      )
    if (t.queue.length || t.buildings.length) {
      const jobs = t.queue.map((j) => jobName(j) + ' (' + j.remaining + 't)')
      const facilities = t.buildings.map((k) => facilityName(k, t.upgrades.includes(k)))
      add(
        'works',
        t.queue.length ? 'Building' : 'Facilities',
        p,
        p,
        id,
        id,
        [...jobs, ...facilities].join(' · '),
      )
    }
  }
  const goal = objective(s)
  if (goal && !goal.earned)
    for (const step of goal.steps)
      add(
        'goals',
        'Objective',
        p,
        s.map[step.id].owner,
        step.id,
        step.id,
        step.details + ' · ' + goal.summary,
      )
  const tech = s.factions[p].tech
  if (home && tech.length)
    add('research', 'Research', p, p, home, home, tech.map((k) => modern.tech[k][0]).join(' · '))
  // A dotted line is a potential negotiation, never an invented deal.
  const neighbors = new Set(list.flatMap((id) => regions[id].near).map((n) => s.map[n].owner))
  for (const q of neighbors)
    if (q && q !== p && !restricted(s, p, q) && !embargo(s, p, q) && !pact(s, p, q) && !invited(s, q))
      add(
        'channels',
        'Open talks',
        p,
        q,
        home,
        capital(s, q),
        'Available diplomatic channel. No treaty signed.',
        true,
      )
  return links
}
export function activityView(s, rows, settings) {
  const { active, nation, period } = settings
  const live = period === 'live' || period === 'now',
    links = []
  const earliest = live ? s.turn - (period === 'now' ? 0 : 5) : period === 'all' ? 0 : Number(period)
  for (const [row, index] of branch(rows, earliest)) {
    const age = s.turn - row.turn
    if (live) {
      const horizon = period === 'now' ? 0 : orders[row.action.kind]?.[0] === 'attack' ? 5 : 1
      if (!recent.includes(row.action.kind) || age > horizon || age < 0) continue
    } else if (period !== 'all' && row.turn !== Number(period)) continue
    const item = orderLink(row, index)
    if (!item) continue
    if (row.action.kind === 'attack' && row.action.support?.length) {
      for (const { from, units } of [row.action, ...row.action.support])
        if (regions[from])
          links.push({
            ...item,
            age,
            from,
            key: item.key + '/' + from,
            sent: row.contact?.columns?.find((c) => c.from === from)?.sent,
            label: 'Joint attack · ' + units + ' DIV',
          })
    } else links.push({ ...item, age })
  }
  if (live) links.push(...network(s))
  const counts = Object.fromEntries(types.map((k) => [k, 0]))
  const items = links.filter((item) => {
    if (!item.from || !item.to || (nation && nation !== item.actor && nation !== item.other))
      return false
    counts[item.type]++
    return active.includes(item.type)
  })
  return { items, counts }
}
export const direction = (item) => (item.both ? ' ↔ ' : ' → ')
export function routeLabel(item) {
  const { from, to } = item
  return name(from) + (from === to ? '' : direction(item) + name(to))
}
