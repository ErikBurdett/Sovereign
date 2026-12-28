import { createHash } from 'node:crypto'

// Both documents must run from file://. Authorize exactly the inline scripts
// in each generated file, with no remote code, API connections or forms.
export function offlineHTML(
  html,
  { hosted = false, metrics = false, topLevel = false, updates = false } = {},
) {
  if (metrics && !hosted) throw Error('Offline documents must not include metrics')
  // GitHub Pages cannot supply a frame-ancestors header on individual pages.
  // Keep every interactive bundle dormant when the site is embedded.
  if (topLevel) {
    html = html.replace(
      /<script>([\s\S]*?)<\/script>/g,
      (_, code) => '<script>if (window.self === window.top) {\n' + code + '\n}</script>',
    )
    html = html.replace(
      '</head>',
      '<script>if(window.self!==window.top)document.documentElement.hidden=true</script></head>',
    )
  }
  const tag = metrics ? ' https://www.googletagmanager.com' : ''
  const remote = metrics ? tag + ' https://*.google-analytics.com https://*.analytics.google.com' : ''
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  if (!scripts.length) throw Error('Missing script bundle')
  const hashes = scripts.map(
    ([, body]) =>
      "'sha256-" + createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64') + "'",
  )
  const policy = [
    "default-src 'none'",
    'script-src ' + hashes.join(' ') + tag,
    "style-src 'unsafe-inline'",
    'img-src data: blob:' + (hosted ? " 'self'" : '') + remote,
    'font-src data:',
    updates && hosted
      ? "connect-src 'self'" + remote
      : metrics
        ? 'connect-src' + remote
        : "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "script-src-attr 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
  ].join('; ')
  const charset = '<meta charset="utf-8">'
  if (!html.includes(charset)) throw Error('Missing charset')
  return html.replace(
    charset,
    charset +
      '<meta http-equiv="Content-Security-Policy" content="' +
      policy +
      '"><meta name="referrer" content="no-referrer">',
  )
}
