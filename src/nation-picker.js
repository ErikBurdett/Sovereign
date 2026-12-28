import { islandHome } from './navy.js'
import { levels, reality, reference, initialForce, headStart } from './strength.js'
import { orderPlan } from './orders.js'
import { districts } from './provinces.js'
import { policyLinks } from './releases.js'
import { ids, name, modern, regions, calendar } from './modern.js'
import { flag, btn, tool } from './controls.js'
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

const randomSeed = () => Math.floor(Math.random() * 4294967296)

export function limitOptions(after = 0) {
  return modern.turnLimits
    .filter((n) => n > after)
    .map(
      (n) =>
        '<option value="' + n + '">' + n + ' turns' + (after ? ' · ' + calendar(n) : '') + '</option>',
    )
    .join('')
}
export function picker(level, first, manual, warning, provincial = true) {
  return `<div id="picker" class="${first ? 'first-campaign' : ''}">
 <div class="picker-settings"><label>Search nations<input id="country-search" type="search" placeholder="${matchMedia('(max-width: 700px)').matches ? 'e.g. Suva' : 'Country, code or capital'}" title="Search by country, code or capital" autocomplete="off"></label>
 <label>Region<select id="country-area"><option value="">Worldwide</option>${continents.map((c) => '<option>' + c + '</option>').join('')}</select></label>
 <label>Difficulty<select id="difficulty">${levels.map((k) => '<option ' + (level === k ? 'selected' : '') + '>' + k + '</option>').join('')}</select></label>
 <div class="seed-field"><label for="campaign-seed">World seed</label><div>
 <input type="text" id="campaign-seed" inputmode="numeric" autocomplete="off" aria-describedby="seed-note" value="${first ? 2027 : randomSeed()}">
 ${tool('rollSeed', 'RefreshCw', 'Randomize world seed')}</div></div></div>
 <div class="duration">
 <select id="map-rules" aria-label="Campaign rules"><option value="provinces">Provinces</option><option value="classic" ${provincial ? '' : 'selected'}>Classic</option></select>
 <label for="turn-limit">Turn limit</label>
 <select id="turn-limit" aria-describedby="victory-rule">${limitOptions()}</select>
 <span id="victory-rule" aria-live="polite"></span>
 </div>
 <div class="country-list">
 <div class="country-count"><span id="country-total" aria-live="polite"></span><label><input type="checkbox" id="minors"> Minor nations only</label></div>
 <div class="countries"></div></div>
 <div class="country-card"><div id="country-summary" aria-live="polite"></div>
 <p id="seed-note" aria-live="polite"></p>
 ${first ? '' : '<p>Starting replaces your autosave. Your manual checkpoint stays separate.</p>'}
 ${warning ? '<p>' + warning + '</p>' : ''}
 ${btn('start', '', 'order strong')}
 ${manual ? btn('resumeManual', icon('RotateCcw') + 'Load checkpoint · ' + name(manual.player) + ' · Turn ' + Number(manual.turn), 'order') : ''}
 ${policyLinks}
 </div></div>`
}

export function connectPicker(initial, start) {
  const root = document.querySelector('#picker')
  const seed = $('#campaign-seed')
  const limit = $('#turn-limit')
  const rules = $('#map-rules')
  function deadline() {
    const turns = Number(limit.value)
    const end = document.querySelector('#campaign-end')
    if (end) end.textContent = calendar(turns)
    $('#victory-rule').textContent =
      turns === modern.turns
        ? 'Hold ' + modern.target + ' territories or lead at the deadline.'
        : 'Lead in territory by ' + calendar(turns) + ' or conquer the world.'
  }
  $('#difficulty').onchange = rules.onchange = () => {
    selectNation(nation)
    validate()
  }
  limit.onchange = deadline
  deadline()
  const confirm = $('[data-act=start]')
  let nation = filterNations(initial)
  function validate() {
    const valid = /^\d{1,10}$/.test(seed.value) && Number(seed.value) <= 4294967295
    seed.setAttribute('aria-invalid', String(!valid))
    $('#seed-note').textContent = valid
      ? $('#difficulty').value === reality
        ? 'Historical estimates. Unit mix and posts are fictional.'
        : 'Reuse the same settings and seed to repeat garrisons.'
      : 'Enter a whole number from 0 to 4294967295.'
    confirm.disabled =
      !valid || !modern.turnLimits.includes(Number(limit.value)) || !$('.choice[aria-pressed=true]')
  }
  function choose(id) {
    nation = id
    selectNation(id)
    validate()
  }
  root.oninput = (e) => {
    if (['country-search', 'country-area', 'minors'].includes(e.target.id))
      nation = filterNations(nation)
    validate()
  }
  root.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button || button.disabled) return
    const [action, id] = button.dataset.act.split(':')
    if (action === 'nation') choose(id)
    if (action === 'rollSeed') {
      seed.value = randomSeed()
      validate()
    }
    if (action === 'start') {
      validate()
      if (!confirm.disabled)
        start(
          nation,
          $('#difficulty').value,
          Number(seed.value),
          Number(limit.value),
          rules.value === 'provinces',
        )
    }
  }
  // Only the active nation is a tab stop, so the Play button stays within easy reach.
  root.onkeydown = (e) => {
    if (!e.target.matches('.choice') || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const next = e.key === 'ArrowUp' ? e.target.previousElementSibling : e.target.nextElementSibling
    if (next) {
      choose(next.dataset.act.split(':')[1])
      next.focus()
    }
  }
  validate()
}
const $ = (q) => document.querySelector('#picker ' + q)
function filterNations(nation) {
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
  const current = options.includes(nation) ? nation : options[0]
  const chosen = list.querySelector('[aria-pressed=true]')
  const step = list.children[1]?.offsetTop || list.clientHeight || 1
  list.scrollTop = chosen ? chosen.offsetTop - Math.floor(list.clientHeight / (2 * step)) * step : 0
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
function selectNation(id) {
  const r = regions[id]
  const minor = !modern.powers[id]
  for (const b of $('.countries').querySelectorAll('button')) {
    const selected = b.dataset.act === 'nation:' + id
    b.setAttribute('aria-pressed', selected)
    b.tabIndex = selected ? 0 : -1
  }
  const level = $('#difficulty').value
  const scaled = $('#map-rules').value === 'provinces' || level === reality
  const budget = orderPlan($('#map-rules').value === 'provinces' ? districts[id].length : null)
  const n = scaled ? initialForce(id, id, level) : 12
  const referenceLine =
    level === reality
      ? 'Factbook · ' + reference(id) + '. One division per 20,000, minimum two.'
      : scaled && headStart(id, level)
        ? 'Small nation boost · +40 credits, +12 industry, +25 influence.'
        : r.near.length === 1
          ? 'Your only route leads to ' + name(r.near[0]) + '.'
          : r.land.length
            ? 'Expand by treaty or force.'
            : $('#map-rules').value === 'provinces'
              ? ''
              : 'Sea crossings cost 12 credits before escorts.'
  $('#country-summary').innerHTML =
    `<div class="country-name">${flag(id)}<div><small style="color:${modern.colors[id]}">${minor ? 'Minor nation' : 'Major power'} · ${continent(id)}</small><strong>${name(id)}</strong></div></div>
 <canvas width="720" height="314" aria-label="Capital location of ${r.capital}"></canvas>
 <div class="country-facts"><b>${r.capital}</b><span>${$('#map-rules').value === 'provinces' ? districts[id].length + ' provinces · ' : ''}${r.land.length} land · ${r.sea.length} sea</span></div>
 <p>${n} divisions · ${budget.total} orders · ${minor ? 20 : 19} rivals. ${referenceLine}${$('#map-rules').value === 'provinces' && islandHome(id) ? ' Island ferries supply friendly coasts and reduce crossing fees to 4 credits.' : ''}</p>`
  locator(id)
  $('[data-act=start]').innerHTML = 'Play as ' + name(id) + icon('ArrowRight')
}
