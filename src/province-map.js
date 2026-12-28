import { deposit, deposits } from './resources.js'
import { districts, provinces, seats, posts, governor } from './provinces.js'
import { modern, regions, name } from './modern.js'
import { picture } from './intel.js'
const shade = (view, i) =>
  view.blind ? '#576e85' : view.masked.has(i) ? '#b398ff' : view.own ? '#429fc9' : '#40d8b1'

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
export function mapContent(
  s,
  geo,
  id,
  pick,
  entries,
  moving,
  from,
  zoom,
  filter = '',
  intel = false,
  plan = null,
  result = null,
) {
  const { shapes, pt, sizes, surround } = geo,
    local = districts[id],
    own = s.map[id].owner === s.player
  const view = picture(s, id)
  const counts = view.blind ? new Map() : posts(s, id)
  for (const i of counts.keys()) if (!view.known(i)) counts.delete(i)
  const color = modern.colors[s.map[id].owner || id]
  const shapesHtml = local
    .map((i) => {
      const col = modern.colors[governor(s, i)] || color
      const occupied = s.local.held[i],
        front = entries.includes(i),
        active = pick === i
      const resource = deposit(i)
      const mine = filter === 'all' || deposits[i] === filter
      const tint = intel
        ? shade(view, i)
        : filter
          ? resource.color
          : occupied
            ? col
            : front
              ? '#f6a458'
              : col
      const opacity = intel
        ? 0.65
        : filter
          ? mine
            ? 0.7
            : 0.085
          : occupied
            ? 0.74
            : front
              ? 0.55
              : view.known(i) && s.local.sites[i]
                ? 0.46
                : 0.23 + (i % 5) * 0.029
      return `<path data-area="${i}" data-coverage="${view.blind ? 'unknown' : view.masked.has(i) ? 'screened' : 'clear'}" d="${shapes[i]}" class="region${front ? ' border-zone' : ''}${active ? ' marked' : ''}" data-good="${deposits[i]}" fill="${tint}" fill-opacity="${opacity}"><title>${provinces[i].name} · ${resource.name}</title></path>`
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
    const show =
      i === pick ||
      ((filter === '' || filter === 'all' || filter === deposits[i]) &&
        (n || d.seat || sizes[i] * zoom * zoom > (small ? 5100 : 1750)))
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
        `<g transform="translate(${x} ${y}) scale(${unit})">${n ? `<rect x="-27" y="-13" width="54" height="26" rx="6" stroke="${color}" fill="#031321"/><path d="M-19 4l5-8 5 8" stroke="${color}" stroke-width="3" fill="none"/><text x="6" y="6">${n}</text>` : point(0, 0, i === pick ? 6 : 4, i === pick ? '#fff' : view.known(i) && s.local.jobs[i] ? '#ffb149' : view.known(i) && s.local.sites[i] ? '#72f8ce' : '#9dc6d3')}<text y="${n ? 35 : 24}" class="place">${title}</text></g>`,
      )
    } else if (n) labels.push(point(x, y, 6 * unit, color))
    else if (own && (s.local.sites[i] || s.local.jobs[i]))
      labels.push(point(x, y, 4 * unit, s.local.jobs[i] ? '#ffb149' : '#72f8ce'))
  }
  let path = ''
  if (plan) path = `<g id="battle-routes">${routes(geo, plan, zoom, result)}</g>`
  else if ((moving != null && moving !== pick) || (from && own)) {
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

// Refresh the SVG overlay independently when a slider changes. All paths
// use the same projected shapes and zoom as the selectable provinces.
export function routes(geo, plan, zoom, result = null) {
  const { pt, shapes } = geo
  const small = matchMedia('(max-width:760px)').matches
  const scale = (small ? 1.55 : 1) / zoom
  const gains = result === 'repelled' ? [] : plan.gains
  const tint = result ? '#8af5cf' : '#ffe2a7'
  const pattern = `<defs><pattern id="advance-fill" patternUnits="userSpaceOnUse" width="10" height="10" patternTransform="scale(${scale}) rotate(36)"><rect height="10" width="3" fill="${tint}" opacity=".44"/></pattern></defs>`
  const areas = gains
    .map(
      (i) =>
        `<path data-gain="${i}" fill="url(#advance-fill)" d="${shapes[i]}" stroke="${tint}" stroke-width="1.7"/>`,
    )
    .join('')
  // Fan clustered origins apart, keeping the first bearing whenever there is space.
  const tags = []
  const track = plan.entries
    .map(({ from, province, units }, i) => {
      const [x, y] = pt[province],
        [sx, sy] = geo.xy(regions[from].anchor)
      const angle = Math.atan2(sy - y, sx - x)
      const length = (small ? 139 : 203) * scale
      let a, b
      for (let step = 0; step < 24; step++) {
        const bearing = angle + ((step % 2 ? 1 : -1) * Math.ceil(step / 2) * Math.PI) / 12
        a = Math.max(60 * scale, Math.min(960 - 60 * scale, x + Math.cos(bearing) * length))
        b = Math.max(62 * scale, Math.min(688 - 58 * scale, y + Math.sin(bearing) * length))
        if (!tags.some(([u, v]) => Math.abs(a - u) < 102 * scale && Math.abs(b - v) < 40 * scale)) break
      }
      tags.push([a, b])
      const line = `M${a} ${b} Q${(a + x) / 2 + Math.sin(angle) * 28 * scale} ${(b + y) / 2 - Math.cos(angle) * 28 * scale} ${x} ${y}`
      const hue = result === 'repelled' ? '#ff9989' : i ? '#8cdbff' : '#9affde'
      return `<g data-route="${from}" style="--hue:${hue}">
  <path d="${line}" class="route-bed"/><path d="${line}" class="march-line" fill="none"/>
  <circle cx="${x}" cy="${y}" r="${12 * scale}" fill="none" stroke="${hue}" stroke-width="2"/>
  <g transform="translate(${a} ${b}) scale(${scale})"><rect x="-48" y="-17" width="96" height="34" rx="17" fill="#071729" stroke="${hue}" stroke-width="1.6"/>
  <text y="6">${from} · ${units}</text></g></g>`
    })
    .join('')
  return pattern + areas + track
}

// Cache against the projected national path. Camera changes replace that path.
const projected = new WeakMap()
export function districtPath(i, path, xy, w) {
  if (!projected.has(path)) projected.set(path, new Map())
  const cache = projected.get(path)
  if (!cache.has(i)) {
    const line = new Path2D()
    for (const ring of provinces[i].rings) {
      let first = true,
        x0
      const vertices = xy.ring(ring)
      for (let j = 0; j < vertices.length; j += 5) {
        const [x, y, z] = xy.project(vertices, j)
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
  return cache.get(i)
}
export function paintDistricts(ctx, s, id, path, xy, selected, w, h, alt, mode) {
  const lit = selected === id || s.map[id].owner === s.player
  const view = mode === 'Intel' ? picture(s, id) : null
  const resourceMode = mode === 'Economy'
  ctx.save()
  ctx.clip(path, 'evenodd')
  ctx.lineWidth = lit ? 1.08 : 0.7
  ctx.strokeStyle = lit ? '#cdf0ff' : '#cee5f3'
  for (const i of districts[id]) {
    const held = s.local.held[i]
    if (!held && !lit) {
      const [x, y, z] = xy(provinces[i].at)
      if (z < 0 || x < -240 || x > w + 240 || y < -240 || y > h + 240) continue
    }
    const line = districtPath(i, path, xy, w)
    if (held || resourceMode || view) {
      ctx.globalAlpha = held ? 0.76 : 0.49
      ctx.fillStyle = held ? modern.colors[held] : view ? shade(view, i) : deposit(i).color
      ctx.fill(line, 'evenodd')
    }
    ctx.globalAlpha = held ? 0.95 : lit ? 0.62 : alt < 0.4 ? 0.45 : 0.32
    ctx.stroke(line)
  }
  ctx.restore()
}
