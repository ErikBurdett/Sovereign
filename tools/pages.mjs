import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { policies } from './policies.mjs'
import { offlineHTML } from './html.mjs'

const stream = process.argv[2] || ''
if (stream && !/^G-[A-Z0-9]{6,14}$/.test(stream)) throw Error('Expected a public web measurement ID')
const container = process.argv[3] || ''
if (container && (!stream || !/^GTM-[A-Z0-9]{5,14}$/.test(container)))
  throw Error('Expected a public tag container and measurement ID')
const read = (p) => fs.readFileSync(p, 'utf8')
const readHTML = (p) =>
  read('dist/' + p + '.html').replace(
    /<meta http-equiv="Content-Security-Policy"[^>]*><meta name="referrer"[^>]*>/,
    '',
  )
const output = (file, contents) => fs.writeFileSync('site/' + file, contents)
fs.mkdirSync('site/media', { recursive: true })
output('.nojekyll', '')
policies('site', true, !!stream)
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
output(
  'play.html',
  offlineHTML(
    readHTML('index')
      .replaceAll('journal.html', './#journal')
      .replace(
        '</head>',
        `<meta name="description" content="Play Sovereign in your browser. Choose any of 177 nations, build an economy and lead a modern turn-based campaign."><link rel="canonical" href="${url}play.html"><link rel="icon" href="data:,"></head>`,
      ),
    { topLevel: true },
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
<meta property="og:description" content="Lead any of 177 nations to victory in 60 turns. Play free in your browser.">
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
console.log('Pages site ready. Analytics ' + (stream ? 'configured on the home page' : 'off') + '.')
