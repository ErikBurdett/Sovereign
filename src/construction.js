import { airStrength } from './technology.js'
import { modern as era, regions } from './modern.js'

export const constructionOrders = new Set([
  'build',
  'upgrade',
  'prioritize',
  'cancel',
  'rush',
  'demolish',
])
export const siteCount = (t) => t.buildings.length + t.queue.filter((job) => !job.upgrade).length
export const facilityName = (key, upgraded = false) => era.buildings[key].name + (upgraded ? ' II' : '')
export const jobName = (job) => facilityName(job.key, job.upgrade)
export const plan = (key, upgrade) => era.buildings[key][upgrade ? 'upgrade' : 'base']
export const eta = (queue) => queue.reduce((total, job) => total + job.remaining, 0)
export const bonus = (t, key) =>
  t.buildings.includes(key) ? plan(key, t.upgrades.includes(key)).bonus : 0

export function benefit(t, key, faction, upgraded = false) {
  const spec = era.buildings[key]
  const amount = plan(key, upgraded).bonus
  if (spec.resource) {
    const multiplier = key === 'factory' && faction.tech.includes('grid') ? 2 : 1
    const extra =
      key === 'lab' && faction.tech.includes('mycelium')
        ? 4
        : key === 'bank' && faction.tech.includes('finance')
          ? 6
          : key === 'factory' && faction.tech.includes('materials')
            ? 4
            : 0
    const n =
      Math.floor((amount * multiplier * (100 + bonus(t, 'plant'))) / 100) +
      extra +
      (key === 'factory' && faction.tech.includes('stellar') ? 3 : 0)
    return { resource: spec.resource, value: n, text: '+' + n + ' ' + spec.resource + ' per turn' }
  }
  const text = {
    fort: '+' + (amount + (faction.tech.includes('coral') ? 2 : 0)) + ' local defense',
    barracks: '+' + amount + ' infantry or +' + amount / 2 + ' specialists per batch',
    airfield: 'One wing · +' + airStrength(faction, amount) + '% cover or airlift',
    port: '+' + amount + '% sea attack and one fleet',
    plant:
      '+' +
      amount +
      '% output from local resource facilities' +
      (faction.tech.includes('solar') ? ' · +3 industry' : ''),
  }
  return { text: text[key] }
}

export function refund(job) {
  const { turns, credits, industry } = plan(job.key, job.upgrade)
  return {
    credits: Math.floor((credits * job.remaining) / turns),
    industry: Math.floor((industry * job.remaining) / turns),
  }
}

// Engine.quote already enforces ownership and checks the final order and resource costs.
export function priceProject(t, faction, { kind, id, key }, cost) {
  if (!Object.hasOwn(era.buildings, key)) return 'Unknown facility'
  const built = t.buildings.includes(key)
  const job = t.queue.find((j) => j.key === key)
  if (kind === 'cancel' || kind === 'prioritize' || kind === 'rush') {
    cost.orders = 0
    if (!job) return 'No project here'
    if (kind === 'prioritize' && job === t.queue[0]) return 'Already first'
    if (kind === 'rush') {
      if (t.queue[0] !== job) return 'Move to first place to rush'
      cost.credits = job.remaining * era.rush.credits
      cost.industry = job.remaining * era.rush.industry
    }
    return
  }
  if (job) return 'Already in queue'
  if (kind === 'demolish') return built ? undefined : 'No facility here'
  const upgrade = kind === 'upgrade'
  const b = era.buildings[key],
    spec = plan(key, upgrade)
  cost.credits = spec.credits
  cost.industry = spec.industry
  if (upgrade) {
    if (!built) return 'Build the facility first'
    if (t.upgrades.includes(key)) return 'At maximum level'
    if (!faction.tech.includes(spec.requires)) return 'Requires ' + era.tech[spec.requires][0]
  } else {
    if (built) return 'Already built'
    if (b.requiresSea && !regions[id].sea.length) return 'Requires a sea route'
    if (siteCount(t) >= era.sites) return 'All sites reserved'
  }
}

// During an upgrade the original facility stays operational.
// A turn of work can finish the current project, never spill into the next.
export function advanceProject(t) {
  if (t.queue.length && --t.queue[0].remaining === 0) return commission(t)
}
export function commission(t) {
  const job = t.queue.shift()
  const target = job.upgrade ? t.upgrades : t.buildings
  target.push(job.key)
  return jobName(job)
}
export function operate(t, faction, { kind, key }) {
  const i = t.queue.findIndex((j) => j.key === key)
  switch (kind) {
    case 'build':
    case 'upgrade': {
      const upgrade = kind === 'upgrade'
      const job = { key, upgrade, remaining: plan(key, upgrade).turns }
      t.queue.push(job)
      return jobName(job) + (t.queue.length === 1 ? ' started' : ' queued')
    }
    case 'demolish':
      t.buildings = t.buildings.filter((k) => k !== key)
      t.upgrades = t.upgrades.filter((k) => k !== key)
      return facilityName(key) + ' demolished'
    case 'rush':
      return commission(t) + ' completed'
    case 'cancel': {
      const [job] = t.queue.splice(i, 1)
      const { credits, industry } = refund(job)
      faction.credits += credits
      faction.industry += industry
      return jobName(job) + ' canceled (+' + credits + ' credits, +' + industry + ' industry)'
    }
    case 'prioritize':
      t.queue.unshift(...t.queue.splice(i, 1))
      return jobName(t.queue[0]) + ' moved to first place'
  }
}

export function projectedSite(t) {
  if (t.queue[0]?.remaining !== 1) return t
  const next = { ...t, buildings: [...t.buildings], upgrades: [...t.upgrades], queue: [...t.queue] }
  commission(next)
  return next
}
