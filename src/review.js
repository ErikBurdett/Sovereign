import { provinces } from './provinces.js'
import { hiddenPowers } from './intel.js'
import { strikeName } from './strikes.js'
import { ordered, timeline } from './review-data.js'
import { reviewMap } from './review-map.js'
import { modern, name, calendar } from './modern.js'
import { flag } from './controls.js'
import { escapeText } from './log-panel.js'
import { icon } from './icons.js'
import { record } from './activity.js'

const show = (n) => n ?? '—'
const button = (cmd, label, hint = '') =>
  `<button data-history="${cmd}" ${hint ? 'title="' + hint + '" aria-label="' + hint + '"' : ''}>${label}</button>`
const metric = (label, value) => `<div><b>${show(value)}</b><small>${label}</small></div>`
const pad = (n) => String(n).padStart(2, '0')
const pct = (n) => Math.round(n * 100) + '%'
const ratio = (side) => (side.engaged ? Math.round((100 * side.wins) / side.engaged) + '%' : '—')
const loss = (side) => (side.unknown ? (side.losses ? side.losses + '+' : '—') : side.losses)
const columns = [
  ['land', 'Land'],
  ['units', 'Div'],
  ['tech', 'Tech'],
  ['wins', 'Won'],
]
function standings(frame, key, focus, player) {
  const head = columns
    .map(([id, label]) => button('sort:' + id, label + (id === key ? ' ↓' : ''), 'Sort by ' + label))
    .join('')
  const list = ordered(frame.board, key)
  const max = Math.max(...list.map((r) => r[key] || 0), 1)
  return (
    `<div class="ladder-head"><span>#</span><span>Nation</span>${head}</div>` +
    list
      .map(
        (
          r,
          i,
        ) => `<button data-history="nation:${r.p}" aria-pressed="${focus === r.p}" class="ladder-row ${r.land ? '' : 'fallen'}" style="--tint:${modern.colors[r.p]};--pct:${pct((r[key] || 0) / max)}">
 <small>${i + 1}</small><span>${flag(r.p)}<span>${name(r.p)}${r.p === player ? ' · You' : ''}</span>${r.p === frame.winner ? icon('Trophy', 13) : ''}</span>
 ${columns.map(([id]) => `<b class="${id === key ? 'highest' : ''}">${show(r[id])}</b>`).join('')}</button>`,
      )
      .join('') +
    '<p class="review-help">Select a power to follow its progress. Land breaks ties by divisions, then technologies. Wins include successful defenses.</p>'
  )
}
function engagements(frame, focus, selected, mine) {
  const events = frame.fights
    .map((r, i) => ({ ...r, i }))
    .filter((r) => !mine || r.actor === focus || r.defender === focus)
  const total = events.reduce((n, e) => n + e.committed, 0)
  const casualties = events.some((e) => e.attackLoss == null || e.defenseLoss == null)
    ? '—'
    : events.reduce((n, e) => n + e.attackLoss + e.defenseLoss, 0)
  const filters = `<div class="review-filter">${button('filter', mine ? flag(focus) + name(focus) + ' only · Show all' : 'All powers · Filter to ' + name(focus))}</div>`
  return (
    filters +
    `<div class="fight-totals">${metric('Engagements', events.length) + metric('Sent', total) + metric('Lost', casualties)}</div>` +
    (events
      .map(
        ({
          actor,
          defender,
          to,
          columns,
          committed,
          defenders,
          won,
          advanced,
          attackLoss,
          defenseLoss,
          forecast,
          strike,
          impact,
          i,
        }) =>
          strike
            ? `<button class="battle-row" data-history="fight:${i}" aria-pressed="${selected === i}">
 <span>${flag(actor)}${name(actor)} ${icon('ArrowRight', 14)} ${flag(defender || to)}${name(to)}</span>
 <span><strong class="held">${strikeName(strike)}</strong> from ${name(columns[0].from)}</span>
 <span>Defender lost ${defenseLoss}${impact.recon ? ' · Recon active' : ''}${impact.suppression ? ' · Defense −' + impact.suppression + '%' : ''}</span></button>`
            : `<button class="battle-row" data-history="fight:${i}" aria-pressed="${selected === i}">
 <span>${flag(actor)}${name(actor)} ${icon('ArrowRight', 14)} ${flag(defender || to)}${name(to)}</span>
 <span><strong class="${won ? 'taken' : 'held'}">${advanced ? 'Advanced' : won ? 'Captured' : 'Repelled'}</strong> ${columns.map((col) => col.from + ' × ' + col.units).join(' + ')}</span>
 ${columns.some((c) => provinces[c.province]) ? `<span>${forecast?.modifiers?.pincer ? 'Pincer +10% · ' : ''}${columns.map((c) => c.from + ' → ' + (provinces[c.province]?.name || name(to))).join(' · ')}</span>` : ''}
 <span>${name(defender)} defending · ${committed} sent${defenders != null ? ' vs ' + defenders : ''}</span>
 <span>Attacker lost ${show(attackLoss)} · Defender lost ${show(defenseLoss)}</span>
 ${forecast ? `<span>Power ${+forecast.attack.toFixed(1)} vs ${+forecast.defense.toFixed(1)} · ${pct(forecast.odds)} forecast</span>` : ''}
 </button>`,
      )
      .join('') ||
      `<p class="review-help">No battles ${mine ? 'for ' + name(focus) : ''} in this frame. Use the arrow keys to change turns.</p>`)
  )
}
function notices(frame) {
  return (
    (frame.wallet
      ? `<div class="purse">${Object.entries(frame.wallet)
          .map(([key, n]) => `<span class="${key}">${icon(key, 15)} ${n}</span>`)
          .join('')}</div>`
      : '') +
    (frame.notices
      .map(
        (row) =>
          `<div class="dispatch">${row.actor ? flag(row.actor) : icon('History', 15)}<span>${escapeText(row.text)}</span></div>`,
      )
      .join('') || '<p class="review-help">No other public orders or reports in this frame.</p>')
  )
}
function records(games, current) {
  const sorted = games
    .filter((g) => g.score)
    .sort(
      (a, b) =>
        Number(a.score.sandbox) - Number(b.score.sandbox) ||
        b.score.land - a.score.land ||
        b.score.units - a.score.units ||
        b.score.tech - a.score.tech,
    )
  return (
    '<p class="review-help">Campaigns on this device, ranked by land at the latest recorded turn. Sandbox games are listed last. Select one to open its history.</p>' +
    sorted
      .map((g, i) => {
        const { winner, sandbox, turn, land, units, tech } = g.score
        return `<button class="battle-row" data-history="game:${g.id}" aria-pressed="${g.id === current}">
   <span>${i + 1} ${flag(g.player)} ${name(g.player)} · ${winner ? (winner === g.player ? 'Victory' : 'Defeat') : 'Turn ' + turn} ${sandbox ? '· Sandbox' : ''}</span>
   <span>${land} territories · ${units} divisions · ${tech} tech</span>
   <span>${escapeText(g.level)}${modern.turnLimits.includes(g.turnLimit) ? ' · ' + g.turnLimit + ' turns' : ''} · ${g.started.slice(0, 16).replace('T', ' ')} UTC</span></button>`
      })
      .join('')
  )
}

export function campaignReview(archive, state) {
  const root = document.querySelector('#review')
  const $ = (q) => root.querySelector(q)
  const tabs = ['Leaderboard', 'Battles', 'Events', 'Records']
  root.innerHTML = `<div class="review-top">
   <h2>${icon('History', 22)}Campaign review</h2>
   <select aria-label="Review campaign" id="review-game"></select>
   ${button('close', icon('X', 20), 'Close review')}
 </div>
 <div class="review-content">
  <section class="review-field">
    <div class="review-heading">
     <div id="review-date" aria-live="polite"></div>
     <div id="review-zoom"></div>
    </div>
    <div class="review-atlas">
     <canvas id="review-map" tabindex="-1" aria-label="Historical control map. Scroll to change turns. Select a power to follow its progress."></canvas>
     <div id="review-tip" hidden></div>
    </div>
    <div id="review-summary"></div>
  </section>
  <aside class="review-side">
    <div class="review-tabs">${tabs.map((tab) => button('tab:' + tab, tab)).join('')}</div>
    <div id="review-list"></div>
  </aside>
  <section class="review-time">
    <div class="review-buttons">
     ${button('first', icon('SkipBack', 16), 'First frame') + button('prev', icon('ChevronLeft', 19), 'Previous turn') + button('play', icon('Play', 18), 'Play history') + button('next', icon('ChevronRight', 19), 'Next turn') + button('last', icon('SkipForward', 16), 'Latest turn')}
     <span id="review-index"></span><span id="review-hint">Scroll the map or drag the timeline</span>
     <select id="review-speed" aria-label="Playback speed"><option value="1400">0.5×</option><option value="700" selected>1×</option><option value="350">2×</option></select>
    </div>
    <div class="review-strip"><div id="review-graph"></div>
     <input id="review-cursor" type="range" min="0" step="1" aria-label="Campaign history">
    </div>
    <div id="review-axis"></div>
  </section>
 </div>`
  const cursor = $('#review-cursor'),
    canvas = $('#review-map'),
    atlas = reviewMap(canvas),
    list = $('#review-list')
  let frames = [],
    games = [],
    current,
    focus,
    at = 0,
    tab = tabs[0],
    sort = 'land',
    timer,
    regional = false,
    selected = -1,
    mine = false,
    request = 0
  function pause() {
    clearTimeout(timer)
    timer = null
    const btn = $('[data-history=play]')
    btn.innerHTML = icon('Play', 18)
    btn.title = 'Play history'
    btn.setAttribute('aria-label', btn.title)
  }
  function plot() {
    if (!frames.length) return
    const points = frames.map((f) => f.board.find((b) => b.p === focus).land)
    const max = Math.max(3, ...points)
    const x = (i) => (i * 1000) / Math.max(1, points.length - 1)
    const path = points.map((land, i) => x(i) + ',' + (44 - (land / max) * 39)).join(' L')
    const bars = frames
      .map((f, i) => (f.fights.length ? `M${x(i)},49 v-${Math.min(32, f.fights.length * 3)}` : ''))
      .join('')
    $('#review-graph').innerHTML = `<svg viewBox="0 0 1000 50" preserveAspectRatio="none">
    <path d="M0,49 L${path} L${x(points.length - 1)},49Z" fill="var(--focus)" opacity=".19"/>
    <path d="M${path}" fill="none" stroke="var(--focus)" vector-effect="non-scaling-stroke" stroke-width="2"/><path d="${bars}" stroke="#ff9666" opacity=".55" stroke-width="${Math.min(3, 800 / points.length)}"/></svg>`
    const first = frames[0]
    $('#review-axis').innerHTML =
      `<span>${first.opening ? 'Opening' : 'From T' + first.turn}</span><span><i></i>${focus} land <i></i>Battles</span><span>Turn ${frames.at(-1).turn}</span>`
  }
  function sidebar(reset = true) {
    for (const b of root.querySelectorAll('.review-tabs button'))
      b.setAttribute('aria-pressed', b.textContent === tab)
    const frame = frames[at],
      top = list.scrollTop
    list.innerHTML =
      tab === 'Battles'
        ? engagements(frame, focus, selected, mine)
        : tab === 'Events'
          ? notices(frame)
          : tab === 'Records'
            ? records(games, current.id)
            : standings(frame, sort, focus, current.player)
    list.scrollTop = reset ? 0 : top
  }
  function render(reset = true) {
    const frame = frames[at]
    if (!frame) return
    const side = frame.board.find((r) => r.p === focus),
      live = current.id === archive.active && at === frames.length - 1
    root.style.setProperty('--focus', modern.colors[focus])
    root.dataset.turn = frame.turn
    const label = frame.opening ? 'Opening' : 'Turn ' + pad(frame.turn)
    $('#review-date').innerHTML =
      `<b>${label}</b> ${calendar(frame.turn)}<span>${frame.winner ? 'Winner · ' + name(frame.winner) : live ? 'Current' : 'History'}</span>`
    $('#review-zoom').innerHTML = button(
      'zoom',
      icon(regional ? 'Globe' : 'Crosshair', 16) + (regional ? 'World' : focus),
      regional ? 'Show world' : 'Zoom to selected power',
    )
    canvas.dataset.focus = focus
    atlas.render(frame, focus, regional, frame.fights[selected])
    $('#review-summary').innerHTML =
      `<div class="review-power">${flag(focus)}<span><b>${name(focus)}</b><small>${side.land ? 'Rank ' + side.rank + ' of ' + frame.board.length : 'Eliminated'}</small></span></div>` +
      metric(
        'Land',
        side.land +
          (side.delta
            ? `<em class="${side.delta > 0 ? 'gain' : 'drop'}">${side.delta > 0 ? '+' : ''}${side.delta}</em>`
            : ''),
      ) +
      metric('Divisions', side.units) +
      metric('Won / fought', side.wins + ' / ' + side.engaged) +
      metric('Win rate', ratio(side)) +
      metric('Lost', loss(side)) +
      `<div class="review-world"><span>World to date</span><span>${frame.total.engaged} battles · ${frame.total.strikes} strikes · ${frame.total.captures} captures · ${loss(frame.total)} divisions lost</span></div>`
    cursor.value = at
    cursor.setAttribute('aria-valuetext', label)
    $('#review-index').textContent = label + ' / ' + frames.at(-1).turn
    $('#review-hint').textContent = frame.partial
      ? 'Partial archive · available turns only'
      : side.units == null
        ? 'Borders reconstructed · gaps shown as —'
        : 'Scroll the map or drag the timeline'
    $('#review-tip').hidden = true
    for (const key of ['prev', 'first', 'next', 'last', 'play']) {
      $('[data-history=' + key + ']').disabled =
        key === 'play'
          ? frames.length < 2
          : ['first', 'prev'].includes(key)
            ? !at
            : at === frames.length - 1
    }
    sidebar(reset)
  }
  function seek(index, manual = true) {
    if (manual) pause()
    if (!frames.length) return
    at = Math.max(0, Math.min(frames.length - 1, index))
    selected = -1
    render(tab !== 'Leaderboard')
  }
  function play() {
    if (timer) return pause()
    if (at === frames.length - 1) seek(0)
    const b = $('[data-history=play]')
    b.innerHTML = icon('Pause', 18)
    b.title = 'Pause history'
    b.setAttribute('aria-label', b.title)
    function next() {
      if (!root.open || at === frames.length - 1) return pause()
      seek(at + 1, false)
      if (at === frames.length - 1) return pause()
      timer = setTimeout(next, +$('#review-speed').value)
    }
    timer = setTimeout(next, +$('#review-speed').value)
  }
  async function load(id) {
    pause()
    const token = ++request
    const rows = await archive.rows(id)
    if (token !== request || !root.open) return
    current = archive.campaigns.get(id)
    $('#review-game').value = id
    frames = timeline(rows, id === archive.active ? state() : undefined)
    if (id === archive.active) {
      const hidden = hiddenPowers(state())
      if (hidden.size)
        for (const frame of frames)
          for (const row of frame.board) if (hidden.has(row.p)) row.units = null
    }
    $('.review-content').hidden = !frames.length
    $('#review-empty')?.remove()
    if (!frames.length) {
      root.insertAdjacentHTML(
        'beforeend',
        '<p id="review-empty">This older campaign has no recoverable map history. Its reports are available in the campaign log.</p>',
      )
      return
    }
    cursor.max = frames.length - 1
    focus = current.player
    regional = false
    mine = false
    sort = 'land'
    tab = tabs[0]
    plot()
    seek(frames.length - 1)
  }
  function open(id = archive.active) {
    if (root.open) return
    games = [...archive.campaigns.values()].sort((a, b) => b.latest.localeCompare(a.latest))
    $('#review-game').innerHTML = games
      .map(
        (g) =>
          `<option value="${g.id}">${g.id === archive.active ? 'Current · ' : ''}${name(g.player)} · ${escapeText(g.level)} · ${g.started.slice(0, 16).replace('T', ' ')} UTC</option>`,
      )
      .join('')
    record(state(), 'ui', 'Opened campaign review.')
    root.showModal()
    canvas.focus({ preventScroll: true })
    load(id)
  }
  const observer = new ResizeObserver(() => {
    if (root.open) atlas.draw()
  })
  observer.observe(canvas)
  root.addEventListener('close', () => {
    ++request
    pause()
    record(state(), 'ui', 'Closed campaign review.')
  })
  root.addEventListener('keydown', (e) => {
    if (!frames.length || e.target.tagName === 'SELECT') return
    const k = e.key
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) {
      e.preventDefault()
      seek(k === 'Home' ? 0 : k === 'End' ? frames.length - 1 : at + (k === 'ArrowLeft' ? -1 : 1))
    } else if (k === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      play()
    }
  })
  $('#review-game').addEventListener('change', (e) => load(e.target.value))
  cursor.addEventListener('input', () => seek(+cursor.value))
  let wheel = 0,
    last = 0
  function scroll(e) {
    e.preventDefault()
    if (performance.now() - last > 220) wheel = 0
    last = performance.now()
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (delta * wheel < 0) wheel = 0
    wheel += delta * (e.deltaMode ? 26 : 1)
    if (Math.abs(wheel) >= 36) {
      seek(at + Math.sign(wheel))
      wheel = 0
    }
  }
  for (const el of [$('.review-field'), $('.review-time')])
    el.addEventListener('wheel', scroll, { passive: false })
  let swipe
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return
    swipe = { x: e.clientX, at }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (swipe) {
      const n = swipe.at + Math.round((e.clientX - swipe.x) / 30)
      if (n !== at) seek(n)
      return
    }
    const hit = atlas.hit(e),
      tip = $('#review-tip')
    tip.hidden = !hit
    if (hit) tip.textContent = name(hit.id) + ' · ' + name(frames[at].owners[hit.id])
  })
  canvas.addEventListener('pointerleave', () => ($('#review-tip').hidden = true))
  canvas.addEventListener('pointercancel', () => (swipe = null))
  function select(action, value) {
    pause()
    if (action === 'nation') {
      focus = value
      selected = -1
      plot()
    }
    if (action === 'fight') {
      selected = selected === Number(value) ? -1 : Number(value)
      regional = selected >= 0
      tab = 'Battles'
    }
    render(false)
    if (action === 'fight' && selected >= 0)
      list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }
  canvas.addEventListener('pointerup', (e) => {
    const moved = swipe && Math.abs(swipe.x - e.clientX) > 10
    swipe = null
    if (moved) return
    const hit = atlas.hit(e)
    if (hit?.event) {
      mine = false
      select('fight', frames[at].fights.indexOf(hit.event))
    } else if (hit?.p) select('nation', hit.p)
  })
  root.addEventListener('click', (e) => {
    const cmd = e.target.closest('[data-history]')?.dataset.history
    if (!cmd) return
    const [action, value] = cmd.split(':')
    if (action === 'close') return root.close()
    if (action === 'play') return play()
    if (action === 'first') return seek(0)
    if (action === 'last') return seek(frames.length - 1)
    if (action === 'next' || action === 'prev') return seek(at + (action === 'next' ? 1 : -1))
    if (action === 'game') return load(value)
    if (action === 'fight' || action === 'nation') return select(action, value)
    if (action === 'zoom') {
      regional = !regional
      return render(false)
    }
    if (action === 'sort') sort = value
    if (action === 'filter') {
      mine = !mine
      selected = -1
      regional = false
    }
    if (action === 'tab') {
      tab = value
      if (selected >= 0) regional = false
      selected = -1
    }
    render()
  })
  return { open, visible: () => root.open }
}
