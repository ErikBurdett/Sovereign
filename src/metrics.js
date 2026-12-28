// Included exclusively on the hosted homepage when a public web stream is configured.
const id = document.getElementById('privacy').dataset.stream
const container = document.getElementById('privacy').dataset.container
const banner = document.getElementById('analytics-choice')
const key = 'sovereign-site-analytics'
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
  tag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  tag('js', new Date())
  const config = {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: 'none',
    cookie_prefix: 'sovereign',
    cookie_expires: lifetime,
    cookie_update: false,
    cookie_flags: 'SameSite=Lax;Secure',
    cookie_path: location.pathname.replace(/index\.html$/, ''),
    page_location: location.origin + location.pathname,
    page_referrer: '',
  }
  tag('set', config)
  tag('config', id, config)
  const script = document.createElement('script')
  script.async = true
  script.src = container
    ? 'https://www.googletagmanager.com/gtm.js?id=' + container
    : 'https://www.googletagmanager.com/gtag/js?id=' + id
  document.head.append(script)
  document.addEventListener('click', (e) => {
    if (window[disable]) return
    const link = e.target.closest('a')
    if (!link) return
    if (link.getAttribute('href') === 'play.html') tag('event', 'play_click')
    if (link.pathname.endsWith('.zip')) tag('event', 'offline_download')
  })
}
const accept = banner.querySelector('[data-value=allow]')
const disable = 'ga-disable-' + id
function apply(value) {
  const enabled = !restricted && value === 'allow'
  // Stop the tag's already queued beacons as well as future measurement.
  if (!enabled && window.dataLayer && !window[disable]) {
    const policy = document.createElement('meta')
    policy.httpEquiv = 'Content-Security-Policy'
    policy.content = "connect-src 'none'; img-src 'self' blob: data:"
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
            '_ga',
            '_ga_' + suffix,
            'sovereign_ga',
            'sovereign_ga_' + suffix,
            'sovereign_ga_' + id,
          ].includes(name)
        )
          continue
        if (name === '_ga' && !window.dataLayer && !document.cookie.includes('_ga_' + suffix + '='))
          continue
        const path = location.pathname.replace(/index\.html$/, '')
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
      : 'Decline'
}
function sync() {
  const value = readChoice()
  apply(value)
  banner.hidden = !!value || restricted
}
sync()
function openPreferences() {
  if (restricted) {
    banner.querySelector('p').textContent =
      'Your browser privacy signal is on. Site analytics are disabled.'
    accept.hidden = true
  }
  banner.hidden = false
  banner.querySelector('button').focus()
}
document.getElementById('privacy').onclick = openPreferences
if (location.hash === '#analytics') openPreferences()
window.addEventListener('hashchange', () => {
  if (location.hash === '#analytics') openPreferences()
})
banner.querySelectorAll('button').forEach(
  (b) =>
    (b.onclick = () => {
      if (restricted) {
        banner.hidden = true
        return
      }
      const value = b.dataset.value
      try {
        localStorage.setItem(key, JSON.stringify({ value, until: Date.now() + lifetime * 1000 }))
      } catch {}
      banner.hidden = true
      apply(value)
    }),
)
window.addEventListener('pageshow', (e) => {
  if (e.persisted) sync()
})
window.addEventListener('storage', (e) => {
  if (e.key === key || e.key === null) sync()
})
