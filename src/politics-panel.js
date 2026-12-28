import { domestic as domesticGoods, goods } from './resources.js'
import { tradeYield } from './technology.js'
import { modern, regions, name } from './modern.js'
import { owned, capital, pact, quote } from './engine.js'
import {
  ally,
  invited,
  embargo,
  sanctionTurns,
  restricted,
  terms,
  commonThreat,
  mutualDefense,
  recovery,
} from './politics.js'
import { supply } from './logistics.js'
import { jobName, projectedSite } from './construction.js'
import { btn, flag, number, orderCommand } from './controls.js'
import { icon } from './icons.js'

const { diplomacy: d, recovery: r } = modern
const turns = (n) => n + (n === 1 ? ' turn' : ' turns')
const places = (n) => n + (n === 1 ? ' territory' : ' territories')
const arrow = icon('ChevronRight', 15)
const heading = (label, detail) => `<h3>${label}<small>${detail}</small></h3>`
function relation(s, q) {
  const p = s.player
  if (sanctionTurns(s, p, q)) return 'Sanctions imposed · ' + turns(sanctionTurns(s, p, q))
  if (sanctionTurns(s, q, p)) return 'Under sanctions · ' + turns(sanctionTurns(s, q, p))
  const left = pact(s, p, q)
  if (ally(s) === q) return 'Alliance · ' + turns(left)
  if (invited(s, q)) return 'Proposal · ' + turns(s.proposal.until - s.turn)
  if (left) return 'Trade · ' + turns(left)
  const wait = embargo(s, p, q)
  if (wait) return 'Talks suspended · ' + turns(wait)
  if (ally(s, q)) return 'Allied with ' + name(ally(s, q))
  return 'Open to talks'
}
export function foreignLink(s, id) {
  const q = s.map[id].owner
  return btn(
    'talk:' + q,
    icon('Diplomacy') +
      '<span>Diplomacy with ' +
      name(q) +
      '<small>' +
      relation(s, q) +
      '</small></span>' +
      arrow,
    'order',
  )
}
export function recoveryLink(s, id) {
  const list = owned(s).filter((k) => s.map[k].unrest)
  if ((id && !s.map[id].unrest) || !list.length) return ''
  return btn(
    'stability:' + (id || list[0]),
    icon('Users') +
      '<span>' +
      (id ? 'Stability · ' + (100 - s.map[id].unrest) + '%' : places(list.length) + ' in recovery') +
      '<small>−' +
      (id ? r.upkeep : r.upkeep * list.length) +
      ' credits per turn · ' +
      (id && s.map[id].queue.length ? 'Relief advances construction' : 'Review recovery') +
      '</small></span>' +
      arrow,
    'order recovery-link',
  )
}
function order(s, a, label, shape, style = '') {
  const q = quote(s, a)
  const cost = Object.entries(q.cost)
    .filter(([, n]) => n)
    .map(([k, n]) => number(k, n))
    .join('')
  return btn(
    orderCommand(a),
    icon(shape, 17) +
      '<span>' +
      label +
      (q.ok ? '' : '<small>' + q.reason + '</small>') +
      '</span><span class="cost">' +
      cost +
      '</span>',
    'order political-order ' + style,
    '',
    !q.ok,
  )
}
function contacts(s) {
  const p = s.player,
    list = owned(s)
  const near = new Set(list.flatMap((id) => regions[id].near).map((n) => s.map[n].owner))
  const priority = (q) =>
    invited(s, q)
      ? 5
      : q === ally(s)
        ? 4
        : pact(s, p, q)
          ? 3
          : embargo(s, p, q) || restricted(s, p, q)
            ? 2
            : near.has(q)
              ? 1
              : 0
  return Object.keys(s.factions)
    .filter((q) => q !== p && capital(s, q))
    .sort((a, b) => priority(b) - priority(a) || name(a).localeCompare(name(b)))
}
export function selectContact(s, q) {
  const options = contacts(s)
  return capital(s, options.includes(q) ? q : options[0] || s.player)
}
export function selectHome(s, id) {
  if (s.map[id]?.owner === s.player) return id
  return owned(s).sort((a, b) => s.map[b].unrest - s.map[a].unrest)[0]
}
function tabs(s, domestic) {
  const count = owned(s).filter((k) => s.map[k].unrest).length
  return `<div class="flight-tabs political-tabs">
 ${btn('talk', icon('Globe', 16) + 'Foreign affairs' + (s.proposal ? '<i></i>' : ''), domestic ? '' : 'chosen')}
 ${btn('stability', icon('Users', 16) + 'Stability' + (count ? ' · ' + count : ''), domestic ? 'chosen' : '')}</div>`
}
function pick(s, id, options, home = false) {
  const q = home ? id : s.map[id].owner
  return `<div class="location-row">
 <label class="location">${flag(q)}<select aria-label="${home ? 'Domestic territory' : 'Foreign power'}" id="${home ? 'domestic' : 'contact'}">
 ${options.map((n) => `<option value="${n}" ${q === n ? 'selected' : ''}>${name(n)}</option>`).join('')}</select></label>
 ${btn('go:' + id, icon('MapPin', 15) + (home ? 'Details' : regions[id].capital), 'works-link')}</div>`
}
function allianceDeal(s, q, id, choice) {
  const p = s.player,
    partner = ally(s),
    other = ally(s, q)
  if (partner === q) {
    const protectedIds = owned(s).filter((n) => mutualDefense(s, n))
    return `<div class="agreement signed">
  <strong>${icon('barracks', 18)}Defensive alliance</strong>
  <p>Your ally shares its view of home territory and neighboring garrisons.</p>
  ${heading('Allied defense', '+' + d.defense + '%')}
  ${protectedIds.length ? protectedIds.map((n) => btn('go:' + n, flag(n) + name(n) + arrow, 'protected-place')).join('') : '<p>No territory borders your ally yet.</p>'}
  <small>Only divisions defending a territory next to your ally receive support.</small></div>`
  }
  if (partner || other)
    return `<p class="treaty-note">${partner ? 'Your ally is ' + name(partner) : name(q) + ' is allied with ' + name(other)}. Each power can have one ally at a time.</p>`
  const deal = terms(s, p, q)
  const threat = commonThreat(s, p, q)
  const requested = deal.payment > 0
  const options = requested
    ? [
        ['credits', deal.payment + ' credits'],
        ['industry', deal.payment / 3 + ' industry'],
      ]
    : deal.offered
      ? [
          ['standard', 'Accept terms'],
          ['aid', 'Request aid'],
        ]
      : []
  const key = options.some(([k]) => k === choice) ? choice : options[0]?.[0]
  const text = threat
    ? 'Both powers face an expanding ' + name(threat) + '. '
    : deal.offered
      ? name(q) + ' proposes a joint defense. '
      : ''
  const reason = requested
    ? (deal.pressure
        ? 'Your larger territory worries ' + name(q) + '. '
        : 'You have no common border or trade pact. ') +
      'Choose a one-time payment to ' +
      name(q) +
      '.'
    : key === 'aid'
      ? name(q) + ' sends you ' + d.aid + ' credits for ' + d.aidPrice + ' more influence.'
      : deal.offered
        ? 'The invitation reduces the cost to ' + deal.influence + ' influence.'
        : deal.trade
          ? 'Upgrade your trade pact at a discount. Income stays at +' +
            tradeYield(s.factions[p]) +
            ' per turn.'
          : 'You may have one ally at a time.'
  const controls = options.length
    ? '<div class="flight-tabs">' +
      options.map(([k, title]) => btn('deal:' + k, title, key === k ? 'chosen' : '')).join('') +
      '</div>'
    : ''
  return `<div class="agreement ${deal.offered ? 'offered' : ''}">
 <strong>${icon('barracks', 18)}Defensive alliance <small>${turns(d.allianceTurns)}</small></strong>
 <p>${text}Share frontier intelligence and gain +${d.defense}% defense next to your ally. Includes trade and peace.</p>
 ${controls}
 <p class="terms-note">${reason}</p>
 ${order(s, { kind: 'alliance', id, key: key === 'standard' ? undefined : key }, key === 'aid' ? 'Sign with aid' : deal.offered ? 'Accept alliance' : deal.trade ? 'Upgrade to alliance' : 'Sign alliance', 'Diplomacy', 'strong')}
 ${deal.offered ? btn(orderCommand({ kind: 'decline', id }), 'Decline offer', 'decline') : ''}
 </div>`
}
export function diplomacy(s, id, choice, independents) {
  const p = s.player,
    options = contacts(s)
  let html = tabs(s, false)
  if (options.length) {
    const q = s.map[id].owner
    const wait = embargo(s, p, q)
    const left = pact(s, p, q)
    const outgoing = sanctionTurns(s, p, q),
      incoming = sanctionTurns(s, q, p)
    const tone =
      wait || outgoing || incoming ? 'dispute' : invited(s, q) ? 'invitation' : left ? 'partner' : ''
    const summary = invited(s, q)
      ? 'Offer expires in ' + turns(s.proposal.until - s.turn)
      : relation(s, q)
    const trade = left
      ? `<p class="trade-note">${icon('Check', 15)}Trade · +${tradeYield(s.factions[p])} credits for you · Peace for ${turns(left)}</p>`
      : order(
          s,
          { kind: 'trade', id },
          'Sign trade pact<small>' +
            turns(d.tradeTurns) +
            ' of peace · +' +
            tradeYield(s.factions[p]) +
            ' credits each turn</small>',
          'Economy',
        )
    html +=
      pick(s, id, options) +
      `<div class="standing ${tone}"><b>${summary}</b><small>${places(owned(s, q).length)}</small></div>`
    html += wait
      ? `<div class="agreement disputed"><strong>${icon('Military')}At war · Recent fighting</strong><p>Neither side will sign a treaty until turn ${s.turn + wait}. Another attack restarts the ${d.embargoTurns}-turn wait.</p></div>`
      : incoming || outgoing
        ? ''
        : allianceDeal(s, q, id, choice) + trade
    if (s.local && !wait && !incoming && !outgoing) {
      const supply = [...domesticGoods(s, q)].map((key) => goods[key].name)
      html +=
        '<p class="trade-note">' +
        (left ? 'Shared goods' : 'Potential imports') +
        ' · ' +
        (supply.join(', ') || 'No active producers') +
        '</p>'
    }
    if (!left) {
      const impact = (issuer, target, n) =>
        n
          ? `<p>${name(issuer)} −${d.sanctionUpkeep} · ${name(target)} −${d.sanctionPenalty} credits per turn for ${turns(n)}.</p>`
          : ''
      html += `<div class="agreement ${outgoing || incoming ? 'disputed' : ''}"><strong>${icon('Ban')}Economic sanctions</strong>
        ${impact(q, p, incoming)}${impact(p, q, outgoing)}
        <p>${outgoing ? 'Lift at no cost.' : 'For ' + turns(d.sanctionTurns) + ', you lose ' + d.sanctionUpkeep + ' and ' + name(q) + ' loses ' + d.sanctionPenalty + ' credits per turn.'} Sanctions block talks. ${!outgoing && wait ? 'Recent opponents can retaliate.' : ''}</p>
        ${order(s, { kind: outgoing ? 'lift' : 'sanction', id }, outgoing ? 'Lift sanctions' : 'Impose sanctions', 'Ban')}</div>`
    }
    if (s.proposal && !invited(s, q))
      html += btn(
        'talk:' + s.proposal.from,
        flag(s.proposal.from) +
          '<span>' +
          name(s.proposal.from) +
          ' proposes an alliance</span>' +
          arrow,
        'order',
      )
    if (options.length > 1)
      html +=
        heading('Other powers', options.length - 1) +
        options
          .filter((n) => n !== q)
          .map((n) =>
            btn(
              'talk:' + n,
              flag(n) +
                '<span>' +
                name(n) +
                '<small>' +
                relation(s, n) +
                '</small></span><span class="strength">' +
                owned(s, n).length +
                ' ' +
                icon('Map', 14) +
                '</span>' +
                arrow,
              'row',
            ),
          )
          .join('')
  } else html += '<p>No other world powers remain.</p>'
  return (
    html +
    heading('Independent neighbors', independents.length) +
    (independents
      .map((n) => btn('go:' + n, flag(n) + '<span>' + name(n) + '</span>' + arrow, 'row'))
      .join('') || '<p>No independent neighbors.</p>')
  )
}
export function domestic(s, id) {
  if (!id) return '<p>No territories held.</p>'
  const t = s.map[id],
    pending = t.unrest > 0
  const list = owned(s).sort(
    (a, b) => s.map[b].unrest - s.map[a].unrest || name(a).localeCompare(name(b)),
  )
  const routes = supply(s)
  const next = projectedSite(t)
  const rate = recovery(next, routes.has(id), s.roles)
  const job = t.queue[0]
  const work = job
    ? job.remaining === 1
      ? 'Completes ' + jobName(job)
      : jobName(job) + ' · ' + turns(job.remaining) + ' → ' + turns(job.remaining - 1)
    : 'Queue a project first to gain a turn of construction.'
  const row = (n, title, value) =>
    `<div class="recovery-step ${value ? 'active' : ''}">${icon(n, 16)}<span>${title}</span><b>+${value}</b></div>`
  const time = rate.progress ? Math.ceil(t.unrest / rate.progress) : 0
  const status = pending ? (time ? turns(time) + ' to stability' : 'Recovery stalled') : 'Stable'
  const others = list.filter((n) => n !== id)
  return (
    tabs(s, true) +
    pick(s, id, list, true) +
    `<div class="agreement rebuilding ${pending ? '' : 'signed'}">
 <strong>${icon('Users')}${status}<b>${100 - t.unrest}%</b></strong>
 <progress value="${100 - t.unrest}" max="100"></progress>
 ${
   pending
     ? `<p>Recovery costs ${r.upkeep} credits per turn. Stability rises after income while you hold this territory.</p>
 ${row('Truck', routes.has(id) ? 'Supply connected' : 'Restore supply', rate.supply)}
 ${row('Shield', 'Garrison · ' + t.units + (t.units === 1 ? ' division' : ' divisions') + ' (' + r.garrison + ' needed)', rate.security)}
 ${rate.engineers ? row('Build', 'Engineers', rate.engineers) : ''}
 ${row('forum', rate.culture ? (t.buildings.includes('forum') ? 'Cultural center' : 'Cultural center due') : 'Build a cultural center', rate.culture)}
 <div class="relief-work">${icon('Build', 15)}${work}</div>
 ${order(s, { kind: 'relief', id }, 'Fund relief<small>+' + Math.min(r.relief, t.unrest) + ' stability now</small>', 'Users', 'strong')}`
     : '<p>No recovery costs. Peaceful integration keeps a territory stable from the start.</p>'
 }
 </div>
 <div class="civic-links">${btn('air:' + id, icon('Truck', 16) + 'Supply', 'works-link') + btn('build:' + id, icon('Build', 16) + 'Build', 'works-link') + btn('go:' + id, icon('Military', 16) + 'Garrison', 'works-link')}</div>
 ${others.length ? heading('Other territories', others.length) + others.map((n) => btn('stability:' + n, flag(n) + '<span>' + name(n) + '</span><span class="strength">' + (100 - s.map[n].unrest) + '%</span>' + arrow, 'row')).join('') : ''}`
  )
}
