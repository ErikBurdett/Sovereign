import positions from '../assets/positions.json' with { type: 'json' }
import { modern, name } from './modern.js'
import { visible } from './engine.js'
import { roleOf } from './divisions.js'

// One slot per track. Reserve alternate locations when labels cover the first
// choice. A map point is a roster shortcut, never a second simulation position.
export function divisionLights() {
  const layer = document.querySelector('#map-lights')
  let points = [],
    last = ''
  function draw(s, list, xy, space, nation, alt) {
    points = []
    let html = ''
    for (const id of list) {
      const { owner, roster } = s.map[id]
      if ((nation && owner !== nation) || !visible(s, id)) continue
      const own = owner === s.player
      if (!own && alt > 0.68) continue
      const sites = positions[id]
      const count = Math.min(roster.length, sites.length, alt > 0.68 ? 10 : 32)
      let spare = count
      const slot = (i) => {
        const [x, y, z] = xy(sites[i])
        if (
          z <= 0.018 ||
          y < 100 ||
          y > innerHeight - (innerWidth > 700 ? 114 : 92) ||
          !space(x, y, 14, 14)
        )
          return
        return [x, y]
      }
      for (let i = 0; i < count; i++) {
        let pt = slot(i)
        while (!pt && spare < sites.length) pt = slot(spare++)
        if (!pt) continue
        const [x, y] = pt,
          code = roster[i],
          role = roleOf(s.roles, code),
          t = modern.troops[role]
        points.push({
          x,
          y,
          id,
          code,
          text:
            code +
            ' · ' +
            t.name +
            ' · ' +
            name(owner || id) +
            '\n' +
            (own ? 'Select to plan a mission' : 'Inspect garrison'),
        })
        html += `<i data-unit="${code}" data-role="${role}" data-site="${id}" class="point ${own ? 'ours' : ''}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--role:${t.tone};--nation:${modern.colors[owner || id] || '#e1c488'}"></i>`
      }
    }
    if (last !== html) layer.innerHTML = last = html
  }
  return { draw, hit: (x, y) => points.find((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 64) }
}
