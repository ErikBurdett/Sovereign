import { defendSite, peacePlan, readiness } from './front-panel.js'
import { fatigue } from './readiness.js'
import { previewAttack, extraFronts, battleReport } from './battle-plan.js'
import { picture, hasOrbit } from './intel.js'
import { reference } from './strength.js'
import { deposits, deposit, goods, produces } from './resources.js'
import { resourceCard } from './resource-panel.js'
import { mix } from './force-panel.js'
import { geometry, mapContent, routes } from './province-map.js'
import {
  provinces,
  seats,
  siteYield,
  assignments,
  districts,
  posts,
  localWorks,
  suggestEntry,
  frontline,
  headquarters,
  threshold,
  grantTurn,
  eligibleGrant,
} from './provinces.js'
import { modern, regions, name, ids, calendar } from './modern.js'
import { orders, quote, recommend, visible, capital } from './engine.js'
import { flag } from './controls.js'
import { icon } from './icons.js'
import { record } from './activity.js'

const button = (key, label, cls = '', disabled = false) =>
  `<button type="button" data-local="${key}" class="${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`
const option = (key, label, active) =>
  `<option value="${key}" ${key === active ? 'selected' : ''}>${label}</option>`
const cost = (q) =>
  Object.entries(q.cost)
    .filter(([, v]) => v)
    .map(([r, v]) => icon(r, 14) + v)
    .join(' ')
const sorted = (list) => [...list].sort((a, b) => name(a).localeCompare(name(b)))
const industryGlyphs = {
  market: 'credits',
  mill: 'industry',
  school: 'science',
  fort: 'Shield',
  council: 'influence',
}
const title = (i) => provinces[i].name
export function provinceAtlas(
  s,
  start,
  source,
  issue,
  end,
  leave,
  initialFilter = '',
  research,
  intel = false,
  focusSite = null,
) {
  const root = document.createElement('dialog')
  root.id = 'province-atlas'
  root.setAttribute('aria-label', 'Provincial command')
  document.body.append(root)
  const $ = (q) => root.querySelector(q)
  const p = s.player,
    l = s.local,
    f = s.factions[p]
  let filter = initialFilter,
    tactic = '',
    support = {},
    report = null,
    plan = null
  let id,
    pick,
    from,
    geo,
    line,
    moving,
    amount,
    feedback = '',
    zoom,
    cx,
    cy,
    drag,
    pending
  const own = () => s.map[id].owner === p
  const origins = () =>
    regions[id].near.filter((n) => s.map[n].owner === p).sort((a, b) => s.map[b].units - s.map[a].units)
  function open(next, origin, notice = '') {
    id = next
    tactic = ''
    support = {}
    report = null
    feedback = notice
    if (filter && filter !== 'all' && !districts[id].some((i) => deposits[i] === filter)) filter = 'all'
    from = origins().includes(origin) ? origin : own() ? null : origins()[0]
    line = from && !own() ? frontline(s, p, from, id) : []
    pick = line[0] ?? (own() ? headquarters(s, id) : seats[id])
    if (filter && filter !== 'all')
      pick =
        districts[id].find((i) => deposits[i] === filter && produces(s, i)) ??
        districts[id].find((i) => deposits[i] === filter) ??
        pick
    moving = null
    amount = 0
    geo = geometry(id)
    zoom = 1
    cx = 480
    cy = 344
    if (focusSite != null && districts[id].includes(focusSite)) {
      const initial = focusSite
      focusSite = null
      return target(initial, true)
    }
    if (filter && filter !== 'all') target(pick, true)
    else render()
  }
  function frame() {
    const svg = $('#local-map')
    svg.setAttribute('viewBox', [cx - 480 / zoom, cy - 344 / zoom, 960 / zoom, 688 / zoom].join(' '))
  }
  function draw() {
    const svg = $('#local-map')
    svg.innerHTML = mapContent(
      s,
      geo,
      id,
      pick,
      line,
      moving,
      from,
      zoom,
      filter,
      intel,
      report?.plan ?? plan,
      report?.contact.result,
    )
    frame()
  }
  function target(i, focus = false) {
    pick = i
    report = null
    feedback = ''
    if (
      (focus && geo.sizes[i] * zoom ** 2 < 210) ||
      Math.abs(geo.pt[i][0] - cx) > 395 / zoom ||
      Math.abs(geo.pt[i][1] - cy) > 270 / zoom
    ) {
      ;[cx, cy] = geo.pt[i]
      if (focus) zoom = Math.max(zoom, Math.min(16, Math.sqrt(1700 / Math.max(1, geo.sizes[i]))))
    }
    render()
  }
  function orderButton(action, label, warn = false) {
    const q = quote(s, action)
    return button(
      'confirm',
      `${label}<span>${q.ok ? cost(q) : q.reason}</span>`,
      warn ? 'commit assault' : 'commit',
      !q.ok,
    )
  }
  function dispatch(action) {
    const result = issue(action)
    feedback = result.text || result.reason
    if (s.outcome) {
      root.close()
      return
    }
    if (result.ok && action.kind === 'join') {
      return open(id, null, result.text)
    }
    if (result.ok && action.kind === 'attack') {
      report = { ...result, plan }
      support = {}
      tactic = ''
      feedback = ''
      amount = 0
      if (own()) {
        from = null
        line = []
      } else line = frontline(s, p, from, id)
      render()
      $('.local-desk').scrollTop = 0
      return
    }
    if (result.ok && action.kind !== 'scan') {
      moving = null
      amount = 0
      if (action.kind === 'move') return open(id)
      if (from && !own()) {
        line = frontline(s, p, from, id)
        if (!line.includes(pick)) pick = line[0]
      }
    }
    render()
  }
  function grant() {
    if (!eligibleGrant(s, pick)) return ''
    const q = quote(s, { kind: 'grant', id, province: pick })
    if (!q.ok) return ''
    const turn = grantTurn(s),
      reserved = l.grant === pick
    const label = reserved
      ? 'Release reservation'
      : l.grant != null
        ? 'Move grant from ' + title(l.grant)
        : 'Reserve next grant'
    return `<section class="local-grant"><b>${icon('Clock3', 15)}${reserved ? 'Reserved' : 'Free'} · ${localWorks[deposit(pick).site][0]}</b>
    <small>Funded at the end of turn ${turn} · Ready turn ${turn + 3}</small>
    ${button('grant', icon(reserved ? 'Check' : 'Pin', 15) + label)}</section>`
  }
  function operations() {
    const garrison = posts(s, id)
    if (moving != null && (!garrison.has(moving) || l.held[moving])) moving = null
    pending = null
    plan = null
    if (report) return battleReport(s, report)
    if (own() && l.held[pick]) {
      pending = { kind: 'liberate', id, province: pick }
      return defendSite(s, pending)
    }
    if (moving != null || from) {
      const internal = moving != null
      const source = internal ? title(moving) : name(from)
      const maximum = internal ? garrison.get(moving) : s.map[from].units - 1
      let prompt = `<div class="march-summary"><b>${source}</b>${icon('ArrowRight')}<b>${internal || !own() ? title(pick) : name(id)}</b></div>`
      if (!internal) {
        const chooseOrigin = `<label>From<select id="atlas-origin">${origins()
          .map((n) =>
            option(
              n,
              name(n) +
                ' · ' +
                s.map[n].units +
                ' DIV' +
                (!own() && fatigue(s, n) ? ' · −' + fatigue(s, n) + '%' : ''),
              from,
            ),
          )
          .join('')}</select></label>`
        prompt =
          chooseOrigin +
          (own() ? prompt : peacePlan(s, id) + readiness(s, from, id, origins(), support))
        if (!own()) {
          if (!line.includes(pick))
            return (
              prompt +
              `<p>Choose a highlighted border province. Inland positions open as you advance.</p>` +
              button('front', 'Show nearest front', 'commit')
            )
        }
      }
      if (internal && moving === pick)
        return (
          `<h3>Move from ${title(moving)}</h3><p>Pick your destination on the map or in the list.</p>` +
          button('cancel', 'Cancel move', 'plain-local')
        )
      if (!maximum)
        return (
          prompt +
          '<p>Recruit more divisions at the origin. One must remain behind.</p>' +
          button('cancel', 'Back to local command', 'plain-local')
        )
      amount = Math.min(maximum, amount || Math.max(1, Math.ceil(maximum * 0.65)))
      return (
        prompt +
        `<div class="line-count"><b>${internal || own() ? 'Divisions' : 'Lead force'}</b><output id="local-amount">${amount} / ${maximum}</output></div>
        <input aria-label="Divisions to send" id="local-units" type="range" min="1" max="${maximum}" value="${amount}">
        <div class="local-presets">${[25, 50, 75, 100].map((n) => button('share:' + n, n === 100 ? 'Max' : n + '%')).join('')}</div>
        ${
          internal || own()
            ? ''
            : `<div class="local-tactics">${[
                ['', 'Advance'],
                ['breach', 'Breach'],
                ['push', 'Breakthrough'],
              ]
                .map(([v, label]) =>
                  button(
                    'tactic:' + v,
                    label,
                    tactic === v ? 'on' : '',
                    !!v && !!Object.keys(support).length,
                  ),
                )
                .join(
                  '',
                )}</div>${extraFronts(s, id, from, origins(), support, tactic)}<div class="plan-control"></div>`
        }
        <div id="local-estimate"></div>${internal || own() ? button('cancel', 'Cancel move', 'plain-local') : ''}`
      )
    }
    if (!own())
      return `<h3>${name(s.map[id].owner || id)}</h3><p>Reach this country from an adjacent territory to issue orders. Control ${threshold(id)} provinces to take the country.</p>`
    const n = garrison.get(pick) || 0,
      job = l.jobs[pick],
      manual = l.manual[pick],
      works = localWorks[l.sites[pick]]
    const move = n
      ? button('march', icon('Waypoints') + 'Move troops', 'compact')
      : button('bring', icon('ArrowRight') + 'Send troops here', 'compact')
    return `<div class="line-count"><span>${icon('Military')} <b>${n}</b> stationed</span>${move}</div>
    ${n ? mix(s.roles, stationed(), true) : ''}
    ${grant()}
    <div class="line-count"><b>Management</b><div class="local-switch">${button('auto', 'Auto', !manual ? 'on' : '')}${button('manual', 'Manual', manual ? 'on' : '')}</div></div>
    <p>${manual ? 'Choose the site yourself.' : 'One free project per nation every three turns. Governors only use vacant sites.'}</p>
    <div class="local-current">${job ? icon('Clock3') + localWorks[job.key][0] + ' · ' + job.remaining + ' turn' + (job.remaining === 1 ? '' : 's') + ' left' : works ? icon(industryGlyphs[l.sites[pick]]) + works[0] + ' · +' + siteYield(s, pick, l.sites[pick]) + ' ' + works[3] : 'Vacant site'}</div>
    ${
      job
        ? ''
        : `<div class="line-count"><b>${works ? 'Replace site' : 'Build locally'}</b><span>${icon('credits', 14)}16 ${icon('industry', 14)}6 ${icon('orders', 14)}1</span></div>
    <div class="local-works">${Object.entries(localWorks)
      .sort(([a], [b]) => Number(b === deposit(pick).site) - Number(a === deposit(pick).site))
      .map(([key, [label, , , detail]]) => {
        const gain = siteYield(s, pick, key)
        const q = quote(s, { kind: 'develop', id, province: pick, key })
        return button(
          'work:' + key,
          icon(industryGlyphs[key]) +
            `<b>${label}</b><small>${q.ok ? '+' + gain + ' ' + detail : q.reason}</small>`,
          key === deposit(pick).site ? 'best-site' : '',
          !q.ok,
        )
      })
      .join('')}</div><p>Two turns to build. Choosing a project switches this province to manual.</p>`
    }
    <div class="local-bulk">All of ${name(id)} ${button('auto:all', 'Auto') + button('manual:all', 'Manual')}</div>`
  }
  function stationed() {
    const roster = s.map[id].roster
    return assignments(s, id).flatMap((i, n) => (i === pick ? [roster[n]] : []))
  }
  function estimate(redraw = true) {
    const box = $('#local-estimate')
    if (!box) return
    const move = own()
    const units = amount
    pending =
      moving != null
        ? { kind: 'post', id, province: pick, origin: moving, units }
        : move
          ? { kind: 'move', from, id, units }
          : {
              kind: 'attack',
              from,
              id,
              units,
              province: pick,
              ...(tactic ? { tactic } : {}),
              ...(Object.keys(support).length
                ? {
                    support: Object.entries(support).map(([n, c]) => ({
                      from: n,
                      ...c,
                      divisions: recommend(s, n, id, c.units),
                    })),
                  }
                : {}),
              divisions: recommend(s, from, id, units),
            }
    $('#local-amount').textContent = units + ' / ' + $('#local-units').max
    if (move) {
      box.innerHTML = orderButton(pending, 'Move troops')
      return
    }
    const preview = previewAttack(s, pending, intel)
    plan = preview.plan
    box.innerHTML = preview.detail
    $('#battle-dock').innerHTML = preview.dock
    $('.plan-control').innerHTML = preview.control
    for (const [n, c] of Object.entries(support))
      $('[data-sent="' + n + '"]').textContent = c.units + ' DIV'
    if (redraw) $('#battle-routes').innerHTML = routes(geo, plan, zoom)
  }
  function locator() {
    const counts = {}
    for (const i of districts[id]) counts[deposits[i]] = (counts[deposits[i]] || 0) + 1
    return `<select id="goods-filter" aria-label="Resource layer"><option value="">Garrisons</option>${option('all', 'All resources', filter)}${Object.keys(
      goods,
    )
      .filter((k) => counts[k])
      .map((k) => option(k, goods[k].name + ' · ' + counts[k], filter))
      .join('')}</select>`
  }
  function briefing(view) {
    const n = districts[id].filter((i) => !l.held[i]).length
    const covered = view.masked.size
    const count = view.own ? covered : view.blind ? 0 : n - covered
    const status = view.blind
      ? 'No satellite imagery'
      : view.masked.has(pick)
        ? 'Screened'
        : view.own
          ? 'Open to imaging'
          : (view.source || 'Orbital') + ' coverage'
    const next = !hasOrbit(s)
      ? 'sensors'
      : !view.tier && view.own
        ? 'camouflage'
        : view.own
          ? view.tier === 1
            ? 'silence'
            : view.tier === 2
              ? 'adaptive'
              : null
          : !f.tech.includes('multispectral')
            ? 'multispectral'
            : !f.tech.includes('radar')
              ? 'radar'
              : null
    let text = view.own
      ? 'Purple provinces are protected against basic satellites. Priorities fill first, followed by headquarters, garrisons and facilities.'
      : 'Green provinces show units. Purple hides garrisons and buildings.'
    if (view.blind) text = 'The map stays public. Research Orbital imaging for foreign troop locations.'
    if (view.own && !view.tier)
      text = 'Research Field camouflage to screen provinces from rival satellites.'
    const pinned = l.priority?.[pick]
    const q = quote(s, view.own ? { kind: 'priority', province: pick, id } : { kind: 'scan', id })
    const scan = f.scans[id] - s.turn
    const action = view.own
      ? !view.tier || l.held[pick]
        ? ''
        : button(
            'priority',
            icon(pinned ? 'Check' : 'Pin', 15) +
              (pinned ? 'Release priority' : q.ok ? 'Prioritize ' + title(pick) : q.reason),
            '',
            !q.ok,
          )
      : scan > 0
        ? '<small>Scout bonus · ' + scan + ' turns left</small>'
        : button('scan', icon('Radar', 15) + (q.ok ? 'Scout · ' + cost(q) : q.reason), '', !q.ok)
    return `<section class="intel-card"><b>${icon('Satellite', 17)}${status}</b><span>${count} / ${n} ${view.own ? 'protected' : 'observed'}</span><progress value="${count}" max="${n}"></progress>
    <p>${text}</p>${action}${next ? button('study:' + next, icon('Research', 15) + modern.tech[next][0] + icon('ChevronRight', 15), 'study-intel') : ''}</section>`
  }
  function render() {
    const d = provinces[pick],
      list = districts[id]
    const controls = operations()
    const attack = !!from && !own() && !report && line.includes(pick) && s.map[from].units > 1
    root.classList.toggle('attacking', attack)
    const neighbors = sorted(regions[id].near)
    const country = sorted(ids)
    const view = picture(s, id)
    const garrisons = view.blind ? new Map() : posts(s, id)
    for (const i of garrisons.keys()) if (!view.known(i)) garrisons.delete(i)
    const sites = list.filter((i) => l.sites[i]).length
    const lost = list.filter((i) => l.held[i]).length
    root.innerHTML = `<div class="atlas-title">${flag(id)}<div><small>Provincial command</small><select id="local-country" aria-label="Country">${country.map((n) => option(n, name(n), id)).join('')}</select></div>
      <div class="atlas-wallet">${['credits', 'industry', 'orders'].map((k) => `<span title="${k === 'orders' ? 'Orders remaining / forecast for next turn' : k}">${icon(k, 16)}${f[k]}${k === 'orders' ? '/' + orders(s) : ''}</span>`).join('')}</div>
      ${button('close', icon('X'), 'exit-atlas')}</div>
      <div class="atlas-body"><div class="atlas-stage">
      <div class="atlas-key"><span>${list.length} provinces</span><span>${own() ? sites + ' developed' : visible(s, id) ? s.map[id].units + ' divisions' : view.blind ? 'No imagery' : 'Partial coverage'}</span>${lost ? ' <b>' + lost + ' occupied</b>' : ''}</div>
      <svg id="local-map" role="img" aria-label="Map of ${name(id)}" viewBox="0 0 960 688"></svg>
      <div class="atlas-zoom">${button('in', icon('Plus')) + button('out', icon('Minus')) + button('fit', icon('Crosshair'))}</div>
      <div class="atlas-layers">${filter ? locator() : ''}${filter || intel ? button(filter ? 'goods' : 'troops', icon('Military', 15) + 'Troops') : button('goods', icon('Layers', 15) + 'Resources')}${filter ? '' : button('intel', icon('Satellite', 15) + (intel ? 'Intel on' : 'Intel'), intel ? 'show-intel' : '')}</div>
      <div class="atlas-caption">${moving != null ? 'Select a destination' : report ? 'Battle report' : attack ? 'Striped · projected gains' : from && !own() ? 'Amber · reachable front' : 'Select a province'} · Drag to pan</div>
      </div>
      <div class="desk-stack"><div class="local-desk">
      ${
        filter
          ? `<div class="goods-key">${Object.entries(goods)
              .filter(([k]) => list.some((i) => deposits[i] === k))
              .map(([k, g]) =>
                button(
                  'find:' + k,
                  '<i style="color:' + g.color + '">' + icon(g.icon, 14) + '</i>' + g.name,
                  filter === k ? 'lit' : '',
                ),
              )
              .join('')}</div>`
          : ''
      }
      ${report ? controls : ''}
      <label>${d.kind}${d.seat ? ' · Capital' : ''}<select aria-label="Province" id="local-province">${[
        ...list,
      ]
        .sort((a, b) => title(a).localeCompare(title(b)))
        .map((i) =>
          option(
            i,
            title(i) +
              (filter ? ' · ' + deposit(i).name : '') +
              (garrisons.has(i) ? ' · ' + garrisons.get(i) + ' DIV' : '') +
              (l.held[i]
                ? ' · ' + name(l.held[i])
                : !view.known(i)
                  ? ''
                  : l.jobs[i]
                    ? ' · Building'
                    : l.sites[i]
                      ? ' · ' + localWorks[l.sites[i]][0]
                      : ''),
            pick,
          ),
        )
        .join('')}</select></label>
      ${intel ? briefing(view) : ''}
      ${feedback ? `<div role="status">${feedback}</div>` : ''}
      ${moving == null && (!from || filter) ? resourceCard(s, pick, view.known(pick)) : ''}
      ${report ? '' : controls}
      ${from && !filter ? resourceCard(s, pick, view.known(pick)) : ''}
      <div class="force-source"><b>National reference · Factbook</b><p>${reference(id)}<br>Game formations and locations are simulated.</p></div>
      <div class="line-count"><b>Neighboring countries</b></div>
      <div class="local-routes">${neighbors.map((n) => button('neighbor:' + n, flag(n) + name(n) + icon('ChevronRight', 14))).join('')}</div>
      </div><div id="battle-dock" aria-live="polite" ${attack ? '' : 'hidden'}></div></div></div>
      <div class="atlas-footer">${button('home', icon('Crosshair') + name(p), 'home-base')}<span>Turn ${s.turn} · ${calendar(s.turn)}</span>${button('end', 'End turn' + icon('ChevronsRight'), 'local-end')}</div>`
    for (const [key, label] of [
      ['in', 'Zoom in'],
      ['out', 'Zoom out'],
      ['fit', 'Fit country'],
      ['close', 'Close provincial command'],
    ])
      $('[data-local="' + key + '"]').setAttribute('aria-label', label)
    estimate(false)
    draw()
  }
  const phone = matchMedia('(max-width:760px)')
  phone.addEventListener('change', draw)
  root.addEventListener(
    'close',
    () => {
      phone.removeEventListener('change', draw)
      root.remove()
      leave()
    },
    { once: true },
  )
  root.addEventListener('keydown', (e) => e.stopPropagation())
  root.onchange = (e) => {
    e.stopPropagation()
    feedback = ''
    const { id: key, value } = e.target
    const n = e.target.dataset.entry
    if (n && support[n]) {
      support[n].province = Number(value)
      estimate()
      return
    }
    if (key === 'goods-filter') return locate(value)
    if (key === 'local-country') open(value)
    if (key === 'local-province') target(Number(value), true)
    if (key === 'atlas-origin') open(id, value)
  }
  root.oninput = (e) => {
    const n = e.target.dataset.troops
    if (n && support[n]) {
      support[n].units = Number(e.target.value)
      estimate()
      return
    }
    if (e.target.id === 'local-units') {
      amount = Number(e.target.value)
      estimate()
    }
  }
  function locate(key) {
    filter = key
    if (key && key !== 'all') {
      const matches = districts[id].filter((i) => deposits[i] === key)
      if (matches.length) return target(matches[(matches.indexOf(pick) + 1) % matches.length], true)
    }
    render()
  }
  function resize(n) {
    zoom = Math.min(32, Math.max(0.45, zoom * n))
    draw()
  }
  root.onwheel = (e) => {
    if (!e.target.closest('#local-map')) return
    e.preventDefault()
    resize(e.deltaY < 0 ? 1.25 : 0.8)
  }
  root.onpointerdown = (e) => {
    const svg = e.target.closest('#local-map')
    if (!svg) return
    drag = {
      x: e.clientX,
      y: e.clientY,
      cx,
      cy,
      i: e.target.dataset.area,
      n: e.target.dataset.neighbor,
    }
    svg.setPointerCapture(e.pointerId)
  }
  root.onpointermove = (e) => {
    if (!drag) return
    const ratio = $('#local-map').getScreenCTM().a
    cx = drag.cx - (e.clientX - drag.x) / ratio
    cy = drag.cy - (e.clientY - drag.y) / ratio
    frame()
  }
  root.onpointercancel = () => (drag = null)
  root.onpointerup = (e) => {
    const prev = drag
    drag = null
    if (prev && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 6) {
      if (prev.i != null) target(+prev.i)
      else if (prev.n) {
        feedback = ''
        open(prev.n, own() ? id : null)
      }
    }
  }
  root.onclick = (e) => {
    const b = e.target.closest('[data-local]')
    if (!b || b.disabled) return
    const [op, key] = b.dataset.local.split(':')
    feedback = ''
    if (op === 'close') return root.close()
    if (op === 'fit') {
      zoom = 1
      cx = 480
      cy = 344
      return draw()
    }
    if (op === 'in' || op === 'out') return resize(op === 'in' ? 1.6 : 1 / 1.6)
    if (op === 'nextPlan') {
      report = null
      if (own()) return open(id)
      if (s.map[from].units < 2 && origins().some((n) => s.map[n].units > 1)) return open(id)
      return target(line.includes(pick) ? pick : line[0], true)
    }
    if (op === 'support' || op === 'tactic') {
      if (op === 'support') {
        if (support[key]) delete support[key]
        else {
          const selected = new Set([pick, ...Object.values(support).map((c) => c.province)])
          support[key] = {
            units: Math.ceil((s.map[key].units - 1) * 0.65),
            province: suggestEntry(s, p, key, id, selected),
          }
        }
      } else tactic = key
      const saved = $('.local-desk').scrollTop
      render()
      $('.local-desk').scrollTop = saved
      $('[data-local="' + op + ':' + key + '"]')?.focus({ preventScroll: true })
      return
    }
    if (op === 'study') {
      root.close()
      research?.(key)
      return
    }
    if (op === 'join') return dispatch({ kind: 'join', id })
    if (op === 'rotate') return open(id, key)
    if (op === 'counter' && pending?.kind === 'liberate')
      return dispatch({ ...pending, second: Number($('#relief-neighbor').value) })
    if (op === 'grant') return dispatch({ kind: 'grant', id, province: pick })
    if (op === 'priority') return dispatch({ kind: 'priority', id, province: pick })
    if (op === 'scan') return dispatch({ kind: 'scan', id })
    if (op === 'intel' || op === 'troops') {
      intel = op === 'intel' && !intel
      return locate('')
    }
    if (op === 'goods') {
      intel = false
      return locate(filter ? '' : 'all')
    }
    if (op === 'find') return locate(key)
    if (op === 'home') return open(capital(s))
    if (op === 'neighbor') return open(key, own() ? id : null)
    if (op === 'front') return target(line[0], true)
    if (op === 'end') {
      const keep = pick
      end()
      if (s.outcome) return root.close()
      if (s.event !== null)
        document.querySelector('dialog[open]:not(#province-atlas)').addEventListener(
          'close',
          () => {
            if (root.open) open(id, from)
          },
          { once: true },
        )
      open(id, from)
      if (own()) target(keep)
      return
    }
    if (op === 'auto' || op === 'manual')
      return dispatch({ kind: 'govern', id, province: pick, key: op, ...(key ? { all: true } : {}) })
    if (op === 'work') return dispatch({ kind: 'develop', id, province: pick, key })
    if (op === 'confirm' && pending) return dispatch(pending)
    if (op === 'share') {
      const slider = $('#local-units')
      slider.value = Math.max(1, Math.floor((Number(slider.max) * Number(key)) / 100))
      amount = +slider.value
      return estimate()
    }
    if (op === 'march') {
      moving = pick
      amount = 0
    }
    if (op === 'bring') {
      moving = [...posts(s, id)].sort((a, b) => b[1] - a[1])[0][0]
      amount = 0
    }
    if (op === 'cancel') {
      moving = null
      from = null
      amount = 0
    }
    render()
  }
  open(start, source)
  record(s, 'ui', 'Opened provincial command · ' + name(start), { id: start })
  root.showModal()
  $('.exit-atlas').focus({ preventScroll: true })
}
