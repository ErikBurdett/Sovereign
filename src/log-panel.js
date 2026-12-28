import { icon } from './icons.js'
import { btn, flag, orderCommand } from './controls.js'
import { record, amounts } from './activity.js'
import { parseCommand, examples, adminCommand, playerCommand, status, inspect } from './commands.js'
import { confirmProject } from './construction-panel.js'
import { modern, regions, name, calendar } from './modern.js'
import { goals, objective } from './objectives.js'

const $ = (selector) => document.querySelector(selector)
export const escapeText = (t) =>
  String(t ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const groups = {
  all: 'All activity',
  world: 'World events',
  combat: 'SIGINT replays',
  order: 'Your orders',
  ai: 'Rival orders',
  ui: 'Interactions',
  command: 'Commands',
  admin: 'Admin',
}
const kinds = {
  map: 'On map',
  report: 'Report',
  system: 'Campaign',
  ai: 'Rival',
  order: 'Order',
  admin: 'Admin',
  ui: 'Interaction',
  economy: 'Economy',
  supply: 'Supply',
  recovery: 'Recovery',
  construction: 'Construction',
  command: 'Command',
}
// Archive records are immutable. Index text only for rows actually searched.
const textIndex = new WeakMap()
function searchText(r) {
  if (!textIndex.has(r)) {
    const value = [
      r.text,
      r.kind,
      r.actor,
      r.id,
      r.actor && name(r.actor),
      r.id && name(r.id),
      r.contact && name(r.contact.from),
      r.contact?.sent,
      r.action?.support?.map((c) => name(c.from)),
      r.contact?.target,
      ...Object.values(r.action || {}),
    ]
      .join(' ')
      .toLowerCase()
    textIndex.set(r, value)
  }
  return textIndex.get(r)
}

// Extend the log index as new orders arrive. Keep the original offsets for
// contact replays even after filtering or returning to a saved checkpoint.
const indexes = new WeakMap()
function logIndex(rows) {
  if (!indexes.has(rows))
    indexes.set(rows, {
      length: 0,
      visible: [],
      turns: new Set(),
      publicTurns: new Set(),
      contacts: new Map(),
    })
  const index = indexes.get(rows)
  while (index.length < rows.length) {
    const i = index.length++
    const row = rows[i]
    index.turns.add(row.turn)
    if (row.contact) index.contacts.set(row, i)
    if (!row.hidden) {
      index.visible.push(row)
      index.publicTurns.add(row.turn)
    }
  }
  return index
}
const pageSize = 30
export function filterRows(rows, { group = 'all', query = '', turn = '', admin = false } = {}) {
  const search = query.toLowerCase().trim()
  return rows.filter((r) => {
    if (!admin && r.hidden) return false
    if (turn && r.turn !== Number(turn)) return false
    if (
      group === 'combat'
        ? !r.contact
        : group === 'world'
          ? ['command', 'admin', 'ui'].includes(r.kind)
          : group === 'command'
            ? !['command', 'admin'].includes(r.kind)
            : group !== 'all' && r.kind !== group
    )
      return false
    if (!search) return true
    return searchText(r).includes(search)
  })
}
const button = (what, html, title, cls = '') =>
  `<button type="button" data-log="${what}" class="${cls}" title="${title}" aria-label="${title}">${html}</button>`
const opts = (values, selected) =>
  values
    .map(
      ([key, label]) =>
        `<option value="${escapeText(key)}" ${String(key) === selected ? 'selected' : ''}>${escapeText(label)}</option>`,
    )
    .join('')
function entry(r, archived, index) {
  const actor = Object.hasOwn(modern.colors, r.actor) ? r.actor : null
  const jump = !archived && Object.hasOwn(regions, r.id)
  const kind = Object.hasOwn(kinds, r.kind) ? r.kind : 'report'
  const badge = r.failed ? 'Rejected' : r.hidden ? 'Private' : kinds[kind]
  const cost = Object.entries(r.cost ?? {})
    .filter(([, n]) => n)
    .map(([k, v]) => '−' + v + ' ' + (k === 'orders' && v === 1 ? 'order' : k))
    .join(' · ')
  const route =
    r.action?.from && Number.isInteger(r.action.units)
      ? [r.action, ...(r.action.support || [])]
          .map((col) => name(col.from) + ' · ' + col.units + ' sent')
          .join(' + ') +
        ' → ' +
        name(r.id)
      : ''
  const replay = jump && r.contact
  const detail = [route, cost, replay ? 'Replay on map' : ''].filter(Boolean).join(' · ')
  const locate = kind === 'map' && Number.isInteger(r.focus)
  const time = r.imported ? '' : r.time?.slice(11, 19)
  const tag = jump ? 'button' : 'div'
  return `<${tag} class="log-row ${r.failed ? 'failed' : kind} ${r.hidden ? 'secret' : ''}" ${locate ? 'data-act="focus:' + r.focus + '" title="Focus on map"' : replay ? 'data-act="review:' + index + '" title="Review action in ' + escapeText(name(r.id)) + '"' : jump ? 'data-act="go:' + r.id + '" title="View ' + escapeText(name(r.id)) + '"' : ''}>
  <span class="log-symbol">${actor ? flag(actor) : icon({ ui: 'Map', command: 'Terminal', admin: 'Shield', system: 'Clock3' }[kind] || 'Radio', 16)}</span>
  <span><span class="log-meta"><b>${escapeText(badge)}</b> ${actor ? escapeText(name(actor)) : ''}${time ? '<time>' + escapeText(time) + ' UTC</time>' : ''}</span>
  <span class="log-event">${escapeText(r.text)}</span>${detail ? '<small>' + escapeText(detail) + '</small>' : ''}</span>
  ${jump ? icon('ChevronRight', 14) : ''}</${tag}>`
}

export function createLogPanel({ archive, state, act, modal, changed, manual, mapEvents }) {
  let enabled = false,
    which,
    previous,
    help = false,
    query = '',
    turn = '',
    group = 'all',
    limit = pageSize,
    historyIndex = -1,
    line = '',
    rendered = 0
  const archived = () => which && which !== archive.active
  const rows = () => (archived() ? previous : archive.current())
  const fields = () => ({ turn, group, query, admin: enabled })
  function reset() {
    which = archive.active
    previous = null
    enabled = false
    historyIndex = -1
    clear()
  }
  function clear() {
    help = false
    query = ''
    group = 'all'
    turn = ''
    limit = pageSize
    line = ''
  }
  function refresh() {
    const region = $('#log-rows')
    if (!region) return
    rendered = rows().length
    if (help) {
      $('#log-total').textContent = 'Choose an example to edit'
      region.innerHTML = `<div class="log-help"><p>Use country codes or names. Quote names with spaces. Press ↑ and ↓ to recall commands. Commands are stored in this browser and included in log exports. Keep personal details and secrets out of the console.</p>
    ${examples.map(([example, hint], i) => button('example-' + i, '<code>/' + example + '</code><span>' + hint + '</span>', 'Insert ' + example, 'log-example')).join('')}
    <p>Facilities · ${Object.keys(modern.buildings).join(', ')}</p>
    <p>Technology · ${Object.keys(modern.tech).join(', ')}</p></div>`
    } else {
      const index = logIndex(rows())
      const data = enabled ? rows() : index.visible
      const list =
        group === 'all' && !query && !turn
          ? data
          : filterRows(group === 'map' ? mapEvents() : data, fields())
      $('#log-total').textContent =
        list.length.toLocaleString() + (list.length === 1 ? ' entry' : ' entries')
      let last,
        html = ''
      for (const r of list.slice(-limit).reverse()) {
        if (last !== r.turn) {
          last = r.turn
          html += `<div class="log-day">Turn ${escapeText(last)}<span>${calendar(last)}</span></div>`
        }
        html += entry(r, archived(), r.contact ? index.contacts.get(r) : -1)
      }
      region.innerHTML =
        (html ||
          '<p class="no-events">No matching events. Try another turn or clear the filters.</p>') +
        (list.length > limit
          ? button(
              'older',
              'Show older entries · ' + (list.length - limit),
              'Show older entries',
              'older-events',
            )
          : '')
    }
  }
  function mount(focus = false) {
    const panel = $('#panel')
    if (!panel.classList.contains('campaign-log')) return
    const s = state(),
      old = archived()
    const index = logIndex(rows())
    const turns = [...(enabled ? index.turns : index.publicTurns)]
      .sort((a, b) => b - a)
      .map((n) => [n, 'Turn ' + n])
    const available = [...archive.campaigns.values()].sort((a, b) => b.latest.localeCompare(a.latest))
    const games = available.map((c) => [
      c.id,
      (c.id === archive.active ? 'Current · ' : '') +
        name(c.player) +
        ' · ' +
        c.started.slice(0, 16).replace('T', ' ') +
        ' UTC',
    ])
    panel.innerHTML = `<div class="panelTitle">
    <h2>${icon('Terminal', 21)}Campaign log</h2>
    ${btn('history:' + which, icon('History', 17), 'tool', 'Review campaign')}
    ${button('export', icon('Download', 17), 'Export log as JSON', 'tool')}
    ${btn('close', icon('X', 18), 'tool', 'Close panel')}
   </div>
   <div class="log-filters">
     <label>${icon('Search', 15)}<input type="search" id="log-search" aria-label="Search events" placeholder="Search" autocomplete="off" value="${escapeText(query)}"></label>
     <select aria-label="Filter activity" id="log-group">${opts(Object.entries(old ? groups : { ...groups, map: 'Map activity' }), group)}</select>
     <select aria-label="Filter turn" id="log-turn">${opts([['', 'All turns'], ...turns], turn)}</select>
   </div>
   <div class="log-info">
    <span id="log-total"></span>
    ${available.length > 1 ? `<select aria-label="Campaign archive" id="log-archive">${opts(games, which)}</select>` : '<span>' + flag(s.player) + name(s.player) + '</span>'}
    ${button('clear', 'Reset', 'Reset filters')}
   </div>
   ${!archive.persistent ? '<div class="storage-alert">Log storage unavailable. This session is temporary. Export before closing.</div>' : ''}
   <div class="scroll" id="log-rows" aria-label="Campaign activity"></div>
   ${
     old
       ? button('return', 'Return to current campaign', 'Return to current campaign', 'return-log')
       : `<div class="log-dock">
    <div class="console-tools">
    ${button('role', icon('Shield', 14) + (enabled ? 'Admin on' : 'Player') + icon('ChevronDown', 13), enabled ? 'Disable admin mode' : 'Enable local admin mode', enabled ? 'admin-on' : '')}
    <span>${s.sandbox ? 'Sandbox · ' : ''}${s.factions[s.player].orders} ${s.factions[s.player].orders === 1 ? 'order' : 'orders'}</span>
    ${button('help', icon(help ? 'History' : 'CircleHelp', 15) + (help ? 'Activity' : 'Commands'), help ? 'Back to activity' : 'Show commands')}
    </div>
    <form id="console-form">
    ${icon('ChevronRight', 17)}
    <input id="console-input" aria-label="Game command" maxlength="160" autocomplete="off" spellcheck="false" autocapitalize="none" value="${escapeText(line)}" placeholder="Logged locally · /help">
    <button aria-label="Run command" title="Run command">${icon('ArrowRight', 18)}</button>
    </form></div>`
   }
   `
    refresh()
    if (focus) $('#console-input')?.focus({ preventScroll: true })
  }
  function reply(text, failed = false, admin = false, hidden = false) {
    record(state(), admin ? 'admin' : 'command', text, { failed, hidden })
  }
  function exportLog() {
    const selected = archive.campaigns.get(which)
    const events = filterRows(rows(), { admin: enabled })
    const data = { campaign: selected, privateEvents: enabled, events }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    link.download = 'Sovereign-' + selected.player + '-' + selected.id.slice(0, 8) + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    record(
      state(),
      'ui',
      'Exported ' + events.length + ' log entries for ' + name(selected.player) + '.',
    )
  }
  function role(on) {
    if (on && !enabled) {
      modal(
        'Enable local admin?',
        `<p>Admin mode reveals private rival activity and allows direct edits to this single-player game. This save will be marked Sandbox. You can save a checkpoint first to preserve your current campaign.</p><p>Tools lock again when you reload, load a checkpoint or start a new game.</p>
     ${button('enable', 'Enable admin mode', 'Enable admin mode', 'order warn')}${btn('dismiss', 'Stay in player mode', 'order')}`,
      )
    } else {
      enabled = on
      reply(on ? 'Admin tools are already active.' : 'Admin tools locked.', false, true)
    }
  }
  function run(raw) {
    const s = state()
    if (archived() || !raw || $('dialog').open) return
    clear()
    historyIndex = -1
    const admin = /^\/?admin\b/i.test(raw)
    record(s, admin ? 'admin' : 'command', '› ' + raw, { input: raw })
    try {
      const { op, action, id, args } = parseCommand(raw)
      switch (op) {
        case 'help':
          help = true
          break
        case 'status':
          reply(status(s))
          break
        case 'inspect':
          reply(inspect(s, id))
          break
        case 'filters':
          act('panel:Layers')
          break
        case 'goto':
          act('go:' + id)
          break
        case 'sigint':
          act('signals' + (id ? ':' + id : ''))
          break
        case 'replay': {
          const last = rows().findLastIndex((e) => e.contact)
          if (last < 0) throw Error('No battles or transfers recorded yet.')
          act('review:' + last)
          break
        }
        case 'export':
          exportLog()
          break
        case 'order': {
          playerCommand(s, action)
          if (['cancel', 'rush', 'demolish', 'prioritize'].includes(action.kind))
            modal(...confirmProject(s, action.id, action.kind, action.key))
          else if (action.kind === 'objective') confirmGoal(action.key)
          else act(orderCommand(action))
          break
        }
        case 'end':
          if (s.outcome) throw Error('Campaign over.')
          act('end')
          break
        case 'save':
          act('save')
          break
        case 'load':
          if (!manual()) throw Error('No manual checkpoint yet.')
          modal(
            'Load checkpoint?',
            '<p>Your current game will rewind to the saved position. The activity log keeps both histories.</p>' +
              btn('load', 'Load checkpoint', 'order warn') +
              btn('dismiss', 'Cancel', 'order'),
          )
          break
        case 'admin':
          if (args.length === 1 && ['on', 'off'].includes(args[0])) role(args[0] === 'on')
          else {
            const result = adminCommand(s, args, enabled)
            reply(result, false, true, args[0] === 'inspect')
            if (args[0] !== 'inspect') changed(false)
          }
          break
      }
    } catch (e) {
      reply(e.message, true, admin)
    }
    mount(!$('dialog').open)
  }
  function confirmGoal(key) {
    if (!Object.hasOwn(goals, key)) return
    const goal = objective(state(), key)
    modal(
      'Commit to ' + goals[key] + '?',
      '<p>' +
        goal.summary +
        '</p><p>Hold through the end of a turn to earn ' +
        amounts(goal.reward) +
        '. You can choose one regional objective per campaign. It costs no orders.</p>' +
        btn(orderCommand({ kind: 'objective', key }), 'Choose ' + goals[key], 'order strong') +
        btn('dismiss', 'Keep reviewing', 'order'),
    )
  }
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'console-form') return
    e.preventDefault()
    run($('#console-input').value.trim())
  })
  document.addEventListener('keydown', (e) => {
    if (e.target.id !== 'console-input' || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const list = rows()
      .filter((r) => r.input)
      .reverse()
    historyIndex = Math.min(
      list.length - 1,
      Math.max(-1, historyIndex + (e.key === 'ArrowUp' ? 1 : -1)),
    )
    e.target.value = line = list[historyIndex]?.input || ''
  })
  document.addEventListener('input', (e) => {
    if (e.target.id === 'console-input') {
      line = e.target.value
      historyIndex = -1
    }
    if (e.target.id === 'log-search') {
      query = e.target.value
      limit = pageSize
      if (help) {
        help = false
        const toggle = $('[data-log="help"]')
        toggle.innerHTML = icon('CircleHelp', 15) + 'Commands'
        toggle.title = 'Show commands'
        toggle.setAttribute('aria-label', toggle.title)
      }
      refresh()
      $('#log-rows').scrollTop = 0
    }
  })
  document.addEventListener('change', async (e) => {
    const { id, value } = e.target
    if (id === 'log-search') {
      record(state(), 'ui', 'Searched the campaign log.')
      return
    }
    if (id === 'log-group') group = value
    else if (id === 'log-turn') turn = value
    else if (id === 'log-archive') {
      const data = await archive.rows(value)
      if (!e.target.isConnected || e.target.value !== value) return
      which = value
      previous = data
      clear()
    } else return
    record(
      state(),
      'ui',
      'Changed ' +
        e.target.getAttribute('aria-label') +
        ' · ' +
        e.target.selectedOptions[0].textContent,
    )
    limit = pageSize
    help = false
    mount()
  })
  document.addEventListener('click', (e) => {
    const op = e.target.closest('[data-log]')?.dataset.log
    if (!op) return
    const s = state()
    if (op === 'older') {
      const y = $('#log-rows').scrollTop
      limit += pageSize
      refresh()
      $('#log-rows').scrollTop = y
      return
    }
    if (op === 'help') help = !help
    if (op === 'export') exportLog()
    if (op === 'clear') clear()
    if (op === 'return') {
      which = archive.active
      clear()
    }
    if (op === 'role') return run(enabled ? '/admin off' : '/admin on')
    if (op === 'enable') {
      $('dialog').close()
      enabled = true
      s.sandbox = true
      reply('Admin enabled. Sandbox campaign · private activity visible.', false, true)
      changed(false)
    }
    if (op.startsWith('example-')) {
      line = '/' + examples[Number(op.slice(8))][0]
      help = false
    }
    mount(op.startsWith('example-') || op === 'enable')
  })
  return {
    mount,
    showMap() {
      clear()
      group = 'map'
      mount()
    },
    reset,
    onAppend() {
      // Map gestures can arrive while the console is open. Leave a reader's
      // scroll position and focused entry undisturbed.
      const list = $('#log-rows')
      if (!list || help || archived() || list.scrollTop || list.contains(document.activeElement)) return
      if (rows().length !== rendered) refresh()
    },
    confirmGoal,
    run,
    returnToGame() {
      if (archived()) {
        which = archive.active
        previous = null
        clear()
      }
    },
  }
}
