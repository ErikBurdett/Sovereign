import { regions, name } from './modern.js'
import { lanes, mission } from './navy.js'

// Terminals on very long routes point to the coast instead of an inland capital.
// These are indicative game positions, not ports with additional gameplay rules.
const coasts = {
  'RUS-USA': [
    [-171, 65],
    [-166, 65],
  ],
  'JPN-RUS': [
    [141, 43],
    [132, 43],
  ],
  'JPN-USA': [
    [140, 36],
    [-122, 38],
  ],
  'FJI-USA': [
    [178, -18],
    [-157, 21],
  ],
  'CAN-ISL': [
    [-55, 52],
    [-22, 64],
  ],
  'AUS-IDN': [
    [131, -12],
    [115, -8],
  ],
  'AUS-PNG': [
    [146, -17],
    [147, -9],
  ],
  'BRA-CPV': [
    [-35, -6],
    [-23, 15],
  ],
  'IND-MDV': [
    [77, 9],
    [73, 4],
  ],
}
const wrap = (x) => ((x + 540) % 360) - 180
export function endpoints(a, b) {
  const forward = coasts[a + '-' + b],
    backward = coasts[b + '-' + a]
  return forward || (backward ? [backward[1], backward[0]] : [regions[a].anchor, regions[b].anchor])
}
export function laneCamera(a, b, w, h, flat) {
  const [[x, y], [u, v]] = endpoints(a, b)
  const dx = wrap(u - x),
    lat = (v + y) / 2
  const west = wrap(x + dx / 2)
  const scale = Math.max(0.26, Math.cos((lat * Math.PI) / 180))
  const width = w > 700 ? w - Math.min(455, w * 0.45) : w
  const span = Math.max(
    0.205,
    (Math.abs(dx) * (flat ? 1 : scale) * 0.038 * h) / width,
    Math.abs(v - y) * 0.041,
  )
  const alt = Math.min(3.1, span)
  const shift = w > 700 ? Math.min(16, (alt * 0.008 * w) / (flat ? 1 : scale)) : 0
  return { lon: wrap(west - shift), lat, alt, maritime: true }
}

const colors = {
  escort: '#70efc6',
  blockade: '#ffc267',
  danger: '#ff8879',
  contested: '#c8afff',
  open: '#86dbff',
}
const labels = {
  escort: 'Escort',
  blockade: 'Blockade',
  danger: 'Under blockade',
  contested: 'Contested',
  open: 'Open route',
}
export function drawLanes(ctx, s, xy, mode, focus, showAll, w, h) {
  const badges = []
  ctx.save()
  for (const [a, b] of lanes) {
    const local = s.map[a].owner === s.player ? a : s.map[b].owner === s.player ? b : null
    const out = mission(s, a, b),
      other = mission(s, b, a)
    const aFirst = out && (!other || s.map[a].owner === s.player)
    const state = aFirst ? out : other
    const incoming = state === 'blockade' && s.map[aFirst ? b : a].owner === s.player
    const type = incoming ? 'danger' : state || 'open'
    const key = focus?.includes(a) && focus.includes(b)
    if (!key && mode !== 'Sea lanes' && !(local && (state || showAll))) continue
    const [start, end] = endpoints(a, b)
    const [x, y, z] = xy(start),
      [u, v, k] = xy(end)
    const distance = Math.hypot(x - u, y - v)
    if (z < 0 || k < 0 || distance > w * 1.15 || distance < 15) continue
    const middle = (x + u) / 2,
      cy = (y + v) / 2
    const bend = Math.min(94, distance * 0.34)
    // Bow away from the counter at the northern end of a vertical crossing.
    const horizontal = Math.abs(v - y) < Math.abs(u - x)
    const cx = middle + (horizontal ? 0 : -bend)
    const top = cy - (horizontal ? bend : 0)
    const color = colors[type]
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx, top, u, v)
    ctx.lineWidth = key ? 7 : 5
    ctx.strokeStyle = '#04121c9e'
    ctx.stroke()
    ctx.strokeStyle = color
    ctx.lineWidth = key ? 3 : state ? 2 : 1.4
    ctx.setLineDash(state ? [] : [5, 5])
    ctx.stroke()
    ctx.setLineDash([])
    for (const [px, py] of [
      [x, y],
      [u, v],
    ]) {
      ctx.beginPath()
      ctx.arc(px, py, key ? 4 : 2.5, 0, 2 * Math.PI)
      ctx.fillStyle = color
      ctx.fill()
    }
    if (local && (state || key)) {
      const home = focus?.[0] === b && key && s.map[b].owner === s.player ? b : local
      const to = home === a ? b : a
      badges.push({
        x: (middle + cx) / 2,
        y: (cy + top) / 2,
        home,
        to,
        color,
        focus: key,
        label: labels[type],
        text: name(home) + ' ↔ ' + name(to) + ' · ' + labels[type],
      })
    }
  }
  ctx.restore()
  return badges.sort((a, b) => Number(b.focus) - Number(a.focus))
}
export function drawBadge(ctx, b, glyph, space) {
  const { x, y, color } = b
  const wide = b.focus ? Math.ceil(ctx.measureText(b.label).width) + 43 : 32
  const width = space(x, y, wide + 3, 35) ? wide : wide > 32 && space(x, y, 35, 35) ? 32 : 0
  if (!width) return false
  b.width = width
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.shadowColor = '#000'
  ctx.shadowBlur = 9
  ctx.beginPath()
  ctx.roundRect(-width / 2, -15, width, 30, 15)
  ctx.fillStyle = '#08131f'
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = color
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.drawImage(glyph, -width / 2 + 7, -9, 18, 18)
  if (width > 32) {
    ctx.fillStyle = color
    ctx.textAlign = 'left'
    ctx.fillText(b.label, -width / 2 + 30, 4)
  }
  ctx.restore()
  return true
}
