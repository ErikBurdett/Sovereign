import { ShapeUtils, Vector2 } from 'three'
import { feature } from 'topojson-client'
import fs from 'node:fs'
import topo from '../assets/borders.json' with { type: 'json' }
import { regions } from '../src/modern.js'

// Generate illustrative positions once from the same land polygons as the atlas.
// Equal-area triangle sampling followed by farthest-point selection keeps the
// first few lights distributed even on thin coastlines. Never touch game RNG.
const positions = {}
for (const {
  properties: { id },
  geometry: g,
} of feature(topo, topo.objects.land).features) {
  const [lon, lat] = regions[id].anchor
  const scale = Math.max(0.25, Math.cos((lat * Math.PI) / 180))
  let seed = 179
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const triangles = [],
    edges = []
  let total = 0
  for (const rings of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    const [outer, ...holes] = rings.map((r) => r.map(([x, y]) => new Vector2(x, y)))
    for (const ring of [outer, ...holes]) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1],
          b = ring[i]
        const dx = (b.x - a.x) * scale,
          dy = b.y - a.y
        edges.push({ x: a.x, y: a.y, dx, dy, n: dx * dx + dy * dy || 1 })
      }
    }
    const faces = ShapeUtils.triangulateShape(outer, holes)
    const vertices = [...outer, ...holes.flat()]
    for (const face of faces) {
      const [a, b, c] = face.map((i) => vertices[i])
      const area = Math.abs(ShapeUtils.area([a, b, c]))
      if (!area) continue
      total += area
      triangles.push({ a, b, c, total })
    }
  }
  if (!total) throw Error('No land for ' + id)
  const candidates = Array.from({ length: 700 }, () => {
    const at = random() * total
    const { a, b, c } = triangles.find((t) => t.total >= at)
    const r = Math.sqrt(random()),
      u = random()
    const x = (1 - r) * a.x + r * (1 - u) * b.x + r * u * c.x
    const y = (1 - r) * a.y + r * (1 - u) * b.y + r * u * c.y
    return { x, y, dx: (((x - lon + 540) % 360) - 180) * scale, dy: y - lat, dist: Infinity }
  })
  const distance = (p) => Math.hypot(p.dx, p.dy)
  candidates.sort((a, b) => distance(a) - distance(b))
  const radius = Math.min(10, Math.max(0.5, distance(candidates[600])))
  const pool = candidates.filter((c, i) => i < 80 || distance(c) <= radius)
  // Prefer the interior so lights do not straddle nearby frontiers.
  const inset = Math.min(0.39, radius * 0.09)
  for (const c of pool) {
    let gap = inset ** 2
    for (const e of edges) {
      const x = (c.x - e.x) * scale,
        y = c.y - e.y
      const u = Math.min(1, Math.max(0, (x * e.dx + y * e.dy) / e.n))
      gap = Math.min(gap, (x - u * e.dx) ** 2 + (y - u * e.dy) ** 2)
    }
    c.weight = 0.15 + (0.85 * Math.sqrt(gap)) / inset
  }
  const pick = []
  let next = pool[0]
  while (pick.length < 48) {
    pick.push([+next.x.toFixed(4), +next.y.toFixed(4)])
    for (const c of pool) c.dist = Math.min(c.dist, (next.dx - c.dx) ** 2 + (next.dy - c.dy) ** 2)
    next = pool.reduce((a, b) => (a.dist * a.weight > b.dist * b.weight ? a : b))
  }
  positions[id] = pick
}
fs.writeFileSync('assets/positions.json', JSON.stringify(positions) + '\n')
