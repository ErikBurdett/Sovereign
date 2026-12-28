import { fatigue } from './readiness.js'
import { flag, btn } from './controls.js'
import { icon } from './icons.js'
import { name, regions } from './modern.js'
import { districts, provinces, frontline, threshold, advancePlan } from './provinces.js'
import { battlePower, marchCost, retreatLoss, quote, visible, pact } from './engine.js'
import { hint, hasOrbit } from './intel.js'
import { scanBonus } from './technology.js'

const title = (i) => provinces[i].name
const glyph = (k) => icon(k, 15)
const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
const number = (key, n) =>
  `<span title="${n} ${key}" role="img" aria-label="${n} ${key}">${glyph(key)}${n}</span>`
const price = (cost) =>
  Object.entries(cost)
    .filter(([, n]) => n)
    .map(([key, n]) => number(key, n))
    .join('')
export function frontsList(s, adjacent) {
  if (!s.local || s.outcome) return ''
  const p = s.player
  const fronts = adjacent
    .filter((id) => !pact(s, p, s.map[id].owner))
    .map((id) => {
      const origins = regions[id].near.filter((n) => s.map[n].owner === p && s.map[n].units > 1)
      const held = districts[id].filter((i) => s.local.held[i] === p).length
      return { id, held, origins }
    })
    .filter((row) => row.origins.length)
  fronts.sort(
    (a, b) =>
      b.held - a.held || b.origins.length - a.origins.length || name(a.id).localeCompare(name(b.id)),
  )
  if (!fronts.length) return ''
  const row = ({ id, origins, held }) =>
    btn(
      'atlas:' + id,
      flag(id) +
        `<span>${name(id)}<small>${count(origins.length, 'origin')} · ${held}/${threshold(id)} held</small></span>` +
        glyph('ArrowRight'),
      'front-go',
    )
  return `<section class="front-list"><h3>Plan an attack <small>${count(fronts.length, 'front')}</small></h3>${fronts.slice(0, 2).map(row).join('')}
    ${fronts.length > 2 ? `<details><summary>${fronts.length - 2} more</summary>${fronts.slice(2).map(row).join('')}</details>` : ''}</section>`
}
export function extraFronts(s, id, from, origins, support, tactic) {
  const others = origins.filter((n) => n !== from && s.map[n].units > 1)
  if (!others.length) return ''

  return `<section class="support-plan"><div><b>Additional fronts</b><small>${tactic ? 'Switch to Advance' : '1 order each'}</small></div>
 <div class="front-add">${others.map((n) => `<button data-local="support:${n}" aria-pressed="${!!support[n]}" ${tactic ? 'disabled' : ''}>${glyph(support[n] ? 'X' : 'Plus')}${flag(n)}${name(n)}${fatigue(s, n) ? ' −' + fatigue(s, n) + '%' : ''}</button>`).join('')}</div>
 ${Object.entries(support)
   .map(
     ([n, c]) => `<div class="front-troops">
  <label>${name(n)} →<select aria-label="Entry from ${name(n)}" data-entry="${n}">${frontline(
    s,
    s.player,
    n,
    id,
  )
    .map((i) => `<option value="${i}" ${c.province === i ? 'selected' : ''}>${title(i)}</option>`)
    .join('')}</select></label>
  <div><output data-sent="${n}">${c.units} DIV</output><input type="range" min="1" max="${s.map[n].units - 1}" value="${c.units}" data-troops="${n}" aria-label="Divisions from ${name(n)}">${number('credits', marchCost(s, s.player, n, id))}</div></div>`,
   )
   .join('')}
 </section>`
}
// Keep rounded values from implying a guarantee.
function oddsLabel(odds) {
  const pct = Math.round(odds * 100)
  return pct === 0 && odds > 0 ? '&lt;1' : pct === 100 && odds < 1 ? '&gt;99' : pct
}
export function previewAttack(s, a, intel) {
  const { id, tactic } = a,
    f = s.factions[s.player]
  const plan = advancePlan(s, a)
  const full = visible(s, id)
  const forecast = full ? battlePower(s, a) : null
  const { entries, pincer, gains, takes, held, majority } = plan
  const total = entries.reduce((n, c) => n + c.units, 0)
  const spent = quote(s, a)
  const odds = full ? oddsLabel(forecast.odds) + '% victory chance' : 'Odds unknown'
  const after = takes ? majority : held + gains.length
  const route = takes ? 'Capture ' + name(id) : gains.map(title).join(', ')
  const tacticHint =
    tactic === 'breach'
      ? '+25% attack · 2 munitions · one province'
      : tactic === 'push'
        ? f.tech.includes('combined')
          ? 'Up to two extra provinces' + (f.tech.includes('command') ? '' : ' · −15% attack')
          : 'Requires Combined arms'
        : pincer
          ? 'Pincer · +10% attack' +
            (plan.freshPincer
              ? ' · Fresh columns can gain an extra province'
              : ' · Use two fresh fronts for extra ground')
          : entries.length > 1
            ? 'Pincer needs 2+ divisions at each of two different border entries.'
            : ''
  const scan = f.scans[id] - s.turn
  const scout = quote(s, { kind: 'scan', id })
  const bonuses = full
    ? [
        forecast.modifiers.flank ? 'Flanking +' + forecast.modifiers.flank + '%' : '',
        forecast.modifiers.field ? 'Local defense +' + forecast.modifiers.field : '',
        forecast.modifiers.motor ? 'Motor pool +15%' : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : ''
  const detail = `<div class="front-brief">
 ${tacticHint ? `<p class="tactic-detail">${tacticHint}</p>` : ''}
 <p><b>On victory</b> · ${route}</p>
 ${full ? `<p>Attack ${forecast.attack.toFixed(1)} · Defense ${forecast.defense.toFixed(1)} · ${odds}</p>${bonuses ? `<p>${bonuses}</p>` : ''}` : `<p>${glyph('Lock')} Odds unknown · ${hint(s, id)}</p>`}
 <p>Losses · ${full ? forecast.losses : '?'} on victory · ${retreatLoss(total, f)} if repelled</p>
 ${scan > 0 ? `<p class="recon-active">${glyph('Radar')} Scout +${scanBonus(f)}% · ${count(scan, 'turn')} left</p>` : intel ? '' : `<button class="scout-now" data-local="scan" ${scout.ok ? '' : 'disabled'}>${glyph('Radar')} Scout +${scanBonus(f)}% ${scout.ok ? price(scout.cost) : scout.reason}</button>`}
 ${!intel && !hasOrbit(s) ? `<button class="route-study" data-local="study:sensors">${glyph('Satellite')} Orbital imaging ${glyph('ChevronRight')}</button>` : ''}
 </div>`
  const dock = `<div class="plan-status"><b>${total} DIV · ${count(entries.length, 'front')}${pincer ? ' · +10%' : ''}</b><span>${odds}</span></div>
 <button class="commit assault" data-local="confirm" ${spent.ok ? '' : 'disabled'}>${spent.ok ? (forecast?.odds === 0 ? 'Attack at 0%' : takes ? 'Attack to capture' : 'Attack') : spent.reason}<span>${spent.ok || spent.reason.startsWith('Need ') ? price(spent.cost) : ''}</span></button>`
  const control = `<div><b>Control</b><span>${held} → <strong>${after}</strong> / ${majority} on victory</span></div><div class="capture-track"><i style="width:${(held / majority) * 100}%"></i><i style="width:${((after - held) / majority) * 100}%"></i></div>`
  return { plan, detail, dock, control }
}
export function battleReport(s, { contact: c, cost, plan }) {
  const capture = c.result === 'captured',
    won = c.result !== 'repelled'
  const heading = capture ? name(c.to) + ' captured' : won ? 'Advance secured' : 'Attack repelled'
  const detail = capture
    ? 'Survivors now hold ' + name(c.to) + '.'
    : won
      ? c.gains.map(title).join(', ') +
        ' · ' +
        (plan.held + c.gains.length) +
        ' of ' +
        plan.majority +
        ' needed for control.'
      : 'The front held. Survivors regrouped at their origins.'
  return `<section class="battle-report ${won ? '' : 'repelled'}" role="status">
 <strong>${glyph(won ? 'Flag' : 'Shield')}${heading}</strong><p>${detail}</p>
 <div class="battle-numbers"><span>${c.sent.length}<small>Sent</small></span><span>${c.attackLoss}<small>Your losses</small></span><span>${c.defenseLoss}<small>Enemy losses</small></span></div>
 ${c.columns ? c.columns.map((col, i) => `<div class="loss-row">${col.from} → ${title(plan.entries[i].province)}<small>${col.attackLoss} / ${col.sent.length} lost</small></div>`).join('') : ''}
 <p class="recovery-note">${glyph('Clock3')} Next attack · ${plan.entries.map((e) => e.from + ' −' + fatigue(s, e.from) + '%').join(' · ')} until next turn</p>
 <div class="paid">${plan.pincer ? 'Pincer +10% · ' : ''}Spent ${price(cost)}</div>
 </section>
 <button class="commit" data-local="nextPlan">${capture ? 'Manage ' + name(c.to) : 'Plan next attack'}${glyph('ChevronRight')}</button>`
}
