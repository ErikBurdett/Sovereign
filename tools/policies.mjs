import fs from 'node:fs'
import { createHash } from 'node:crypto'

const style = `
:root{color-scheme:dark;--sky:#84e2ff;--line:#254155;background:#050e19;color:#d5e2ec;font:17px/1.7 system-ui,sans-serif}
body{margin:0;background:radial-gradient(ellipse 70% 480px at 30% 0,#113046,transparent)}
nav,main,footer{max-width:740px;margin:auto;padding:24px 6%}
nav,footer{display:flex;align-items:center;flex-wrap:wrap;gap:8px 24px;font-size:15px}
nav{border-bottom:1px solid var(--line)}
nav a:first-child{font-size:21px;font-weight:700;letter-spacing:-.6px;color:white;margin-right:auto;text-decoration:none}
a{color:var(--sky);text-underline-offset:.22em}
a:hover,a:focus-visible{color:white}
a:focus-visible{outline:2px solid var(--sky);outline-offset:4px}
h1,h2{color:white;line-height:1.2;letter-spacing:-.03em}
h1{font-size:clamp(34px,7vw,52px);margin:12px 0 22px}
h2{font-size:23px;margin-top:1.8em}
.lead{font-size:1.15em;border-left:2px solid var(--sky);padding:6px 0 6px 18px}
small{color:var(--sky);letter-spacing:.08em;font:13px ui-monospace,monospace}
footer{border-top:1px solid var(--line);padding-bottom:56px}
@media(max-width:520px){:root{font-size:16px}nav,footer{column-gap:16px}nav a:first-child{width:100%}}
`
const hash = createHash('sha256').update(style).digest('base64')
export function policies(output, hosted = false, metrics = false, gameplay = false) {
  const journal = hosted ? './' : 'journal.html'
  const game = hosted ? 'play.html' : 'index.html'
  for (const [id, title] of [
    ['privacy', 'Privacy policy'],
    ['terms', 'Terms of use'],
  ]) {
    const preferences = metrics
      ? '<p><a href="./#analytics">Open journal analytics preferences</a></p>' +
        (gameplay
          ? '<p>On the hosted play screen, choose <strong>Play without analytics</strong> or <strong>Allow analytics</strong> before playing. Your choice is separate from the journal. With permission, we use Google Analytics cookies for time on the play screen and counts of selected game controls. We exclude typed commands and saved games from these events. Change this setting under <strong>Campaign menu → Analytics preferences</strong>. Refusing or withdrawing keeps the full game available. The same browser signals and 180-day limits apply. <a href="play.html#analytics">Open game analytics preferences</a></p>'
          : '')
      : ''
    const body = fs
      .readFileSync('src/' + id + '.html', 'utf8')
      .replace('<!-- preferences -->', preferences)
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'sha256-${hash}'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Sovereign</title><style>${style}</style></head><body>
<nav><a href="${journal}">Sovereign</a><a href="${journal}#journal">Dev journal</a><a href="${game}">Play game →</a></nav>
<main><small>UPDATED <time datetime="2026-12-28">28 DEC 2026</time></small>${body}</main>
<footer><a href="privacy.html">Privacy policy</a><a href="terms.html">Terms of use</a><a href="licenses.html">MIT license and credits</a></footer>
</body></html>`
    fs.writeFileSync(output + '/' + id + '.html', html)
  }
}
