import { createHash } from 'node:crypto'

// Both documents must run from file://. Authorize exactly the inline scripts
// in each generated file, with no remote code, API connections or forms.
export function offlineHTML(html, { hosted = false, metrics = false } = {}) {
  if (metrics && !hosted) throw Error('Offline documents must not include metrics')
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
    metrics ? 'connect-src' + remote + ' https://*.google.com' : "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "object-src 'none'",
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
