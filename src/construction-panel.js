import { airLink } from './air-panel.js'
import { recoveryLink } from './politics-panel.js'
import { navyLink } from './naval-panel.js'
import { name, calendar, modern as era } from './modern.js'
import { owned, quote, supplyRisk } from './engine.js'
import { benefit, eta, siteCount, facilityName, jobName, plan, refund } from './construction.js'
import { btn, flag, number, orderCommand } from './controls.js'
import { icon } from './icons.js'

const duration = (n) => n + (n === 1 ? ' turn' : ' turns')
const badge = (key) => `<span class="facility-icon icon-${key}">${icon(key, 19)}</span>`
const costs = (cost) =>
  `<span class="build-cost" title="${cost.credits} credits, ${cost.industry} industry">${number('credits', cost.credits)}${number('industry', cost.industry)}</span>`
const status = (t) => `${siteCount(t)} / ${era.sites} sites`
export function progressText(t) {
  const job = t.queue[0]
  return job ? `${jobName(job)} · ${duration(job.remaining)} left` : status(t) + ' occupied'
}
function project(s, id, key, index) {
  const t = s.map[id],
    job = t.queue[index]
  const { turns } = plan(key, job.upgrade)
  const finish = s.turn + eta(t.queue.slice(0, index + 1))
  const due = calendar(finish)
  const late = !s.extended && finish > s.turnLimit
  const label = jobName(job)
  const remaining = duration(job.remaining)
  const move = btn('manage:prioritize:' + key, icon('ArrowUp', 14) + 'Move first', 'queue-tool')
  const rush = btn('manage:rush:' + key, icon('Zap', 14) + 'Rush', 'queue-tool')
  const cancel = btn('manage:cancel:' + key, 'Cancel', 'queue-tool')
  const pct = (100 * (turns - job.remaining)) / turns
  return `<div class="project ${index ? 'waiting' : 'working'}">
  <div class="project-line">${badge(key)}
   <div class="facility-title"><strong>${label}</strong><small>${index ? 'Queued' : 'In progress'} · ${remaining} left</small></div>
   <div class="due"><small>${late ? 'After deadline' : 'Due'}</small>${due}</div>
  </div>
   ${job.upgrade ? '<small>Upgrading · ' + benefit(t, key, s.factions[s.player]).text + ' until completion</small>' : ''}
  <div class="track" role="progressbar" aria-label="${label}" aria-valuenow="${turns - job.remaining}" aria-valuemin="0" aria-valuemax="${turns}"><span style="width:${pct}%"></span></div>
  <div class="queue-controls"><small>${turns - job.remaining} / ${turns} turns</small>${index ? move : rush}${cancel}</div>
 </div>`
}
function facility(s, id, key) {
  const t = s.map[id],
    f = s.factions[s.player],
    done = t.upgrades.includes(key)
  const canUpgrade = quote(s, { kind: 'upgrade', id, key }).ok
  const text = benefit(t, key, f, done).text
  return btn(
    'manage:facility:' + key,
    `${badge(key)}<span class="facility-title"><strong>${facilityName(key, done)}</strong><small>${text}</small></span><span class="level">${canUpgrade ? 'Upgrade' : 'Manage'}${icon('ChevronRight', 14)}</span>`,
    'project-line installed',
  )
}
function catalogItem(s, id, key) {
  const t = s.map[id],
    f = s.factions[s.player]
  const a = { kind: 'build', id, key },
    q = quote(s, a)
  const spec = plan(key, false),
    { turns } = spec
  const label = facilityName(key),
    effect = benefit(t, key, f).text
  const reason = q.ok ? '' : `<small class="missing">${q.reason}</small>`
  return btn(
    orderCommand(a),
    `${badge(key)}
   <span class="facility-title"><strong>${label}</strong><small>${effect}</small>${reason}</span>
   <span class="build-meta">${costs(spec)}<small>${icon('Clock3', 12)}${duration(turns)}</small></span>
   ${q.ok ? icon('Plus', 16) : ''}`,
    'project-line catalog',
    `${t.queue.length ? 'Queue' : 'Build'} ${label} · ${effect} · ${duration(turns)} · ${spec.credits} credits, ${spec.industry} industry${q.ok ? '' : ' · ' + q.reason}`,
    !q.ok,
  )
}
export function builder(s, id) {
  const t = s.map[id],
    list = owned(s).sort((a, b) => name(a).localeCompare(name(b)))
  const options = list
    .map((n) => `<option value="${n}" ${id === n ? 'selected' : ''}>${name(n)}</option>`)
    .join('')
  const switcher = `<div class="location-row">
 <label class="location">${flag(id)}<select id="construction-country" aria-label="Construction territory">${options}</select></label>
 ${btn('works', icon('ListChecks', 17) + 'All projects', 'works-link')}
 </div>`
  const markers = Array.from(
    { length: era.sites },
    (_, i) => `<i class="${i < t.buildings.length ? 'used' : i < siteCount(t) ? 'reserved' : ''}"></i>`,
  ).join('')
  const meter = `<div class="site-meter"><span>${status(t)} occupied</span><div>${markers}</div></div>`
  const queue = t.queue.map(({ key }, index) => project(s, id, key, index)).join('')
  const operating = t.buildings.filter((key) => !t.queue.some((j) => j.key === key))
  const facilities = operating.length
    ? '<h3>Operating facilities</h3>' + operating.map((key) => facility(s, id, key)).join('')
    : ''
  const available = Object.keys(era.buildings).filter(
    (key) => !t.buildings.includes(key) && !t.queue.some((j) => j.key === key),
  )
  const newWork =
    siteCount(t) === era.sites
      ? '<p class="site-info">All sites occupied. Manage a facility to upgrade or demolish it, or cancel a new project to free a site.</p>'
      : `<h3 class="new-projects">${t.queue.length ? 'Add to queue' : 'Start a project'}<small>${icon('orders', 14)}1 order each</small></h3>
 ${available.map((key) => catalogItem(s, id, key)).join('')}`
  return (
    switcher +
    meter +
    (t.unrest ? recoveryLink(s, id) : '') +
    (t.buildings.includes('airfield') ? airLink(s, id) : '') +
    (t.buildings.includes('port') ? navyLink(s, id) : '') +
    queue +
    facilities +
    newWork +
    btn('go:' + id, icon('MapPin', 15) + 'Territory details', 'detail-link')
  )
}
export function allWorks(s) {
  const list = owned(s).sort((a, b) => name(a).localeCompare(name(b)))
  const active = list.filter((id) => s.map[id].queue.length)
  const idle = list.filter((id) => !s.map[id].queue.length)
  const row = (id) => {
    const t = s.map[id]
    return btn(
      'build:' + id,
      `${flag(id)}<span>${name(id)}<small>${progressText(t)}</small></span>${t.queue.length > 1 ? '<small>+' + (t.queue.length - 1) + ' waiting</small>' : ''}${icon('ChevronRight', 15)}`,
      'row',
    )
  }
  return `<p>Each territory builds one project at a time. Other territories can build in parallel.</p><h3>Building · ${active.length}</h3>${active.map(row).join('')}<h3>Idle · ${idle.length}</h3>${idle.map(row).join('')}`
}

export function confirmProject(s, id, kind, key) {
  const t = s.map[id],
    f = s.factions[s.player],
    job = t.queue.find((j) => j.key === key)
  const title = job ? jobName(job) : facilityName(key, t.upgrades.includes(key))
  const heading = `<div class="confirm-heading">${flag(id)}${name(id)}</div>`
  const confirm = (type, label, cls = 'strong') => {
    const a = { kind: type, id, key },
      q = quote(s, a)
    return btn(orderCommand(a), label, 'order ' + cls, '', !q.ok) + (q.ok ? '' : `<p>${q.reason}</p>`)
  }
  const back = btn('dismiss', 'Go back', 'order')
  switch (kind) {
    case 'facility': {
      const spec = plan(key, true)
      const upgraded = t.upgrades.includes(key)
      const upgrade = upgraded
        ? '<p>Maximum level reached.</p>'
        : `<h3>Level II · ${duration(spec.turns)}</h3><p>${benefit(t, key, f, true).text}. This site stays active during construction.</p>
     ${confirm('upgrade', icon('ChevronsUp') + 'Upgrade · 1 order ' + costs(spec))}`
      const current = benefit(t, key, f, upgraded).text
      return [
        title,
        heading +
          `<p>${current}</p>` +
          upgrade +
          btn('manage:demolish:' + key, icon('Trash2', 16) + 'Demolish facility', 'order warn'),
      ]
    }
    case 'prioritize':
      return [
        'Change priority',
        heading +
          `<p>Start ${title} first. ${jobName(t.queue[0])} will pause and keep its progress. This uses no orders.</p>` +
          confirm(kind, 'Move first') +
          back,
      ]
    case 'cancel': {
      const amount = refund(job)
      return [
        'Cancel project?',
        heading +
          `<p>Cancel ${title} and recover ${amount.credits} credits and ${amount.industry} industry for the remaining work. The order stays spent.${job.upgrade ? ' The existing facility stays open.' : ''}</p>` +
          confirm(kind, 'Cancel project', 'warn') +
          btn('dismiss', 'Keep building', 'order'),
      ]
    }
    case 'rush': {
      const cost = quote(s, { kind, id, key }).cost
      return [
        'Rush construction',
        heading +
          `<p>Finish ${title} immediately, saving ${duration(job.remaining)}. This uses no orders.</p>` +
          confirm(kind, 'Finish now ' + costs(cost)) +
          back,
      ]
    }
    case 'demolish': {
      const lost = supplyRisk(s, { kind: 'demolish', id, key })
      return [
        'Demolish facility?',
        heading +
          `<p>Remove ${title} and its benefits to free a site. Demolition costs one order and returns no materials.${key === 'port' ? ' This also disbands its fleet.' : key === 'airfield' ? ' This ends its flight assignment.' : ''}</p>` +
          (lost.length
            ? '<p class="hostile">This will cut supply to ' + lost.map(name).join(', ') + '.</p>'
            : '') +
          confirm(kind, 'Demolish · 1 order', 'warn') +
          back,
      ]
    }
  }
}
