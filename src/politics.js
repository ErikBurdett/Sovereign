import { record } from './activity.js'
import { modern, regions, name } from './modern.js'
import { owned, capital, pact } from './world.js'
import { supply } from './logistics.js'
import { advanceProject, jobName } from './construction.js'

const { diplomacy: d, recovery: r } = modern
export const politicalOrders = new Set(['trade', 'alliance', 'decline', 'relief', 'sanction', 'lift'])
const pair = (p, q) => [p, q].sort().join('-')
export const embargo = (s, p, q) => Math.max(0, (s.hostilities[pair(p, q)] ?? 0) - s.turn)
export function sanctionTurns(s, p, q) {
  const order = s.sanctions[p]
  return order?.target === q ? Math.max(0, order.until - s.turn) : 0
}
export const restricted = (s, p, q) => sanctionTurns(s, p, q) || sanctionTurns(s, q, p)
export function sanctionCost(s, p) {
  let cost = s.sanctions[p] ? d.sanctionUpkeep : 0
  for (const { target } of Object.values(s.sanctions)) if (target === p) cost += d.sanctionPenalty
  return cost
}
export const ally = (s, p = s.player) => (s.allies[p] && pact(s, p, s.allies[p]) ? s.allies[p] : null)
export const invited = (s, q) => s.proposal?.from === q && s.proposal.until > s.turn
export function mutualDefense(s, id) {
  const p = s.map[id].owner
  const partner = p && ally(s, p)
  return partner && regions[id].near.some((k) => s.map[k].owner === partner) ? d.defense : 0
}

// One snapshot of borders for each decision, including marked sea crossings.
function neighbors(s, p) {
  const near = new Set()
  for (const id of owned(s, p))
    for (const n of regions[id].near) {
      const q = s.map[n].owner
      if (q && q !== p) near.add(q)
    }
  return near
}
export function commonThreat(s, p, q) {
  const a = neighbors(s, p),
    b = neighbors(s, q)
  const threshold = Math.max(owned(s, p).length, owned(s, q).length) + d.pressureGap
  return [...a]
    .filter((n) => b.has(n) && n !== ally(s, p) && n !== ally(s, q) && owned(s, n).length >= threshold)
    .sort((x, y) => owned(s, y).length - owned(s, x).length)[0]
}

// Quotes, settlement, and the negotiation panel all read the same public terms.
export function terms(s, p, q) {
  const offered = p === s.player && invited(s, q)
  const trade = pact(s, p, q) > 0
  const border = neighbors(s, p).has(q)
  const gap = owned(s, p).length - owned(s, q).length
  const influence = offered ? d.invitationPrice : trade ? d.upgradePrice : d.alliancePrice
  const pressure = gap >= d.pressureGap
  const distant = !border && !trade && !offered
  const payment = pressure
    ? Math.min(d.maxPayment, d.payment + 12 * (gap - d.pressureGap))
    : distant
      ? d.payment
      : 0
  return { offered, trade, border, influence, payment, pressure, distant }
}
export function pricePolitics(s, a, p, cost) {
  const { kind, id, key } = a,
    t = s.map[id],
    q = t.owner
  if (kind === 'relief') {
    if (q !== p || !t.unrest) return 'Requires a recovering territory you control'
    Object.assign(cost, r.cost)
    return
  }
  if (!q || p === q) return 'Choose a foreign power'
  if (kind === 'decline') {
    cost.orders = 0
    return p === s.player && invited(s, q) ? undefined : 'No offer from this power'
  }
  if (kind === 'lift') {
    cost.orders = 0
    return sanctionTurns(s, p, q) ? undefined : 'No sanctions to lift'
  }
  if (kind === 'sanction') {
    if (pact(s, p, q)) return 'Protected by treaty'
    if (s.sanctions[p]) return 'Lift sanctions on ' + name(s.sanctions[p].target) + ' first'
    cost.influence = d.sanctionPrice
    return
  }
  if (restricted(s, p, q)) return 'Sanctions block negotiations'
  const wait = embargo(s, p, q)
  if (wait) return 'Talks suspended for ' + wait + (wait === 1 ? ' turn' : ' turns')
  if (kind === 'trade') {
    if (pact(s, p, q)) return 'Pact unavailable'
    cost.influence = d.tradePrice
    return
  }
  if (ally(s, p)) return 'Already allied with ' + name(ally(s, p))
  if (ally(s, q)) return name(q) + ' is allied with ' + name(ally(s, q))
  if (p !== s.player && q === s.player) return 'Player approval required'
  const deal = terms(s, p, q)
  cost.influence = deal.influence
  if (deal.payment) {
    if (key === 'industry') cost.industry = deal.payment / 3
    else if (key === 'credits') cost.credits = deal.payment
    else return 'Choose a contribution'
  } else if (key === 'aid') {
    if (!deal.offered) return 'Aid requires an invitation'
    if (s.factions[q].credits < d.aid) return name(q) + ' cannot fund aid'
    cost.influence += d.aidPrice
  } else if (key !== undefined) return 'Terms have changed'
}
export function sign(s, a, p, cost) {
  const { kind, id, key } = a,
    t = s.map[id],
    q = t.owner
  if (kind === 'relief') {
    t.unrest = Math.max(0, t.unrest - r.relief)
    const job = t.queue[0]
    const finished = advanceProject(t)
    const work = job ? ' ' + jobName(job) + (finished ? ' completed.' : ' advanced by one turn.') : ''
    return name(id) + ' received relief. Stability is now ' + (100 - t.unrest) + '%.' + work
  }
  if (kind === 'decline') {
    s.proposal = null
    return 'Declined the alliance with ' + name(q) + '.'
  }
  if (kind === 'sanction') {
    s.sanctions[p] = { target: q, until: s.turn + d.sanctionTurns }
    if (s.proposal && pair(p, q) === pair(s.player, s.proposal.from)) s.proposal = null
    return name(p) + ' imposed sanctions on ' + name(q) + ' for ' + d.sanctionTurns + ' turns.'
  }
  if (kind === 'lift') {
    delete s.sanctions[p]
    return name(p) + ' lifted sanctions on ' + name(q) + '.'
  }
  const alliance = kind === 'alliance'
  const duration = alliance ? d.allianceTurns : d.tradeTurns
  s.pacts[pair(p, q)] = s.turn + duration
  let transfer = ''
  if (alliance) {
    s.allies[p] = q
    s.allies[q] = p
    if ([p, q].includes(s.player) || [p, q].includes(s.proposal?.from)) s.proposal = null
    if (key === 'aid') {
      s.factions[q].credits -= d.aid
      s.factions[p].credits += d.aid
      transfer = ' ' + name(q) + ' sent ' + d.aid + ' credits.'
    } else if (cost.credits || cost.industry) {
      s.factions[q][key] += cost[key]
      transfer = ' ' + name(p) + ' sent ' + cost[key] + ' ' + key + '.'
    }
  }
  return (
    name(p) +
    ' and ' +
    name(q) +
    ' signed ' +
    (alliance ? 'an ' : 'a ') +
    duration +
    '-turn ' +
    (alliance ? 'defensive alliance' : 'trade pact') +
    '.' +
    transfer
  )
}
export function hostilities(s, p, q) {
  if (!q) return
  if (!embargo(s, p, q))
    record(s, 'report', name(p) + ' and ' + name(q) + ' are at war.', { actor: p, id: capital(s, q) })
  s.hostilities[pair(p, q)] = s.turn + d.embargoTurns
  if (s.proposal && pair(p, q) === pair(s.player, s.proposal.from)) s.proposal = null
}
export function withdraw(s, p) {
  for (const [issuer, order] of Object.entries(s.sanctions))
    if (issuer === p || order.target === p) delete s.sanctions[issuer]
  const q = s.allies[p]
  if (q) delete s.allies[q]
  delete s.allies[p]
  for (const table of [s.pacts, s.hostilities])
    for (const k of Object.keys(table)) if (k.split('-').includes(p)) delete table[k]
  if (s.proposal?.from === p || s.player === p) s.proposal = null
}

// Rivals pool defenses against a larger power on both their frontiers.
export function coalition(s, p) {
  if (s.turn < 4 || s.turn % 3 !== 1 || ally(s, p) || invited(s, p)) return
  for (const q of neighbors(s, p)) {
    if (q === s.player || restricted(s, p, q) || ally(s, q) || invited(s, q) || embargo(s, p, q))
      continue
    const threat = commonThreat(s, p, q)
    if (!threat) continue
    const a = { kind: 'alliance', id: capital(s, q) }
    if (terms(s, p, q).payment) a.key = 'credits'
    return { a, threat }
  }
}
export function nextDiplomacy(s, log) {
  for (const [issuer, { target, until }] of Object.entries(s.sanctions)) {
    if (until > s.turn) continue
    delete s.sanctions[issuer]
    log(s, name(issuer) + ' ended sanctions on ' + name(target) + '.', capital(s, target), issuer)
  }
  for (const p of Object.keys(s.allies)) if (!ally(s, p)) delete s.allies[p]
  for (const k of Object.keys(s.hostilities))
    if (s.hostilities[k] <= s.turn) {
      delete s.hostilities[k]
      const [a, b] = k.split('-')
      record(s, 'report', 'Ceasefire between ' + name(a) + ' and ' + name(b) + '.', {
        actor: a,
        id: capital(s, b),
      })
    }
  for (const [k, until] of Object.entries(s.pacts)) {
    if (until !== s.turn) continue
    if (!k.split('-').includes(s.player)) {
      record(s, 'report', 'Treaty between ' + k.split('-').map(name).join(' and ') + ' expired.')
      continue
    }
    const q = k.split('-').find((p) => p !== s.player)
    log(s, 'Treaty with ' + name(q) + ' expired. Attacks are possible again.', capital(s, q), q)
  }
  if (s.proposal?.until <= s.turn) {
    record(s, 'report', name(s.proposal.from) + ' alliance offer expired.', { actor: s.proposal.from })
    s.proposal = null
  }
  if (s.proposal || ally(s) || s.turn % d.offerInterval !== 2) return
  const p = s.player
  const near = neighbors(s, p)
  const possible = Object.keys(s.factions).filter(
    (q) =>
      q !== p &&
      !ally(s, q) &&
      !embargo(s, p, q) &&
      !restricted(s, p, q) &&
      capital(s, q) &&
      (near.has(q) || pact(s, p, q)),
  )
  const score = (q) => Number(!!commonThreat(s, p, q)) * 100 + pact(s, p, q) * 5 + owned(s, q).length
  const from = possible.sort((a, b) => score(b) - score(a))[0]
  if (!from) return
  s.proposal = { from, until: s.turn + d.offerTurns }
  log(
    s,
    name(from) + ' proposes a defensive alliance. Open Diplomacy to review the terms.',
    capital(s, from),
    from,
  )
}
export function recovery(t, supplied, roles) {
  const supply = supplied ? r.supply : 0,
    security = t.units >= r.garrison ? r.security : 0
  const culture = t.buildings.includes('forum') ? r.culture : 0
  const engineers = t.roster.some((key) => roles?.[key] === 'engineers') ? 15 : 0
  return {
    supply,
    security,
    culture,
    engineers,
    progress: Math.min(t.unrest, supply + security + culture + engineers),
  }
}
export function recover(s, p, log) {
  const list = owned(s, p).filter((id) => s.map[id].unrest)
  if (!list.length) return
  const routes = supply(s, p)
  for (const id of list) {
    const t = s.map[id]
    const points = recovery(t, routes.has(id), s.roles).progress
    t.unrest -= points
    if (t.unrest || p !== s.player)
      record(s, 'recovery', name(id) + ' · Stability ' + (100 - t.unrest) + '% (+' + points + ').', {
        actor: p,
        id,
        hidden: p !== s.player,
      })
    if (!t.unrest && p === s.player) log(s, name(id) + ' is stable. Recovery costs ended.', id, p)
  }
}
export function validPolitics(s) {
  const powers = Object.keys(s.factions)
  const validPair = (k) => {
    const [p, q] = k.split('-')
    return powers.includes(p) && powers.includes(q) && p < q && pair(p, q) === k
  }
  for (const table of [s.pacts, s.hostilities, s.allies, s.sanctions])
    if (!table || typeof table !== 'object' || Array.isArray(table)) return false
  for (const [k, n] of Object.entries(s.pacts))
    if (!validPair(k) || !Number.isInteger(n) || n < 1 || n > s.turn + d.allianceTurns) return false
  for (const [k, n] of Object.entries(s.hostilities))
    if (
      !validPair(k) ||
      !Number.isInteger(n) ||
      n <= s.turn ||
      n > s.turn + d.embargoTurns ||
      s.pacts[k] > s.turn
    )
      return false
  for (const [p, q] of Object.entries(s.allies))
    if (
      !powers.includes(p) ||
      !powers.includes(q) ||
      p === q ||
      s.allies[q] !== p ||
      !pact(s, p, q) ||
      !capital(s, p)
    )
      return false
  for (const [issuer, order] of Object.entries(s.sanctions)) {
    const { target, until } = order ?? {}
    if (
      !powers.includes(issuer) ||
      !powers.includes(target) ||
      issuer === target ||
      !capital(s, issuer) ||
      !capital(s, target) ||
      pact(s, issuer, target) ||
      !Number.isInteger(until) ||
      until <= s.turn ||
      until > s.turn + d.sanctionTurns
    )
      return false
  }
  if (s.proposal === null) return true
  const { from, until } = s.proposal ?? {}
  return (
    powers.includes(from) &&
    from !== s.player &&
    !!capital(s, from) &&
    !ally(s) &&
    !ally(s, from) &&
    !embargo(s, s.player, from) &&
    !restricted(s, s.player, from) &&
    Number.isInteger(until) &&
    until > s.turn &&
    until <= s.turn + d.offerTurns
  )
}
