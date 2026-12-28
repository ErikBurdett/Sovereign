import { repository, instructions, credit } from '../src/releases.js'
import { offlineHTML } from './html.mjs'
import fs from 'node:fs'
import { build } from 'esbuild'
import sharp from 'sharp'
import { logo, icon } from '../src/icons.js'
const read = (p) => fs.readFileSync(p, 'utf8')
const esc = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const folder = 'docs/development/journal/'
const entries = fs
  .readdirSync(folder)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .reverse()
  .map((f) => JSON.parse(read(folder + f)))
const plans = JSON.parse(read('atelier/plans.json'))
const { rows } = JSON.parse(read('evidence/beacons/balance.json'))
const version = JSON.parse(read('package.json')).version.split('.').slice(0, 2).join('.')
const css = (
  await build({
    entryPoints: ['src/journal.css'],
    bundle: true,
    write: false,
    minify: true,
    loader: { '.woff2': 'dataurl' },
  })
).outputFiles[0].text
const html = []
for (const [i, e] of entries.entries()) {
  const images = []
  for (const [j, [file, title, caption]] of e.views.entries()) {
    const bytes = file.endsWith('.jpg')
      ? fs.readFileSync(file)
      : await sharp(file).resize(1440).jpeg({ quality: 90 }).toBuffer()
    images.push(
      '<figure ' +
        (j ? 'hidden' : '') +
        '><a href="#" aria-label="Enlarge ' +
        esc(title) +
        '"><img alt="' +
        esc(caption) +
        '" src="data:image/jpeg;base64,' +
        bytes.toString('base64') +
        '"></a><figcaption>' +
        esc(caption) +
        '</figcaption></figure>',
    )
  }
  const sections = [
    ['What we tested', e.checks],
    ['Current limits', e.limits],
    ['Next review', e.next],
  ]
  html.push(
    '<article id="' +
      esc(e.id) +
      '"><div class="title"><small>' +
      esc(e.category) +
      '</small><time>' +
      e.date +
      '</time><b>LOG ' +
      String(entries.length - i).padStart(2, '0') +
      '</b></div><h2>' +
      esc(e.title) +
      '</h2><p class="intro">' +
      esc(e.summary) +
      '</p><div class="row">' +
      e.views
        .map((v, j) => '<button aria-pressed="' + (j === 0) + '">' + esc(v[1]) + '</button>')
        .join('') +
      '</div>' +
      images.join('') +
      '<div class="cols"><div><h3>What changed</h3>' +
      e.changes.map((t) => '<p>' + esc(t) + '</p>').join('') +
      '</div><div>' +
      sections
        .map(
          ([label, items], j) =>
            '<details ' +
            (j ? '' : 'open') +
            '><summary>' +
            label +
            '</summary><ul>' +
            items.map((t) => '<li>' + esc(t) + '</li>').join('') +
            '</ul></details>',
        )
        .join('') +
      '</div></div></article>',
  )
}
const results = ['Relaxed', 'Standard', 'Veteran']
  .map((level) => {
    const trials = rows.filter((r) => r.level === level)
    return (
      '<div><b>' +
      trials.filter((r) => r.player === r.winner).length +
      '</b><span> / ' +
      trials.length +
      ' wins</span><h3>' +
      level +
      '</h3></div>'
    )
  })
  .join('')
const comparison = (
  await build({ entryPoints: ['src/opening-review.js'], write: false, minify: true, bundle: true })
).outputFiles[0].text
const experiment = `<div class="experiment" id="openings">
<h2>Which opening held up?</h2>
<p class="intro">We tried six strategies on Standard difficulty. These campaigns leave the optional regional objective unselected. Each row shows the first three projects in order and the number of wins. Pick a nation and a seed to see who won and how much territory the player held at the end.</p>
<div class="filters"><label>Starting power<select id="trial-nation"><option value="maritime">All 16 maritime starts</option></select></label>
<label>Map seed<select id="trial-seed"><option value="">All seeds</option></select></label></div>
<div id="trials" aria-live="polite"></div>
<p class="intro">Both industrial openings queued the same three projects. Only the second accepted alliance invitations when it could afford the terms. The naval and airfield plans deployed their fleets and wings. All six used the same research and expansion priorities. The default view compares the 16 powers that could try every strategy across three seeds.</p>
<script>${comparison}</script></div>`
const homeScript = (
  await build({
    entryPoints: ['src/home.js'],
    write: false,
    minify: true,
    bundle: true,
    target: 'es2022',
  })
).outputFiles[0].text
const views = JSON.parse(read('evidence/nations/views.json'))
const locations = ['Western Europe', 'East Asia', 'Southern Africa']
const photos = views
  .map(
    ({ nation, center }, i) =>
      `<img class="panorama ${i ? '' : 'current'}" src="data:image/jpeg;base64,${fs.readFileSync('evidence/nations/' + nation + '.jpg').toString('base64')}" alt="${locations[i]} · ${esc(center)}" aria-hidden="true">`,
  )
  .join('')
const features = [
  [
    'flows',
    1,
    'Military',
    'Attack from two fronts',
    'Send armor from France and infantry from Belgium. Each front costs an order. Both columns fight in the same battle.',
  ],
  [
    'flows',
    5,
    'Handshake',
    'Apply pressure',
    'Impose sanctions, offer a trade pact or negotiate a defensive alliance. Trace the consequences across the map.',
  ],
  [
    'beacons',
    7,
    'Research',
    'Plan your research',
    'Follow four branches of technology. Invest in reconnaissance, reinforce your industry or train specialists for the next crossing.',
  ],
  [
    'chronicle',
    1,
    'History',
    'Replay the campaign',
    'Scrub through every month. See borders move, compare armies and trace a swing in the rankings back to a single fight.',
  ],
]
const game = 'index.html'
const page =
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#050b12"><title>Sovereign · Modern 4X strategy</title>
<meta name="description" content="Lead any of 177 nations on a living globe. Play a turn-based strategy game in your browser, download it for offline play or explore the development journal.">
<style>${css}</style></head><body>
<aside id="news" hidden><button data-updates>${icon('Radio', 16)} Get release updates on GitHub ${icon('ArrowUpRight', 14)}</button><button aria-label="Dismiss release banner" id="hide-news">${icon('X', 16)}</button></aside>
<nav><a href="#top">${logo} Sovereign</a><a href="#gameplay">Gameplay</a><a href="#journal">Dev journal</a><a href="${repository}">GitHub ${icon('ArrowUpRight', 15)}</a><a href="${game}">Play now ${icon('ArrowRight', 16)}</a></nav>
<main id="top">
<header class="hero">
<div class="planet">${photos}</div>
<div class="hero-copy"><small>Modern era <i></i> Turn-based 4X</small>
<h1>Sovereign</h1>
<p>Lead any of 177 nations. Build an economy, broker alliances and move your front lines across a living globe.</p>
<div class="cta"><a class="launch" href="${game}">${icon('Play', 19)} Play in browser</a><a href="${repository}/releases/download/v${JSON.parse(read('package.json')).version}/Sovereign-v${version}.zip">${icon('Download', 17)} Download ZIP</a></div>
</div>
<div class="view-label"><span id="position" aria-live="polite">Western Europe · ${esc(views[0].center)}</span><div><button id="prev" aria-label="Previous globe view">${icon('ChevronLeft')}</button><b id="index">01</b> / 03<button id="next" aria-label="Next globe view">${icon('ChevronRight')}</button></div></div>
</header>
<div class="facts"><div><b>177</b> playable nations</div><div><b>20</b> technologies</div><div><b>60</b> monthly turns</div><div><b>1</b> victor</div></div>
<section id="gameplay"><div><small>Inside the campaign</small><h2>How will you expand?</h2>
<div class="features">${features.map(([id, figure, glyph, label, text]) => `<button data-source="#${id}" data-figure="${figure}">${icon(glyph, 21)}<span>${label}<span>${text}</span></span>${icon('ChevronRight', 16)}</button>`).join('')}</div></div>
<div class="showcase"><button id="preview" aria-label="Enlarge gameplay screenshot"><img alt="Gameplay preview">${icon('Maximize')}</button><a id="preview-link" href="#flows">Read the field notes ${icon('ArrowRight', 16)}</a></div>
</section>
<section id="journal"><div class="journal-title"><div><small>Build ${version} &nbsp; / &nbsp; ${entries.length} entries</small><h2>Development journal</h2></div>
<select aria-label="Jump to journal entry" id="entry-select">${entries.map((e, i) => `<option value="${esc(e.id)}">${String(entries.length - i).padStart(2, '0')} · ${esc(e.title)}</option>`).join('')}</select></div>
<div id="feed" tabindex="0" role="region" aria-label="Scrollable development feed">${html.join('')}</div>
<div class="resources"><a href="#checks">Balance tests ${icon('ArrowRight', 16)}</a><a href="#roadmap">Roadmap ${icon('ArrowRight', 16)}</a><a href="${repository}/blob/main/CONTRIBUTING.md">Contribute ${icon('ArrowUpRight', 16)}</a></div>
</section>
</main>` +
  '<section id="checks"><h2>One strategy, twenty starts</h2><p class="intro">A scripted player opened with a research campus and tried each original major power once on each difficulty with seed 2027. It invested in research and expansion. A human player can negotiate pacts and defend exposed borders more carefully.</p><div class="grid">' +
  results +
  '</div>' +
  experiment +
  '</section>' +
  '<section id="roadmap"><h2>Roadmap</h2>' +
  plans
    .map(
      ([status, title, desc]) =>
        '<div><small>' +
        esc(status) +
        '</small><div><h3>' +
        esc(title) +
        '</h3><p>' +
        esc(desc) +
        '</p></div></div>',
    )
    .join('') +
  '</section>' +
  `<footer><div><a href="${game}">${logo} Sovereign</a><p>${credit}</p></div><div><button data-updates>Release updates</button><a href="${repository}">Source code</a><a href="credits.txt">Credits and licenses</a></div></footer>
<dialog id="subscribe"><button aria-label="Close">${icon('X')}</button><small>Stay informed</small><h2>Release updates</h2>${instructions}</dialog>
<dialog id="zoom" aria-label="Expanded screenshot"><img alt="Expanded review"></dialog><script>${homeScript}</script></body></html>`
fs.writeFileSync('dist/journal.html', offlineHTML(page))
const space = {
  title: 'Sovereign',
  updated: entries[0].date,
  summary: entries[0].summary,
  status: entries.map((e) => [e.title, e.summary]),
  captures: [],
  models: [],
}
fs.writeFileSync('atelier/space.json', JSON.stringify(space, null, 2) + '\n')
const licenses = [
  'three',
  'milsymbol',
  'topojson-client',
  'flag-icons',
  'lucide',
  '@fontsource-variable/host-grotesk',
  '@fontsource/jetbrains-mono',
].map((p) => p + '\n' + read('node_modules/' + p + '/LICENSE'))
fs.writeFileSync('dist/credits.txt', [read('CREDITS.md'), read('LICENSE'), ...licenses].join('\n\n'))
console.log('Built journal and Atelier summary')
