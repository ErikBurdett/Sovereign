// Included exclusively on the hosted homepage when a public web stream is configured.
const id = document.getElementById('privacy').dataset.stream
const container = document.getElementById('privacy').dataset.container
const banner = document.getElementById('analytics-choice')
const key = 'sovereign-site-analytics'
let choice
try {
  choice = localStorage.getItem(key)
} catch {}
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
const askFirst =
  /^(Europe\/|Arctic\/Longyearbyen$|Atlantic\/(Azores|Canary|Faroe|Madeira|Reykjavik)$)/.test(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  )
const accept = banner.querySelector('[data-value=allow]')
const disable = 'ga-disable-' + id
function apply(value) {
  const enabled = !restricted && (value === 'allow' || (!value && !askFirst))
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
      for (const scope of new Set([path, path.replace(/\/$/, ''), '/'])) {
        for (const domain of ['', ';Domain=' + location.hostname]) {
          document.cookie = name + '=;Max-Age=0;Path=' + scope + domain
        }
      }
    }
  accept.textContent = enabled ? 'OK' : 'Allow analytics'
}
apply(choice)
banner.hidden = !!choice || restricted
document.getElementById('privacy').onclick = () => {
  if (restricted) {
    banner.querySelector('p').textContent =
      'Your browser privacy signal is on. Site analytics are disabled.'
    accept.hidden = true
  }
  banner.hidden = false
  banner.querySelector('button').focus()
}
banner.querySelectorAll('button').forEach(
  (b) =>
    (b.onclick = () => {
      const value = b.dataset.value
      try {
        localStorage.setItem(key, value)
      } catch {}
      banner.hidden = true
      apply(value)
    }),
)
window.addEventListener('storage', (e) => {
  if (e.key === key) {
    apply(e.newValue)
    banner.hidden = !!e.newValue || restricted
  }
})
