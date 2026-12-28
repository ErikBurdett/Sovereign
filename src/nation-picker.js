import { ids, name, modern, regions } from './modern.js'
import { flag, btn } from './controls.js'
import { icon } from './icons.js'
import { worldShapes } from './review-map.js'

const order = [...ids].sort((a, b) => name(a).localeCompare(name(b), 'en'))
const continent = (id) => ({ MUS: 'Africa', MDV: 'Asia' })[id] ?? regions[id].continent
const continents = [...new Set(ids.map(continent))].sort()
const normalize = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
export function matches(id, query, area, minor) {
  return (
    (!area || continent(id) === area) &&
    (!minor || !modern.powers[id]) &&
    normalize([id, name(id), regions[id].capital].join(' ')).includes(normalize(query))
  )
}

export function picker(level) {
  return `<div id="picker">
 <div class="picker-settings"><label>Search nations<input id="country-search" type="search" placeholder="Country, code or capital" autocomplete="off"></label>
 <label>Region<select id="country-area"><option value="">Worldwide</option>${continents.map((c) => '<option>' + c + '</option>').join('')}</select></label>
 <label>AI difficulty<select id="difficulty">${['Relaxed', 'Standard', 'Veteran'].map((k) => '<option ' + (level === k ? 'selected' : '') + '>' + k + '</option>').join('')}</select></label></div>
 <div class="country-list">
 <div class="country-count"><span id="country-total" aria-live="polite"></span><label><input type="checkbox" id="minors"> Minor nations only</label></div>
 <div class="countries"></div></div>
 <div class="country-card"><div id="country-summary" aria-live="polite"></div>
 <p>Starting replaces your autosave. Your manual checkpoint stays separate.</p>
 ${btn('start', '', 'order strong')}</div></div>`
}
const $ = (q) => document.querySelector('#picker ' + q)
export function filterNations(nation) {
  const options = order.filter((id) =>
    matches(id, $('#country-search').value, $('#country-area').value, $('#minors').checked),
  )
  $('#country-total').textContent = options.length + (options.length === 1 ? ' nation' : ' nations')
  const list = $('.countries')
  list.innerHTML =
    options
      .map(
        (id) =>
          `<button class="choice" data-act="nation:${id}" aria-pressed="${id === nation}" style="--hue:${modern.colors[id]}">${flag(id)}<span>${name(id)}<small>${regions[id].capital}</small></span><i></i></button>`,
      )
      .join('') || '<p>No match. Try a country code or clear the region filter.</p>'
  list.scrollTop = 0
  const current = options.includes(nation) ? nation : options[0]
  $('[data-act=start]').disabled = !current
  if (!current) {
    $('#country-summary').innerHTML = ''
    $('[data-act=start]').textContent = 'Select a nation'
  } else selectNation(current)
  return current ?? nation
}
let land
function locator(id) {
  const node = $('canvas'),
    ctx = node.getContext('2d'),
    c = modern.colors[id]
  const [x, y] = regions[id].anchor
  ctx.scale(2, 2)
  ctx.translate(180, 85)
  for (const [area, path] of (land ??= worldShapes())) {
    ctx.fillStyle = area === id ? c : '#263e51'
    ctx.fill(path, 'evenodd')
  }
  ctx.strokeStyle = c
  ctx.lineWidth = 0.65
  ctx.beginPath()
  ctx.moveTo(-180, -y)
  ctx.lineTo(180, -y)
  ctx.moveTo(x, -85)
  ctx.lineTo(x, 72)
  ctx.stroke()
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(x, -y, 8, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = c
  ctx.shadowBlur = 8
  ctx.shadowColor = c
  ctx.beginPath()
  ctx.arc(x, -y, 3.4, 0, Math.PI * 2)
  ctx.fill()
}
export function selectNation(id) {
  const r = regions[id]
  const minor = !modern.powers[id]
  for (const b of $('.countries').querySelectorAll('button'))
    b.setAttribute('aria-pressed', b.dataset.act === 'nation:' + id)
  $('#country-summary').innerHTML =
    `<div class="country-name">${flag(id)}<div><small style="color:${modern.colors[id]}">${minor ? 'Minor nation' : 'Major power'} · ${continent(id)}</small><strong>${name(id)}</strong></div></div>
 <canvas width="720" height="314" aria-label="Capital location of ${r.capital}"></canvas>
 <div class="country-facts"><b>${r.capital}</b><span>${r.land.length} land · ${r.sea.length} sea</span></div>
 <p>Start with 12 divisions and 3 orders against ${minor ? 20 : 19} rivals. ${r.near.length === 1 ? 'Your only route leads to ' + name(r.near[0]) + '.' : r.land.length ? 'Expand by treaty or force.' : 'Sea crossings cost 12 credits before escorts.'}</p>`
  locator(id)
  $('[data-act=start]').innerHTML = 'Play as ' + name(id) + icon('ArrowRight')
}
