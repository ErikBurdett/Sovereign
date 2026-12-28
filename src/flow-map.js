import { roleOf } from './divisions.js'
import { Vector3 } from 'three'
import { mesh } from 'topojson-client'
import topo from '../assets/borders.json' with { type: 'json' }
import { regions, modern } from './modern.js'
import { categories, routeLabel } from './flows.js'
import { icon } from './icons.js'

// Reuse the exact border arcs of the political map. Recompute on a transfer
// of control, never during panning. Maritime wars have no shared land front.
const fronts = new Map()
function frontier(s, a, b) {
  const sides = topo.objects.land.geometries.map((g) => s.map[g.properties.id]?.owner)
  const signature = sides.map((p) => (p === a ? 'a' : p === b ? 'b' : '-')).join('')
  const key = a + b
  if (fronts.get(key)?.signature !== signature) {
    const owner = (g) => s.map[g.properties.id]?.owner
    const border = mesh(
      topo,
      topo.objects.land,
      (x, y) => (owner(x) === a && owner(y) === b) || (owner(x) === b && owner(y) === a),
    )
    fronts.set(key, { signature, paths: border.coordinates })
  }
  return fronts.get(key).paths
}
const rad = Math.PI / 180
const vector = ([lon, lat]) => new Vector3().setFromSphericalCoords(1, (90 - lat) * rad, lon * rad)
export function arcPoints(a, b) {
  const start = vector(a),
    end = vector(b)
  const axis = new Vector3().crossVectors(start, end).normalize()
  const angle = start.angleTo(end)
  const steps = Math.max(32, Math.ceil(angle / rad))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const v = start.clone().applyAxisAngle(axis, (angle * i) / steps)
    return [Math.atan2(v.x, v.z) / rad, Math.asin(Math.min(1, Math.max(-1, v.y))) / rad]
  })
}

// Fold repeated orders on the same route into a single mark. All orders
// remain individually focusable in the list, even when their paths coincide.
export function plotFlows(s, items, focus) {
  const routes = new Map(),
    pairs = new Map(),
    borders = []
  for (const [index, item] of items.entries()) {
    const { from, to, type, actor, other } = item
    const key = [from, to, item.strike || type, actor].join('-')
    const prev = routes.get(key)
    if (prev && focus !== item.key) {
      prev.count++
      continue
    }
    const pair = [from, to].sort().join('-')
    const slot = prev?.slot ?? (pairs.get(pair) || 0)
    pairs.set(pair, Math.max(slot + 1, pairs.get(pair) || 0))
    const a = regions[from].anchor,
      b = regions[to].anchor
    if (type === 'war') borders.push(...frontier(s, actor, other))
    const selected = focus === item.key
    routes.set(key, {
      item,
      index,
      count: (prev?.count || 0) + 1,
      slot,
      selected,
      priority: selected
        ? 100
        : type === 'attack'
          ? 8
          : type === 'war'
            ? 7
            : type === 'channels'
              ? 0
              : 3,
      points: from === to ? [a] : arcPoints(a, b),
    })
  }
  return { routes: [...routes.values()].sort((a, b) => b.priority - a.priority), borders, focus }
}

function stroke(ctx, path, col, width, dash = []) {
  ctx.strokeStyle = col
  ctx.lineWidth = width
  ctx.setLineDash(dash)
  ctx.stroke(path)
}
function tip(ctx, [x, y], [u, v], color, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.atan2(y - v, x - u))
  const p = new Path2D()
  p.moveTo(3, 0)
  p.lineTo(-size, size * 0.62)
  p.lineTo(-size * 0.72, 0)
  p.lineTo(-size, -size * 0.62)
  p.closePath()
  stroke(ctx, p, '#04101f', 3)
  ctx.fillStyle = color
  ctx.fill(p)
  ctx.restore()
}
function ring(ctx, [x, y, z], r, color) {
  if (z < 0) return
  const path = new Path2D()
  path.arc(x, y, r, 0, Math.PI * 2)
  stroke(ctx, path, '#08111b', 4)
  stroke(ctx, path, color, 2)
}
function project(points, xy, period, slot, orientation) {
  const pixels = points.map(xy)
  // Use the short continuous direction at the antimeridian.
  const [x, y] = pixels[0],
    [u, v] = pixels.at(-1)
  const dx = period ? u - x - period * Math.round((u - x) / period) : u - x
  const dy = v - y,
    len = Math.hypot(dx, dy) || 1
  const sign = slot % 2 ? -1 : 1
  const bend = sign * (Math.min(86, Math.max(39, len * 0.185)) + 32 * Math.floor(slot / 2))
  for (let i = 1; i < pixels.length - 1; i++) {
    const amount = (Math.sin((Math.PI * i) / (pixels.length - 1)) * bend * orientation) / len
    pixels[i][0] += dy * amount
    pixels[i][1] -= dx * amount
  }
  return pixels
}
function continuous(a, b, period) {
  return a[2] >= 0 && b[2] >= 0 && (!period || Math.abs(a[0] - b[0]) < period / 2)
}
function trace(points, period) {
  const path = new Path2D()
  let drawn = false
  for (let n = 0; n < points.length; n++) {
    const p = points[n]
    if (p[2] < 0) continue
    if (n && continuous(points[n - 1], p, period)) {
      path.lineTo(p[0], p[1])
      drawn = true
    } else path.moveTo(p[0], p[1])
  }
  return drawn ? path : null
}
export function drawFlows(ctx, plot, xy, period, space, show) {
  const marks = document.querySelector('#flow-marks')
  const hits = [],
    visible = []
  ctx.save()
  ctx.lineCap = 'round'
  if (show && plot) {
    for (const border of plot.borders) {
      const path = trace(border.map(xy), period)
      if (!path) continue
      stroke(ctx, path, '#400b16bb', 11)
      stroke(ctx, path, '#ff4839', 6)
      stroke(ctx, path, '#ffebaf', 2, [5, 6])
    }
    for (const route of plot.routes) {
      const { item, points, slot, selected } = route
      const { type, actor, other, both, age } = item
      const pixels = project(
        points,
        xy,
        period,
        slot + (item.type === 'war' && slot > 0 ? 4 : 0),
        item.from > item.to ? -1 : 1,
      )
      const path = trace(pixels, period)
      if (!path && (pixels.length !== 1 || pixels[0][2] < 0)) continue
      const attack = type === 'attack',
        war = type === 'war'
      const color = modern.colors[actor],
        target = modern.colors[other] || color
      const alpha = selected
        ? 1
        : plot.focus
          ? 0.35
          : type === 'channels'
            ? 0.7
            : attack
              ? 1 - Math.min(age, 5) * 0.095
              : 1
      visible.push({ ...route, path, pixels, color, target, alpha, war, attack })
    }
    for (let i = visible.length - 1; i >= 0; i--) {
      const { item, path, pixels, color, target, selected, alpha, war, attack } = visible[i]
      if (!path) continue
      const start = pixels[0],
        end = pixels.at(-1)
      let paint = color
      if (item.both) {
        paint = ctx.createLinearGradient(start[0], start[1], end[0], end[1])
        paint.addColorStop(0.29, color)
        paint.addColorStop(0.71, target)
      }
      const width = (attack ? 4.7 : war ? 4 : item.type === 'channels' ? 2 : 3) + (selected ? 1.5 : 0)
      ctx.globalAlpha = alpha
      stroke(ctx, path, '#030916db', width + 4)
      if (attack || war) stroke(ctx, path, war ? '#ed3f36' : '#ffb058', width + 1.8)
      stroke(ctx, path, paint, width, categories[item.type][2])
      const arrow = (fraction, dir, tint) => {
        const n = Math.round((pixels.length - 1) * fraction)
        if (continuous(pixels[n], pixels[n - dir], period))
          tip(ctx, pixels[n], pixels[n - dir], tint, attack ? 14 : 10)
      }
      if (item.both) {
        if (item.type !== 'channels') {
          arrow(0.24, -1, color)
          arrow(0.76, 1, target)
        }
      } else {
        arrow(0.81, 1, color)
        if (attack) arrow(0.68, 1, color)
      }
      ring(ctx, start, selected ? 7 : 4, color)
      ring(ctx, end, attack ? 11 : 5, attack ? '#ff765b' : target)
      if (attack) ring(ctx, end, 5, color)
      if (item.type !== 'channels') hits.unshift({ path, item, index: visible[i].index })
    }
  }
  ctx.restore()
  // Place buttons after division counters and before surface labels.
  function badges() {
    const html = []
    for (const { item, pixels, index, selected, color, target, attack, war, count } of visible) {
      const local = pixels.length === 1
      if (
        !local &&
        (item.sent?.length || item.strike) &&
        (!item.age || selected) &&
        pixels.every((pt, i) => !i || continuous(pt, pixels[i - 1], period))
      ) {
        const line = 'M' + pixels.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join(' L')
        if (item.strike)
          html.push(
            `<i class="sortie ${item.strike}" aria-hidden="true" style="offset-path:path('${line}');--side:${color}">${icon(item.strike === 'bomb' ? 'Plane' : 'ScanLine', 19)}</i>`,
          )
        const dots = item.sent?.slice(0, 12) || []
        for (const [i, key] of dots.entries()) {
          const color = modern.troops[roleOf(item.roles, key)].tone
          const file = [0, -1, 1][i % 3]
          const delay = (Math.floor(i / 3) * 3) / Math.ceil(dots.length / 3)
          html.push(
            `<i aria-hidden="true" class="moving-point" data-track="${key}" style="offset-path:path('${line}');--role:${color};transform:translate(${file ? -8 : 0}px,${file * 9}px);animation-delay:-${delay.toFixed(2)}s"></i>`,
          )
        }
      }
      if (attack && (!item.age || selected)) {
        const [x, y, z] = pixels.at(-1)
        if (z >= 0 && x > 0 && x < innerWidth && y > 0 && y < innerHeight)
          html.push(`<i aria-hidden="true" class="impact" style="left:${x}px;top:${y}px"></i>`)
      }
      const tag = war ? 'WAR' : attack ? 'T' + item.turn : ''
      const label = tag + (count > 1 ? ' ×' + count : '')
      const width = label ? 36 + 7 * label.length : 29
      const offsets = local
        ? [
            [0, 24],
            [38, 16],
            [-38, 16],
            [0, -46],
            [0, 52],
          ]
        : [[0, 0]]
      let pos
      for (const fraction of [0.5, 0.38, 0.61, 0.27, 0.72, 0.16, 0.85, 0.08, 0.92]) {
        const [x, y, z] = pixels[Math.round((pixels.length - 1) * fraction)]
        if (z < 0) continue
        for (const [dx, dy] of offsets) {
          if (
            x + dx < width / 2 + 4 ||
            x + dx > innerWidth - width / 2 - 4 ||
            y + dy < 95 ||
            y + dy > innerHeight - 90
          )
            continue
          if (space(x + dx, y + dy, width + 5, 33)) {
            pos = [x + dx, y + dy]
            break
          }
        }
        if (pos || local) break
      }
      if (!pos) continue
      const text = item.label + ' · ' + routeLabel(item) + (item.turn ? ' · Turn ' + item.turn : '')
      html.push(
        `<button data-act="flow:${index}" data-flow="${item.type}" class="flow-pin ${plot.focus && !selected ? 'dim' : ''} ${selected ? 'focused' : ''}" style="left:${pos[0]}px;top:${pos[1]}px;--a:${color};--b:${item.both ? target : color}" title="${text}" aria-label="${text}">${icon(item.strike === 'bomb' ? 'Plane' : item.strike ? 'ScanLine' : categories[item.type][1], 16)}${label}</button>`,
      )
    }
    const current = html.join('')
    if (marks.lastMarkup !== current) {
      marks.innerHTML = current
      marks.lastMarkup = current
    }
  }
  function hit(x, y) {
    const scale = ctx.getTransform().a
    ctx.save()
    ctx.setLineDash([])
    ctx.lineWidth = 12
    const match = hits.find(({ path }) => ctx.isPointInStroke(path, x * scale, y * scale))
    ctx.restore()
    return match
  }
  return { badges, hit }
}
