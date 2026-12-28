import assert from 'node:assert/strict'
import fs from 'node:fs'
import { build as bundle } from 'esbuild'

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n')
const pkg = JSON.parse(read('package.json'))
const lock = JSON.parse(read('package-lock.json'))
const license = read('LICENSE')
const notices = 'THIRD_PARTY_NOTICES.txt'

// Include pre-rendered artwork and fonts as well as bundled JS. Review new imports manually.
const shipped = {
  three: '3D globe',
  'topojson-client': 'Country outlines and borders',
  'flag-icons': 'Flags converted to PNG in assets/flags.json',
  milsymbol: 'Tactical symbols rendered as SVG in assets/symbols.json',
  lucide: 'Interface icons, including Feather-derived icons under MIT',
  '@fontsource-variable/host-grotesk': 'Host Grotesk typeface',
  '@fontsource/jetbrains-mono': 'JetBrains Mono typeface',
}

function inspect(name) {
  const dir = 'node_modules/' + name
  const installed = JSON.parse(read(dir + '/package.json'))
  const entry = lock.packages[dir]
  const version = pkg.dependencies[name] ?? pkg.devDependencies[name]
  assert.equal(installed.name, name)
  assert.equal(installed.version, version, name + ' installation differs from package.json')
  assert.equal(entry.version, version, name + ' lockfile version mismatch')
  assert.ok(installed.license, name + ' needs license review')
  assert.equal(installed.license, entry.license, name + ' lockfile license mismatch')
  const terms = name === 'lucide' ? 'ISC and MIT (Feather)' : installed.license
  const label = `${name} ${version} · ${terms}`
  return { label, url: `https://www.npmjs.com/package/${name}/v/${version}` }
}

const packages = Object.entries(shipped).map(([name, role]) => ({
  ...inspect(name),
  role,
  text: read('node_modules/' + name + '/LICENSE')
    .replace(/[ \t]+$/gm, '')
    .trim(),
}))
const tools = Object.keys(pkg.devDependencies).sort().map(inspect)
const inventory =
  [
    'Sovereign · third-party notices',
    'See LICENSE for the original game code and CREDITS.md for data and imagery.',
    'Packages providing code, graphics or fonts in the game and journal',
    ...packages.map(({ label, role, url, text }) => [label, role, url, '', text].join('\n')),
    'Direct development tools · installed separately for building and testing\n' +
      tools.map(({ label, url }) => label + '\n' + url).join('\n\n'),
  ].join('\n\n') + '\n'

function validate() {
  assert.equal(pkg.license, 'MIT')
  assert.ok(license.startsWith('MIT License\n\nCopyright (c) 2026 Erik Burdett\n'))
  assert.equal(lock.version, pkg.version)
  for (const key of ['name', 'version', 'license', 'dependencies', 'devDependencies'])
    assert.deepEqual(lock.packages[''][key], pkg[key], 'Check package-lock.json for ' + key)
  assert.deepEqual(
    Object.keys(pkg.dependencies).sort(),
    Object.keys(shipped).sort(),
    'Review shipped packages in tools/licenses.mjs',
  )
  assert.ok(
    packages.every(({ text }) => /copyright/i.test(text)),
    'Incomplete package notice',
  )
  assert.ok(read(notices) === inventory, 'Review the license changes and run npm run notices')
}

if (process.argv.includes('--write')) fs.writeFileSync(notices, inventory)
validate()
if (process.argv.includes('--check') || process.argv.includes('--write'))
  console.log(`Checked MIT, ${packages.length} shipped packages and ${tools.length} development tools.`)

// Catch unreviewed transitive packages too, even if a direct dependency adds them.
export async function build(options) {
  const result = await bundle({ ...options, metafile: true })
  for (const output of Object.values(result.metafile.outputs)) {
    for (const [path, input] of Object.entries(output.inputs)) {
      if (!input.bytesInOutput || !path.includes('node_modules/')) continue
      const name = path
        .split('node_modules/')
        .at(-1)
        .match(/^(?:@[^/]+\/)?[^/]+/)[0]
      assert.ok(
        Object.hasOwn(shipped, name) && path.startsWith('node_modules/' + name + '/'),
        'Review license for bundled dependency ' + path,
      )
    }
  }
  return result
}

const escape = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const credits = read('CREDITS.md')
const combined = credits + '\n' + license + '\n' + inventory

// Keep the notices with the software even when a player copies a single HTML file.
export const embeddedNotices = '<template id="source-notices">' + escape(combined) + '</template>'

export function writeLicenses() {
  const sources = credits
    .split('\n')
    .filter((line) => line.startsWith('- '))
    .map(
      (line) =>
        '<li>' +
        escape(line.slice(2)).replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>') +
        '</li>',
    )
    .join('\n')
  assert.ok(sources.includes('NASA') && sources.includes('Natural Earth'))
  const links = ({ label, url }) => `<a href="${escape(url)}">${escape(label)}</a>`
  const details = packages
    .map(
      ({ label, role, text, url }) =>
        `<details><summary>${escape(label)}</summary><p>${escape(role)} · <a href="${escape(url)}">Package source</a></p><pre>${escape(text)}</pre></details>`,
    )
    .join('\n')
  const page = read('src/licenses.html')
    .replace('<!--version-->', () => escape(pkg.version))
    .replace('<!--license-->', () => escape(license.trim()))
    .replace('<!--packages-->', () => details)
    .replace('<!--sources-->', () => sources)
    .replace('<!--tools-->', () => tools.map((tool) => '<li>' + links(tool) + '</li>').join('\n'))
  fs.writeFileSync('dist/licenses.html', page)
  fs.writeFileSync('dist/credits.txt', combined)
  fs.copyFileSync('LICENSE', 'dist/LICENSE')
  fs.copyFileSync(notices, 'dist/' + notices)
}
