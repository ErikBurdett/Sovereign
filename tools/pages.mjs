import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { policies } from './policies.mjs'
import { offlineHTML } from './html.mjs'

const stream = process.argv[2] || ''
if (stream && !/^G-[A-Z0-9]{6,14}$/.test(stream)) throw Error('Expected a public web measurement ID')
const container = process.argv[3] === '--play-analytics' ? '' : process.argv[3] || ''
if (container && (!stream || !/^GTM-[A-Z0-9]{5,14}$/.test(container)))
  throw Error('Expected a public tag container and measurement ID')
const playMetrics = !!stream && process.argv.includes('--play-analytics')
const read = (p) => fs.readFileSync(p, 'utf8')
const readHTML = (p) =>
  read('dist/' + p + '.html').replace(
    /<meta http-equiv="Content-Security-Policy"[^>]*><meta name="referrer"[^>]*>/,
    '',
  )
const output = (file, contents) => fs.writeFileSync('site/' + file, contents)
fs.mkdirSync('site/media', { recursive: true })
output('.nojekyll', '')
policies('site', true, !!stream, playMetrics)
for (const name of ['credits.txt', 'THIRD_PARTY_NOTICES.txt']) output(name, read('dist/' + name))
output('license.txt', read('dist/LICENSE'))
output(
  'licenses.html',
  read('dist/licenses.html')
    .replace('href="journal.html"', 'href="./"')
    .replace('href="index.html"', 'href="play.html"')
    .replace('href="LICENSE"', 'href="license.txt"'),
)
const url = JSON.parse(read('package.json')).homepage
output('version.json', JSON.stringify({ version: JSON.parse(read('package.json')).version }))
const consent = playMetrics
  ? `<style>
#analytics-choice{width:min(440px,94vw);padding:24px;border:1px solid #49758c;border-radius:16px;background:linear-gradient(150deg,#122b3c,#08141f);color:#edf8ff;box-shadow:0 18px 65px #0008}
#analytics-choice::backdrop{background:#030910c9;backdrop-filter:blur(9px)}
#analytics-choice small{font:12px Mono;letter-spacing:.08em;color:#78dcff}
#analytics-choice h2{margin:14px 0 10px;font-size:25px}
#analytics-choice p{color:#c0d1de;line-height:1.55;margin-bottom:20px}
#analytics-choice a{color:#95def9;text-decoration:underline}
#analytics-choice button{width:100%;padding:13px 8px;background:#153648;color:#effaff;border:1px solid #70d3ff80;border-radius:9px;margin-top:8px}
#analytics-choice button:hover{background:#215675}
</style>
<dialog id="analytics-choice" data-stream="${stream}" aria-labelledby="analytics-title" aria-describedby="play-info">
<small>SOVEREIGN / PRIVACY</small>
<h2 id="analytics-title">Share play statistics?</h2>
<p id="play-info">Dharma Web Solutions uses optional Google Analytics cookies to measure time on this screen and clicks on selected controls. Both choices give you the full game. You can change your choice in the Campaign menu. <a href="privacy.html" target="_blank" rel="noopener noreferrer">Privacy policy</a></p>
<button data-value="deny">Play without analytics</button><button data-value="allow">Allow analytics</button>
</dialog><script>${read('src/metrics.js')}</script>`
  : ''
output(
  'play.html',
  offlineHTML(
    readHTML('index')
      .replace('</main>', () => '</main>' + consent)
      .replaceAll('journal.html', './#journal')
      .replace(
        '</head>',
        `<meta name="game-updates" content="enabled"><meta name="description" content="Play Sovereign in your browser. Choose any of 177 nations, build an economy and lead a modern turn-based campaign."><link rel="canonical" href="${url}play.html"><link rel="icon" href="data:,"></head>`,
      ),
    { topLevel: true, hosted: true, updates: true, metrics: playMetrics },
  ),
)
output(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
 <url><loc>${url}</loc></url>
 <url><loc>${url}play.html</loc></url>
 <url><loc>${url}licenses.html</loc></url>
 <url><loc>${url}privacy.html</loc></url>
 <url><loc>${url}terms.html</loc></url>
</urlset>
`,
)
const meta = `<meta property="og:title" content="Sovereign · Modern 4X strategy">
<meta property="og:type" content="website"><meta property="og:url" content="${url}">
<meta property="og:description" content="Lead any of 177 nations for up to 400 turns. Play free in your browser.">
<meta property="og:image" content="${url}media/globe.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${url}"><link rel="icon" href="data:,">`
output('media/globe.jpg', fs.readFileSync('evidence/nations/FRA.jpg'))
let home = readHTML('journal')
  .replace('</head>', meta + '</head>')
  .replaceAll('href="index.html"', 'href="play.html"')
  .replace(/src="data:image\/jpeg;base64,([a-zA-Z0-9+/=]+)"/g, (_, payload) => {
    const bytes = Buffer.from(payload, 'base64')
    const name = 'media/' + createHash('sha256').update(bytes).digest('hex').slice(0, 20) + '.jpg'
    output(name, bytes)
    return 'src="' + name + '"'
  })
  .replaceAll('<img alt=', '<img loading="lazy" alt=')
if (stream) {
  const choice = `<button id="privacy" data-stream="${stream}" data-container="${container}">Analytics preferences</button></div></footer>
 <aside id="analytics-choice" hidden aria-label="Site analytics"><p>Allow Google Analytics cookies to count journal visits, Play clicks and downloads? You can change this later. <a href="privacy.html">Privacy policy</a></p><button data-value="deny">Decline</button><button data-value="allow">Allow analytics</button></aside><script>${read('src/metrics.js')}</script>`
  home = home.replace('</div></footer>', () => choice)
  if (!home.includes('id="privacy"')) throw Error('Missing analytics preferences')
}
output('index.html', offlineHTML(home, { hosted: true, topLevel: true, metrics: !!stream }))
console.log(
  'Pages site ready. Analytics ' +
    (playMetrics ? 'opt-in for the game and journal' : stream ? 'configured on the home page' : 'off') +
    '.',
)
