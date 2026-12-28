// Bake the graph separately from the projection. No external map calls during play.
import fs from 'node:fs'
import { topology } from 'topojson-server'
import { neighbors } from 'topojson-client'
import sharp from 'sharp'
const load = (f) => JSON.parse(fs.readFileSync('.local-data/' + f + '.json'))
const world = load('admin_0_countries')
const places = load('populated_places_simple').features.map((f) => f.properties)
const omit = ['HKG', 'MAC', 'CYN', 'SOL']
world.features = world.features.filter(
  ({ properties: p }) => p.POP_EST >= 250000 && !p.TYPE.includes('epend') && !omit.includes(p.ADM0_A3),
)
const keys = world.features.map((f) => f.properties.ADM0_A3)
const cols = world.features.map((f) => f.properties)
world.features.forEach((f, i) => (f.properties = { id: keys[i] }))
const map = topology({ land: world }, 50000)
const links = neighbors(map.objects.land.geometries)
const flags = {}
const round = (n) => Math.round(n * 100) / 100
const lands = {}
for (const [i, id] of keys.entries()) {
  const p = cols[i]
  const city =
    {
      SDS: { name: 'Juba', longitude: 31.6, latitude: 4.85 },
      PSX: { name: 'Ramallah', longitude: 35.2, latitude: 31.9 },
    }[id] ?? places.find((c) => c.adm0_a3 === id && c.adm0cap)
  const pos = [round(p.LABEL_X), round(p.LABEL_Y)]
  const iso = id === 'KOS' ? 'xk' : p.ISO_A2_EH.toLowerCase()
  const name =
    {
      CHN: 'China',
      USA: 'United States',
      GBR: 'United Kingdom',
      COD: 'DR Congo',
      COG: 'Congo',
      CZE: 'Czechia',
      TUR: 'Türkiye',
      PSX: 'Palestine',
      SDS: 'South Sudan',
      MKD: 'North Macedonia',
      RUS: 'Russia',
      KOR: 'South Korea',
      PRK: 'North Korea',
    }[id] || p.NAME_EN
  const flag = 'node_modules/flag-icons/flags/4x3/' + iso + '.svg'
  if (!fs.existsSync(flag)) throw Error(flag)
  flags[id] =
    'data:image/png;base64,' + (await sharp(flag).resize(72, 54).png().toBuffer()).toString('base64')
  lands[id] = {
    id,
    name,
    continent: p.CONTINENT,
    pos,
    capital: city?.name.replace(/ +/g, ' ') || '—',
    anchor: city ? [round(city.longitude), round(city.latitude)] : pos,
    rank: p.LABELRANK,
    land: links[i].map((j) => keys[j]),
    sea: [],
  }
  if (!city) console.log('No capital', name)
}
// Split territories are one game piece, but remote enclaves cannot project force.
for (const [id, cut] of Object.entries({ FRA: ['SUR', 'BRA'], ESP: ['MAR'], RUS: ['POL', 'LTU'] })) {
  for (const x of cut) {
    lands[x].land = lands[x].land.filter((n) => n !== id)
    lands[id].land = lands[id].land.filter((n) => n !== x)
  }
}
fs.writeFileSync('assets/regions.json', JSON.stringify(lands))
fs.writeFileSync('assets/borders.json', JSON.stringify(map))
fs.writeFileSync('assets/flags.json', JSON.stringify(flags))
console.log(keys.length, 'territories')
