import { provinces } from './provinces.js'
const outlines = new Map()
function outline(i) {
  if (!outlines.has(i)) {
    const path = new Path2D()
    for (const ring of provinces[i].rings) {
      for (const [n, [x, y]] of ring.entries()) {
        if (n) path.lineTo(x / 1000, -y / 1000)
        else path.moveTo(x / 1000, -y / 1000)
      }
      path.closePath()
    }
    outlines.set(i, path)
  }
  return outlines.get(i)
}
import { feature } from 'topojson-client'
import topo from '../assets/borders.json' with { type: 'json' }
import { modern, regions, name } from './modern.js'
import night from '../assets/night.jpg'

// The whole political atlas stays in view while turns change. Reuse fixed
// geographic paths so history never needs its own simulation or WebGL context.
let land
export function worldShapes() {
  return feature(topo, topo.objects.land).features.map((f) => {
    const g = f.geometry
    const path = new Path2D()
    for (const polygon of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
      for (const ring of polygon) {
        ring.forEach(([lon, lat], i) => (i ? path.lineTo(lon, -lat) : path.moveTo(lon, -lat)))
        path.closePath()
      }
    }
    return [f.properties.id, path]
  })
}

export function reviewMap(canvas) {
  const ctx = canvas.getContext('2d'),
    lights = new Image()
  let x0,
    y0,
    scale,
    frame,
    focus,
    regional,
    selected,
    hits = []
  lights.onload = draw
  lights.src = night
  const hue = (p) => modern.colors[p] || '#91aabd'
  const point = (id) => {
    const [lon, lat] = regions[id].anchor
    const x = x0 + scale * lon
    return [
      x + 360 * scale * Math.round((canvas.clientWidth / 2 - x) / (scale * 360)),
      y0 - scale * lat,
    ]
  }
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!frame || !w || !h) return
    land ??= worldShapes()
    const { owners, changes, fights } = frame
    const dpr = Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    const site = selected?.to || focus
    const [lon, lat] = regional ? regions[site].anchor : [0, 12]
    scale = Math.min((w - 8) / 360, (h - 12) / 151) * (regional ? 5 : 1)
    x0 = w / 2 - scale * lon
    y0 = h / 2 + scale * lat
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    hits = []
    const changed = new Set(changes.map((c) => c.id))
    ctx.save()
    ctx.translate(x0, y0)
    ctx.scale(scale, scale)
    const grid = regional ? 5 : 15
    ctx.beginPath()
    for (let x = -540; x <= 540; x += grid) {
      ctx.moveTo(x, -90)
      ctx.lineTo(x, 90)
    }
    for (let y = -90; y <= 90; y += grid) {
      ctx.moveTo(-540, y)
      ctx.lineTo(540, y)
    }
    ctx.strokeStyle = '#6baad21c'
    ctx.lineWidth = 0.8 / scale
    ctx.stroke()
    for (const off of regional ? [-360, 0, 360] : [0]) {
      ctx.save()
      ctx.translate(off, 0)
      for (const [id, path] of land) {
        const owner = owners[id],
          color = hue(owner || id)
        ctx.fillStyle = owner ? color + (owner === focus ? 'ce' : '77') : color + '44'
        ctx.fill(path, 'evenodd')
        ctx.strokeStyle = owner ? color : color + 'a8'
        ctx.lineWidth = (owner ? 0.85 : 0.55) / scale
        ctx.stroke(path)
      }
      for (const [i, owner] of Object.entries(frame.held || {})) {
        ctx.fillStyle = hue(owner)
        ctx.fill(outline(i), 'evenodd')
      }
      if (lights.naturalWidth) {
        ctx.save()
        ctx.globalAlpha = 0.45
        ctx.globalCompositeOperation = 'screen'
        ctx.drawImage(lights, -180, -90, 360, 180)
        ctx.restore()
      }
      for (const [id, path] of land)
        if (changed.has(id) || owners[id] === focus) {
          ctx.strokeStyle = changed.has(id) ? '#fff9c8' : '#e4fbff'
          ctx.lineWidth = (changed.has(id) ? 1.65 : 1.15) / scale
          ctx.stroke(path)
        }
      ctx.restore()
    }
    ctx.restore()
    const dot = (x, y, color, r) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 2 * Math.PI)
      ctx.fillStyle = color
      ctx.fill()
      ctx.lineWidth = 1.3
      ctx.strokeStyle = '#061626'
      ctx.stroke()
    }
    for (const { p, land } of frame.board) {
      if (!land) continue
      const id = owners[p] === p ? p : Object.keys(owners).find((id) => owners[id] === p)
      if (!id) continue
      const [x, y] = point(id)
      dot(x, y, hue(p), focus === p ? 4.5 : 2.5)
      hits.push({ x, y, id, p })
    }
    for (const event of selected ? [selected] : fights) {
      const [x, y] = point(event.to)
      for (const { from } of event.columns) {
        let [a, b] = point(from)
        a += Math.round((x - a) / (360 * scale)) * 360 * scale
        const len = Math.hypot(a - x, b - y),
          bend = Math.min(49, len * 0.27)
        const mid = (a + x) / 2,
          top = (b + y) / 2 - bend
        ctx.beginPath()
        ctx.moveTo(a, b)
        ctx.quadraticCurveTo(mid, top, x, y)
        ctx.strokeStyle = '#030818cc'
        ctx.lineWidth = 4
        ctx.stroke()
        ctx.strokeStyle = hue(event.actor)
        ctx.lineWidth = 2
        ctx.stroke()
        if (len > 24) {
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(Math.atan2(y - top, x - mid))
          ctx.beginPath()
          ctx.moveTo(-5, 0)
          ctx.lineTo(-14, 4)
          ctx.lineTo(-14, -4)
          ctx.fillStyle = hue(event.actor)
          ctx.fill()
          ctx.restore()
        }
      }
      const tint = event.won ? '#ff925a' : '#ffd36b'
      ctx.shadowBlur = 12
      ctx.shadowColor = tint
      dot(x, y, tint, 5)
      ctx.shadowBlur = 0
      hits.unshift({ x, y, id: event.to, p: event.actor, event })
    }
    for (const c of changes)
      if (c.method === 'join') {
        const [x, y] = point(c.id)
        dot(x, y, '#8af0cc', 4)
      }
    // Retain the selected power's label alongside high ranking powers.
    const boxes = []
    ctx.font = '11px Mono'
    for (const hit of hits.slice().sort((a, b) => Number(b.p === focus) - Number(a.p === focus))) {
      const { x, y, p, event } = hit
      if (event && event !== selected) continue
      if (!regional && w < 590 && p !== focus) continue
      const label = event ? name(event.to) : p
      const width = ctx.measureText(label).width + 10
      if (x < 0 || x > w || y < 0 || y > h) continue
      const left = Math.max(1, Math.min(w - width - 1, x - width / 2))
      for (const top of [y - 26, y + 8]) {
        if (
          top < 2 ||
          top > h - 19 ||
          boxes.some(([u, v, z]) => Math.abs(v - top) < 22 && left < u + z + 5 && left + width + 5 > u)
        )
          continue
        boxes.push([left, top, width])
        ctx.fillStyle = '#05121ee0'
        ctx.fillRect(left, top, width, 17)
        ctx.fillStyle = event ? '#ffddab' : hue(p)
        ctx.fillText(label, left + 5, top + 12)
        break
      }
    }
  }
  function hit(e) {
    const r = canvas.getBoundingClientRect(),
      x = e.clientX - r.x,
      y = e.clientY - r.y
    const near = hits.find((p) => Math.hypot(p.x - x, p.y - y) < 8)
    if (near) return near
    const lon = (((x - x0) / scale + 540) % 360) - 180
    ctx.save()
    ctx.resetTransform()
    const id = land?.find(([, path]) => ctx.isPointInPath(path, lon, (y - y0) / scale, 'evenodd'))?.[0]
    ctx.restore()
    return id ? { id, p: frame.owners[id] } : null
  }
  return {
    render(f, p, zoom, battle) {
      frame = f
      focus = p
      regional = zoom
      selected = battle
      draw()
    },
    hit,
    draw,
  }
}
