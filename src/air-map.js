import { name } from './modern.js'
import { endpoints } from './sea-map.js'
import { trace } from './logistics.js'

// A supply overlay draws the same predecessor edges that power the route list.
export function drawSupply(ctx, s, xy, routes, selected, focus, w) {
  const path = new Set(trace(routes, selected).map((step) => step.id))
  const badges = []
  ctx.save()
  function line(home, to, via, bright) {
    const flight = via === 'air' || via === 'cover'
    const color = {
      land: '#7bebbc',
      sea: '#67caff',
      ferry: '#87e4df',
      air: '#cfadff',
      cover: '#ffd37d',
    }[via]
    const label = {
      land: 'Land',
      sea: 'Escort',
      ferry: 'Island ferry',
      air: 'Airlift',
      cover: 'Air cover',
    }[via]
    const [a, b] = endpoints(home, to)
    const [x, y, z] = xy(a),
      [u, v, q] = xy(b)
    if (z < 0 || q < 0 || Math.abs(u - x) > w * 1.1) return
    if (home === to) {
      ctx.beginPath()
      ctx.ellipse(x, y - 12, 42, 27, 0, 0, Math.PI * 2)
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.stroke()
      return
    }
    const dx = u - x,
      dy = v - y,
      len = Math.hypot(dx, dy)
    const bend = flight ? Math.min(len * 0.66, 128) : 0
    const cx = (x + u) / 2 + (Math.abs(dx) < Math.abs(dy) ? bend : 0)
    const cy = (y + v) / 2 - (Math.abs(dx) >= Math.abs(dy) ? bend : 0)
    ctx.globalAlpha = bright ? 1 : 0.66
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx, cy, u, v)
    ctx.strokeStyle = '#08151bc9'
    ctx.lineWidth = bright ? 7 : 4
    ctx.stroke()
    ctx.strokeStyle = color
    ctx.lineWidth = bright ? 3 : 2
    ctx.setLineDash(flight ? [7, 4] : [])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1
    if (flight || bright) {
      badges.push({
        home,
        to,
        x: (x + u + 2 * cx) / 4,
        y: (y + v + 2 * cy) / 4,
        color,
        label,
        focus: bright,
        kind: via,
        text: name(home) + ' → ' + name(to) + ' · ' + label,
      })
    }
  }
  for (const [to, edge] of routes) {
    if (edge.from && edge.via !== 'air') line(edge.from, to, edge.via, path.has(to))
  }
  for (const home of routes.keys()) {
    const wing = s.map[home].wing
    if (wing)
      line(
        home,
        wing.to,
        wing.kind === 'airlift' ? 'air' : 'cover',
        home === selected || wing.to === selected || focus?.includes(home),
      )
  }
  ctx.restore()
  return badges.sort((a, b) => Number(b.focus) - Number(a.focus))
}
