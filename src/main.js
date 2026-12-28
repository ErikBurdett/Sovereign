import { hint, hiddenPowers } from './intel.js'
import { gameUpdates } from './game-updates.js'
import { forecastOrders, orderResearch, orderGain } from './orders.js'
import { resourceLedger, grantCard } from './resource-panel.js'
import { homeFront } from './front-panel.js'
import { frontsList } from './battle-plan.js'
import { provinceAtlas } from './province-panel.js'
import { districts, newDistricts, advancePlan, provinces, deployPosts } from './provinces.js'
import project from '../package.json' with { type: 'json' }
import { picker, connectPicker, limitOptions } from './nation-picker.js'
import { policyLinks, instructions, credit, showUpdates, dismissUpdates } from './releases.js'
import { campaignReview } from './review.js'
import { scanBonus } from './technology.js'
import { mix, recruitment } from './force-panel.js'
import { researchPanel, researchTracker } from './research-panel.js'
import { deployment, invasionControls, withSupport } from './invasion.js'
import { defaults, readFilters, types, activityView, routeLabel } from './flows.js'
import { flowPanel, filterBar } from './flow-panel.js'
import { regionalPanel } from './objective-panel.js'
import { signals, plan, recentContact, reviewLink } from './signal-panel.js'
import { openArchive } from './log-store.js'
import { record } from './activity.js'
import { createLogPanel, escapeText } from './log-panel.js'
import {
  diplomacy,
  domestic,
  selectHome,
  selectContact,
  recoveryLink,
  foreignLink,
} from './politics-panel.js'
import { politicalOrders, embargo, restricted, sanctionCost } from './politics.js'
import { strikeLink, strikePanel } from './strike-panel.js'
import { strikeOrders } from './strikes.js'
import { airCommand, airLink, chooseBase, flightOptions } from './air-panel.js'
import { airOrders, supply } from './logistics.js'
import { navalCommand, navyLink, choosePort, battleDetails } from './naval-panel.js'
import { blockaders, patrolOrders } from './navy.js'
import { initGlobe } from './globe.js'
import { regions, ids, name, calendar, modern as era } from './modern.js'
import {
  resources,
  owned,
  orders,
  pact,
  income,
  ranking,
  intelligence,
  visible,
  color,
  capital,
  quote,
  integrationLoad,
  execute,
  supplyRisk,
  fresh,
  restore,
  endTurn,
  decide,
  events,
  recommend,
  troopBatch,
  continueWorld,
  controlTarget,
  extendCampaign,
} from './engine.js'
import { icon, logo } from './icons.js'
import { btn, tool, flag, number, orderCommand } from './controls.js'
import { siteCount, facilityName, constructionOrders } from './construction.js'
import { builder, allWorks, confirmProject, progressText } from './construction-panel.js'

const $ = (q) => document.querySelector(q)
const panels = ['Map', 'Build', 'Economy', 'Military', 'Research', 'Diplomacy']
const box = (label, value) => '<div><small>' + label + '</small><strong>' + value + '</strong></div>'
const labels = {
  credits: 'Treasury',
  industry: 'Industry',
  science: 'Science',
  influence: 'Influence',
  orders: 'Orders',
}
const signed = (n) => (n >= 0 ? '+' + n : n)
function tab(x) {
  const current =
    panel === 'Stability'
      ? 'Diplomacy'
      : panel === 'Navy' || panel === 'Air' || panel === 'Signals'
        ? 'Military'
        : panel === 'Works'
          ? 'Build'
          : panels.includes(panel)
            ? panel
            : 'Map'
  const projects =
    x === 'Diplomacy' && s.proposal
      ? 1
      : x === 'Build'
        ? owned(s).reduce((n, id) => n + s.map[id].queue.length, 0)
        : 0
  return btn(
    'panel:' + x,
    icon(x, 17) +
      '<span>' +
      x +
      '</span>' +
      (projects ? '<b class="works-count">' + projects + '</b>' : ''),
    (x === current ? 'on' : '') + ' tab',
    x,
  )
}
const $modal = $('dialog')
const STORE = 'sovereign-' + era.id
let blocked = false
let unreadableAuto = false
let upgradedAuto = false
function read(key) {
  let text
  try {
    text = localStorage.getItem(STORE + key)
  } catch {
    blocked = true
    return
  }
  if (text === null) return
  try {
    const data = JSON.parse(text)
    const version = data?.version
    const saved = restore(data)
    if (key === 'auto' && saved && version !== saved.version) upgradedAuto = true
    if (saved) return saved
  } catch {
    // Leave a damaged save in place until the player confirms a replacement.
  }
  if (key === 'auto') unreadableAuto = true
}
let filters = defaults(),
  activity,
  focused = '',
  flowLimit = 24
try {
  filters = readFilters(JSON.parse(localStorage.getItem(STORE + 'filters')))
} catch {}
function changeFilters(options) {
  filters = { ...filters, ...options }
  try {
    localStorage.setItem(STORE + 'filters', JSON.stringify(filters))
  } catch {}
  focused = ''
  flowLimit = 24
  update()
}
const resumed = read('auto')
let updater
let s = resumed,
  archive,
  logPanel,
  review,
  switching = false
let globe,
  panel = '',
  draft = {},
  selected = null,
  origin = '',
  count = 0,
  feedIndex = 0,
  timer
const f = () => s.factions[s.player]
function save(key = 'auto') {
  try {
    localStorage.setItem(
      STORE + key,
      JSON.stringify(key === 'manual' ? { ...s, mapThrough: archive.current().length } : s),
    )
    blocked = false
    return true
  } catch {
    blocked = true
    return false
  }
}
function toast(txt) {
  const el = $('#notification')
  el.textContent = txt
  el.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => el.classList.remove('show'), 3300)
}
function update() {
  const player = s.player,
    faction = f(),
    list = owned(s),
    delta = income(s, player, true)
  document.documentElement.style.setProperty('--nation', color(player))
  $('header').innerHTML =
    '<button class="brand" data-act="home">' +
    logo +
    'Sovereign</button><nav class="glass">' +
    panels.map(tab).join('') +
    '</nav><div class="tools">' +
    btn(
      'history',
      icon('History', 18) + '<span>Review</span>',
      'review-link',
      'Leaderboard and campaign review (H)',
    ) +
    tool('panel:Search', 'Search', 'Search territories (/)') +
    '<a class="journal" href="journal.html" target="_blank" rel="noopener" title="Development journal">' +
    icon('BookOpen', 19) +
    '<span>Dev journal</span></a>' +
    tool('guide', 'CircleHelp', 'How to play') +
    tool('settings', 'Settings', 'Campaign menu') +
    '</div>'
  $('#wallet').innerHTML = resources
    .map((r) =>
      btn(
        'panel:' + (r === 'science' ? 'Research' : r === 'influence' ? 'Diplomacy' : 'Economy'),
        icon(r, 18) + '<b>' + faction[r] + '</b><small>' + signed(delta[r]) + '</small>',
        r,
        labels[r] + ' · ' + signed(delta[r]) + ' per turn',
      ),
    )
    .join('')
  $('#overview').hidden = !!panel
  activity = activityView(s, archive.current(), filters)
  if (panel !== 'Layers' || !activity.items.some((item) => item.key === focused)) focused = ''
  globe?.flows(activity, filters, focused, panel === 'Layers')
  $('#flow-bar').hidden = !!panel
  $('#flow-bar').innerHTML = filterBar(activity, filters)
  $('#overview').innerHTML =
    btn(
      'new',
      flag(player) + '<span>YOUR NATION</span>' + icon('ChevronDown', 14),
      'kicker',
      'Choose starting nation',
    ) +
    '<h1 class="' +
    (name(player).length > 12 ? 'long-nation' : '') +
    '">' +
    name(player) +
    (s.sandbox ? '<small class="sandbox-label">Sandbox</small>' : '') +
    '</h1><div class="stats">' +
    btn(
      'panel:Standings',
      '<strong>' +
        list.length +
        '</strong><small>' +
        (list.length === 1 ? 'Territory' : 'Territories') +
        '</small>',
    ) +
    btn(
      'panel:Military',
      '<strong>' + list.reduce((n, id) => n + s.map[id].units, 0) + '</strong><small>Divisions</small>',
    ) +
    btn(
      'panel:Orders',
      '<strong class="cyan">' +
        faction.orders +
        '<em> / ' +
        orders(s) +
        '</em></strong><small>Orders</small>',
    ) +
    '</div>' +
    btn(
      'panel:Military',
      mix(
        s.roles,
        list.flatMap((id) => s.map[id].roster),
        true,
      ),
      'force-key',
      'Field divisions by type · Open Military',
    ) +
    researchTracker(f(), s.researchGoal, delta.science, s) +
    '<div class="actions">' +
    btn(
      'panel:Orders',
      icon('Waypoints', 17) + 'Issue orders' + icon('ChevronRight', 16),
      'glass pill',
    ) +
    (!s.outcome
      ? btn(
          s.local ? 'atlas' : 'enableProvinces',
          icon('World', 17) + 'Provinces',
          'glass pill province-entry',
        )
      : '') +
    btn('panel:Standings', icon('Trophy', 17) + 'Objectives', 'plain') +
    '</div>'
  if (globe) {
    const cam = globe.camera()
    const last = recentContact(archive.current())
    const incoming =
      last >= 0 &&
      archive.current()[last].contact.attacker !== player &&
      archive.current()[last].turn === s.turn - 1
    $('#controls').innerHTML =
      '<div class="glass zoom">' +
      tool('in', 'Plus', 'Zoom in') +
      tool('out', 'Minus', 'Zoom out') +
      tool('home', 'Crosshair', 'Center on capital') +
      btn('flat', cam.flat ? '3D' : '2D', 'tool', 'Switch map projection', !globe.canOrbit) +
      '</div><div class="glass">' +
      tool(
        'signals',
        'Radar',
        incoming ? 'SIGINT · Incoming battle (S)' : 'SIGINT · Division tracks (S)',
        panel === 'Signals' ? 'cyan' : incoming ? 'hostile' : '',
      ) +
      tool(
        'air',
        'Plane',
        'Air and supply (A)',
        panel === 'Air' ? 'cyan' : supply(s).size < list.length ? 'hostile' : '',
      ) +
      tool(
        'navy',
        'Ship',
        'Naval command (N)',
        panel === 'Navy' ? 'cyan' : list.some((id) => blockaders(s, id).length) ? 'hostile' : '',
      ) +
      tool('panel:Layers', 'Layers', 'Map filters and layers (F)', panel === 'Layers' ? 'cyan' : '') +
      '</div>'
  }
  const e = s.feed[feedIndex] ?? s.feed[0]
  $('footer').innerHTML =
    '<div class="reports"><button class="pulse" title="Campaign log and commands (L)" aria-label="Campaign log and commands (L)" data-act="panel:Reports">' +
    icon('Terminal', 22) +
    '</button><button class="news" data-act="panel:Reports"><small><i></i> Campaign log <span>· &nbsp; Turn ' +
    e.turn +
    '</span></small><b>' +
    escapeText(e.text) +
    '</b></button><div class="paging">' +
    tool('older', 'ChevronLeft', 'Previous report') +
    tool('newer', 'ChevronRight', 'Next report') +
    '</div></div>' +
    '<div class="date"><small>Turn ' +
    String(s.turn).padStart(2, '0') +
    (s.extended ? '' : ' <span>/ ' + s.turnLimit + '</span>') +
    '</small><b>' +
    calendar(s.turn) +
    '</b></div>' +
    btn('end', s.outcome ? 'Results' : 'End turn' + icon('ChevronsRight', 21), 'end')
  drawPanel()
  globe?.refresh()
}
function action(a, label, cls = 'order') {
  const { ok, cost, reason } = quote(s, a)
  const tags = Object.entries(cost)
    .filter(([r, n]) => (r !== 'orders' || a.kind === 'attack') && n)
    .map(([r, n]) => number(r, n))
    .join(' ')
  return btn(
    orderCommand(a),
    label +
      '<span class="cost">' +
      (!ok && reason.startsWith('Need ') ? '<small>' + reason + '</small>' : tags) +
      '</span>',
    cls,
    ok ? '' : reason,
    !ok,
  )
}
function territoryRow(id, sub = '', kind = 'go') {
  const t = s.map[id]
  return btn(
    kind + ':' + id,
    flag(id) +
      '<span>' +
      name(id) +
      '<small>' +
      (sub || name(t.owner)) +
      '</small></span><span class="strength">' +
      (visible(s, id) ? t.units : '?') +
      ' ' +
      icon('Shield', 14) +
      '</span>' +
      icon('ChevronRight', 15),
    'row',
  )
}
const subhead = (t) => '<h3>' + t + '</h3>'
const note = (t) => '<p>' + t + '</p>'
function provinceLink(id) {
  const friendly = s.map[id].owner === s.player
  const available = regions[id].near.some((n) => s.map[n].owner === s.player)
  const sub = friendly
    ? 'Manage resources or move troops'
    : available
      ? 'Choose your frontline'
      : 'Inspect regional borders'
  return btn(
    'atlas:' + id,
    icon('World') +
      '<span>' +
      districts[id].length +
      ' provinces<small>' +
      sub +
      '</small></span>' +
      icon('ChevronRight'),
    'order province-entry',
  )
}
function territory() {
  const id = selected,
    t = s.map[id],
    r = regions[id],
    player = s.player,
    ally = t.owner === player,
    neighbors = r.near.filter((n) => s.map[n].owner === player)
  const known = visible(s, id)
  const last = recentContact(archive.current())
  let html =
    '<div class="owner"><span class="dot" style="background:' +
    color(t.owner || id) +
    '"></span>' +
    (ally ? 'Your territory' : t.owner ? 'Controlled by ' + name(t.owner) : 'Independent') +
    ' · ' +
    r.continent +
    '</div><div class="grid">' +
    box('Capital', r.capital) +
    box('Divisions', known ? t.units : '?') +
    box('Sites', siteCount(t) + ' / ' + era.sites) +
    '</div>'
  if (s.local && !s.outcome) {
    html += provinceLink(id)
    if (!known) html += note(hint(s, id))
    if (ally) html += note('Select a neighboring country on the globe to send troops.')
  }
  if (known) html += mix(s.roles, t.roster)
  if (last >= 0 && archive.current()[last].contact.to === id)
    html += reviewLink(archive.current()[last].contact, last)
  if (s.local) html += '<details class="advanced-orders"><summary>Intelligence and facilities</summary>'
  html += btn(
    'signals:' + id,
    icon('Radar') + 'SIGINT · Division tracks' + icon('ChevronRight', 16),
    'order signal-link',
  )
  if (!ally && !neighbors.length)
    html += note(
      known
        ? 'Intelligence · ' + intelligence(s, id)
        : s.local
          ? hint(s, id)
          : 'Unidentified force · Scout to reveal strength.',
    )
  if (t.buildings.length)
    html += note(t.buildings.map((k) => facilityName(k, t.upgrades.includes(k))).join(' · '))
  if (s.local) html += '</details>'
  if (ally) {
    const role = draft.role || 'infantry'
    html +=
      recruitment(role) +
      action(
        { kind: 'recruit', id, key: role },
        icon('Military') +
          'Recruit ' +
          troopBatch(f(), t, role) +
          ' ' +
          era.troops[role].name.toLowerCase(),
        'order strong',
      ) +
      btn(
        'build:' + id,
        icon('Build') +
          '<span>Construction<small>' +
          progressText(t) +
          '</small></span>' +
          icon('ChevronRight'),
        'order',
      )
    html += recoveryLink(s, id) + airLink(s, id)
    if (r.sea.length) html += navyLink(s, id)
  } else {
    if (neighbors.length && !t.owner) {
      html += action({ kind: 'join', id }, icon('influence') + 'Integrate peacefully', 'order strong')
      const load = integrationLoad(s)
      if (load)
        html += note(
          'Includes ' + load + ' influence for expansion. Each country beyond three adds 2, up to 20.',
        )
    }
    if (t.owner) {
      html += foreignLink(s, id)
      if (!pact(s, player, t.owner) && !embargo(s, player, t.owner) && !restricted(s, player, t.owner))
        html += action({ kind: 'trade', id }, icon('influence') + 'Trade with ' + name(t.owner))
    }
    html +=
      f().scans[id] > s.turn
        ? note(
            'Recon active · +' + scanBonus(f()) + '% attack for ' + (f().scans[id] - s.turn) + ' turns',
          )
        : action(
            { kind: 'scan', id },
            icon('Satellite') + 'Scout · +' + scanBonus(f()) + '% attack for 3 turns',
          )
  }
  if (!ally) html += strikeLink(s, id)
  if (neighbors.length && !pact(s, player, t.owner)) {
    if (s.local)
      html +=
        '<details class="advanced-orders"><summary>' +
        (ally ? 'Transfer between countries' : 'National and joint attacks') +
        '</summary>'
    if (!neighbors.includes(origin))
      origin = neighbors.sort((a, b) => s.map[b].units - s.map[a].units)[0]
    const limit = s.map[origin].units - 1
    html +=
      subhead(ally ? 'Transfer divisions' : 'Military campaign') +
      '<label>From <select id="origin">' +
      neighbors
        .map(
          (n) =>
            '<option value="' +
            n +
            '" ' +
            (n === origin ? 'selected' : '') +
            '>' +
            name(n) +
            ' · ' +
            s.map[n].units +
            ' divisions' +
            (r.sea.includes(n) ? ' · Sea' : '') +
            '</option>',
        )
        .join('') +
      '</select></label>'
    if (limit > 0) {
      count = count ? Math.max(1, Math.min(count, limit)) : Math.max(1, Math.ceil(limit * 0.65))
      html +=
        '<div id="preview"></div><input type="range" id="units" aria-label="Divisions to commit" min="1" max="' +
        limit +
        '" value="' +
        count +
        '">' +
        (ally ? '' : invasionControls(s, id, origin, draft.support)) +
        '<div id="commit"></div>'
    } else html += note('Recruit at the origin first. One division must stay behind.')
    if (s.local) html += '</details>'
  } else if (!ally && !neighbors.length)
    html += note('Expand into a neighboring territory to reach this country.')
  if (id !== s.player) html += btn('new:' + id, icon('Flag') + 'New campaign as ' + name(id), 'order')
  html +=
    subhead('Connected territories') +
    r.near
      .map((n) =>
        territoryRow(
          n,
          (r.sea.includes(n) ? 'Sea route' : 'Land border') +
            ' · ' +
            (s.map[n].owner === player ? 'Yours' : s.map[n].owner ? 'Rival' : 'Independent'),
        ),
      )
      .join('')
  return html
}
function preview() {
  if (!$('#preview')) return
  const move = s.map[selected].owner === s.player
  const c = plan(
    s,
    selected,
    origin,
    draft.match ? recommend(s, origin, selected, count) : s.map[origin].roster.slice(0, count),
  )
  const a = withSupport(c, draft.support)
  const group = deployment(s, c, draft.support)
  const battle = group.forecast
  if (!draft.report && !$('#preview').closest('details:not([open])')) globe.signals(group)
  $('#preview').innerHTML =
    '<span>' +
    group.sent.length +
    ' divisions</span><span>' +
    (move
      ? 'Transfer'
      : !battle
        ? 'Odds unknown'
        : Math.round(battle.odds * 100) + '% chance of victory') +
    '</span>'
  const front = s.local && !move ? advancePlan(s, a) : null
  $('#commit').innerHTML =
    (front
      ? note(
          'On victory · ' +
            (front.takes
              ? 'Take ' + name(selected)
              : 'Advance into ' +
                front.gains.map((i) => provinces[i].name).join(', ') +
                ' · ' +
                front.held +
                ' of ' +
                front.majority +
                ' held'),
        )
      : '') +
    (move
      ? ''
      : (battle ? battleDetails(battle) : note(hint(s, selected))) +
        mix(s.roles, group.sent, true) +
        btn(
          'match',
          icon(draft.match ? 'Check' : 'Waypoints', 16) +
            (draft.match ? 'Matched · Restore roster order' : 'Match troops to target'),
          'order',
        )) +
    action(
      a,
      icon(move ? 'Waypoints' : 'Military') +
        (move ? 'Transfer' : a.support ? 'Launch invasion' : 'Launch attack'),
      'order ' + (move ? 'strong' : 'warn'),
    )
}
function progressChart() {
  const values = [...s.history, owned(s).length]
  if (values.length < 2) return ''
  const limit = Math.max(...values, 5)
  const points = values
    .map((v, i) => [(i / (values.length - 1)) * 320, 64 - (v / limit) * 60].join(','))
    .join(' ')
  return (
    subhead('Your territory count · ' + values.at(-1)) +
    '<svg viewBox="0 0 320 68" role="img" aria-label="Territory history by turn"><polygon fill="#68d9ff18" points="0,68 ' +
    points +
    ' 320,68"/><polyline stroke="#68d9ff" stroke-width="2" fill="none" points="' +
    points +
    '"/></svg>'
  )
}
function panelBody() {
  const player = s.player,
    list = owned(s),
    delta = income(s, player, true)
  const adjacent = [...new Set(list.flatMap((id) => regions[id].near))].filter(
    (n) => s.map[n].owner !== player,
  )
  const stand = ranking(s)
  const hidden = panel === 'Standings' ? hiddenPowers(s) : null
  switch (panel) {
    case 'Signals':
      return signals(s, draft.contact, archive.current(), draft.page, draft.support)
    case 'Territory':
      return territory()
    case 'Air':
      return airCommand(s, selected, draft)
    case 'Navy':
      return navalCommand(s, selected)
    case 'Build':
      return (s.local && !s.outcome ? provinceLink(selected) : '') + builder(s, selected)
    case 'Works':
      return allWorks(s)
    case 'Orders': {
      const { n, base, size, research, next, total } = forecastOrders(s)
      const key = Object.keys(orderResearch).find((k) => !f().tech.includes(k))
      const budget = s.local
        ? `<section class="order-forecast">
           <strong>${icon('orders', 17)}${total} orders next turn</strong>
           <div><span>Base<b>${base}</b></span><span>Territory<b>+${size}</b></span><span>Research<b>+${research}</b></span></div>
           <small>${n} provinces controlled${next ? ' · +1 at ' + next : ''}</small>
           ${key ? btn('orderStudy:' + key, icon('Research', 16) + era.tech[key][0] + '<b>+' + orderGain(key, n) + '</b>' + icon('ChevronRight', 16), 'order-study') : ''}
           </section>`
        : ''
      return (
        homeFront(s) +
        grantCard(s) +
        frontsList(s, adjacent) +
        budget +
        note(
          f().orders +
            ' orders remaining. Most actions cost one order per origin. Research, reordering, cancellations and rushes use none.',
        ) +
        subhead('Your territories') +
        list.map((id) => territoryRow(id, 'Build or recruit')).join('') +
        subhead('On the frontier') +
        adjacent
          .sort((a, b) => !!s.map[a].owner - !!s.map[b].owner)
          .map((id) => territoryRow(id))
          .join('')
      )
    }
    case 'Economy':
      return (
        strikeLink(s) +
        note(
          'Forecast includes projects due next turn if you hold their territories. Upkeep costs one credit for every three divisions, rounded up.' +
            (sanctionCost(s, player)
              ? ' Sanctions cost you ' + sanctionCost(s, player) + ' credits per turn.'
              : ''),
        ) +
        resources
          .map(
            (r) =>
              '<div class="ledger">' +
              icon(r) +
              labels[r] +
              number(r, f()[r] + ' (' + signed(delta[r]) + ')') +
              '</div>',
          )
          .join('') +
        (s.local ? resourceLedger(s) : '') +
        recoveryLink(s) +
        navyLink(s) +
        subhead('Construction') +
        list.map((id) => territoryRow(id, progressText(s.map[id]), 'build')).join('')
      )
    case 'Military': {
      const last = recentContact(archive.current())
      return (
        btn(
          'signals',
          icon('Radar') + 'SIGINT · Division tracks' + icon('ChevronRight', 16),
          'order strong',
        ) +
        (last >= 0 ? reviewLink(archive.current()[last].contact, last) : '') +
        strikeLink(s) +
        airLink(s) +
        navyLink(s) +
        note(
          'Recruit at a friendly location. Select the destination to transfer or attack. Hold one division in reserve at each origin. Use Match troops to target to bring specialists and put infantry first in the line of march.',
        ) +
        subhead('Field strength') +
        mix(
          s.roles,
          list.flatMap((id) => s.map[id].roster),
        ) +
        note(
          'Division lights show provincial garrisons in provincial games and face wartime borders. Select a light to plan with that unit. Zoom in or open SIGINT for crowded formations.',
        ) +
        subhead('Garrisons') +
        list
          .map((id) =>
            territoryRow(
              id,
              s.map[id].buildings.includes('fort') ? 'Fortified' : 'Recruit or transfer',
            ),
          )
          .join('') +
        subhead('Reachable fronts') +
        adjacent.map((id) => territoryRow(id)).join('')
      )
    }
    case 'Research':
      return researchPanel(s, s.researchGoal, delta.science)
    case 'Diplomacy':
      return diplomacy(
        s,
        selected,
        draft.deal,
        adjacent.filter((id) => !s.map[id].owner),
      )
    case 'Stability':
      return domestic(s, selected)
    case 'Standings':
      return (
        note(victoryRules()) +
        '<progress value="' +
        list.length +
        '" max="' +
        controlTarget(s) +
        '"></progress>' +
        regionalPanel(s) +
        progressChart() +
        btn(
          'history',
          icon('Trophy') + 'Leaderboard & campaign review' + icon('ChevronRight', 16),
          'order strong',
        ) +
        subhead('World standings · territories') +
        stand
          .map(({ p, land, units }, i) =>
            btn(
              'go:' + capital(s, p),
              i +
                1 +
                '. ' +
                flag(p) +
                '<span>' +
                name(p) +
                (p === player ? ' · You' : '') +
                '<small>' +
                (land ? (hidden.has(p) ? 'Unknown strength' : units + ' divisions') : 'Eliminated') +
                '</small></span><b>' +
                land +
                '</b>',
              'row',
              '',
              !land,
            ),
          )
          .join('')
      )
    case 'Search':
      return (
        '<input id="search" type="search" autocomplete="off" placeholder="Search by country or capital" aria-label="Search by country or capital"><div id="results">' +
        results('') +
        '</div>'
      )
    case 'Layers': {
      const o = globe.camera()
      return flowPanel(
        s,
        activity,
        filters,
        focused,
        flowLimit,
        [
          'Political',
          'Terrain',
          'Strength',
          'Economy',
          'Sea lanes',
          'Supply',
          'Relations',
          ...(s.local ? ['Intel'] : []),
        ]
          .map((mode) =>
            btn(
              'mode:' + mode,
              mode + (o.mode === mode ? icon('Check') : ''),
              'layer ' + (o.mode === mode ? 'cyan' : ''),
            ),
          )
          .join('') +
          note(
            {
              Intel:
                'Blue shows friendly provinces. Green marks foreign coverage, purple marks screened provinces and gray shows unknown territory. Open Provinces for details.',
              Relations:
                'Your territories are blue. Amber marks recovery or a pending offer. Allies are green, trade partners purple and recent opponents red.',
              Supply:
                'Green territories have supply. Red territories are isolated. Lines show land routes, escorts, airlifts and combat cover.',
              'Sea lanes':
                'Dashed lines show open routes. Teal ships escort trade, amber ships blockade a crossing, and red marks an incoming blockade. Select a local ship to issue orders.',
              Political:
                'Division lights follow the Divisions filter. Select a light to open SIGINT. Flags show control. Blue frames mark your divisions, green marks allies, amber marks independents and red marks rivals. A ? hides strength. Press F for map filters, wars and the previous five turns of attacks. Press S for SIGINT.',
              Terrain: 'Terrain and coastlines with minimal borders.',
              Strength: 'Red 9+ · Amber 5–8 · Teal 1–4 · Gray unknown',
              Economy:
                'Green shows completed facilities. Counters include reserved sites. A gold hammer shows turns left.',
            }[o.mode],
          ) +
          ['labels', 'units', 'lights', 'routes', 'lit']
            .map((k, i) =>
              btn(
                'toggle:' + k,
                ['Place names', 'Counters', 'Division lights', 'Capital routes', 'Daylight'][i] +
                  '<span class="switch ' +
                  (o[k] ? 'active' : '') +
                  '"></span>',
                'layer',
              ),
            )
            .join(''),
      )
    }
    default:
      return ''
  }
}
function results(q) {
  const list = ids
    .filter((id) =>
      (name(id) + ' ' + regions[id].capital + ' ' + id).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => name(a).localeCompare(name(b)))
  return (
    list.map((id) => territoryRow(id, regions[id].capital)).join('') || note('No matching territory.')
  )
}
function drawPanel() {
  const el = $('#panel')
  el.hidden = !panel
  if (panel !== 'Signals') globe?.signals(draft.report ?? null)
  if (panel === 'Reports') {
    el.className = 'glass campaign-log'
    logPanel.mount()
    return
  }
  el.className =
    panel === 'Signals'
      ? 'glass signals'
      : panel === 'Research'
        ? 'glass research'
        : panel === 'Layers'
          ? 'glass layers'
          : panel === 'Diplomacy' || panel === 'Stability'
            ? 'glass construction politics'
            : panel === 'Air'
              ? 'glass construction navy air'
              : panel === 'Navy'
                ? 'glass construction navy'
                : panel === 'Build' || panel === 'Works'
                  ? 'glass construction'
                  : 'glass'
  if (!panel) {
    el.innerHTML = ''
    return
  }
  const title =
    {
      Diplomacy: icon('Diplomacy', 22) + 'Diplomacy',
      Stability: icon('Diplomacy', 22) + 'Diplomacy',
      Territory: flag(selected) + name(selected),
      Build: icon('Build', 22) + 'Construction',
      Works: 'All projects',
      Air: icon('Plane', 22) + 'Air &amp; supply',
      Navy: icon('Ship', 22) + 'Naval command',
      Orders: 'Issue orders',
      Research: icon('Research', 21) + 'Technology tree',
      Signals: icon('Radar', 22) + 'SIGINT',
      Standings: 'Objectives',
      Layers: icon('SlidersHorizontal', 20) + 'Map filters',
    }[panel] || panel
  el.innerHTML =
    '<div class="panelTitle">' +
    (panel === 'Works' && selected
      ? tool('build:' + selected, 'ArrowLeft', 'Back to construction')
      : '') +
    '<h2>' +
    title +
    '</h2>' +
    (panel === 'Signals' ? tool('refocus', 'Crosshair', 'Frame both formations') : '') +
    (['Territory', 'Build', 'Navy', 'Air', 'Diplomacy', 'Stability'].includes(panel)
      ? '<span class="order-count">' +
        icon('orders', 15) +
        f().orders +
        ' ' +
        (f().orders === 1 ? 'order' : 'orders') +
        '</span>'
      : '') +
    tool('close', 'X', 'Close panel') +
    '</div><div class="scroll">' +
    panelBody() +
    '</div>'
  preview()
  const advanced = $('#preview')?.closest('details')
  if (advanced)
    advanced.ontoggle = () => {
      if (!advanced.isConnected) return
      if (advanced.open) preview()
      else globe.signals(null)
    }
  if (panel === 'Signals') {
    globe.signals(deployment(s, draft.contact, draft.support), true, draft.fit)
    draft.fit = false
  }
  if (panel === 'Search') $('#search').focus()
}
function retarget(id) {
  const keep = draft.keep
  const contact = keep ? plan(s, id, origin, draft.contact.sent) : null
  openPanel('Signals', id, origin, contact)
  draft.keep = keep
}
function openPanel(...args) {
  setPanel(...args)
  update()
}
function setPanel(next = '', id = null, from = '', replay = null) {
  if (panel === 'Signals' && next !== 'Signals') globe.signals(null)
  draft = {}
  if (next === 'Signals') {
    const contact = replay || plan(s, id, from)
    draft = { contact, fit: true }
    id = contact?.to || null
    from = contact?.from || ''
  }
  if (next === 'Reports') logPanel.returnToGame()
  if (next === 'Diplomacy') id = selectContact(s, s.map[id]?.owner)
  if (next === 'Stability') id = selectHome(s, id)
  if (next === 'Air') id = chooseBase(s, id)
  if (next === 'Navy') id = choosePort(s, id)
  if (next === 'Build') {
    if (s.map[id]?.owner !== s.player) id = capital(s)
    if (!id) next = 'Works'
  }
  panel = next
  selected = id
  origin = from
  count = 0
  globe?.select(
    selected,
    panel === 'Navy',
    panel === 'Air',
    panel === 'Diplomacy' || panel === 'Stability',
    panel === 'Standings',
  )
}
function go(id, tab = 'Territory') {
  if (!regions[id]) return
  openPanel(tab, id)
  globe.center(id)
}
function modal(title, html, required = false) {
  $modal.innerHTML =
    '<div class="panelTitle"><h2 id="dialog-title" tabindex="-1">' +
    title +
    '</h2>' +
    (required ? '' : tool('dismiss', 'X', 'Close dialog')) +
    '</div><div class="scroll">' +
    html +
    '</div>'
  $modal.dataset.required = required ? 'yes' : 'no'
  if (!$modal.open) $modal.showModal()
}
function settings() {
  const manual = read('manual')
  modal(
    'Campaign menu',
    note(
      name(s.player) +
        ' · ' +
        s.level +
        ' · Turn ' +
        s.turn +
        (s.extended ? '' : ' / ' + s.turnLimit) +
        ' · ' +
        calendar(s.turn) +
        (Number.isInteger(s.startSeed) ? ' · Seed ' + s.startSeed : ''),
    ) +
      btn('new', icon('Flag') + 'New campaign', 'order strong') +
      btn(
        'gameUpdate',
        icon('RefreshCw') +
          (updater.available() ? 'Update available · Update save' : 'Game updates · Check save'),
        'order',
      ) +
      (!s.outcome
        ? btn(
            s.local ? 'atlas' : 'enableProvinces',
            icon('World') + (s.local ? 'Provincial command · P' : 'Enable provincial play'),
            'order',
          )
        : '') +
      (!s.extended && !s.outcome && s.turnLimit < era.turnLimits.at(-1)
        ? btn('extend', icon('Clock3') + 'Extend campaign', 'order')
        : '') +
      btn('save', icon('Save') + 'Save checkpoint', 'order') +
      btn(
        'load',
        icon('RotateCcw') +
          (manual ? 'Load ' + name(manual.player) + ' · Turn ' + manual.turn : 'No checkpoint yet'),
        'order',
        '',
        !manual,
      ) +
      btn('log', icon('Terminal') + 'Campaign log and commands · L', 'order') +
      btn('guide', icon('CircleHelp') + 'How to play', 'order') +
      btn(
        'fullscreen',
        icon(document.fullscreenElement ? 'Minimize' : 'Maximize') + 'Toggle fullscreen',
        'order',
      ) +
      '<a class="order" href="journal.html" target="_blank" rel="noopener">' +
      icon('BookOpen') +
      'Development journal' +
      icon('ExternalLink', 16) +
      '</a>' +
      note(
        blocked
          ? 'Browser storage unavailable. Progress is temporary.'
          : 'Autosaves after each action in this browser. Your manual checkpoint stays separate.',
      ) +
      btn('updates', icon('Radio') + 'Get release updates', 'order') +
      ($('#analytics-choice')
        ? '<button class="order" data-play-preferences>' +
          icon('Settings') +
          'Analytics preferences</button>'
        : '') +
      btn('manageData', icon('Trash2') + 'Manage saved data', 'order') +
      '<a class="order" href="licenses.html" target="_blank" rel="noopener">' +
      icon('BookOpen') +
      'MIT license and credits' +
      icon('ExternalLink', 16) +
      '</a>' +
      policyLinks +
      `<small>Sovereign · v${project.version} · Modern era<br>` +
      credit +
      '<br>Map data by Natural Earth · Imagery NASA Earth Observatory</small>',
  )
}
function setup(nation, start) {
  const first = !s
  const manual = first && read('manual')
  const title = first
    ? logo +
      `<span><small>Sovereign</small>New campaign</span><span class="campaign-date">January ${era.year}<span id="campaign-end">${calendar(era.turns)}</span></span>`
    : 'New campaign'
  const warning = blocked
    ? 'Storage unavailable. Progress here may be temporary.'
    : first && unreadableAuto
      ? 'Your autosave could not be opened. Starting a campaign will replace it.'
      : ''
  modal(title, picker(s?.level ?? 'Standard', first, manual, warning, !s || !!s.local), first)
  connectPicker(nation, (id, level, seed, limit, provincial) =>
    start(fresh(id, level, seed, limit, provincial)),
  )
  if (manual) $('#picker [data-act=resumeManual]').onclick = () => start(manual, true)
}
function victoryRules() {
  if (s.extended) return 'Continue until one power controls every territory.'
  const goal =
    s.turnLimit === era.turns
      ? 'Control ' + era.target + ' territories or lead'
      : 'Control all ' + ids.length + ' territories or lead'
  return (
    goal +
    ' in territories after turn ' +
    s.turnLimit +
    ' (' +
    calendar(s.turnLimit) +
    '). Divisions break ties, then technologies. Losing your last territory ends the campaign.'
  )
}
function guide() {
  modal(
    'How to play',
    note(victoryRules() + ' A lost capital relocates.') +
      (s.local
        ? subhead('Provinces · P') +
          note(
            'Orders refresh each turn. Start with four and gain one at 25, 100, 300 and 800 controlled provinces. Joint logistics, Automation and Machine command add one each, doubling at 50, 150 and 450 provinces respectively. Open Issue orders to check your forecast and respond to occupations. A counteroffensive reclaims two neighboring provinces held by the same rival for one order, two divisions, 24 credits and one munition. Integrating independent countries costs 2 more influence per country you control beyond three, up to 20 extra. Select a country twice or press P. The Resources layer highlights local goods. Build the suggested site to unlock production. Adjacent producers of different goods each gain one more yield. The Economy panel lists active bonuses and trade partners. Governors fund one vacant site per power every three turns. Open Issue orders to reserve the next free project or let the governor choose. To move a local garrison, select its province, choose Move troops and pick a destination. Select a neighboring country to invade. Secure a majority of its provinces to take control. Survivors regroup at the origin between advances.',
          )
        : '') +
      subhead('Opening moves') +
      note(
        'Choose Your nation to play any of 177 nations. Brighter borders mark active powers. Independent nations keep their own color until they join a power. Choose Issue orders. Integrate an independent neighbor with influence or attack from your capital. Recruit at home and invest in a research campus before ending your turn.',
      ) +
      subhead('Explore') +
      note(
        'Drag to turn the globe, scroll or pinch to zoom. Select a country or search with /. In provincial play, research Orbital imaging to see foreign garrisons. Open P → Intel to manage concealment. Scout to pierce screening with satellites and gain +25% attack for three turns (+40% with Recon drones). Select a glowing point to inspect a division. The lights show troop types within each territory. Press R to plan research.',
      ) +
      subhead('Map filters') +
      note(
        'Press F or select Filters. Choose Wars & attacks to see fronts and strike arrows for this turn and the previous five. Select a turn for recorded orders. Click any marker to inspect it. You can replay battles involving your forces. Choose Log to search the same activity.',
      ) +
      subhead('Expand') +
      note(
        'Use Additional fronts to bring in other neighboring garrisons. In provincial games, send at least two divisions through each of two different border provinces for a 10% pincer bonus. Fresh columns in a pincer can gain an extra province. Attacking again from the same country reduces strength by 15%, then 30% until the next turn. A newly captured country starts at −15%. Stripes mark the territory you could gain. Each participating territory pays one order and its own crossing costs. The defenders fight once against the combined strength. Losses alternate between columns. Combat orders resolve immediately. Choose the destination and commit divisions from a neighbor. Sea crossings normally cost 12 extra. Island ferries reduce this to 4. Armies roll between 80% and 120% of attack strength. Original capitals gain 3 defense while held by their founder.',
      ) +
      subhead('Develop') +
      note(
        'Open Build (B) and choose a territory. Each project costs one order plus the resources shown. Territories build in parallel. Each works on its first project after rivals move, before collecting income. A gold hammer counts down the active project. Occupation clears unfinished work. Completed sites transfer to the new owner.',
      ) +
      note(
        'Each territory has three sites. Move a project to the front without losing progress, pay to rush it, or cancel for the unspent materials. Select an operating facility to upgrade it through research or clear the site. Trade pacts give both sides income and five turns of peace.',
      ) +
      subhead('Control the sea') +
      note(
        'Open Naval command (N). A completed naval base provides one fleet. Escort a friendly or independent route for 6 credits per turn. On a hostile crossing, the same fleet costs your rival 8 credits per turn and boosts your attack and defense there by 30%. Both missions waive your crossing fee.',
      ) +
      note(
        'Rival fleets on the same route cancel each other’s bonuses. Sign a trade pact to switch blockades to escorts. A fleet stays at its post until reassigned, recalled or its base is lost.',
      ) +
      subhead('Campaign log and objectives') +
      note(
        'Press S for SIGINT. Each crossed frame represents one division. Pick divisions on the map or from the roster. The first selected take losses first. A ? marks a force outside your intelligence range. Review your battles and transfers in the campaign log.',
      ) +
      note(
        'Press L or select Campaign log below the map. Search by territory or turn, select an event to locate it, or download the log. Type /help for orders. The Player button unlocks local admin tools after confirmation and marks the campaign as a sandbox.',
      ) +
      note(
        'Choose one free regional objective under Objectives. Meet its conditions after rival moves to collect the reward once.',
      ) +
      subhead('Diplomacy and stability') +
      note(
        'Press D to negotiate. An alliance includes trade, eight turns of peace, shared frontier intelligence and 20% defense next to your ally. Each power can have one ally. A gold badge marks an incoming offer. War suspends talks until three turns after the latest attack. Sanctions block new treaties for four turns. They cost you 2 credits each turn and cost the other power 8. You can sanction one power at a time.',
      ) +
      note(
        'Conquests start at 40% stability and cost four credits each turn until fully recovered. Supply, four or more divisions and a cultural center speed recovery. Fund relief in the Stability tab to restore up to 40 points and advance the local project by one turn. Peaceful integration avoids these costs.',
      ) +
      subhead('Campaign review') +
      note(
        'Press H to review the map, leaderboard, battles and public events. Scroll over the map, drag the timeline or use the arrow keys. Select a nation to follow its progress. Closing the review returns to the current game.',
      ) +
      subhead('Division lights') +
      note(
        'Large pulses are yours. A colored center identifies the troop type. The outer ring on a foreign unit shows its power. Select a light or press S to plan an order. The map makes room for labels and shows only identified divisions.',
      ) +
      Object.values(era.troops)
        .map(
          (t) =>
            '<p><i class="beacon" style="--role:' +
            t.tone +
            '"></i> <b>' +
            t.name +
            '</b> · ' +
            t.effect +
            '</p>',
        )
        .join('') +
      subhead('Air and supply') +
      note(
        'Press A to trace routes from the capital. Supply crosses friendly land and escorted sea routes. In provincial games, nations that start with only sea routes run ferries between their islands and neighboring friendly shores. A blockade on either end shuts down the ferry. Escorts still provide supply. Without Rapid resupply, isolated troops lose 20% attack strength and cost 10 more credits and 4 more industry to recruit. Reconnect them by land, escort or airlift.',
      ) +
      note(
        'Military → Air strikes shows drone kits, munitions and a forecast. Launch drones from a supplied neighboring territory, or bomb from a supplied airfield to reduce defense this turn. Each launch uses one order. Strikes cannot capture territory. Air cover prevents one loss. A supplied airfield can cover one territory within one hop or fly supplies up to two hops. Cover strengthens attacks and defense there by 25%. Airfield II adds one hop to each mission and increases cover to 40%. Sensor fusion adds 15 percentage points. Reassigning the wing ends the previous mission.',
      ) +
      subhead('End turn') +
      note(
        'Rivals act, resources arrive and orders refresh. Review the situation reports to see which borders moved. A cabinet decision arrives every five turns.',
      ) +
      btn('dismiss', 'Return to map', 'order strong'),
  )
}
function checkDialogs() {
  if (s.outcome) {
    const won = s.outcome.winner === s.player
    modal(
      won ? 'Victory' : 'Defeat',
      note(escapeText(s.outcome.reason)) +
        note('Turn ' + s.turn + ' · ' + owned(s).length + ' territories under your control.') +
        (won && !s.extended && owned(s).length < ids.length
          ? btn('continue', 'Continue to world conquest', 'order strong')
          : '') +
        btn('history', icon('History') + 'Review campaign & leaderboard', 'order strong') +
        btn('new', 'New campaign', 'order') +
        btn('dismiss', 'Review map', 'order'),
    )
  } else if (s.event !== null) {
    const [title, description, choices] = events[s.event]
    modal(
      title,
      note('Cabinet decision · ' + calendar(s.turn)) +
        note(description) +
        choices
          .map(([label, r, n], i) => btn('decide:' + i, label + number(r, '+' + n), 'order'))
          .join(''),
      true,
    )
  }
}
function changed(showDialogs = true) {
  if (f().tech.includes(s.researchGoal)) delete s.researchGoal
  if (!save()) toast('Storage unavailable. This campaign is temporary.')
  feedIndex = 0
  update()
  if (showDialogs) checkDialogs()
}
function openingLabel(next, checkpoint) {
  return checkpoint ? 'Checkpoint restored · history continues from turn ' + next.turn : 'New campaign'
}
async function reset(next, checkpoint = false) {
  if (switching) return
  switching = true
  $modal.close()
  const missing = !next.archiveId
  record(s, 'system', checkpoint ? 'Loading a manual checkpoint.' : 'Leaving for a new campaign.')
  try {
    await archive.attach(next, openingLabel(next, checkpoint), checkpoint)
    s = next
    updater.refresh()
    filters = {
      ...filters,
      period: 'live',
      nation: checkpoint && next.factions[filters.nation] ? filters.nation : '',
    }
    logPanel.reset()
    if (missing && checkpoint) save('manual')
    feedIndex = 0
    setPanel()
    globe.center(capital(s) ?? s.player, true)
    changed()
  } finally {
    switching = false
  }
}
function act(command) {
  if (switching) return
  const [op, k, item] = command.split(':')
  if (updater?.handle(op, k)) return
  switch (op) {
    case 'manageData': {
      modal(
        'Manage saved data',
        '<p>Sovereign saves campaigns, checkpoints, map filters and command history in this browser. Close other game tabs first. Downloaded files and site preferences stay on your device.</p>' +
          '<p><strong>Erasing all campaigns is permanent.</strong> A log export cannot restore a game.</p>' +
          '<label for="erase-confirm">Type DELETE to confirm</label><input id="erase-confirm" autocomplete="off" maxlength="6" spellcheck="false">' +
          '<p role="status" id="erase-status"></p>' +
          btn('eraseData', 'Erase all campaigns', 'order warn', '', true) +
          btn('settings', 'Cancel', 'order') +
          policyLinks,
      )
      const field = $('#erase-confirm')
      field.oninput = () => {
        $('[data-act="eraseData"]').disabled = field.value !== 'DELETE'
      }
      field.focus()
      break
    }
    case 'eraseData': {
      if (!$modal.open || $('#erase-confirm')?.value !== 'DELETE') return
      switching = true
      modal(
        'Erasing campaigns',
        '<p id="erase-status" role="status">Removing local saves and history…</p>',
        true,
      )
      archive
        .erase(STORE, () => {
          $('#erase-status').textContent =
            'Close the other Sovereign game tabs to finish erasing the archive.'
        })
        .then(() => location.reload())
        .catch(() => {
          switching = false
          modal(
            'Removal incomplete',
            '<p>Your browser could not remove all local data. Check the site storage permissions and reload before playing again.</p>',
          )
        })
      return
    }
    case 'strike':
      modal('Air strikes', strikePanel(s, k, item))
      break
    case 'history':
      return review.open(k || archive.active)
    case 'mapLog':
      openPanel('Reports')
      logPanel.showMap()
      break
    case 'period':
      changeFilters({ period: k })
      break
    case 'preset':
      if (k === 'reset') changeFilters(defaults())
      else if (k === 'war') changeFilters({ active: ['war', 'attack'], period: 'live' })
      else changeFilters({ active: k === 'all' ? [...types] : [] })
      break
    case 'filter': {
      const top = $('#panel .scroll').scrollTop
      changeFilters({
        active: filters.active.includes(k)
          ? filters.active.filter((t) => k !== t)
          : [...filters.active, k],
      })
      $('#panel .scroll').scrollTop = top
      break
    }
    case 'flow':
    case 'focus': {
      const item = activity.items[Number(k)]
      if (!item) break
      focused = item.key
      openPanel('Layers')
      globe.frameFlow(item)
      break
    }
    case 'unfocus':
      focused = ''
      update()
      break
    case 'flowMore': {
      const top = $('#panel .scroll').scrollTop
      flowLimit += 24
      drawPanel()
      $('#panel .scroll').scrollTop = top
      break
    }
    case 'jump':
      $('#panel .scroll').scrollTop = k === 'base' ? $('#flow-base').offsetTop - 54 : 0
      break
    case 'signals': {
      if (!k && panel === 'Signals') return openPanel()
      const id = k || selected
      const rows = archive.current(),
        latest = rows[recentContact(rows)]?.contact
      if (
        !k &&
        !id &&
        latest &&
        (!capital(s) || (latest.attacker !== s.player && latest.turn === s.turn - 1))
      )
        return openPanel('Signals', null, '', latest)
      if (s.map[id]?.owner === s.player) return openPanel('Signals', null, id)
      openPanel('Signals', id, origin)
      break
    }
    case 'review': {
      const row = archive.current()[Number(k)]
      if (row?.contact) openPanel('Signals', null, '', row.contact)
      break
    }
    case 'phase':
      if (panel === 'Signals' && draft.contact?.result) globe.phase(k)
      break
    case 'refocus':
    case 'replay':
      if (panel === 'Signals') {
        globe.signals(null, true)
        globe.signals(deployment(s, draft.contact, draft.support), true, true)
      }
      break
    case 'match':
      draft.match = !draft.match
      draft.report = null
      draft.support = draft.support?.map(({ from, units }) =>
        draft.match ? { from, units, divisions: recommend(s, from, selected, units) } : { from, units },
      )
      preview()
      break
    case 'pin':
    case 'role': {
      const top = $('#panel .scroll').scrollTop
      if (op === 'pin') {
        if (!k || s.researchGoal === k) delete s.researchGoal
        else s.researchGoal = k
        if (!save()) toast('Storage unavailable. This goal is temporary.')
      } else draft.role = k
      drawPanel()
      $('#panel .scroll').scrollTop = op === 'pin' ? 0 : top
      break
    }
    case 'intelStudy':
    case 'orderStudy':
      if (Object.hasOwn(era.tech, k)) {
        openPanel('Research')
        const card = document.querySelector('[data-tech="' + k + '"] .discovery')
        card?.focus()
        card?.scrollIntoView({ block: 'center' })
      }
      break
    case 'focusTech':
      if (Object.hasOwn(era.tech, k))
        document.querySelector('[data-tech="' + k + '"] .discovery')?.focus()
      break
    case 'branch':
      document.querySelectorAll('.branch')[Number(k)]?.scrollIntoView({ block: 'start' })
      break
    case 'recommend':
    case 'roster':
    case 'pick': {
      const c = draft.contact
      if (panel !== 'Signals' || !c?.origin || c.result) return
      const top = $('#panel .scroll').scrollTop
      if (op === 'roster') {
        draft.page = Number(k)
        drawPanel()
        $('#panel .scroll').scrollTop = top
        break
      }
      if (op === 'recommend') {
        draft.keep = true
        draft.contact = plan(s, c.to, c.from, recommend(s, c.from, c.to, c.sent.length))
        draft.support = draft.support?.map((col) => ({
          ...col,
          divisions: recommend(s, col.from, c.to, col.units),
        }))
        drawPanel()
        $('#panel .scroll').scrollTop = top
        break
      }
      if (!c.origin.includes(k)) return
      const picked = c.sent.includes(k) ? c.sent.filter((v) => v !== k) : [...c.sent, k]
      if (!picked.length || picked.length >= c.origin.length) {
        toast(picked.length ? 'Leave at least one division behind.' : 'Select at least one division.')
        return
      }
      draft.keep = true
      draft.contact = plan(s, c.to, c.from, picked)
      drawPanel()
      $('#panel .scroll').scrollTop = top
      break
    }
    case 'log':
      $modal.close()
      openPanel('Reports')
      break
    case 'choose':
      logPanel.confirmGoal(k)
      break
    case 'close':
      openPanel()
      break
    case 'air': {
      if (!k && panel === 'Air') {
        openPanel()
        break
      }
      const id = chooseBase(s, k || selected)
      openPanel('Air', id)
      if (id) {
        const other =
          s.map[id].wing?.to ||
          supply(s).get(id)?.from ||
          owned(s).find((n) => s.map[n].wing?.to === id)
        if (other && other !== id) globe.focusLane(id, other)
        else globe.center(id)
      }
      break
    }
    case 'talk':
      openPanel('Diplomacy', k ? capital(s, k) : null)
      if (selected) globe.center(selected)
      break
    case 'stability':
      openPanel('Stability', k)
      if (selected) globe.center(selected)
      break
    case 'deal':
      draft = { deal: k }
      drawPanel()
      break
    case 'task':
      draft = { kind: k }
      drawPanel()
      break
    case 'navy': {
      if (!k && panel === 'Navy') {
        openPanel()
        break
      }
      const id = choosePort(s, k || selected)
      openPanel('Navy', id)
      if (id)
        globe.focusLane(id, item || s.map[id].patrol || blockaders(s, id)[0] || regions[id].sea[0])
      break
    }
    case 'locate': {
      const home = selected
      if (innerWidth <= 700) openPanel()
      globe.focusLane(home, k)
      break
    }
    case 'cross':
      openPanel('Territory', item, k)
      globe.focusLane(k, item)
      break
    case 'works':
      openPanel('Works', selected)
      break
    case 'manage': {
      const [title, html] = confirmProject(s, selected, k, item)
      modal(title, html)
      break
    }
    case 'panel':
      if (k === 'Diplomacy' && panel !== 'Diplomacy' && panel !== 'Stability') {
        const q = s.map[selected]?.owner
        act('talk' + (q && q !== s.player ? ':' + q : ''))
      } else if (k === 'Diplomacy') openPanel()
      else if (k === 'Build' && panel !== 'Build') {
        const target = s.map[selected]?.owner === s.player ? selected : capital(s)
        if (target && target !== selected) globe.center(target)
        openPanel('Build', target)
      } else openPanel(k === 'Map' || panel === k ? '' : k)
      break
    case 'go':
      go(k)
      break
    case 'build':
      if (selected === k) openPanel('Build', k)
      else go(k, 'Build')
      break
    case 'in':
    case 'out':
      globe.zoom(op === 'in' ? 0.75 : 1.33)
      break
    case 'flat':
      globe.options({ flat: !globe.camera().flat })
      update()
      break
    case 'mode':
      globe.options({ mode: k })
      if (k === 'Supply' || k === 'Sea lanes') {
        const type = k === 'Supply' ? 'supply' : 'naval'
        if (!filters.active.includes(type)) changeFilters({ active: [...filters.active, type] })
      }
      drawPanel()
      act('jump:base')
      break
    case 'toggle':
      globe.options({ [k]: !globe.camera()[k] })
      drawPanel()
      act('jump:base')
      break
    case 'home':
      openPanel()
      globe.center(capital(s) ?? s.player, true)
      break
    case 'acceptLoss':
    case 'do': {
      const a = JSON.parse(decodeURIComponent(k))
      if (op === 'do' && a.kind !== 'demolish') {
        const lost = supplyRisk(s, a)
        if (lost.length) {
          modal(
            'Cut the supply route?',
            note(
              'This order will isolate ' +
                lost.map(name).join(', ') +
                (f().tech.includes('resupply')
                  ? '. Local wings will be grounded. Rapid resupply protects recruitment costs and attack strength.'
                  : '. Recruiting there will cost more, attacking divisions will lose 20% strength and local wings will be grounded.'),
            ) +
              btn('dismiss', 'Keep supply route', 'order strong') +
              btn('acceptLoss:' + k, 'Continue and cut supply', 'order warn'),
          )
          break
        }
      }
      if ($modal.open) $modal.close()
      const result = execute(s, a)
      if (panel !== 'Signals' || !result.ok) toast(result.text || result.reason)
      if (result.ok) {
        if (panel === 'Signals' && result.contact) {
          draft = { contact: result.contact, fit: true }
        } else if (panel === 'Signals' && draft.contact?.kind === 'watch') {
          draft.contact = plan(s, a.id)
        } else if (panel === 'Signals' && a.kind === 'scan') {
          const c = draft.contact
          draft.contact = plan(s, c.to, c.from, c.sent)
        } else if (panel === 'Territory' && result.contact) {
          draft = { report: result.contact }
        } else if (panel === 'Territory') draft = { role: draft.role }

        if (a.kind === 'attack' || a.kind === 'join') {
          count = 0
          origin = ''
        }
        const prev = $('#panel .scroll')?.scrollTop
        if (airOrders.has(a.kind) || politicalOrders.has(a.kind)) draft = {}
        if (strikeOrders.has(a.kind)) {
          openPanel()
          globe.frameFlow({ from: a.from, to: a.id })
        }
        changed()
        if (airOrders.has(a.kind) && a.key && a.key !== a.id) globe.focusLane(a.id, a.key)
        if (a.kind === 'deploy') globe.focusLane(a.id, a.key)
        if (
          !result.contact &&
          !constructionOrders.has(a.kind) &&
          !patrolOrders.has(a.kind) &&
          !airOrders.has(a.kind) &&
          !politicalOrders.has(a.kind) &&
          prev &&
          $('#panel .scroll')
        )
          $('#panel .scroll').scrollTop = prev
      }
      break
    }
    case 'end':
      if (!s.outcome) {
        endTurn(s)
        if (panel === 'Layers') setPanel('Layers')
        else if (panel === 'Reports') setPanel('Reports')
        else if (panel === 'Standings') setPanel('Standings')
        else if (panel === 'Diplomacy') setPanel('Diplomacy', s.proposal ? null : selected)
        else if (panel === 'Stability') setPanel('Stability', selected)
        else if (panel === 'Air') setPanel('Air', selected)
        else if (panel === 'Navy') setPanel('Navy', selected)
        else if (panel === 'Build' && s.map[selected]?.owner === s.player) setPanel('Build', selected)
        else if (panel === 'Works')
          setPanel('Works', s.map[selected]?.owner === s.player ? selected : capital(s))
        else setPanel()
        changed()
      } else checkDialogs()
      break
    case 'decide':
      decide(s, +k)
      $modal.close()
      changed()
      break
    case 'continue':
      continueWorld(s)
      $modal.close()
      changed()
      break
    case 'older':
    case 'newer':
      feedIndex = (feedIndex + (op === 'older' ? 1 : -1) + s.feed.length) % s.feed.length
      update()
      break
    case 'updates':
      modal('Release updates', instructions + note(credit))
      break
    case 'hideUpdates':
      dismissUpdates()
      $('#updates').hidden = true
      break
    case 'guide':
      guide()
      break
    case 'enableProvinces':
      if (!s.local && !s.outcome)
        modal(
          'Enable provinces?',
          note(
            'Invasions will advance across provinces. Governors will develop empty sites. This changes the rules for this autosave. Load a prior manual checkpoint to return to classic play.',
          ) +
            btn('adopt', 'Enable provinces', 'order strong') +
            btn('settings', 'Keep classic rules', 'order'),
        )
      break
    case 'adopt':
      if (s.local || s.outcome) break
      s.local = newDistricts()
      for (const id of Object.keys(s.map)) deployPosts(s, id)
      record(s, 'system', 'Provincial command enabled.')
      $modal.close()
      changed()
      act('atlas')
      break
    case 'defend':
    case 'grantSite':
    case 'intelAtlas':
    case 'resources':
    case 'atlas': {
      if (!s.local || s.outcome || s.event !== null || $('#province-atlas[open]')) break
      if ($modal.open) $modal.close()
      const place = regions[k] ? k : regions[selected] ? selected : capital(s)
      const focused = op === 'grantSite' || op === 'defend'
      const from =
        op === 'resources' || focused
          ? null
          : regions[item]
            ? item
            : origin && s.map[origin]?.units > 1
              ? origin
              : null
      setPanel()
      update()
      provinceAtlas(
        s,
        place,
        from,
        (a) => {
          const result = execute(s, a)
          if (result.ok) changed()
          return result
        },
        () => act('end'),
        () => {
          if (s.outcome) checkDialogs()
        },
        op === 'resources' ? item || 'all' : '',
        (key) => act('intelStudy:' + key),
        op === 'intelAtlas' || (globe.camera().mode === 'Intel' && op !== 'resources' && !focused),
        focused ? Number(item) : null,
      )
      break
    }
    case 'extend':
      if (!s.extended && !s.outcome && s.turnLimit < era.turnLimits.at(-1))
        modal(
          'Extend campaign',
          note('Current deadline · Turn ' + s.turnLimit + ' · ' + calendar(s.turnLimit)) +
            '<label for="longer">New deadline</label><select id="longer">' +
            limitOptions(s.turnLimit) +
            '</select>' +
            note(
              'The power with the most territories wins at the new deadline. Only world conquest or losing your last territory can end the game earlier. You can’t shorten this campaign. Manual checkpoints keep their original deadlines.',
            ) +
            btn('applyLimit', 'Extend campaign', 'order strong') +
            btn('settings', 'Keep current deadline', 'order'),
        )
      break
    case 'applyLimit':
      if (extendCampaign(s, Number($('#longer')?.value))) {
        $modal.close()
        changed()
        toast('Campaign extended to turn ' + s.turnLimit + ' · ' + calendar(s.turnLimit))
      }
      break
    case 'settings':
      settings()
      break
    case 'dismiss':
      $modal.close()
      break
    case 'fullscreen':
      if (!document.fullscreenEnabled) {
        $modal.close()
        toast('Fullscreen unavailable')
        break
      }
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => toast('Fullscreen unavailable'))
      $modal.close()
      break
    case 'save':
      $modal.close()
      {
        const ok = save('manual'),
          message = ok ? 'Checkpoint saved.' : 'Browser storage unavailable.'
        record(s, 'system', message, { failed: !ok })
        toast(message)
      }
      break
    case 'load':
      {
        const saved = read('manual')
        if (saved) reset(saved, true)
      }
      break
    case 'new':
      setup(ids.includes(k) ? k : s.player, reset)
      break
  }
}
async function boot() {
  $modal.addEventListener('cancel', (e) => {
    if ($modal.dataset.required === 'yes') e.preventDefault()
    else record(s, 'ui', 'Dismissed dialog.')
  })
  // Another tab may have removed these campaigns. Do not write a stale save back.
  window.addEventListener('storage', (e) => {
    if (
      e.storageArea === localStorage &&
      (e.key === STORE + 'auto' || e.key === null) &&
      e.newValue === null &&
      s
    ) {
      switching = true
      location.reload()
    }
  })
  // The picker owns the first screen. Nothing is saved or archived until confirmation.
  let checkpoint = false
  if (!resumed) {
    $('#loader').hidden = true
    s = await new Promise((resolve) => {
      setup('FRA', (chosen, manual = false) => {
        checkpoint = manual
        $modal.close()
        $modal.replaceChildren()
        resolve(chosen)
      })
    })
    $('#loader').hidden = false
  }
  if (!s.factions[filters.nation]) filters.nation = ''
  const updates = $('#updates')
  updates.innerHTML =
    btn('updates', icon('Radio', 15) + 'Get updates') +
    tool('hideUpdates', 'X', 'Dismiss release banner')
  updates.hidden = !showUpdates()
  archive = await openArchive(
    () => toast('Log storage unavailable. Export before closing.'),
    () => logPanel?.onAppend(),
  )
  const missing = !s.archiveId
  await archive.attach(s, resumed ? 'Campaign resumed' : openingLabel(s, checkpoint), checkpoint)
  if (missing && checkpoint) save('manual')
  if (missing || checkpoint || upgradedAuto) save()
  updater = gameUpdates({
    store: STORE,
    state: () => s,
    archive,
    read,
    modal,
    toast,
    start: () => setup(s.player, reset),
    resume: reset,
  })
  review = campaignReview(archive, () => s)
  logPanel = createLogPanel({
    archive,
    state: () => s,
    act,
    modal,
    changed,
    manual: () => read('manual'),
    mapEvents: () =>
      activity.items
        .map((item, focus) => ({
          kind: 'map',
          focus,
          actor: item.actor,
          turn: item.turn || s.turn,
          id: item.to,
          text: item.label + ' · ' + routeLabel(item) + ' · ' + item.detail,
        }))
        .sort((a, b) => a.turn - b.turn),
  })
  logPanel.reset()
  globe = await initGlobe({
    getState: () => s,
    inspectUnit: (id, code) => {
      if (s.map[id].owner !== s.player) return openPanel('Signals', id)
      const contact = plan(s, null, id, s.map[id].units > 1 ? [code] : [])
      openPanel('Signals', null, id, contact)
      draft.keep = true
    },
    inspectFlow: (index) => act('flow:' + index),
    air: (home) => act('air:' + home),
    fleet: (home, to) => act('navy:' + home + ':' + to),
    select: (id) => {
      if (s.local && !s.outcome && panel === 'Territory' && selected) {
        if (selected === id) return act('atlas:' + id)
        if (s.map[selected].owner === s.player && regions[selected].near.includes(id))
          return act('atlas:' + id + ':' + selected)
      }
      if (panel === 'Signals') {
        if (s.map[origin]?.owner === s.player && regions[origin].near.includes(id)) return retarget(id)
        if (s.map[id].owner === s.player) return openPanel('Signals', null, id)
        return openPanel('Signals', id)
      }
      if (panel === 'Diplomacy' && s.map[id].owner && s.map[id].owner !== s.player)
        return openPanel('Diplomacy', id)
      if ((panel === 'Diplomacy' || panel === 'Stability') && s.map[id].owner === s.player)
        return openPanel('Stability', id)
      openPanel(
        panel === 'Air' && s.map[id].owner === s.player
          ? 'Air'
          : panel === 'Navy' && s.map[id].owner === s.player && regions[id].sea.length
            ? 'Navy'
            : (panel === 'Build' || panel === 'Works') && s.map[id].owner === s.player
              ? 'Build'
              : 'Territory',
        id,
      )
    },
    clear: () => openPanel(),
  })
  $('#loader').remove()
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('button,a')
      if (
        !b ||
        b.closest('#review,#console-form,#analytics-choice,[data-play-preferences]') ||
        b.dataset.act?.startsWith('do:') ||
        b.dataset.act?.startsWith('acceptLoss:')
      )
        return
      const label = b.getAttribute('title') || b.textContent.trim().replace(/\s+/g, ' ').slice(0, 100)
      const cmd = b.dataset.act
      const id = cmd?.split(':')[1]
      record(
        s,
        'ui',
        cmd?.startsWith('go:') ? 'Located ' + name(id) + '.' : label || 'Selected control',
        { id: Object.hasOwn(regions, id) ? id : undefined },
      )
    },
    true,
  )
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]')
    if (b && !b.disabled) act(b.dataset.act)
  })
  document.addEventListener('input', (e) => {
    if (e.target.dataset.join) {
      e.target.nextElementSibling.value = e.target.value
      draft.support = [...document.querySelectorAll('#panel [data-join]')]
        .filter((input) => Number(input.value) > 0)
        .map((input) => {
          const from = input.dataset.join,
            units = Number(input.value)
          const matched = draft.match || draft.support?.find((c) => c.from === from)?.divisions
          return matched
            ? { from, units, divisions: recommend(s, from, selected, units) }
            : { from, units }
        })
      if (panel === 'Territory') {
        draft.report = null
        preview()
        return
      }
    }
    if (e.target.id === 'sig-count') {
      const c = draft.contact
      const n = Number(e.target.value)
      const prior = new Set(c.sent)
      const picked = c.sent.concat(c.origin.filter((id) => !prior.has(id))).slice(0, n)
      draft.contact = plan(s, c.to, c.from, picked)
    }
    if (panel === 'Signals' && (e.target.id === 'sig-count' || e.target.dataset.join)) {
      globe.signals(deployment(s, draft.contact, draft.support), true)
      const tmp = document.createElement('div')
      tmp.innerHTML = signals(s, draft.contact, archive.current(), draft.page, draft.support)
      for (const selector of [
        '.signal-count ~ .order',
        '.signal-count',
        '.battle-stats',
        '.battle-cost',
        '.unit-picks',
        '.march-mix',
        '.roll',
      ]) {
        const next = tmp.querySelector(selector)
        if (next && $('#panel ' + selector)) $('#panel ' + selector).replaceWith(next)
      }
      $('#panel .signal-error')?.remove()
      if (tmp.querySelector('.signal-error'))
        $('#panel .warn')?.after(tmp.querySelector('.signal-error'))
    }
    if (e.target.id === 'search') $('#results').innerHTML = results(e.target.value)
    if (e.target.id === 'units') {
      draft.report = null
      count = +e.target.value
      preview()
    }
  })
  document.addEventListener('change', (e) => {
    const control = e.target
    if (control.id === 'country-search') return
    if (control.id === 'search') record(s, 'ui', 'Searched for a territory.')
    if (!control.id.startsWith('log-') && control.id !== 'console-input' && control.id !== 'search') {
      const label = control.getAttribute('aria-label') || control.id
      record(s, 'ui', label + ' · ' + (control.selectedOptions?.[0]?.textContent || control.value))
    }
    if (control.id === 'strike-from' || control.id === 'strike-to') {
      const selector = control.id
      modal('Air strikes', strikePanel(s, $('#strike-to').value, $('#strike-from').value))
      $('#' + selector).focus()
    }
    if (control.id === 'flow-power') changeFilters({ nation: control.value })
    if (control.id === 'flow-period') changeFilters({ period: control.value })
    if (e.target.id === 'origin') {
      origin = e.target.value
      draft = {}
      count = 0
      drawPanel()
    }
    if (control.id === 'sig-origin') openPanel('Signals', null, control.value)
    if (control.id === 'sig-target') retarget(control.value)
    if (e.target.id === 'contact') act('talk:' + e.target.value)
    if (e.target.id === 'domestic') act('stability:' + e.target.value)
    if (e.target.id === 'air-home') act('air:' + e.target.value)
    if (e.target.id === 'air-target') {
      draft = { kind: flightOptions(s, selected, draft).kind, to: e.target.value }
      drawPanel()
      if (draft.to !== selected) globe.focusLane(selected, draft.to)
      else globe.center(selected)
    }
    if (e.target.id === 'home-port') act('navy:' + e.target.value)
    if (e.target.id === 'construction-country') go(e.target.value, 'Build')
  })
  document.addEventListener('keydown', (e) => {
    if (
      $('#province-atlas[open], #analytics-choice[open]') ||
      review.visible() ||
      $modal.open ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return
    if (e.key === 'Escape') {
      record(s, 'ui', 'Closed panel.')
      return openPanel()
    }
    if (['INPUT', 'SELECT'].includes(e.target.tagName)) return
    if (e.key.toLowerCase() === 'p') {
      e.preventDefault()
      return act(s.local ? 'atlas' : 'enableProvinces')
    }
    const shortcuts = {
      h: 'Campaign review',
      r: 'Technology tree',
      f: 'Map filters',
      s: 'SIGINT',
      l: 'Campaign log',
      '`': 'Campaign log',
      '/': 'Search',
      a: 'Air and supply',
      n: 'Naval command',
      b: 'Construction',
      d: 'Diplomacy',
      '?': 'Help',
      '+': 'Zoom in',
      '=': 'Zoom in',
      '-': 'Zoom out',
    }
    const shortcut = shortcuts[e.key.toLowerCase()]
    if (shortcut) record(s, 'ui', 'Shortcut · ' + shortcut)
    if (e.key.startsWith('Arrow') && !e.repeat) record(s, 'ui', 'Panned the map.')
    if (['l', '`'].includes(e.key.toLowerCase())) {
      e.preventDefault()
      act('panel:Reports')
      if (panel === 'Reports') $('#console-input')?.focus()
      return
    }
    if (e.key === '/') {
      e.preventDefault()
      openPanel('Search')
    }
    if (e.key === '?') guide()
    if (e.key.toLowerCase() === 'f') act('panel:Layers')
    if (e.key.toLowerCase() === 's') act('signals')
    if (e.key.toLowerCase() === 'h') act('history')
    if (e.key.toLowerCase() === 'r') act('panel:Research')
    if (e.key.toLowerCase() === 'd') act('panel:Diplomacy')
    if (e.key.toLowerCase() === 'a') act('air')
    if (e.key.toLowerCase() === 'n') act('navy')
    if (e.key.toLowerCase() === 'b') act('panel:Build')
    if (e.key === '+' || e.key === '=') act('in')
    if (e.key === '-') act('out')
    if (e.key.startsWith('Arrow'))
      globe.pan(
        e.key === 'ArrowLeft' ? 85 : e.key === 'ArrowRight' ? -85 : 0,
        e.key === 'ArrowDown' ? -85 : e.key === 'ArrowUp' ? 85 : 0,
      )
  })
  update()
  updater.init()
  checkDialogs()
  if (blocked) toast('Browser storage unavailable. Progress is temporary.')
}
function launch() {
  boot().catch((err) => {
    $modal.close()
    if ($('#loader')) {
      $('#loader').hidden = false
      $('#loader').textContent = 'Map initialization failed. Reload to retry.'
    }
    console.error(err)
  })
}
const preference = document.querySelector('#analytics-choice[open]')
if (preference) preference.addEventListener('close', launch, { once: true })
else launch()
