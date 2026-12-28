import { policies } from './policies.mjs'
import { offlineHTML } from './html.mjs'
import './symbols.mjs'
import './positions.mjs'
import { build, embeddedNotices, writeLicenses } from './licenses.mjs'
import fs from 'node:fs'
const read = (path) => fs.readFileSync(path, 'utf8')
const bundle = async (file) =>
  (
    await build({
      entryPoints: ['src/' + file],
      bundle: true,
      write: false,
      minify: true,
      loader: { '.jpg': 'dataurl', '.woff2': 'dataurl', '.glsl': 'text' },
      target: 'es2022',
      legalComments: 'inline',
    })
  ).outputFiles[0].text
fs.mkdirSync('dist', { recursive: true })
writeLicenses()
policies('dist')
const js = await bundle('main.js'),
  css = await bundle('style.css')
fs.writeFileSync(
  'dist/index.html',
  offlineHTML(
    read('src/index.html')
      .replace('/*STYLES*/', () => css)
      .replace('/*BUNDLE*/', () => js)
      .replace('</body>', () => embeddedNotices + '</body>'),
  ),
)
console.log('Built offline campaign')
if (fs.existsSync('tools/journal.mjs')) await import('./journal.mjs')
