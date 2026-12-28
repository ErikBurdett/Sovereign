// Included only by the hosted build. Journal consent never authorizes game measurement.
const banner = document.getElementById('analytics-choice')
const game = banner.tagName === 'DIALOG'
const preferences = game ? banner : document.getElementById('privacy')
const { stream: id, container } = preferences.dataset
const key = game ? 'sovereign-play-analytics' : 'sovereign-site-analytics'
const prefix = game ? 'sovereignplay' : 'sovereign'
const path = location.pathname.replace(/(?:index|play)\.html$/, '')
const playClicks = new Map([
  ['start', 'game_start_click'],
  ['end', 'game_end_turn_click'],
  ['atlas', 'game_provinces_click'],
  ['panel:Research', 'game_research_click'],
  ['panel:Build', 'game_build_click'],
  ['panel:Military', 'game_military_click'],
  ['panel:Diplomacy', 'game_diplomacy_click'],
  ['panel:Economy', 'game_economy_click'],
  ['history', 'game_review_click'],
  ['gameUpdate', 'game_update_click'],
])
function show() {
  if (game) {
    if (!banner.open) banner.showModal()
  } else banner.hidden = false
}
function hide() {
  if (game) banner.close()
  else banner.hidden = true
}
if (game) banner.oncancel = (e) => e.preventDefault()
const lifetime = 180 * 24 * 60 * 60
const readChoice = () => {
  try {
    const raw = localStorage.getItem(key)
    // Honor previous refusals. Legacy "allow" also covered dismissing a notice.
    if (raw === 'deny') return 'deny'
    const saved = JSON.parse(raw)
    if (
      saved &&
      ['allow', 'deny'].includes(saved.value) &&
      Number.isSafeInteger(saved.until) &&
      saved.until > Date.now() &&
      saved.until <= Date.now() + lifetime * 1000
    )
      return saved.value
  } catch {}
  return null
}
const restricted = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'
function start() {
  if (window.dataLayer || restricted) return
  window.dataLayer = []
  function tag() {
    window.dataLayer.push(arguments)
  }
  window.gtag = tag
  // Scope cookies before the Google tag initializes on this shared hostname.
  const config = {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: 'none',
    cookie_prefix: prefix,
    cookie_expires: lifetime,
    cookie_update: false,
    cookie_flags: 'SameSite=Lax;Secure',
    cookie_path: path,
    page_location: location.origin + location.pathname,
    page_referrer: '',
  }
  tag('set', config)
  tag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  tag('js', new Date())
  tag('config', id, config)
  const script = document.createElement('script')
  script.async = true
  script.src = container
    ? 'https://www.googletagmanager.com/gtm.js?id=' + container
    : 'https://www.googletagmanager.com/gtag/js?id=' + id
  document.head.append(script)
  document.addEventListener(
    'click',
    (e) => {
      if (window[disable] || !e.isTrusted) return
      if (game) {
        // Only fixed event names. Never send a DOM label, action payload, typed input or save.
        const b = e.target.closest('button')
        if (!b || b.disabled || banner.open) return
        const action = b.dataset.act || (b.dataset.local === 'end' ? 'end' : '')
        const event = playClicks.get(action.startsWith('atlas:') ? 'atlas' : action)
        if (event) tag('event', event)
        return
      }
      const link = e.target.closest('a')
      if (!link) return
      if (link.getAttribute('href') === 'play.html') tag('event', 'play_click')
      if (link.pathname.endsWith('.zip')) tag('event', 'offline_download')
    },
    true,
  )
}
const accept = banner.querySelector('[data-value=allow]')
const disable = 'ga-disable-' + id
function apply(value) {
  const enabled = !restricted && value === 'allow'
  // Stop the tag's already queued beacons as well as future measurement.
  if (!enabled && window.dataLayer && !window[disable]) {
    const policy = document.createElement('meta')
    policy.httpEquiv = 'Content-Security-Policy'
    policy.content =
      (game ? "connect-src 'self'" : "connect-src 'none'") + "; img-src 'self' blob: data:"
    policy.id = 'metrics-off'
    document.head.append(policy)
  }
  if (enabled && document.getElementById('metrics-off')) {
    location.reload()
    return
  }
  if (window[disable] === !enabled) return
  window[disable] = !enabled
  window.gtag?.('consent', 'update', { analytics_storage: enabled ? 'granted' : 'denied' })
  if (enabled) start()
  else
    try {
      for (const pair of document.cookie.split(';')) {
        const name = pair.trim().split('=')[0]
        const suffix = id.slice(2)
        if (
          ![
            ...(game ? [] : ['_ga', '_ga_' + suffix]),
            prefix + '_ga',
            prefix + '_ga_' + suffix,
            prefix + '_ga_' + id,
          ].includes(name)
        )
          continue
        if (name === '_ga' && !window.dataLayer && !document.cookie.includes('_ga_' + suffix + '='))
          continue
        // Project sites share this hostname. Never remove another project's root _ga cookie.
        const scopes = new Set([path, path.replace(/\/$/, '')])
        if (name !== '_ga') scopes.add('/')
        for (const scope of scopes) {
          for (const domain of ['', ';Domain=' + location.hostname]) {
            document.cookie = name + '=;Max-Age=0;Path=' + scope + domain
          }
        }
      }
    } catch {
      /* Browser cookie access can be disabled. */
    }
  accept.textContent = enabled ? 'Keep analytics on' : 'Allow analytics'
  banner.querySelector('[data-value=deny]').textContent = restricted
    ? 'Close'
    : enabled
      ? 'Turn off analytics'
      : game
        ? 'Play without analytics'
        : 'Decline'
}
function sync() {
  const value = readChoice()
  apply(value)
  if (value || restricted) hide()
  else show()
}
sync()
function openPreferences() {
  if (restricted) {
    banner.querySelector('p').textContent =
      'Your browser privacy signal is on. Site analytics are disabled.'
    accept.hidden = true
  }
  show()
  banner.querySelector('button').focus()
}
if (game)
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-play-preferences]')) openPreferences()
  })
else preferences.onclick = openPreferences
if (location.hash === '#analytics') openPreferences()
window.addEventListener('hashchange', () => {
  if (location.hash === '#analytics') openPreferences()
})
banner.querySelectorAll('button').forEach(
  (b) =>
    (b.onclick = () => {
      if (restricted) {
        hide()
        return
      }
      const value = b.dataset.value
      try {
        localStorage.setItem(key, JSON.stringify({ value, until: Date.now() + lifetime * 1000 }))
      } catch {}
      apply(value)
      hide()
    }),
)
// Expire a remembered grant in long-running active tabs as well as on reload.
setInterval(() => {
  if (window.dataLayer && !window[disable] && readChoice() !== 'allow') apply(null)
}, 60000)
window.addEventListener('pageshow', (e) => {
  if (e.persisted) sync()
})
window.addEventListener('storage', (e) => {
  if (e.key === key || e.key === null) sync()
})
