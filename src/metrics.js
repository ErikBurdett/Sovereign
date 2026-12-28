// Included exclusively on the hosted homepage when a public web stream is configured.
const id = document.getElementById('privacy').dataset.stream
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
  tag('config', id, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: 'none',
    cookie_prefix: 'sovereign',
    cookie_path: location.pathname.replace(/index\.html$/, ''),
    page_location: location.origin + location.pathname,
    page_referrer: '',
  })
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
  document.head.append(script)
  document.addEventListener('click', (e) => {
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
  window[disable] = !enabled
  window.gtag?.('consent', 'update', { analytics_storage: enabled ? 'granted' : 'denied' })
  if (enabled) start()
  else
    for (const pair of document.cookie.split(';')) {
      const name = pair.trim().split('=')[0]
      if (/^sovereign_?ga[_A-Za-z0-9]*$/.test(name))
        document.cookie = name + '=;Max-Age=0;Path=' + location.pathname.replace(/index\.html$/, '')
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
