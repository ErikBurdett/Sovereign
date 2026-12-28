import project from '../package.json' with { type: 'json' }
import { name } from './modern.js'
import { btn, tool } from './controls.js'
import { icon } from './icons.js'

const current = project.version
export const validRelease = (v) => typeof v === 'string' && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(v)
export function newer(a, b) {
  if (!validRelease(a) || !validRelease(b)) return false
  const left = a.split('.').map(Number),
    right = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if (left[i] !== right[i]) return left[i] > right[i]
  return false
}

// Keep the endpoint fixed. A manifest can announce a version but never a URL or script.
export function gameUpdates({ store, state, archive, read, modal, toast, start, resume }) {
  const bar = document.getElementById('game-update')
  const hosted = location.protocol === 'https:' && !!document.querySelector('meta[name="game-updates"]')
  let latest = current,
    checked = 0,
    dismissed = '',
    pending
  const available = () => latest !== current || state().release !== current
  function refresh() {
    bar.hidden = !available() || dismissed === latest + state().archiveId
    document.body.classList.toggle('upgrade-ready', !bar.hidden)
  }
  bar.innerHTML =
    btn(
      'gameUpdate',
      icon('RefreshCw', 16) +
        '<span>Update available, click to update your save or create a new game (recommended)</span>',
    ) + tool('laterUpdate', 'X', 'Dismiss update for this session')
  async function check(force = false) {
    if (!hosted || (!force && Date.now() - checked < 900000)) return
    if (pending) return pending
    checked = Date.now()
    pending = (async () => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 5000)
      try {
        const response = await fetch('./version.json', {
          cache: 'no-store',
          credentials: 'omit',
          mode: 'same-origin',
          redirect: 'error',
          signal: controller.signal,
        })
        if (!response.ok) return false
        const v = (await response.json()).version
        if (!validRelease(v)) return false
        if (newer(v, latest)) latest = v
        refresh()
        return true
      } catch {
        return false
      } finally {
        clearTimeout(timer)
      }
    })()
    try {
      return await pending
    } finally {
      pending = null
    }
  }
  const prior = () => read('recovery')
  function dialog(message = '') {
    const s = state()
    const backup = prior()
    const ahead = newer(s.release, latest)
    const actions = available() && !ahead
    modal(
      'Game updates',
      `<section class="upgrade-box"><div>${icon('RefreshCw', 22)}<b>Sovereign v${latest}</b></div>
      <p>${name(s.player)} · Turn ${s.turn} · ${s.release ? 'Saved on v' + s.release : 'Earlier campaign'}</p>
      <p>${ahead ? 'This save was made in a newer build. Check again when that version is available.' : actions ? 'Keep your current borders, armies and research. Start fresh to use the latest opening balance.' : 'Your save is current for this build.'}</p>
      ${actions ? '<p>The update keeps one recovery copy and leaves your manual checkpoint untouched.</p>' + btn('install:keep', icon('Save') + 'Update my save', 'order strong') + btn('install:new', icon('Flag') + 'New game (recommended)', 'order') : ''}
      ${hosted ? btn('checkUpdate', icon('RefreshCw') + 'Check for updates', 'order') : '<p>Offline play uses the version included with this game.</p>'}
      ${backup ? btn('restoreUpdate', icon('RotateCcw') + 'Recover ' + name(backup.player) + ' · Turn ' + backup.turn, 'order') : ''}
      <p role="status" id="version-status">${message}</p></section>`,
    )
  }
  function finish(choice) {
    const s = state()
    if (choice === 'new') return start()
    try {
      const updated = { ...s, release: current }
      localStorage.setItem(store + 'auto', JSON.stringify(updated))
      s.release = current
      refresh()
      document.querySelector('dialog').close()
      toast('Save updated to v' + current + ' · Turn ' + s.turn)
    } catch {
      dialog('Unable to save. Free some browser storage and try again.')
    }
  }
  function unchanged() {
    try {
      return localStorage.getItem(store + 'auto') === JSON.stringify(state())
    } catch {
      return false
    }
  }
  function install(choice) {
    const s = state()
    if (!available() || newer(s.release, latest) || !['keep', 'new'].includes(choice)) return
    try {
      if (!unchanged())
        return dialog(
          'Your autosave changed or could not be saved. Close other game tabs and refresh before updating.',
        )
      localStorage.setItem(
        store + 'recovery',
        JSON.stringify({ ...s, mapThrough: archive.current().length }),
      )
      if (latest !== current) {
        sessionStorage.setItem(
          store + 'upgrade',
          JSON.stringify({ choice, version: latest, id: s.archiveId, turn: s.turn }),
        )
        location.replace('./play.html?release=' + latest)
        return
      }
    } catch {
      return dialog('A recovery copy could not be saved. Check browser storage and try again.')
    }
    finish(choice)
  }
  function init() {
    refresh()
    if (!hosted) return
    try {
      const job = JSON.parse(sessionStorage.getItem(store + 'upgrade'))
      sessionStorage.removeItem(store + 'upgrade')
      if (
        job &&
        job.id === state().archiveId &&
        job.turn === state().turn &&
        ['keep', 'new'].includes(job.choice)
      ) {
        if (!unchanged() || newer(state().release, current))
          toast('Your autosave changed. Update canceled.')
        else if (validRelease(job.version) && !newer(job.version, current)) {
          history.replaceState(null, '', './play.html')
          finish(job.choice)
        } else toast('The new build is still arriving. Try again shortly.')
      }
    } catch {}
    check()
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) check()
    })
    setInterval(() => {
      if (!document.hidden) check()
    }, 900000)
  }
  function handle(op, key) {
    if (op === 'gameUpdate') dialog()
    else if (op === 'laterUpdate') {
      dismissed = latest + state().archiveId
      refresh()
    } else if (op === 'install') install(key)
    else if (op === 'checkUpdate') {
      const status = document.getElementById('version-status')
      status.textContent = 'Checking…'
      check(true).then((ok) => {
        if (status.isConnected && status.closest('dialog').open)
          dialog(
            ok
              ? latest === current
                ? 'Latest build installed.'
                : 'Update ready.'
              : 'Unable to check right now. Your save is unchanged.',
          )
      })
    } else if (op === 'restoreUpdate') {
      const old = prior()
      if (old)
        modal(
          'Restore recovery copy?',
          '<p>Replace the current autosave with ' +
            name(old.player) +
            ' on turn ' +
            old.turn +
            '? Your manual checkpoint stays separate.</p>' +
            btn('confirmRecovery', 'Restore game', 'order strong') +
            btn('gameUpdate', 'Back', 'order'),
        )
    } else if (op === 'confirmRecovery') {
      const old = prior()
      if (!unchanged()) return dialog('Your autosave changed. Refresh to review the current game.')
      if (old && !newer(old.release, current)) resume({ ...old, release: current }, true)
    } else return false
    return true
  }
  return { init, refresh, handle, available }
}
