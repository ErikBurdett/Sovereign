import { regions, modern } from './modern.js'
import symbols from '../assets/symbols.json' with { type: 'json' }
import { flag } from './controls.js'
import { afterAction, roleOf } from './divisions.js'
import { icon } from './icons.js'
import { ally } from './politics.js'
import { endpoints } from './sea-map.js'

export function affiliation(s, owner, known = true) {
  if (!known) return 'unknown'
  if (owner === s.player) return 'friendly'
  if (!owner) return 'independent'
  return owner === ally(s) ? 'allied' : 'rival'
}
const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
export function signalArea(w, h) {
  const rect = document.querySelector('#panel').getBoundingClientRect()
  const bar = document.querySelector('footer').getBoundingClientRect()
  const narrow = w <= 700 || w - rect.right < 440
  const left = w <= 700 ? 10 : rect.right + 15
  const right = w - (w <= 700 ? 10 : w < 880 ? 15 : 98)
  const top = w <= 700 ? 153 : 115
  // After a strike the order panel closes. Its empty rectangle cannot
  // supply the bottom edge of the mobile map.
  const bottom =
    (w <= 700
      ? rect.top || document.querySelector('#overview').getBoundingClientRect().top || bar.top
      : bar.top) - 12
  return { left, right, top, bottom, width: right - left, height: bottom - top, narrow }
}
const wrap = (x) => ((x + 540) % 360) - 180
export function contactCamera(c, area, h, flat) {
  const [[x, y], [u, v]] = frameEndpoints(c)
  const lon = wrap(x + wrap(u - x) / 2),
    lat = (y + v) / 2
  const dx = Math.abs(wrap(x - u)) * (flat ? 1 : Math.max(0.22, Math.cos((lat * Math.PI) / 180)))
  const alt = clamp(
    Math.max(
      dx / Math.max(100, area.width * 0.36),
      Math.abs(y - v) / Math.max(98, area.height * 0.32),
    ) *
      h *
      (flat ? 0.013 : 0.017),
    0.065,
    3.1,
  )
  return { lon, lat, alt: c.kind === 'watch' ? 0.24 : alt, maritime: true }
}
// Snap the two projected contact anchors into the available map area.
// A small numerical Jacobian uses the globe's own perspective, also on 2D.
export function frameContact(c, area, view, projectAt) {
  const [a, b] = frameEndpoints(c)
  const mid = () => {
    const [p, q] = projectAt(a, b)
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  }
  for (let n = 0; n < 5; n++) {
    const [x, y] = mid()
    const dx = (area.left + area.right) / 2 - x,
      dy = (area.top + area.bottom) / 2 - y
    if (Math.hypot(dx, dy) < 1) break
    view.lon += 0.01
    const [u, v] = mid()
    view.lon -= 0.01
    view.lat += 0.01
    const [r, t] = mid()
    view.lat -= 0.01
    const det = (u - x) * (t - y) - (r - x) * (v - y)
    if (Math.abs(det) < 0.0000001) break
    view.lon = wrap(view.lon + clamp((0.01 * (dx * (t - y) - dy * (r - x))) / det, -28, 28))
    view.lat = clamp(view.lat + clamp((0.01 * (dy * (u - x) - dx * (v - y))) / det, -80, 82), -80, 82)
  }
}

function stack(c, start, s, narrow, editable) {
  const id = start ? c.from : c.to
  const owner = start ? c.attacker : c.defender
  const list = start ? c.origin : c.target
  if (!list)
    return `<div class="track-stack unknown" data-site="${id}" style="--tone:${symbols.unknown.color}">
    <div class="track-title">${flag(owner || id)}<strong>${id}</strong> ? DIV</div>
    <img class="uncertain" alt="Unknown force" src="${symbols.unknown.url}">
    <div class="track-state">UNIDENTIFIED</div></div>`
  const picked = new Set(c.sent)
  const lost = new Set(
    c.after ? [] : start ? c.sent.slice(0, c.attackLoss || 0) : c.target.slice(0, c.defenseLoss || 0),
  )
  const symbol = symbols[c.result && owner && owner !== s.player ? 'rival' : affiliation(s, owner)]
  const active = start && editable && !c.result
  const cap = narrow ? 12 : 24
  const m = c.forecast?.modifiers
  const air = start ? m?.air : m?.intercept
  const fleet = start ? m?.support : m?.blockade
  const contested = c.forecast?.route?.contested
  const support =
    !c.after && (air || fleet || contested)
      ? `<div class="signal-support">
    ${air ? icon('Plane', 14) + ' +' + air + '%' : ''}
    ${fleet || contested ? icon('Ship', 14) + (contested ? 'Contested' : ' +' + fleet + '%') : ''}
    </div>`
      : ''
  const size = Math.min(cap, list.length)
  const cols = narrow
    ? Math.min(5, Math.max(4, Math.ceil(size / 3)))
    : Math.min(6, Math.max(4, Math.ceil(size / 2)))
  const status = c.after
    ? 'IN POSITION'
    : c.kind === 'watch'
      ? c.source.toUpperCase()
      : c.result
        ? (start ? c.attackLoss : c.defenseLoss) + ' LOST'
        : start
          ? c.sent.length + ' SELECTED'
          : c.kind === 'move'
            ? 'FRIENDLY'
            : 'CONTACT'
  const cells = list
    .slice(0, cap)
    .map((code) => {
      const reserve = start && !picked.has(code) && !c.after
      const label = lost.has(code)
        ? 'Lost'
        : reserve
          ? 'Reserve'
          : start && !c.after
            ? 'Committed'
            : 'Garrison'
      const key = code.slice(0, 3) === id ? code.slice(4) : code
      const role = roleOf(c.roles, code),
        troop = modern.troops[role]
      const tag = active ? 'button' : 'span'
      return `<${tag} class="track-cell ${reserve ? 'standby' : ''} ${lost.has(code) ? 'casualty' : ''}" style="--role:${troop.tone}" title="${code} · ${label} · ${troop.name}" ${active ? 'data-act="pick:' + code + '" aria-pressed="' + !reserve + '"' : ''}>
    <img alt="" src="${symbol.roles[role]}"><b class="${key.length > 4 ? 'full-id' : ''}">${key}</b></${tag}>`
    })
    .join('')
  return `<div class="track-stack ${narrow ? 'tight' : ''}" style="--tone:${symbol.color};--columns:${cols}" data-site="${id}">
  <div class="track-title">${flag(owner || id)}<strong>${id}</strong> ${list.length} DIV</div>
  <div class="track-cells">${cells}</div>
  <div class="track-state"><i></i>${status} ${list.length > cap ? ' · +' + (list.length - cap) + ' more' : ''}</div>${support}</div>`
}
function placements(anchor, other, el, area) {
  const [x, y] = anchor,
    [u, v] = other,
    w = el.offsetWidth,
    h = el.offsetHeight
  const choices = []
  for (let i = 0; i < 20; i++) {
    const theta = (Math.PI * i) / 8
    const dx = Math.cos(theta),
      dy = Math.sin(theta)
    // Include every corner. Close contacts can otherwise both need the same
    // side of a narrow viewport while the opposite corner remains empty.
    const left =
      i >= 16
        ? i % 2
          ? area.left
          : area.right - w
        : clamp(x - w / 2 + dx * (w / 2 + 68), area.left, area.right - w)
    const top =
      i >= 16
        ? i < 18
          ? area.top
          : area.bottom - h
        : clamp(y - h / 2 + dy * (h / 2 + 64), area.top, area.bottom - h)
    const point = (a, b) => [clamp(a, left, left + w), clamp(b, top, top + h)]
    const [px, py] = point(x, y),
      [ox, oy] = point(u, v)
    const len = Math.hypot(px - x, py - y)
    const dist = Math.hypot(u - ox, v - oy)
    const score =
      Math.abs(len - 65) +
      Math.max(0, 36 - len) * 20 +
      Math.max(0, 38 - dist) * 15 +
      (i >= 16 ? 60 : ((u - x) * dx + (v - y) * dy) * 0.27)
    choices.push({ left, top, cx: left + w / 2, cy: top + h / 2, w, h, px, py, score })
  }
  return choices.sort((a, b) => a.score - b.score)
}
function layout(a, b, first, second, area) {
  const origins = placements(a, b, first, area)
  const targets = second ? placements(b, a, second, area) : [null]
  let score = Infinity,
    pair
  for (const src of origins)
    for (const dest of targets) {
      const overlap =
        dest &&
        Math.abs(src.cx - dest.cx) < (src.w + dest.w) / 2 + 6 &&
        Math.abs(src.cy - dest.cy) < (src.h + dest.h) / 2 + 6
      const cost = src.score + (dest?.score || 0) + (overlap ? 10000 : 0)
      if (cost < score) {
        score = cost
        pair = [src, dest]
      }
    }
  for (const [i, box] of pair.entries())
    if (box) {
      const el = i ? second : first
      el.style.transform = `translate(${Math.round(box.left)}px,${Math.round(box.top)}px)`
    }
  return pair
}
function ring([x, y], box, color) {
  return `<g fill="none" stroke="${color}">
  <path d="M${x},${y} L${box.px},${box.py}" stroke-width="1.3" opacity=".8"/>
  <circle cx="${box.px}" cy="${box.py}" r="2.7" fill="${color}"/>
  <g transform="translate(${x} ${y})">
  <circle r="34" stroke-dasharray="1 5.676" stroke-width="3.2" opacity=".68"/>
  <circle r="26" stroke-width="1.4" opacity=".84" stroke-dasharray="32 8.84"/>
  <circle r="16" fill="#041018" stroke-width="1.3"/>
  <path d="M-37 0h15 M22 0h15 M0 -37v15 M0 22v15" stroke-width="1.4"/>
  <circle class="signal-pulse" r="13" stroke-width=".8"/>
  <circle r="5" fill="${color}"/>
  </g></g>`
}
function route(c, a, b, color, other, boxes, skipTarget = false) {
  const target = skipTarget ? '' : ring(b, boxes[1], other)
  const [x, y] = a,
    [u, v] = b
  const dx = u - x,
    dy = v - y,
    len = Math.max(Math.hypot(dx, dy), 1)
  const offset = Math.min(85, len * 0.26)
  const mx = (x + u) / 2 - (dy / len) * offset,
    my = (y + v) / 2 + (dx / len) * offset
  const curve = `M ${x},${y} Q ${mx},${my} ${u},${v}`
  const dir = Math.atan2(v - my, u - mx)
  const [tx, ty] = [u - 43 * Math.cos(dir), v - 43 * Math.sin(dir)]
  if (c.after) return ring(a, boxes[0], color) + target
  const suffix = c.result === 'repelled' ? ` Q ${mx},${my} ${x},${y}` : ''
  const march = c.animate
    ? c.sent
        .slice(0, 24)
        .map(
          (id, i) =>
            `<g class="marcher" style="offset-path:path('${curve + (i < c.attackLoss ? '' : suffix)}');animation-delay:${Math.floor(i / 3) * Math.min(0.22, 1.6 / Math.ceil(c.sent.length / 3)) + (i % 3 ? 0.055 : 0)}s"><title>${id} · ${modern.troops[roleOf(c.roles, id)].name}</title>
    <g transform="translate(0 ${[0, -16, 16][i % 3]})" fill="${modern.troops[roleOf(c.roles, id)].tone}">
      <circle r="14" opacity=".2"/><circle r="9" opacity=".45"/><circle r="5.5" stroke="#061121" stroke-width="1.4"/><circle r="2.5" fill="white"/>
    </g>
    </g>`,
        )
        .join('')
    : ''
  const labelX = (x + u + 2 * mx) / 4,
    labelY = (y + v + 2 * my) / 4
  const n = c.sent.length
  return `<path d="${curve}" stroke="#010917" stroke-width="8" fill="none" opacity=".82"/>
    <path d="${curve}" stroke="${color}" stroke-width="2.5" fill="none" class="signal-flow" stroke-dasharray="10 5"/>
    ${len > 115 ? `<path transform="translate(${tx} ${ty}) rotate(${(dir * 180) / Math.PI})" d="M8 0L-9 -8L-6 0L-9 8Z" fill="${color}" stroke="#062134"/>` : ''}
    ${ring(a, boxes[0], color)}${target}
    ${len > 174 ? `<g transform="translate(${labelX} ${labelY})"><rect x="-30" y="-11" rx="4" width="60" height="22" fill="#05131c" stroke="${color}"/><text text-anchor="middle" y="4" fill="${color}">${n} DIV</text></g>` : ''}
    ${march}`
}
// Frame all participating territories in the same camera. Unwrap their
// longitudes around the target before measuring the extent.
function frameEndpoints(c) {
  if (c.endpoints) return c.endpoints
  if (!c.columns) return endpoints(c.from, c.to)
  const center = regions[c.to].anchor
  const points = [center, ...c.columns.map((col) => regions[col.from].anchor)]
  const x = points.map((p) => center[0] + wrap(p[0] - center[0])),
    y = points.map((p) => p[1])
  return [
    [wrap(Math.min(...x)), Math.min(...y)],
    [wrap(Math.max(...x)), Math.max(...y)],
  ]
}

function drawColumns(el, c, s, xy, area, boxes, editable) {
  const sites = [c.to, ...c.columns.map((col) => col.from)]
  const points = sites.map((id) => xy(regions[id].anchor))
  const narrow = area.narrow || c.columns.length > 2
  // Leave the ordinary atlas available while panning out of tactical range.
  if (
    area.width < 240 ||
    area.height < 122 ||
    points.some(
      ([x, y, z]) =>
        z < 0 || x < area.left - 8 || x > area.right + 8 || y < area.top - 8 || y > area.bottom + 8,
    )
  ) {
    el.hidden = true
    return false
  }
  el.hidden = false
  const groups = c.columns.map((col, i) => ({ ...c, ...col, forecast: c.forecast?.columns[i] }))
  el.classList.toggle('compact', narrow)
  el.classList.add('joint')
  if (el.firstElementChild?.dataset.joint !== String(narrow) || el._joint !== c) {
    el._joint = c
    el.innerHTML =
      `<svg data-joint="${narrow}" class="signal-paths" width="100%" height="100%" aria-hidden="true"></svg>` +
      stack(c, false, s, narrow, false) +
      groups.map((col, i) => stack(col, true, s, narrow, editable && i === 0)).join('')
  }
  const placed = []
  for (const [i, pt] of points.entries()) {
    const node = el.children[i + 1]
    const candidates = placements(pt, points[i ? 0 : 1], node, area)
    for (const b of candidates) {
      for (const prev of placed)
        if (
          Math.abs(prev.cx - b.cx) * 2 < prev.w + b.w + 10 &&
          Math.abs(prev.cy - b.cy) * 2 < prev.h + b.h + 10
        )
          b.score += 10000
      for (const [x, y] of points)
        if (Math.abs(x - b.cx) * 2 < b.w + 48 && Math.abs(y - b.cy) * 2 < b.h + 48) b.score += 700
    }
    const box = candidates.sort((a, b) => a.score - b.score)[0]
    placed.push(box)
    node.style.transform = `translate(${Math.round(box.left)}px,${Math.round(box.top)}px)`
    boxes.push([box.cx, box.cy, box.w + 8, box.h + 8], [pt[0], pt[1], 66, 66])
  }
  const svg = el.firstElementChild
  const stamp = points.flat().join(',')
  if (svg.dataset.points !== stamp) {
    svg.dataset.points = stamp
    const defender = el.children[1].style.getPropertyValue('--tone')
    svg.innerHTML = groups
      .map((group, i) =>
        route(
          group,
          points[i + 1],
          points[0],
          modern.colors[c.attacker],
          defender,
          [placed[i + 1], placed[0]],
          i !== 0,
        ),
      )
      .join('')
  }
  return true
}

export function trackLayer(redraw) {
  const el = document.querySelector('#tracks')
  let contact, edit, signature, previous, mobile, display, timer
  function phase(key) {
    clearTimeout(timer)
    signature = ''
    el.dataset.phase = key
    display =
      key === 'after'
        ? { ...contact, ...afterAction(contact), after: true }
        : { ...contact, animate: key === 'replay' }
    if (key === 'replay') timer = setTimeout(() => phase('after'), 3600)
    redraw()
  }
  function set(c, editable = false) {
    if (c === contact && edit === editable) return
    contact = c
    edit = editable
    previous = null
    signature = ''
    if (!c) {
      clearTimeout(timer)
      display = null
      el.hidden = true
      el.replaceChildren()
    } else
      phase(
        c.result
          ? matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'after'
            : 'replay'
          : 'live',
      )
  }
  function draw(s, xy, w, h, boxes) {
    if (!contact) return false
    const c = display,
      area = signalArea(w, h)
    if (c.columns) return drawColumns(el, c, s, xy, area, boxes, edit)
    el.classList.remove('joint')
    const points = endpoints(c.from, c.to).map(xy)
    const show =
      area.width >= 252 &&
      area.height >= 127 &&
      points.every(
        ([x, y, z]) =>
          z > 0 && x > area.left - 7 && y > area.top - 10 && x < area.right + 7 && y < area.bottom + 10,
      )
    el.hidden = !show
    if (!show) return false
    const [a, b] = points
    const watch = c.kind === 'watch'
    if (previous !== c || mobile !== area.narrow) {
      previous = c
      mobile = area.narrow
      el.innerHTML = `<svg class="signal-paths" width="100%" height="100%" aria-hidden="true"></svg>${watch ? '' : stack(c, true, s, mobile, edit)}${stack(c, false, s, mobile, false)}`
    }
    const key = [...a, ...b, area.left, area.bottom, w, h].join(',')
    const first = el.children[1],
      second = el.children[2]
    el.classList.toggle('compact', area.narrow && area.height < 245)
    const [box1, box2] = layout(a, b, first, second, area)
    if (watch) {
      boxes.push([box1.cx, box1.cy, box1.w + 8, box1.h + 8], [a[0], a[1], 84, 84])
      if (key !== signature) {
        signature = key
        el.firstElementChild.innerHTML = ring(a, box1, first.style.getPropertyValue('--tone'))
      }
      return true
    }
    for (const r of [box1, box2]) boxes.push([r.cx, r.cy, r.w + 8, r.h + 8])
    for (const [x, y] of points) boxes.push([x, y, 69, 69])
    boxes.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 95, 90])
    if (key !== signature) {
      signature = key
      const color = first.style.getPropertyValue('--tone')
      const other = second.style.getPropertyValue('--tone')
      el.firstElementChild.innerHTML = route(c, a, b, color, other, [box1, box2])
    }
    return true
  }
  return {
    set,
    phase,
    draw,
    get contact() {
      return contact
    },
  }
}
