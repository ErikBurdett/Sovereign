import { mesh } from 'topojson-client'
import topo from '../assets/borders.json' with { type: 'json' }
import { regions } from './modern.js'
import { embargo } from './politics.js'

// Keep a geographic reference to the shared border, independent of zoom and ownership.
const seams = new Map()
function border(a, b) {
  const pair = [a, b].sort().join('/')
  if (!seams.has(pair)) {
    const paths = mesh(
      topo,
      topo.objects.land,
      (x, y) =>
        (x.properties.id === a && y.properties.id === b) ||
        (x.properties.id === b && y.properties.id === a),
    ).coordinates
    const lines = paths.map((pts) => {
      const lengths = [0]
      for (let i = 1; i < pts.length; i++)
        lengths.push(
          lengths.at(-1) +
            Math.hypot(
              (pts[i][0] - pts[i - 1][0]) * Math.cos((pts[i][1] * Math.PI) / 180),
              pts[i][1] - pts[i - 1][1],
            ),
        )
      const at = (t) => pts[lengths.findIndex((n) => n >= lengths.at(-1) * t)]
      return {
        size: lengths.at(-1),
        samples: [0.5, 0.3, 0.7, 0.15, 0.85].map((t) => [at(t - 0.12), at(t), at(t + 0.12)]),
      }
    })
    seams.set(pair, lines.sort((x, y) => y.size - x.size)[0]?.samples || [])
  }
  return seams.get(pair)
}

export function fronts(s, id) {
  const p = s.map[id].owner
  if (!p) return []
  return regions[id].near
    .filter((other) => {
      const q = s.map[other].owner
      return q && q !== p && embargo(s, p, q) > 0
    })
    .sort((a, b) => embargo(s, p, s.map[b].owner) - embargo(s, p, s.map[a].owner))
}

// Use screen-space spacing for legibility. Test each side against the rendered
// territory, including enclaves and wrapped flat maps. A sea front faces the route.
export function ranks(id, enemy, xy, inside, sites) {
  const anchors = []
  if (enemy && regions[id].land.includes(enemy)) {
    for (const [start, mid, end] of border(id, enemy)) {
      const [x, y, z] = xy(mid)
      if (z < 0.01) continue
      const [ax, ay] = xy(start),
        [bx, by] = xy(end)
      const len = Math.hypot(bx - ax, by - ay)
      if (len < 1 || len > innerWidth * 0.7) continue
      const u = (by - ay) / len,
        v = (ax - bx) / len
      for (const sign of [1, -1]) {
        if (inside(x + u * sign * 14, y + v * sign * 14)) {
          anchors.push([x, y, u * sign, v * sign])
          break
        }
      }
    }
  }
  if (!anchors.length) {
    if (!enemy) {
      const [x, y] = xy(regions[id].anchor)
      // Leave the capital label clear and keep the first rank in front of the reserves.
      anchors.push([x, y, 0, 1], [x, y, 0, -1], [x, y, 1, 0], [x, y, -1, 0])
    } else {
      const [tx, ty] = xy(regions[enemy].anchor)
      const nearest = sites
        .filter((p) => p[2] > 0.018)
        .sort((a, b) => Math.hypot(a[0] - tx, a[1] - ty) - Math.hypot(b[0] - tx, b[1] - ty))[0]
      if (nearest) {
        const [x, y] = nearest
        const len = Math.hypot(x - tx, y - ty) || 1
        anchors.push([x, y, (x - tx) / len, (y - ty) / len])
      }
    }
  }
  return anchors
}

export function* slots(anchors, enemy) {
  for (const [x, y, u, v] of anchors) {
    for (let row = 0; row < 5; row++) {
      for (const file of [0, -1, 1, -2, 2, -3, 3]) {
        const along = (file + (row % 2) * 0.5) * 18
        const back = (enemy ? 15 : 26) + row * 17 + (enemy ? 0 : Math.abs(file) * 6)
        yield [x + u * back - v * along, y + v * back + u * along, Math.atan2(-v, -u)]
      }
    }
  }
}
