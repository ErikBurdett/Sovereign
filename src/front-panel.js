import { flag, btn } from './controls.js'
import { icon } from './icons.js'
import { name } from './modern.js'
import { provinces, districts, threshold, reliefTargets } from './provinces.js'
import { quote, integrationLoad } from './engine.js'
import { fatigue } from './readiness.js'
import { homeWaters } from './navy.js'
const glyph = (k) => icon(k, 16)
const cost = (q) =>
  Object.entries(q.cost)
    .filter(([, n]) => n)
    .map(([k, n]) => `<span role="img" aria-label="${n} ${k}" title="${n} ${k}">${glyph(k)}${n}</span>`)
    .join('')
const losses = (s, id, p) => districts[id].filter((i) => s.local.held[i] === p).length

// A row represents one rival in one country. Find a pair of occupied
// districts whenever possible so the fastest response is one click away.
export function homeFront(s) {
  if (!s.local || s.outcome) return ''
  const threats = new Map()
  for (const [index, p] of Object.entries(s.local.held)) {
    const i = Number(index),
      id = provinces[i].country
    if (s.map[id].owner !== s.player) continue
    const key = id + p
    let row = threats.get(key)
    if (!row) {
      row = { id, p, i, total: 0, pair: false }
      threats.set(key, row)
    }
    row.total++
    if (!row.pair && reliefTargets(s, i).length) {
      row.i = i
      row.pair = true
    }
  }
  if (!threats.size) return ''
  const remaining = (r) => threshold(r.id) - r.total
  const rows = [...threats.values()].sort((a, b) => remaining(a) - remaining(b) || b.total - a.total)
  const entry = ({ id, p, i, total, pair }) =>
    btn(
      'defend:' + id + ':' + i,
      flag(id) +
        `<span>${name(id)}<small>${name(p)} holds ${total} of ${threshold(id)} needed</small><em>${pair ? 'Plan counteroffensive' : 'Review defense'}</em></span>` +
        glyph('ChevronRight'),
      'front-go',
    )
  return `<section class="front-list home-front"><h3>${glyph('Shield')} Home defense <small>${rows.length} contested</small></h3>
 ${rows.slice(0, 2).map(entry).join('')}${rows.length > 2 ? `<details><summary>${rows.length - 2} more</summary>${rows.slice(2).map(entry).join('')}</details>` : ''}</section>`
}
export function defendSite(s, action) {
  const { id, province: i } = action,
    p = s.local.held[i],
    paired = reliefTargets(s, i)
  const button = (a, cmd, title) => {
    const q = quote(s, a)
    return `<button class="commit" data-local="${cmd}" ${q.ok ? '' : 'disabled'}>${title}<span>${q.ok ? cost(q) : q.reason}</span></button>`
  }
  const total = losses(s, id, p),
    need = threshold(id)
  return `<section class="defense-plan">
 <div>${flag(p)}<b>${name(p)} holds ${total} of ${need} needed</b></div>
 <progress max="${need}" value="${total}"></progress>
 <p>${s.map[id].units} divisions available in ${name(id)}. Liberating ${provinces[i].name} costs one division.</p>
 ${button(action, 'confirm', 'Liberate')}
 ${
   paired.length
     ? `<h3>Counteroffensive</h3>
 <p>Reclaim both provinces in one order. Costs two divisions and one munition.</p>
 <label>Adjacent province<select id="relief-neighbor">${paired.map((j) => `<option value="${j}">${provinces[j].name}</option>`).join('')}</select></label>
 ${button({ ...action, second: paired[0] }, 'counter', 'Reclaim both')}`
     : ''
 }</section>`
}
export function peacePlan(s, id) {
  if (s.map[id].owner || districts[id].some((i) => s.local.held[i])) return ''
  const q = quote(s, { kind: 'join', id }),
    load = integrationLoad(s)
  if (!q.cost.influence) return ''
  const influence = s.factions[s.player].influence
  return `<details class="peace-plan"><summary>${glyph('Handshake')}Peaceful integration <b>${q.cost.influence} influence</b></summary>
 <p>Gain all ${districts[id].length} provinces and the garrison with one order. Occupation closes the offer.</p>
 <p>${influence} influence available. ${load ? 'Includes ' + load + ' extra for expansion, 2 per country beyond three, capped at 20.' : 'No expansion surcharge.'}</p>
 <button data-local="join" class="commit" ${q.ok ? '' : 'disabled'}>${q.ok ? 'Sign treaty' : q.reason}<span>${cost(q)}</span></button></details>`
}
export function readiness(s, from, id, origins, support) {
  const p = s.player
  const tired = [from, ...Object.keys(support)].filter((n) => fatigue(s, n))
  const ferry = homeWaters(s, p, from, id)
  const fresh =
    tired.includes(from) &&
    !Object.keys(support).length &&
    origins.find((n) => !fatigue(s, n) && s.map[n].units > 1)
  const fee = !s.factions[p].tech.includes('logistics') && s.map[from].patrol !== id
  return `${
    tired.length
      ? `<div class="fatigue-card">
 <b>${glyph('Clock3')}${tired.map((n) => n + ' −' + fatigue(s, n) + '%').join(' · ')} attack</b>
 <small>Fatigue clears next turn.</small>
 ${fresh ? `<button data-local="rotate:${fresh}">Switch to ${name(fresh)} ${glyph('ArrowRight')}</button>` : ''}</div>`
      : ''
  }
 ${ferry ? `<p class="ferry-tip">${glyph('Ship')} Island ferries · ${fee ? '4 credits to cross' : 'No crossing fee'}</p>` : ''}`
}
