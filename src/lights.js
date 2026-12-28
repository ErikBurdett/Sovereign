import { assignments, provinces } from './provinces.js'
import { districtPath } from './province-map.js'
import positions from '../assets/positions.json' with { type: 'json' }
import { modern, name, regions } from './modern.js'
import { picture } from './intel.js'
import { roleOf } from './divisions.js'
import { fronts, ranks, slots } from './formations.js'

// Preserve track identity across changes of front. Camera motion alone must
// never make armies lag behind the map or alter the simulation.
export function divisionLights() {
  const layer = document.querySelector('#map-lights')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let points = new Map()
  function draw(s, list, xy, space, nation, alt, paths, ctx) {
    const previous = points
    points = new Map()
    const shapes = new Map(paths.map(({ id, path }) => [id, path]))
    const scale = ctx.getTransform().a
    for (const id of list) {
      const { owner, roster } = s.map[id]
      const path = shapes.get(id)
      if (!path || (nation && owner !== nation)) continue
      const view = picture(s, id)
      if (view.blind) continue
      const own = owner === s.player
      if (!own && alt > 0.68) continue
      const enemies = fronts(s, id)
      const sites = s.local ? [] : positions[id].map(xy)
      const count = Math.min(roster.length, s.local ? 32 : sites.length, alt > 0.68 ? 10 : 32)
      const stations = s.local ? assignments(s, id, count) : []
      const offsets = new Map()
      const inside = (x, y) => ctx.isPointInPath(path, x * scale, y * scale, 'evenodd')
      const usable = (x, y) =>
        x > 9 &&
        x < innerWidth - 9 &&
        y >= 100 &&
        y <= innerHeight - (innerWidth > 700 ? 114 : 92) &&
        inside(x, y) &&
        space(x, y, 15, 15)
      const groups = (s.local ? [] : enemies.length ? enemies : [null]).map((enemy) => ({
        enemy,
        seats: slots(ranks(id, enemy, xy, inside, sites), enemy),
      }))
      let spare = 0
      for (let i = 0; i < count; i++) {
        let pt, front
        const post = stations[i]
        if (post != null && !view.known(post)) continue
        if (post != null) {
          const d = provinces[post]
          const [a, b, z] = xy(d.at)
          if (z <= 0 || a < -50 || a > innerWidth + 50 || b < -50 || b > innerHeight + 50) continue
          const boundary = districtPath(post, path, xy, innerWidth)
          front = enemies.find((n) => d.near.some((j) => provinces[j].country === n)) || enemies[0]
          const target = front && xy(regions[front].anchor)
          const angle = target ? Math.atan2(target[1] - b, target[0] - a) : 0
          // Never spill a light across a provincial border to fill the display.
          // The atlas lists the full force even on a crowded or distant map.
          let k = offsets.get(post) || 0
          for (; k < 42 && !pt; k++) {
            const radius = k ? 9 * Math.sqrt(k) : 0
            const x = a + radius * Math.cos(2.4 * k + angle),
              y = b + radius * Math.sin(2.4 * k + angle)
            if (ctx.isPointInPath(boundary, x * scale, y * scale, 'evenodd') && usable(x, y))
              pt = [x, y, angle]
          }
          offsets.set(post, k)
          if (!pt) continue
        }
        for (let offset = 0; offset < groups.length && !pt; offset++) {
          const group = groups[(i + offset) % groups.length]
          let next
          while (!(next = group.seats.next()).done) {
            const [x, y] = next.value
            if (usable(x, y)) {
              pt = next.value
              front = group.enemy
              break
            }
          }
        }
        // Tiny territories, labels and coastlines can break a rank. Preserve
        // selectable divisions at the remaining free positions within the polygon.
        while (!pt && spare < sites.length) {
          const [x, y, z] = sites[spare++]
          if (z > 0.018 && usable(x, y)) pt = [x, y, 0]
        }
        if (!pt) break
        const [x, y, angle] = pt,
          code = roster[i],
          role = roleOf(s.roles, code),
          troop = modern.troops[role]
        const old = previous.get(code)
        const node = old?.node || document.createElement('i')
        if (!old) {
          node.dataset.unit = code
          node.dataset.role = role
          layer.append(node)
        }
        const line = front || ''
        if (
          !old ||
          old.x !== x ||
          old.y !== y ||
          old.id !== id ||
          old.post !== post ||
          old.front !== line ||
          old.owner !== owner
        ) {
          node.className = 'point' + (own ? ' ours' : '') + (line ? ' deployed' : '')
          node.dataset.site = id
          if (post != null) node.dataset.province = post
          else delete node.dataset.province
          node.dataset.front = line
          node.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--role:${troop.tone};--nation:${modern.colors[owner || id]};--facing:${angle}rad`
          if (
            old &&
            !reduced.matches &&
            (old.id !== id || old.front !== line || old.post !== post) &&
            Math.hypot(old.x - x, old.y - y) < innerWidth * 0.7
          ) {
            node.animate([{ translate: `${old.x - x}px ${old.y - y}px` }, { translate: '0 0' }], {
              duration: 740,
              delay: (i % 5) * 54,
              easing: 'ease-in-out',
              fill: 'backwards',
            })
          } else if (old && (old.x !== x || old.y !== y)) {
            for (const animation of node.getAnimations()) animation.cancel()
          }
        }
        points.set(code, {
          node,
          x,
          y,
          id,
          code,
          post,
          owner,
          front: line,
          text:
            code +
            ' · ' +
            troop.name +
            ' · ' +
            name(owner || id) +
            (post != null ? ' · ' + provinces[post].name : '') +
            (line ? ' · Front facing ' + name(line) : '') +
            '\n' +
            (own ? 'Select to plan a mission' : 'Inspect garrison'),
        })
      }
    }
    for (const [code, p] of previous) if (!points.has(code)) p.node.remove()
  }
  function hit(x, y) {
    for (const p of points.values()) {
      let px = p.x,
        py = p.y
      if (p.node.getAnimations().length) {
        const box = p.node.getBoundingClientRect()
        px = box.left + box.width / 2
        py = box.top + box.height / 2
      }
      if ((px - x) ** 2 + (py - y) ** 2 < 64) return p
    }
  }
  return { draw, hit }
}
