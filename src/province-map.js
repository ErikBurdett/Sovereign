import { districts, provinces, seats, posts, governor } from './provinces.js'
import { modern, regions, name } from './modern.js'
import { visible } from './engine.js'

// Longitude is relative to the selected country so the Pacific stays continuous.
const relative = (lon, base) => ((lon - base + 540) % 360) - 180
export function geometry(id, center = seats[id]) {
  const [lon, lat] = provinces[center].at
  const aspect = Math.max(0.33, Math.cos((lat * Math.PI) / 180))
  const project = ([x, y]) => [relative(x, lon) * aspect, lat - y]
  const local = districts[id]
  const nearby = local.map((i) => Math.hypot(...project(provinces[i].at))).sort((a, b) => a - b)
  const radius = Math.max(0.1, nearby[Math.floor(nearby.length * 0.72)] * 2.45)
  const points = local
    .flatMap((i) => provinces[i].rings.flatMap((r) => r.map(([x, y]) => project([x / 1000, y / 1000]))))
    .filter((pt) => Math.hypot(...pt) < radius)
  if (points.length < 2) points.push([-0.5, -0.5], [0.5, 0.5])
  const xs = points.map((pt) => pt[0]),
    ys = points.map((pt) => pt[1])
  const left = Math.min(...xs),
    top = Math.min(...ys),
    w = Math.max(...xs) - left,
    h = Math.max(...ys) - top
  const scale = Math.min(802 / Math.max(w, 0.01), 548 / Math.max(h, 0.01))
  function xy(point) {
    const [x, y] = project(point)
    return [
      Math.round(10 * (475 + (x - left - w / 2) * scale)) / 10,
      Math.round(10 * (344 + (y - top - h / 2) * scale)) / 10,
    ]
  }
  const shapes = {}
  const pt = {}
  const sizes = {}
  const nearbyIds = []
  for (const n of [id, ...regions[id].near]) {
    for (const i of districts[n]) {
      const d = provinces[i]
      const [x, y] = xy(d.at)
      if (n !== id && (x < -800 || x > 1800 || y < -800 || y > 1500)) continue
      if (n !== id) nearbyIds.push(i)
      let area = 0
      shapes[i] = d.rings
        .map((ring) => {
          const points = ring.map(([x, y]) => xy([x / 1000, y / 1000]))
          let p = points.at(-1)
          for (const q of points) {
            if (Math.abs(q[0] - p[0]) > 180 * scale * aspect) return ''
            area += p[0] * q[1] - p[1] * q[0]
            p = q
          }
          return 'M' + points.join('L') + 'Z'
        })
        .join('')
      pt[i] = [x, y]
      sizes[i] = Math.abs(area) / 2
    }
  }
  const surround = nearbyIds
    .map((i) => {
      const n = provinces[i].country
      return (
        '<path data-neighbor="' + n + '" d="' + shapes[i] + '"><title>' + name(n) + '</title></path>'
      )
    })
    .join('')
  return { xy, pt, shapes, sizes, surround }
}

const point = (x, y, r, color) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#091822" stroke-width="1.8"/>`
export function mapContent(s, geo, id, pick, entries, moving, from, zoom) {
  const { shapes, pt, sizes, surround } = geo,
    local = districts[id],
    own = s.map[id].owner === s.player
  const known = visible(s, id)
  const counts = known ? posts(s, id) : new Map()
  const color = modern.colors[s.map[id].owner || id]
  const shapesHtml = local
    .map((i) => {
      const col = modern.colors[governor(s, i)] || color
      const occupied = s.local.held[i],
        front = entries.includes(i),
        active = pick === i
      return `<path data-area="${i}" d="${shapes[i]}" class="region${front ? ' border-zone' : ''}${active ? ' marked' : ''}" fill="${occupied ? col : front ? '#f6a458' : col}" fill-opacity="${occupied ? 0.74 : front ? 0.55 : known && s.local.sites[i] ? 0.46 : 0.23 + (i % 5) * 0.029}"><title>${provinces[i].name}</title></path>`
    })
    .join('')
  const small = matchMedia('(max-width:760px)').matches
  const labels = [],
    taken = []
  const unit = 1 / zoom
  const ordered = [...local].sort(
    (a, b) =>
      Number(b === pick) - Number(a === pick) ||
      Number(counts.has(b)) - Number(counts.has(a)) ||
      sizes[b] - sizes[a],
  )
  for (const i of ordered) {
    const d = provinces[i],
      [x, y] = pt[i],
      n = counts.get(i)
    const show = i === pick || n || d.seat || sizes[i] * zoom * zoom > (small ? 5100 : 1750)
    const title = d.name.replace(/ (Prefecture|Province|Region|District|County|State|Governorate)$/, '')
    const width = title.length * (small ? 6.3 : 4.6) + 12
    if (small && i !== pick && !n && zoom === 1 && x > 745 && y > 330) continue
    if (
      show &&
      !taken.some(
        ([u, v, w]) =>
          Math.abs(x - u) < (width + w) * unit && Math.abs(y - v) < (n || small ? 58 : 35) * unit,
      )
    ) {
      taken.push([x, y, width])
      labels.push(
        `<g transform="translate(${x} ${y}) scale(${unit})">${n ? `<rect x="-27" y="-13" width="54" height="26" rx="6" stroke="${color}" fill="#031321"/><path d="M-19 4l5-8 5 8" stroke="${color}" stroke-width="3" fill="none"/><text x="6" y="6">${n}</text>` : point(0, 0, i === pick ? 6 : 4, i === pick ? '#fff' : known && s.local.jobs[i] ? '#ffb149' : known && s.local.sites[i] ? '#72f8ce' : '#9dc6d3')}<text y="${n ? 35 : 24}" class="place">${title}</text></g>`,
      )
    } else if (own && (s.local.sites[i] || s.local.jobs[i]))
      labels.push(point(x, y, 4 * unit, s.local.jobs[i] ? '#ffb149' : '#72f8ce'))
  }
  let path = ''
  if ((moving != null && moving !== pick) || from) {
    const [x, y] = pt[pick]
    let [a, b] = from ? geo.xy(regions[from].anchor) : pt[moving]
    const shorten = Math.max(1, (Math.hypot(x - a, y - b) * zoom) / 230)
    a = x + (a - x) / shorten
    b = y + (b - y) / shorten
    const d = `M${a} ${b}Q${(a + x) / 2} ${(y + b) / 2 - 38 / zoom} ${x} ${y}`
    path = `<path d="${d}" fill="none" class="march-line"/><g transform="translate(${a} ${b}) scale(${unit})">${point(0, 0, 8, '#86e7ff')}${from ? `<text y="-18">${name(from)}</text>` : ''}</g>`
  }
  return `<g class="adjacent">${surround}</g>${shapesHtml}<g class="overprint"><path d="${shapes[pick]}" class="selection"/>${path}${labels.join('')}</g>`
}

// Clip to the strategic coastline. Project only the focused country's interior
// and current occupations, not thousands of polygons on each globe frame.
const projected = new WeakMap()
export function paintDistricts(ctx, s, id, path, xy, selected, w) {
  const lit = selected === id || (!selected && id === s.player)
  const group = districts[id]
  if (!lit && !group.some((i) => s.local.held[i])) return
  ctx.save()
  ctx.clip(path, 'evenodd')
  if (!projected.has(path)) projected.set(path, new Map())
  const cache = projected.get(path)
  ctx.lineWidth = 0.75
  ctx.strokeStyle = '#cbf0ff'
  for (const i of group) {
    const d = provinces[i],
      held = s.local.held[i]
    if (!lit && !held) continue
    if (!cache.has(i)) {
      const line = new Path2D()
      for (const ring of d.rings) {
        let first = true,
          x0
        for (const [a, b] of ring) {
          const [x, y, z] = xy([a / 1000, b / 1000])
          if (z < 0) {
            first = true
            continue
          }
          if (first || Math.abs(x - x0) > w * 0.5) line.moveTo(x, y)
          else line.lineTo(x, y)
          x0 = x
          first = false
        }
      }
      cache.set(i, line)
    }
    const line = cache.get(i)
    if (held) {
      ctx.globalAlpha = 0.72
      ctx.fillStyle = modern.colors[held]
      ctx.fill(line, 'evenodd')
    }
    ctx.globalAlpha = held ? 0.85 : 0.32
    ctx.stroke(line)
  }
  ctx.restore()
}
