import { regions, name, modern } from './modern.js'
import { owned, pact } from './world.js'
import { homeWaters, blockaders, ports, hasPort, mission, seaIncome, escortIncome } from './navy.js'
import { visible, quote } from './engine.js'
import { btn, flag, number, orderCommand } from './controls.js'
import { icon } from './icons.js'

const { navy } = modern
const signed = (n) => (n > 0 ? '+' : '') + n
const totals = (s, list) => ({
  active: list.filter((id) => s.map[id].patrol).length,
  bases: list.filter((id) => hasPort(s.map[id])).length,
  net: list.reduce((sum, id) => sum + seaIncome(s, id), 0),
  threats: list.reduce((sum, id) => sum + blockaders(s, id).length, 0),
})
export function navyLink(s, id) {
  const { active, bases, net, threats } = totals(s, id ? [id] : ports(s))
  const status = threats
    ? 'Under blockade · ' + signed(net) + ' credits per turn'
    : !bases
      ? 'Build a naval base to deploy a fleet'
      : active + ' / ' + bases + ' deployed · ' + signed(net) + ' credits per turn'
  return btn(
    'navy' + (id ? ':' + id : ''),
    icon('Ship') + '<span>Naval command<small>' + status + '</small></span>' + icon('ChevronRight', 16),
    'order ' + (threats ? 'warn' : ''),
  )
}
export function choosePort(s, preferred) {
  const list = ports(s)
  return list.includes(preferred)
    ? preferred
    : list.find((id) => blockaders(s, id).length) ||
        list.find((id) => hasPort(s.map[id])) ||
        list[0] ||
        null
}
function inland(s) {
  const seen = new Set(owned(s))
  const choices = []
  for (const id of seen) {
    for (const n of regions[id].near) {
      if (seen.has(n)) continue
      seen.add(n)
      if (regions[n].sea.length) choices.push(n)
    }
    if (choices.length >= 4) break
  }
  return (
    '<p>Your territory has no marked sea routes. Expand to a country with a crossing, then build a naval base.</p><h3>Nearby routes</h3>' +
    choices
      .slice(0, 4)
      .map((n) =>
        btn(
          'go:' + n,
          flag(n) +
            '<span>' +
            name(n) +
            '<small>Via sea to ' +
            name(regions[n].sea[0]) +
            '</small></span>' +
            icon('ChevronRight'),
          'row',
        ),
      )
      .join('')
  )
}
export function navalCommand(s, id) {
  if (!id) return inland(s)
  const list = ports(s).sort((a, b) => name(a).localeCompare(name(b)))
  const { active, bases, net, threats } = totals(s, list)
  const t = s.map[id]
  const options = list
    .map(
      (home) =>
        `<option value="${home}" ${home === id ? 'selected' : ''}>${name(home)}${blockaders(s, home).length ? ' · Blockaded' : s.map[home].patrol ? ' · Deployed' : hasPort(s.map[home]) ? ' · Ready' : ''}</option>`,
    )
    .join('')
  const metric = (title, value, cls = '') =>
    `<div><strong class="${cls}">${value}</strong><small>${title}</small></div>`
  const ready = hasPort(t)
  const building = t.queue.some((j) => j.key === 'port')
  const priority = (to) => (to === t.patrol ? 0 : mission(s, to, id) === 'blockade' ? 1 : 2)
  const routes = [...regions[id].sea].sort((a, b) => priority(a) - priority(b))
  const text = ready
    ? t.patrol
      ? 'Fleet on station. Reassign it to change routes.'
      : 'One fleet ready to deploy.'
    : building
      ? 'Your fleet will be ready when construction finishes.'
      : 'Build a naval base here to deploy one fleet.'
  return `<div class="naval-stats">
 ${metric('Deployed', active + ' / ' + bases, 'cyan')}
 ${metric('Credits / turn', signed(net), net < 0 ? 'hostile' : 'credits')}
 ${metric('Blockades faced', threats, threats ? 'hostile' : '')}
 </div>
 <div class="location-row">
 <label class="location">${flag(id)}<select id="home-port" aria-label="Home territory">${options}</select></label>
 ${btn('build:' + id, icon('Build', 15) + (ready ? 'Facilities' : building ? 'Queue' : 'Build base'), 'works-link')}
 </div>
 <p class="fleet-status">${text}</p>
 <h3>Sea routes · ${regions[id].sea.length}</h3>
 ${routes.map((to) => laneCard(s, id, to)).join('')}
 <p class="fleet-tip">Each base supports one route. Reassignment costs one order and supplies. Recall is free. An opposing fleet cancels a blockade. A trade pact turns it into an escort.</p>`
}
function laneCard(s, id, to) {
  const home = s.map[id],
    target = s.map[to]
  const ours = target.owner === s.player,
    treaty = pact(s, s.player, target.owner)
  const status = mission(s, id, to),
    incoming = mission(s, to, id)
  const outgoing = status || mission(s, id, to, true)
  const active = !!status,
    covered = ours && incoming
  const risk = incoming === 'blockade'
  const label = active
    ? { escort: 'Escorting', blockade: 'Blockading', contested: 'Contested' }[status]
    : risk
      ? 'Blockaded'
      : covered
        ? 'Escorted'
        : treaty
          ? 'Trade pact'
          : 'Open'
  const tone = risk
    ? 'danger'
    : outgoing === 'contested'
      ? 'contested'
      : status === 'blockade'
        ? 'blockading'
        : active || covered
          ? 'escorting'
          : ''
  const action = { kind: active ? 'recall' : 'deploy', id, key: to }
  const q = quote(s, action)
  const command = active
    ? 'Recall fleet'
    : home.patrol
      ? 'Reassign fleet'
      : { escort: 'Escort trade', blockade: 'Blockade', contested: 'Contest blockade' }[outgoing]
  const benefit = covered
    ? 'Fleet from ' + name(to) + ' covers this route. No crossing fee.'
    : {
        escort:
          (ours ? 'Connects supply. ' : '') +
          '+' +
          escortIncome(s, id) +
          ' credits per turn. No crossing fee.',
        blockade:
          '−' +
          navy.penalty +
          ' credits per turn for the rival. +' +
          navy.support +
          '% to your attack and defense on this crossing. No crossing fee.',
        contested: active
          ? 'Both fleets hold position. No fleet bonuses apply.'
          : 'Send your fleet to cancel the blockade and its combat bonus.',
      }[outgoing]
  const effect =
    active || covered
      ? ''
      : outgoing === 'escort'
        ? 'Escort · '
        : outgoing === 'blockade'
          ? 'Blockade · '
          : ''
  const state = ours
    ? 'Your territory'
    : target.owner
      ? (target.owner === to ? 'Rival territory' : 'Held by ' + name(target.owner)) +
        (treaty ? ' · Pact for ' + treaty + ' turns' : '')
      : 'Independent'
  const warning = risk
    ? `<p class="hostile">−${navy.penalty} credits per turn. Rival gains +${navy.support}% in combat across this route.</p>`
    : ''
  const fee = active
    ? ''
    : `<span class="cost">${number('orders', 1)}${number('credits', navy.deploy.credits)}${number('industry', navy.deploy.industry)}</span>`
  const control =
    hasPort(home) && !covered
      ? btn(
          orderCommand(action),
          icon(active ? 'RotateCcw' : 'Ship', 16) + command + fee,
          'order fleet-order ' + (active ? '' : 'strong'),
          '',
          !q.ok,
        ) + (q.ok ? '' : '<small>' + q.reason + '</small>')
      : ''
  const plan = btn(
    'cross:' + id + ':' + to,
    (treaty ? 'View treaty' : ours ? 'Transfer divisions' : 'Plan crossing') + icon('ArrowRight', 15),
    'crossing-link',
  )
  return `<section class="lane-card ${tone}" data-lane="${to}">
 <div class="lane-name">${flag(to)}<strong>${name(to)}</strong><b>${label}</b></div>
 <small>${state} · ${visible(s, to) ? target.units + ' divisions' : 'Unknown strength'}</small>
 ${warning}${homeWaters(s, s.player, id, to) && !active && !covered ? `<p>Island ferries · ${ours ? 'Supply connected' : 'Supply available after capture'}. ${s.factions[s.player].tech.includes('logistics') ? 'No crossing fee.' : '4 credit crossing fee.'}</p>` : ''}<p>${effect}${benefit}</p>
 ${control}
 <div class="lane-links">${btn('locate:' + to, icon('Crosshair', 15) + 'Locate', 'crossing-link')}${plan}</div>
 </section>`
}

export function battleDetails(b, resolved = false) {
  const m = b.modifiers
  const list = (n, title, pct = true) => (n ? '+' + n + (pct ? '%' : '') + ' ' + title : '')
  const attack = [
    list(m.aviation, 'aviation', false),
    list(m.motor, 'motor pool'),
    list(m.flank, 'flanking'),
    list(m.pincer, 'pincer'),
    m.fatigue ? '−' + m.fatigue + '% fatigue' : '',
    m.tactic === 25 ? '+25% breach' : m.tactic === -15 ? '−15% breakthrough' : '',
    list(m.armor, 'armor', false),
    list(m.artillery, 'artillery', false),
    list(m.marines, 'marines', false),
    list(m.engineers, 'engineers', false),
    list(m.combined, 'combined arms'),
    list(m.air, 'air cover'),
    m.isolation ? '−' + m.isolation + '% isolated' : '',
    list(m.recon, 'recon'),
    list(m.precision, 'precision'),
    list(m.port, 'base'),
    list(m.lift, 'lift fans'),
    list(m.support, 'fleet'),
  ].filter(Boolean)
  const defense = [
    m.suppression ? '−' + m.suppression + '% bombed' : '',
    list(m.guards, 'guards', false),
    list(m.coastal, 'coastal', false),
    list(m.field, 'province', false),
    list(m.screen, 'concealment'),
    list(m.alliance, 'allied defense'),
    list(m.intercept, 'air cover'),
    list(m.shields, 'shields'),
    list(m.blockade, 'fleet'),
    list(m.fort, 'fort', false),
    list(m.capital, 'capital', false),
  ].filter(Boolean)
  const side = (label, n, extras) =>
    `<div><small>${label}</small><strong>${Number(n.toFixed(2))}</strong><small>${extras.join(' · ') || 'Divisions only'}</small></div>`
  const note = b.route?.contested
    ? 'Fleets contested · '
    : b.route?.covered
      ? 'Fleet covers crossing · '
      : ''
  const columns = b.columns
    ? b.columns
        .map(
          (c) =>
            `<span class="front-cost">${c.from} · ${c.units} DIV · ${Number(c.attack.toFixed(2))} strength · 1 order · ${c.credits} credits</span>`,
        )
        .join('')
    : ''
  const result = resolved
    ? 'Pre-battle odds · ' + Math.round(b.odds * 100) + '%'
    : b.odds > 0
      ? 'Victory costs ' + b.losses + (b.losses === 1 ? ' division' : ' divisions')
      : 'More strength needed'
  return `<div class="battle-stats">${side('Attack', b.attack, attack)}${side('Defense', b.defense, defense)}</div><small class="battle-cost">${note}${result}${columns}</small>`
}
