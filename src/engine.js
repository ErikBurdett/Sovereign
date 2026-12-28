import { estimatedStrength, fieldOdds } from './field-estimates.js'
import { fatigue, spendReadiness } from './readiness.js'
import project from '../package.json' with { type: 'json' }
import { access, produces, chains } from './resources.js'
import { reality, initialForce, headStart, seedRoles } from './strength.js'
import {
  deployPosts,
  newDistricts,
  validDistricts,
  localOrders,
  priceLocal,
  localAction,
  provincialIncome,
  reliefTargets,
  lineBonus,
  districts,
  provinces,
  frontline,
  advancePlan,
  battleFronts,
  regroup,
  settle,
  occupy,
  develop,
} from './provinces.js'
import {
  priceStrike,
  resolveStrike,
  strikeOrders,
  reserves,
  suppression,
  validStrikes,
} from './strikes.js'
import { validCampaign } from './records.js'
import { record, recording, orderEvent, amounts } from './activity.js'
import {
  composition,
  formation,
  raiseInitial,
  resolveFormation,
  setStrength,
  validRosters,
  validDetachment,
} from './divisions.js'
import { goals, goalStatus, reportProgress, rewardObjective, validObjective } from './objectives.js'
import {
  politicalOrders,
  sanctionCost,
  sanctionTurns,
  embargo,
  pricePolitics,
  sign,
  hostilities,
  withdraw,
  mutualDefense,
  coalition,
  nextDiplomacy,
  recover,
  validPolitics,
} from './politics.js'
import {
  airOrders,
  airfield,
  priceFlight,
  fly,
  supply,
  cover,
  clearAirlifts,
  flightPlan,
  validWing,
} from './logistics.js'
import {
  assign,
  crossing,
  homeWaters,
  hasPort,
  mission,
  patrolOrders,
  pricePatrol,
  seaIncome,
  blockaders,
} from './navy.js'
import { owned, capital, pact } from './world.js'
export { owned, capital, pact }
import {
  constructionOrders,
  priceProject,
  operate,
  advanceProject,
  projectedSite,
  bonus,
  benefit,
  siteCount,
} from './construction.js'
import { prerequisites, scanBonus, tradeYield, sciencePrice } from './technology.js'
import { modern as era, ids, regions, name, activePowers, majorIds } from './modern.js'
export const resources = ['credits', 'industry', 'science', 'influence']
export const color = (p) => era.colors[p] ?? '#95aabc'
import { orders, orderPlan, orderResearch } from './orders.js'
export { orders }
export const troopBatch = (f, t, role = 'infantry') =>
  role === 'infantry'
    ? (f.tech.includes('robotics') ? 5 : 3) + (t ? bonus(t, 'barracks') : 0)
    : 2 + (t ? bonus(t, 'barracks') / 2 : 0)
import { intelligence, visible, concealed, picture, veilTier, quota } from './intel.js'
export { intelligence, visible }
export function ranking(s) {
  const scores = activePowers(s.player).map((p) => ({
    p,
    land: 0,
    units: 0,
    tech: s.factions[p].tech.length,
  }))
  const byPower = new Map(scores.map((row) => [row.p, row]))
  for (const id of ids) {
    const t = s.map[id]
    if (!t.owner) continue
    const row = byPower.get(t.owner)
    row.land++
    row.units += t.units
  }
  return scores.sort((a, b) => b.land - a.land || b.units - a.units || b.tech - a.tech)
}
function rand(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export function fresh(
  player = 'FRA',
  level = 'Standard',
  seed = 2027,
  turnLimit = era.turns,
  provincial = false,
) {
  if (!era.turnLimits.includes(turnLimit)) throw Error('Invalid campaign length')
  if (!ids.includes(player)) throw Error('Unknown nation')
  const s = {
    version: 13,
    release: project.version,
    local: provincial ? newDistricts() : null,
    turnLimit,
    strikes: [],
    roles: {},
    objective: null,
    sandbox: false,
    era: era.id,
    seed,
    startSeed: seed,
    player,
    level,
    turn: 1,
    factions: {},
    map: {},
    pacts: {},
    allies: {},
    hostilities: {},
    sanctions: {},
    proposal: null,
    history: [],
    feed: [],
    outcome: null,
    extended: false,
    event: null,
  }
  activePowers(player).forEach(
    (p) =>
      (s.factions[p] = {
        ...era.strikes.start,
        credits: 120,
        industry: 48,
        science: 24,
        influence: 40,
        orders: orderPlan(provincial ? districts[p].length : null).total,
        tech: [],
        scans: {},
      }),
  )
  const scaled = provincial || level === reality
  if (scaled && headStart(player, level))
    Object.assign(s.factions[player], { credits: 160, industry: 60, influence: 65 })
  for (const id of ids) {
    const owner = s.factions[id] ? id : null
    const roll = owner ? 0.5 : rand(s)
    s.map[id] = {
      owner,
      units: scaled ? initialForce(id, player, level, roll) : owner ? 12 : 2 + Math.floor(roll * 4),
      buildings: [],
      upgrades: [],
      queue: [],
      patrol: null,
      wing: null,
      unrest: 0,
    }
    raiseInitial(s, id)
    if (scaled) seedRoles(s, id)
    else if (owner)
      era.initialRoles.forEach((role, i) => {
        s.roles[s.map[id].roster.at(i - era.initialRoles.length)] = role
      })
  }
  if (s.local) for (const id of ids) deployPosts(s, id)
  log(s, 'Campaign opened. Select a neighboring territory to expand your borders.', player, player)
  return s
}
// Upgrade existing autosaves and manual checkpoints in memory. Only save() writes to storage.
export function restore(v) {
  const powers = activePowers(v?.player)
  if (
    ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(v?.version) ||
    v.era !== era.id ||
    (v.release !== undefined &&
      (typeof v.release !== 'string' || !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(v.release))) ||
    !ids.includes(v.player) ||
    Object.keys(v.factions ?? {}).length !== powers.length ||
    (v.researchGoal !== undefined &&
      (typeof v.researchGoal !== 'string' || !Object.hasOwn(era.tech, v.researchGoal))) ||
    !Array.isArray(v.history) ||
    !Array.isArray(v.feed) ||
    !v.feed.length ||
    !powers.every((p) => v.factions?.[p]) ||
    !validCampaign(v, powers, events.length)
  )
    return
  const known = (k) => typeof k === 'string' && Object.hasOwn(era.buildings, k)
  for (const id of ids) {
    const t = v.map?.[id]
    if (
      !t ||
      (t.owner !== null && !powers.includes(t.owner)) ||
      !Number.isSafeInteger(t.units) ||
      t.units < 1 ||
      !Array.isArray(t.buildings) ||
      !t.buildings.every(known) ||
      new Set(t.buildings).size !== t.buildings.length
    )
      return
    if (v.version < 5) t.unrest = 0
    if (
      !Number.isInteger(t.unrest) ||
      t.unrest < 0 ||
      t.unrest > era.recovery.unrest ||
      (!t.owner && t.unrest)
    )
      return
    if (v.version < 3) t.patrol = null
    if (t.patrol !== null && (!t.owner || !hasPort(t) || !regions[id].sea.includes(t.patrol))) return
    if (t.patrol && v.map[t.patrol]?.owner === t.owner && v.map[t.patrol].patrol === id) return
    if (v.version === 1) {
      t.queue = []
      t.upgrades = []
    }
    if (
      !Array.isArray(t.upgrades) ||
      !t.upgrades.every((k) => t.buildings.includes(k)) ||
      new Set(t.upgrades).size !== t.upgrades.length ||
      !Array.isArray(t.queue)
    )
      return
    if (v.version < 4) t.wing = null
    if (!validWing(t, id, v.map)) return
    const seen = new Set()
    for (const j of t.queue) {
      if (
        !known(j?.key) ||
        seen.has(j.key) ||
        j.upgrade !== t.buildings.includes(j.key) ||
        t.upgrades.includes(j.key)
      )
        return
      const spec = era.buildings[j.key][j.upgrade ? 'upgrade' : 'base']
      if (!Number.isInteger(j.remaining) || j.remaining < 1 || j.remaining > spec.turns) return
      seen.add(j.key)
    }
    if (siteCount(t) > era.sites) return
  }
  if (v.version < 5) Object.assign(v, { allies: {}, hostilities: {}, proposal: null })
  if (v.version < 8) v.sanctions = {}
  if (!validPolitics(v)) return
  if (v.version < 6) Object.assign(v, { objective: null, sandbox: false })
  if (
    !validObjective(v) ||
    typeof v.sandbox !== 'boolean' ||
    (v.archiveId !== undefined &&
      (typeof v.archiveId !== 'string' || !/^[a-zA-Z0-9-]{10,60}$/.test(v.archiveId)))
  )
    return
  if (v.version < 9) v.roles = {}
  if (
    !powers.every(
      (p) =>
        Array.isArray(v.factions[p].tech) &&
        v.factions[p].tech.every((key) => typeof key === 'string' && Object.hasOwn(era.tech, key)),
    )
  )
    return
  if (v.version < 7) {
    // Guard allocation when importing old saves with only numeric counts.
    if (ids.reduce((n, id) => n + v.map[id].units, 0) > 250000) return
    for (const id of ids) raiseInitial(v, id)
  }
  if (!validRosters(v)) return
  if (v.version < 10) {
    v.strikes = []
    for (const p of powers) Object.assign(v.factions[p], era.strikes.start)
  }
  if (!validStrikes(v, powers)) return
  if (v.version < 11) v.turnLimit = era.turns
  if (
    !era.turnLimits.includes(v.turnLimit) ||
    typeof v.extended !== 'boolean' ||
    (!v.extended && v.turn > v.turnLimit)
  )
    return
  // Preserve the national map, rosters and facilities without replaying turns.
  if (v.version < 12 || (v.version === 12 && v.local === null)) v.local = newDistricts()
  if (!validDistricts(v, powers)) return
  if (v.version < 13) for (const id of ids) deployPosts(v, id)
  v.version = 13
  return v
}

export function income(s, p = s.player, forecast = false) {
  const f = s.factions[p],
    list = owned(s, p)
  const trade = activePowers(s.player).filter((q) => pact(s, p, q) && capital(s, q)).length
  const links = s.local ? access(s, p, undefined, forecast).active : null
  const cost = list.reduce((t, id) => t + s.map[id].units, 0)
  const totals = {
    credits:
      25 +
      5 * list.length +
      Number(f.tech.includes('carbon')) * 6 +
      tradeYield(f) * trade +
      (f.tech.includes('autonomy') ? 20 : 0) -
      Math.ceil(cost / 3) -
      sanctionCost(s, p),
    industry: 10 + list.length + (f.tech.includes('lunar') ? 8 : 0),
    science: 7 + Math.floor(list.length / 2) + (links?.has('cells') ? 5 : 0),
    influence:
      6 +
      (f.tech.includes('networks') ? 8 : 0) +
      (f.tech.includes('accord') ? 6 : 0) +
      (links?.has('culture') ? 4 : 0),
  }
  const tech = f.tech
  if (tech.includes('storage')) totals.industry += 4
  if (tech.includes('stellar')) totals.industry += 12
  if (tech.includes('fiber')) totals.science += 4
  if (tech.includes('cloud')) totals.science += 3 * trade
  if (tech.includes('holo')) totals.influence += 8
  const routes = tech.includes('island') ? supply(s, p) : null
  for (const id of list) {
    const t = forecast ? projectedSite(s.map[id]) : s.map[id]
    provincialIncome(s, id, totals, forecast)
    if (t.buildings.includes('plant') && f.tech.includes('solar')) totals.industry += 3
    if (t.buildings.includes('plant')) {
      if (tech.includes('district')) totals.credits += 4
      if (tech.includes('smallreactor')) totals.science += 4
    }
    if (routes && !routes.has(id)) totals.credits += 3
    if (hasPort(t)) {
      if (tech.includes('hydro')) totals.science += 3
      if (tech.includes('dock')) {
        totals.credits += 5
        totals.industry += 5
      }
    }
    totals.credits += seaIncome(s, id)
    if (t.unrest) totals.credits -= era.recovery.upkeep
    for (const key of t.buildings) {
      const { resource, value } = benefit(t, key, f, t.upgrades.includes(key))
      if (resource) totals[resource] += value
    }
  }
  return totals
}
function log(s, text, id, actor, urgent = false) {
  record(s, 'report', text, { id, actor, urgent })
  ticker(s, text, id, actor, urgent)
}
function ticker(s, text, id, actor, urgent = false) {
  s.feed.unshift({ turn: s.turn, text, id, actor, urgent })
  s.feed.length = Math.min(250, s.feed.length)
}
export const integrationLoad = (s, p = s.player) =>
  s.local ? Math.min(20, 2 * Math.max(0, owned(s, p).length - 3)) : 0
export const integration = (s, id, p = s.player) =>
  25 +
  integrationLoad(s, p) +
  (s.local ? initialForce(id, s.player, s.level) : s.map[id].units) * 4 -
  (s.factions[p].tech.includes('networks') ? 10 : 0) -
  (s.factions[p].tech.includes('civic') ? 8 : 0)
export const retreatLoss = (units, f) => Math.ceil(units / (f.tech.includes('ghost') ? 3 : 2))
function outcomeStats(attack, defense, units, f) {
  const odds = Math.min(1, Math.max(0, (1.2 - defense / attack) / 0.4))
  let losses = Math.min(units - 1, Math.ceil(defense * 0.5))
  if (losses >= 3 && f.tech.includes('medicine')) losses--
  if (losses >= 2 && f.tech.includes('medbots')) losses--
  return { odds, losses }
}
export function power(s, id, p, units, from, divisions, cache, province, tactic) {
  const t = s.map[id],
    f = s.factions[p],
    def = s.factions[t.owner]
  const route = crossing(s, from, id)
  const port = route && s.map[from].owner === p ? bonus(s.map[from], 'port') : 0
  const routes = supply(s, p, cache)
  const group = composition(s.roles, divisions ?? s.map[from]?.roster.slice(0, units) ?? [])
  const defenseGroup = composition(s.roles, t.roster)
  const guards = defenseGroup.guards || 0
  const fort = bonus(t, 'fort') + (t.buildings.includes('fort') && def?.tech.includes('coral') ? 2 : 0)
  const air = cover(s, p, id, routes)
  const supplied = !from || routes.has(from)
  const modifiers = {
    ...lineBonus(s, id, p, from, province),
    ...(s.local ? { fatigue: fatigue(s, from) } : {}),
    screen:
      s.local &&
      from &&
      t.owner &&
      t.owner !== p &&
      veilTier(def) &&
      concealed(s, id, province ?? frontline(s, p, from, id)[0], p, cache)
        ? 15
        : 0,
    guards,
    coastal: route ? (defenseGroup.coastal || 0) * 2 : 0,
    aviation: supplied ? (group.aviation || 0) * (air ? 2 : 1) : 0,
    motor:
      s.local && supplied && !route && group.armor && access(s, p, cache).active.has('motor') ? 15 : 0,
    tactic: tactic === 'breach' ? 25 : tactic === 'push' && !f.tech.includes('command') ? -15 : 0,
    suppression: suppression(s, id, p),
    armor: supplied && !route ? group.armor || 0 : 0,
    artillery: t.owner === id || fort ? (group.artillery || 0) * (f.tech.includes('siege') ? 2 : 1) : 0,
    engineers: fort ? (group.engineers || 0) * 1.5 : 0,
    marines: route ? (group.marines || 0) * (f.tech.includes('landing') ? 3 : 1.5) : 0,
    combined: group.infantry && group.armor && f.tech.includes('combined') ? 15 : 0,
    air,
    intercept: t.owner ? cover(s, t.owner, id, supply(s, t.owner, cache)) : 0,
    alliance: mutualDefense(s, id),
    isolation:
      from && s.map[from].owner === p && !supplied && !f.tech.includes('resupply')
        ? era.air.isolatedAttack
        : 0,
    port,
    support: route?.attack ?? 0,
    lift: route && f.tech.includes('landingcraft') ? 10 : 0,
    precision: f.tech.includes('precision') ? 30 : 0,
    recon: f.scans[id] > s.turn ? scanBonus(f) : 0,
    shields: def?.tech.includes('shields') ? 35 : 0,
    blockade: route?.defense ?? 0,
    fort,
    capital: t.owner === id ? 3 : 0,
  }
  const attack =
    (((units +
      modifiers.aviation +
      modifiers.armor +
      modifiers.marines +
      modifiers.artillery +
      modifiers.engineers) *
      (100 +
        modifiers.flank +
        modifiers.motor +
        modifiers.tactic +
        modifiers.combined +
        port +
        modifiers.air -
        modifiers.isolation +
        modifiers.support +
        modifiers.lift +
        modifiers.precision +
        modifiers.recon)) /
      100) *
    (1 - (modifiers.fatigue || 0) / 100)
  const defense =
    (1 - modifiers.suppression / 100) *
    (((t.units + guards) *
      (100 +
        modifiers.screen +
        modifiers.shields +
        modifiers.blockade +
        modifiers.intercept +
        modifiers.alliance)) /
      100 +
      modifiers.coastal +
      modifiers.field +
      modifiers.fort +
      modifiers.capital)
  return { attack, defense, modifiers, route, ...outcomeStats(attack, defense, units, f) }
}
// Movement and invasion quotes use the same individual crossing prices.
export function marchCost(s, p, from, id, move = false) {
  const extra =
    regions[from].sea.includes(id) &&
    !s.factions[p].tech.includes('logistics') &&
    !crossing(s, from, id).covered
  return (
    (move ? 4 : s.factions[p].tech.includes('skyhook') ? 5 : 10) +
    (extra ? (homeWaters(s, p, from, id) ? 4 : 12) : 0)
  )
}
// Each axis supplies its own attack strength. Weight crossing defenses by
// committed headcount so the same defenders and fort are counted only once.
export function battlePower(s, a, p = s.player, cache) {
  if (!a.support?.length)
    return power(s, a.id, p, a.units, a.from, a.divisions, cache, a.province, a.tactic)
  const fronts = s.local ? battleFronts(s, a, p) : null
  const columns = [a, ...a.support].map(({ from, units, divisions }, i) => {
    const province = fronts?.entries[i].province
    const stats = power(s, a.id, p, units, from, divisions, cache, province)
    return {
      from,
      units,
      credits: marchCost(s, p, from, a.id),
      ...(fronts ? { province } : {}),
      ...stats,
    }
  })
  const sum = (fn) => columns.reduce((v, c) => v + fn(c), 0)
  const units = sum((c) => c.units),
    attack = sum((c) => c.attack) * (1 + (fronts?.pincer || 0) / 100)
  const weighted = (fn) => sum((c) => c.units * fn(c)) / units
  const defense = weighted((c) => c.defense)
  const modifiers = Object.fromEntries(
    Object.keys(columns[0].modifiers).map((key) => [
      key,
      Number(weighted((c) => c.modifiers[key]).toFixed(1)),
    ]),
  )
  if (fronts) modifiers.pincer = fronts.pincer
  for (const key of ['armor', 'marines', 'artillery', 'engineers', 'aviation'])
    modifiers[key] = sum((c) => c.modifiers[key])
  return { attack, defense, modifiers, columns, ...outcomeStats(attack, defense, units, s.factions[p]) }
}
// Previews and execution share this validator, including for every AI order.
export function quote(s, a, p = s.player, cache) {
  const { kind, id, key } = a,
    f = s.factions[p],
    t = s.map[id]
  const cost = { orders: 1 }
  let impact
  const no = (reason) => ({ ok: false, reason, cost })
  if (s.outcome || !f || !capital(s, p)) return no('Campaign over')
  if (s.event !== null && p === s.player) return no('Resolve the cabinet decision')
  if (a.support !== undefined && (kind !== 'attack' || !Array.isArray(a.support)))
    return no('Invalid attack origins')
  if (a.tactic !== undefined) {
    if (!s.local || kind !== 'attack' || a.support?.length || !['breach', 'push'].includes(a.tactic))
      return no('Choose one provincial attack front')
    if (a.tactic === 'breach') cost.munitions = 2
    if (a.tactic === 'push' && !f.tech.includes('combined')) return no('Requires Combined arms')
  }
  if (kind === 'objective') {
    if (p !== s.player || s.objective || !Object.hasOwn(goals, key))
      return no('Choose one regional objective per campaign')
    cost.orders = 0
  } else if (kind === 'research') {
    cost.orders = 0
    if (typeof key !== 'string' || !Object.hasOwn(era.tech, key)) return no('Unknown technology')
    if (f.tech.includes(key)) return no('Already researched')
    const missing = prerequisites(key).filter((k) => !f.tech.includes(k))
    if (missing.length) return no('Requires ' + missing.map((k) => era.tech[k][0]).join(' and '))
    cost.science = sciencePrice(s, p, key)
  } else {
    if (!t) return no('Unknown territory')
    const ally = t.owner === p
    if (kind === 'priority') {
      const group = districts[id],
        i = a.province
      if (!s.local || !ally || !Number.isInteger(i) || !group.includes(i) || s.local.held[i])
        return no('Choose a friendly province')
      const limit = quota(group.filter((j) => !s.local.held[j]).length, veilTier(f))
      if (!limit) return no('Research Field camouflage')
      if (!s.local.priority?.[i] && group.filter((j) => s.local.priority?.[j]).length >= limit)
        return no('Release an existing priority first')
      cost.orders = 0
    } else if (localOrders.has(kind)) {
      const reason = priceLocal(s, a, p, cost)
      if (reason) return no(reason)
    } else if (strikeOrders.has(kind)) {
      if (typeof id !== 'string' || !Object.hasOwn(regions, id)) return no('Unknown territory')
      impact = priceStrike(s, a, p, cost, visible, cache)
      if (typeof impact === 'string') return no(impact)
    } else if (politicalOrders.has(kind)) {
      const reason = pricePolitics(s, a, p, cost)
      if (reason) return no(reason)
    } else if (airOrders.has(kind)) {
      if (!ally) return no('Requires your territory')
      const reason = priceFlight(s, a, cost, cache)
      if (reason) return no(reason)
    } else if (patrolOrders.has(kind)) {
      if (!ally) return no('Requires your territory')
      const reason = pricePatrol(s, a, cost)
      if (reason) return no(reason)
    } else if (constructionOrders.has(kind)) {
      if (!ally) return no('Requires your territory')
      const reason = priceProject(t, f, a, cost)
      if (reason) return no(reason)
    } else
      switch (kind) {
        case 'recruit': {
          if (!ally) return no('Requires your territory')
          const role = key === undefined ? 'infantry' : key
          if (typeof role !== 'string' || !Object.hasOwn(era.troops, role))
            return no('Unknown troop type')
          cost.credits = era.troops[role].credits
          cost.industry =
            era.troops[role].industry - (role !== 'infantry' && f.tech.includes('training') ? 5 : 0)
          if (f.tech.includes('vertical')) cost.credits -= 3
          if (s.local && access(s, p, cache).active.has('provisions')) cost.credits -= 4
          if (role !== 'infantry' && f.tech.includes('micro')) cost.industry -= 4
          if (!f.tech.includes('resupply') && !supply(s, p, cache).has(id)) {
            cost.credits += era.air.extraRecruit.credits
            cost.industry += era.air.extraRecruit.industry
          }
          break
        }
        case 'move':
        case 'attack': {
          if ((kind === 'move') !== ally) return no('Check control')
          if (pact(s, p, t.owner))
            return no(s.allies[p] === t.owner ? 'Defensive alliance in force' : 'Trade pact in force')
          const origins = new Set()
          const columns = [a, ...(a.support || [])]
          cost.orders = ally && f.tech.includes('mobility') ? 0 : columns.length
          cost.credits = 0
          for (const column of columns) {
            const { from, units, divisions } = column ?? {}
            const src = s.map[from]
            if (!src || src.owner !== p || !regions[from].near.includes(id))
              return no('No adjacent origin')
            if (origins.has(from)) return no('Choose each origin once')
            if (
              column.province !== undefined &&
              (!s.local || ally || !frontline(s, p, from, id).includes(column.province))
            )
              return no('Choose a reachable frontier province')
            origins.add(from)
            if (!Number.isInteger(units) || units < 1 || units >= src.units)
              return no('Leave at least one division')
            if (!validDetachment(src, units, divisions))
              return no('Select available divisions at the origin')
            cost.credits += marchCost(s, p, from, id, ally)
          }
          break
        }
        case 'join':
          if (t.owner || !regions[id].near.some((n) => s.map[n].owner === p))
            return no('Requires an independent neighbor')
          if (s.local && districts[id].some((i) => s.local.held[i]))
            return no('Contested provinces prevent integration')
          cost.influence = integration(s, id, p)
          break
        case 'scan':
          if (ally || f.scans[id] > s.turn) return no('Already covered')
          cost.credits = (f.tech.includes('drones') ? 4 : 8) - (f.tech.includes('telemetry') ? 2 : 0)
          break
        default:
          return no('Unknown order')
      }
  }
  for (const [k, v] of Object.entries(cost))
    if (f[k] < v) return no(k === 'orders' ? 'Need more orders' : 'Need ' + (v - f[k]) + ' more ' + k)
  return impact ? { ok: true, cost, impact } : { ok: true, cost }
}
// Preview a deliberate loss of supply with the same order resolver used to commit it.
export function supplyRisk(s, a) {
  const t = s.map[a.id]
  if (!t || t.owner !== s.player) return []
  const stopsAir =
    t.wing?.kind === 'airlift' &&
    (airOrders.has(a.kind) || (a.kind === 'demolish' && a.key === 'airfield'))
  const stopsSea = t.patrol && (patrolOrders.has(a.kind) || (a.kind === 'demolish' && a.key === 'port'))
  if (!stopsAir && !stopsSea) return []
  const next = structuredClone(s)
  if (!execute(next, a).ok) return []
  const after = supply(next)
  return [...supply(s).keys()].filter((id) => !after.has(id))
}
export function execute(s, a, p = s.player) {
  const q = quote(s, a, p)
  if (!q.ok) {
    if (p === s.player) orderEvent(s, p, a, q)
    return q
  }
  const objectiveBefore = goalStatus(s)
  const { id, key, units, kind } = a,
    t = s.map[id],
    f = s.factions[p],
    old = t?.owner
  const tracked = recording(s)
  const changesSupply =
    tracked &&
    ['attack', 'join', 'airlift', 'cover', 'standDown', 'recall', 'deploy', 'demolish'].includes(kind)
  const previousRoutes = changesSupply
    ? [...new Set([p, old].filter(Boolean))].map((q) => [q, supply(s, q)])
    : []
  const priorCapital = tracked && old && kind === 'attack' ? capital(s, old) : null
  const invitation = s.proposal
  for (const [k, v] of Object.entries(q.cost)) f[k] -= v
  let text, won, contact
  if (kind === 'priority') {
    const priority = (s.local.priority ??= {})
    const i = a.province
    if (priority[i]) delete priority[i]
    else priority[i] = true
    text =
      provinces[i].name +
      (priority[i] ? ' · Concealment priority set.' : ' · Automatic concealment restored.')
  } else if (localOrders.has(kind)) {
    if (kind === 'liberate') setStrength(s, id, t.units - (a.second === undefined ? 1 : 2))
    text = localAction(s, a, p)
  } else if (strikeOrders.has(kind)) {
    text = resolveStrike(s, a, p, q.impact)
  } else if (politicalOrders.has(kind)) {
    text = sign(s, a, p, q.cost)
    if (kind === 'alliance' && p !== s.player) ticker(s, text, id, p)
  } else if (airOrders.has(kind)) {
    text = fly(s, a)
    if (p !== s.player && kind === 'cover' && s.map[key].owner === s.player) ticker(s, text, key, p)
  } else if (patrolOrders.has(kind)) {
    text = assign(s, a)
    if (p !== s.player && s.map[key]?.owner === s.player)
      ticker(s, text, key, p, mission(s, id, key) === 'blockade')
  } else if (constructionOrders.has(kind)) {
    if (kind === 'demolish' && key === 'airfield') t.wing = null
    if (kind === 'demolish' && key === 'port') t.patrol = null
    text = operate(t, f, a) + ' in ' + name(id) + '.'
  } else
    switch (kind) {
      case 'objective':
        s.objective = { key, earned: null }
        text =
          'Committed to ' + goals[key] + '. Hold the required territories through the end of a turn.'
        break
      case 'research':
        f.tech.push(key)
        text = name(p) + ' developed ' + era.tech[key][0] + '.'
        if (s.local && orderResearch[key]) text += ' Forecast · ' + orders(s, p) + ' orders next turn.'
        break
      case 'recruit': {
        const n = troopBatch(f, t, key)
        setStrength(s, id, t.units + n, key)
        text =
          n +
          ' ' +
          era.troops[key ?? 'infantry'].name.toLowerCase() +
          ' divisions raised in ' +
          name(id) +
          '.'
        break
      }
      case 'move':
        contact = resolveFormation(s, formation(s, a), false, 0, 0)
        text = units + ' divisions transferred to ' + name(id) + '.'
        break
      case 'scan':
        f.scans[id] = s.turn + (f.tech.includes('telemetry') ? 4 : 3)
        text =
          'Reconnaissance over ' +
          name(id) +
          ' will support attacks for ' +
          (f.scans[id] - s.turn) +
          ' turns.'
        break
      case 'join':
        settle(s, id)
        t.owner = p
        text = name(id) + ' joined ' + name(p) + ' by treaty.'
        break
      case 'attack': {
        const forecast = battlePower(s, a, p)
        const committed = units + (a.support ?? []).reduce((n, col) => n + col.units, 0)
        const { attack, defense, losses } = forecast
        hostilities(s, p, old)
        won = attack * (0.8 + 0.4 * rand(s)) >= defense
        const attackLoss = won ? losses : retreatLoss(committed, f)
        const plan = s.local && won ? advancePlan(s, a, p) : null
        const advance = plan && !plan.takes
        const defenseLoss = won && !advance ? t.units : Math.min(t.units - 1, Math.floor(attack * 0.4))
        contact = resolveFormation(s, formation(s, a), won, attackLoss, defenseLoss, advance)
        contact.forecast = forecast
        if (advance) {
          occupy(s, plan, p)
          contact.gains = plan.gains
          text =
            name(p) +
            ' advanced in ' +
            name(id) +
            ' · ' +
            plan.gains.map((i) => provinces[i].name).join(', ') +
            '. ' +
            (plan.held + plan.gains.length) +
            ' of ' +
            plan.majority +
            ' needed for control.'
        } else if (won) {
          const lost = t.queue.length
          t.queue = []
          const fleet = t.patrol
          clearAirlifts(s, id, old)
          t.wing = null
          t.patrol = null
          t.owner = p
          settle(s, id, old && !capital(s, old) ? old : null)
          t.unrest = era.recovery.unrest
          text =
            name(p) +
            ' captured ' +
            name(id) +
            (old && old !== id ? ' from ' + name(old) : '') +
            ' with ' +
            t.units +
            ' divisions remaining.'
          if (fleet) text += ' The local fleet stood down.'
          if (lost) text += ' Unfinished construction was lost.'
          if (old && !capital(s, old)) {
            withdraw(s, old)
            text += ' ' + name(old) + ' has fallen.'
          }
        } else {
          text =
            name(id) +
            ' held. ' +
            name(p) +
            ' lost ' +
            attackLoss +
            (attackLoss === 1 ? ' division.' : ' divisions.')
        }
        if (contact.columns)
          text +=
            ' Joint attack from ' +
            contact.columns.map((c) => name(c.from) + ' (' + c.sent.length + ')').join(', ') +
            ' · ' +
            q.cost.orders +
            ' orders.' +
            (forecast.modifiers.pincer ? ' Pincer +10%.' : '')
        break
      }
    }
  if (a.tactic) text += a.tactic === 'breach' ? ' · Breach' : ' · Breakthrough'
  if (s.local) {
    if (kind === 'attack') spendReadiness(s, a, contact.result === 'captured')
    if (kind === 'join' || contact?.result === 'captured') deployPosts(s, id)
    regroup(s, id)
    if (a.from) regroup(s, a.from)
    for (const col of a.support || []) regroup(s, col.from)
  }
  if (
    p === s.player ||
    old === s.player ||
    kind === 'attack' ||
    strikeOrders.has(kind) ||
    kind === 'join'
  )
    ticker(s, text, id || capital(s, p), p, old === s.player && p !== s.player)
  orderEvent(s, p, a, { text, ok: true, cost: q.cost, contact, impact: q.impact }, old)
  if (invitation && !s.proposal && !['decline', 'alliance'].includes(kind))
    record(s, 'report', name(invitation.from) + ' withdrew its offer.', { actor: invitation.from })
  if (priorCapital === id && won && t.owner !== old && capital(s, old)) {
    const next = capital(s, old)
    record(s, 'report', name(old) + ' moved its capital to ' + name(next) + '.', {
      actor: old,
      id: next,
    })
  }
  for (const [owner, before] of previousRoutes) {
    const now = supply(s, owner)
    for (const place of owned(s, owner)) {
      if (
        now.has(place) !== before.has(place) ||
        (place === id && old !== owner && t.owner === owner && (won || kind === 'join'))
      ) {
        record(
          s,
          'supply',
          name(place) + (now.has(place) ? ' connected to supply.' : ' is isolated.'),
          { actor: owner, id: place, hidden: owner !== s.player },
        )
      }
    }
  }
  if (kind !== 'objective') reportProgress(s, objectiveBefore, log)
  if (kind === 'join' || kind === 'attack') check(s, p)
  return { ok: true, text, won, contact, cost: q.cost, impact: q.impact }
}
export function controlTarget(s) {
  return s.extended || s.turnLimit > era.turns ? ids.length : era.target
}
export function extendCampaign(s, limit) {
  if (
    s.extended ||
    s.outcome ||
    s.event !== null ||
    !era.turnLimits.includes(limit) ||
    limit <= s.turnLimit
  )
    return false
  s.turnLimit = limit
  record(
    s,
    'system',
    'Campaign extended to turn ' + limit + '. The standings decide the winner at the deadline.',
    { actor: s.player },
  )
  return true
}
function check(s, p, deadline = false) {
  const target = controlTarget(s)
  const victory = owned(s, p).length >= target
  const eliminated = !capital(s, s.player)
  if (eliminated || victory || deadline) {
    const winner = deadline ? ranking(s)[0].p : p
    s.outcome = {
      winner,
      reason: eliminated
        ? 'Your last territory fell.'
        : deadline
          ? 'Time limit reached. Territories, divisions and technologies decide the standings.'
          : target === ids.length
            ? name(winner) + ' controls the world.'
            : name(winner) + ' reached the control target.',
    }
    record(s, 'system', 'Campaign ended. ' + name(winner) + ' won. ' + s.outcome.reason, {
      actor: winner,
      phase: 'result',
    })
  }
}
export function continueWorld(s) {
  if (s.outcome?.winner !== s.player || s.extended || owned(s).length === ids.length) return false
  s.extended = true
  s.outcome = null
  record(s, 'system', 'Continuing to world conquest.', { phase: 'continue' })
  return true
}
// Select useful specialists, but put line infantry first in the order of march.
export function recommend(s, from, id, n, routes = supply(s, s.map[from].owner)) {
  const t = s.map[id],
    sea = regions[from].sea.includes(id),
    fort = t.buildings.includes('fort')
  const weights = {
    infantry: 1,
    armor: !sea && routes.has(from) ? 3 : 0,
    artillery: fort || t.owner === id ? 3 : 0,
    marines: sea ? 4 : 0,
    engineers: fort ? 4 : t.unrest ? 1 : 0,
    guards: -1,
    aviation: routes.has(from) ? 3 : 0,
    coastal: -1,
  }
  const score = (code) => weights[s.roles[code] ?? 'infantry']
  const group = s.map[from].roster
    .slice()
    .sort((a, b) => score(b) - score(a))
    .slice(0, n)
  return group.sort((a, b) => score(a) - score(b))
}
function ai(s, p) {
  const f = s.factions[p],
    mode = majorIds.indexOf(p) % 3
  // Reserve science for the next project, including expensive prerequisites.
  const priorities = [
    [
      'sensors',
      'precision',
      'robotics',
      'training',
      'combined',
      'shields',
      'siege',
      'logistics',
      'medicine',
    ],
    [
      'grid',
      'robotics',
      'logistics',
      'sensors',
      'networks',
      'finance',
      'training',
      'precision',
      'autonomy',
    ],
    [
      'robotics',
      'sensors',
      'grid',
      'logistics',
      'precision',
      'medicine',
      'training',
      'landing',
      'shields',
    ],
  ]
  const airResearch =
    mode === 1
      ? ['bunkers', 'jamming', 'shelters']
      : ['magazines', mode === 0 ? 'range' : 'fabrication']
  const key = [
    ...priorities[mode],
    ...airResearch,
    ...(s.local
      ? [
          ['camouflage', 'multispectral', 'micro', 'print', 'ghost', 'silence', 'adaptive', 'radar'],
          [
            'camouflage',
            'silence',
            'medicine',
            'vertical',
            'carbon',
            'mycelium',
            'adaptive',
            'multispectral',
            'radar',
          ],
          [
            'camouflage',
            'multispectral',
            'fabrication',
            'relay',
            'lunar',
            'silence',
            'adaptive',
            'radar',
          ],
        ][mode]
      : []),
    ...Object.keys(era.tech).filter((k) => s.local || !era.branches.at(-1)[3].includes(k)),
  ].find((k) => !f.tech.includes(k) && prerequisites(k).every((req) => f.tech.includes(req)))
  if (key && f.science >= sciencePrice(s, p, key)) execute(s, { kind: 'research', key }, p)
  // Each staff sets aside part of its calendar for consolidation.
  const interval = { Relaxed: 4, Standard: 3, Veteran: 1, [reality]: 3 }[s.level]
  // Veteran staffs in provincial campaigns may attack other powers in
  // two months out of three. Independent neighbors remain available.
  const phase = s.turn + majorIds.indexOf(p)
  let invasion =
    s.turn >= 3 && (s.local && s.level === 'Veteran' ? phase % 3 !== 2 : phase % interval === 0)
  const budget = { Relaxed: 1, Standard: 2, Veteran: 3 }[s.level] ?? 2
  const plan = coalition(s, p)
  // After recent fighting, a sanctioned rival can spend an order to retaliate.
  const counter =
    sanctionTurns(s, s.player, p) &&
    embargo(s, p, s.player) &&
    execute(s, { kind: 'sanction', id: capital(s) }, p).ok
  const signed = !counter && plan && execute(s, plan.a, p).ok
  if (signed && plan.threat === s.player)
    log(
      s,
      name(p) + ' and ' + name(s.allies[p]) + ' have allied against your expansion.',
      plan.a.id,
      p,
      true,
    )
  const respite = s.local && s.level === 'Relaxed' && headStart(s.player, s.level) && s.turn <= 10
  // Provincial AI plans against its opening allocation. Classic keeps its
  // original research priority timing. Diplomacy already paid its order.
  const spent = Number(!!(signed || counter))
  const extra = (s.local ? f.orders + spent : orders(s, p)) - 3
  const allowance = budget + (s.local && s.level === 'Relaxed' ? Math.floor(extra / 2) : extra) - spent
  for (let i = 0; i < allowance && !s.outcome; i++) {
    const approaches = new Map()
    const choices = []
    // Executing an order can move a capital, open a route or cut one.
    // Never reuse these forecasts on the next order, even for this power.
    const cache = new Map()
    const routes = supply(s, p, cache)
    function offer(a, score) {
      if (quote(s, a, p, cache).ok) choices.push({ a, score: score + rand(s) * 1.5 })
    }
    for (const from of owned(s, p)) {
      const src = s.map[from],
        adj = regions[from].near
      if (s.local && i === 0 && s.turn % 4 === 0 && src.units > 4) {
        const province = districts[from].find((j) => s.local.held[j])
        if (province != null) {
          const order = { kind: 'liberate', id: from, province }
          const second = reliefTargets(s, province)[0]
          if (second != null && f.munitions && f.credits >= 24) order.second = second
          offer(order, 9)
        }
      }
      const front = adj.filter(
        (id) =>
          s.map[id].owner !== p &&
          !(respite && s.map[id].owner === s.player) &&
          !pact(s, p, s.map[id].owner),
      )
      const threat = front.some(
        (id) => s.map[id].owner && estimatedStrength(s, id, p, cache) >= src.units,
      )
      if (
        src.unrest &&
        !routes.has(from) &&
        src.units < era.recovery.garrison &&
        !src.buildings.includes('forum')
      )
        offer({ kind: 'relief', id: from }, 6.8)
      if (front.length) {
        const score = (src.units < 6 ? 7 : 3) + (threat ? 2 : 0)
        // Retain line infantry in small garrisons. Prepare specialists for the local front.
        const role =
          s.local && threat && front.some((n) => regions[from].sea.includes(n))
            ? 'coastal'
            : s.local && airfield(src) && routes.has(from) && !threat
              ? 'aviation'
              : src.unrest
                ? 'engineers'
                : threat
                  ? 'guards'
                  : front.some((id) => regions[from].sea.includes(id))
                    ? 'marines'
                    : front.some((id) => s.map[id].owner === id || s.map[id].buildings.includes('fort'))
                      ? 'artillery'
                      : 'armor'
        const specialist = { kind: 'recruit', id: from, key: role }
        const train =
          s.turn > 2 &&
          src.units >= 4 &&
          (composition(s.roles, src.roster)[role] || 0) < 3 &&
          quote(s, specialist, p, cache).ok
        offer(train ? specialist : { kind: 'recruit', id: from }, score)
        if (threat) offer({ kind: 'build', key: 'fort', id: from }, 6.5)
      }
      // Rivals can soften a defended front, but only during an existing war.
      if (invasion && i === 0 && routes.has(from) && !s.strikes.some((a) => a.from === from)) {
        for (const id of front) {
          const target = s.map[id]
          if (!target.owner || (s.local && !visible(s, id, p)) || target.units < 3) continue
          const conflict = embargo(s, p, target.owner)
          if (conflict < 2) continue
          const kind = airfield(src) && f.munitions >= 3 ? 'bomb' : 'drone'
          const strike = { kind, from, id }
          if (quote(s, strike, p, cache).impact?.loss)
            choices.push({ a: strike, score: target.units >= src.units ? 8.5 : 6.5 })
        }
      }
      if (airfield(src)) {
        const plan = flightPlan(s, from, routes)
        if (plan) offer(plan, plan.kind === 'airlift' ? 9 : 7.5)
      }
      if (regions[from].sea.length) {
        const underAttack = blockaders(s, from)
        if (hasPort(src)) {
          // Contest an incoming blockade first. Keep an existing assignment otherwise.
          const gap = regions[from].sea.find(
            (n) => s.map[n].owner === p && routes.has(n) !== routes.has(from),
          )
          const destination =
            mission(s, from, src.patrol) === 'contested'
              ? null
              : (underAttack[0] ??
                gap ??
                (!src.patrol &&
                  (regions[from].sea.find((id) => mission(s, from, id, true) === 'blockade') ||
                    regions[from].sea[0])))
          if (destination)
            offer({ kind: 'deploy', id: from, key: destination }, underAttack.length || gap ? 9 : 7.8)
        } else if (
          underAttack.length ||
          regions[from].sea.some((n) => s.map[n].owner === p && routes.has(n) !== routes.has(from))
        )
          offer({ kind: 'build', key: 'port', id: from }, 7.5)
      }
      if (i === 0 && !src.queue.length && s.turn % 3 === 1) {
        const cycle = ['lab', 'factory', 'forum', 'bank']
        const key = cycle[(Math.floor(s.turn / 3) + mode) % cycle.length]
        offer({ kind: 'build', key, id: from }, 6)
        if (s.turn > 4) {
          if (front.some((id) => regions[from].sea.includes(id)))
            offer({ kind: 'build', key: 'port', id: from }, 6.6)
          if (
            routes.has(from) &&
            front.length &&
            (threat || from === p) &&
            !adj.some((n) => s.map[n].owner === p && airfield(s.map[n]))
          )
            offer({ kind: 'build', id: from, key: 'airfield' }, 6.9)
          if (threat) offer({ kind: 'build', key: 'barracks', id: from }, 6.7)
          if (src.buildings.filter((k) => era.buildings[k].resource).length === 2)
            offer({ kind: 'build', key: 'plant', id: from }, 6.4)
          for (const key of src.buildings)
            offer({ kind: 'upgrade', key, id: from }, key === 'fort' && threat ? 7.8 : 7.1)
        }
      }
      for (const id of front) {
        const t = s.map[id],
          units = src.units - (threat ? 4 : 2)
        if (!t.owner) offer({ kind: 'join', id }, mode === 1 ? 9 : 7)
        if (units < 2 || (t.owner && !invasion)) continue
        const divisions = recommend(s, from, id, units, routes)
        let province, tactic
        if (s.local) {
          const targets = frontline(s, p, from, id)
          const view = picture(s, id, p)
          province =
            targets.find((j) => view.known(j) && produces(s, j)) ??
            targets.find((j) => view.known(j)) ??
            targets[0]
          if (view.masked.size && allowance - i >= 2 && !(f.scans[id] > s.turn))
            offer({ kind: 'scan', id }, 8.3)
        }
        const known = !s.local || visible(s, id, p)
        const chance = () =>
          known
            ? power(s, id, p, units, from, divisions, cache, province, tactic).odds
            : fieldOdds(s, p, { id, from, units, tactic }, cache)
        let odds = chance()
        if (s.local) {
          if (odds < 0.56 && f.munitions >= 2) tactic = 'breach'
          else if (odds > 0.94 && f.tech.includes('combined') && districts[id].length >= 6)
            tactic = 'push'
          if (tactic) odds = chance()
        }
        if (t.owner && allowance - i >= 2) {
          if (!approaches.has(id)) approaches.set(id, [])
          approaches.get(id).push({ from, units, odds, divisions })
        }
        if (odds < (known ? 0.56 : 0.65)) continue
        const aggression = t.owner ? (mode === 0 ? 1 : -1) : 0
        offer(
          { kind: 'attack', from, id, units, divisions, ...(s.local ? { province, tactic } : {}) },
          6 + odds + aggression - fatigue(s, from) / 20 - (s.turn < 4 && t.owner ? 4 : 0),
        )
      }
      if (!front.length && src.units >= 4) {
        const id = adj.find(
          (n) => s.map[n].owner === p && regions[n].near.some((k) => s.map[k].owner !== p),
        )
        if (id) offer({ kind: 'move', from, id, units: src.units - 1 }, 5)
      }
    }
    // Concentrate only where no single formation is likely to succeed.
    for (const [id, axes] of approaches) {
      if (axes.length < 2 || axes.some((c) => c.odds >= 0.56)) continue
      const [lead, ...others] = axes.sort((a, b) => b.units - a.units)
      const support = []
      for (const { from, units, divisions } of others.slice(0, allowance - i - 1)) {
        support.push({ from, units, divisions })
        const a = {
          kind: 'attack',
          id,
          from: lead.from,
          units: lead.units,
          divisions: lead.divisions,
          support,
        }
        const odds =
          !s.local || visible(s, id, p) ? battlePower(s, a, p, cache).odds : fieldOdds(s, p, a, cache)
        if (odds >= 0.62 && quote(s, a, p, cache).ok) {
          offer(a, 7 + odds + (mode === 0 ? 1 : 0) - (s.turn < 4 ? 4 : 0))
          break
        }
      }
    }
    if (!choices.length) break
    const chosen = choices.sort((a, b) => b.score - a.score)[0].a
    if (chosen.kind === 'attack' && s.map[chosen.id].owner) invasion = false
    if (execute(s, chosen, p).ok) i += chosen.support?.length || 0
  }
}
export const events = [
  [
    'Energy shock',
    'A fuel shortage has reached your ports. Which reserve should the cabinet release?',
    [
      ['Export fuel', 'credits', 45],
      ['Supply factories', 'industry', 25],
    ],
  ],
  [
    'Research summit',
    'An international forum offers to host your delegation. Choose its focus.',
    [
      ['Fund exchanges', 'science', 28],
      ['Build ties', 'influence', 24],
    ],
  ],
  [
    'New trade corridor',
    'A regional transit deal is ready to sign. Choose your concession.',
    [
      ['Collect tariffs', 'credits', 60],
      ['Open borders', 'influence', 30],
    ],
  ],
]
export function decide(s, i) {
  if (s.event === null || s.outcome || ![0, 1].includes(i)) return
  const [label, res, n] = events[s.event][2][i]
  s.factions[s.player][res] += n
  s.event = null
  log(s, label + ' selected. Gained ' + n + ' ' + res + '.', capital(s), s.player)
}
export function endTurn(s) {
  if (s.outcome || s.event !== null) return
  record(s, 'system', 'End turn · Rival orders begin.', { actor: s.player })
  const before = supply(s)
  s.history.push(owned(s).length)
  const enemies = majorIds.filter((p) => p !== s.player && capital(s, p))
  // Rotate initiative, preserving deterministic replays across save/load.
  const n = s.turn % Math.max(1, enemies.length)
  for (const p of [...enemies.slice(n), ...enemies.slice(0, n)]) {
    if (capital(s, p)) ai(s, p)
    if (s.outcome) return
  }
  if (s.turn >= s.turnLimit && !s.extended) {
    check(s, s.player, true)
    return
  }
  // Resolve simultaneous works after invasions, before collecting the next month's yields.
  const objectiveBefore = goalStatus(s)
  const completed = []
  for (const id of ids) {
    const t = s.map[id]
    if (!t.owner) continue
    const facility = advanceProject(t)
    if (facility)
      record(s, 'construction', facility + ' completed in ' + name(id) + '.', {
        id,
        actor: t.owner,
        hidden: t.owner !== s.player,
      })
    else if (t.queue.length)
      record(
        s,
        'construction',
        name(id) +
          ' · ' +
          era.buildings[t.queue[0].key].name +
          ' · ' +
          t.queue[0].remaining +
          (t.queue[0].remaining === 1 ? ' turn left.' : ' turns left.'),
        { id, actor: t.owner, hidden: t.owner !== s.player },
      )
    if (facility && t.owner === s.player)
      completed.push({ id, text: facility + ' completed in ' + name(id) + '.' })
  }
  const beforeWorks = s.local && recording(s) ? access(s).active : null
  develop(s)
  if (beforeWorks) {
    const after = access(s).active
    for (const c of chains)
      if (after.has(c.key) !== beforeWorks.has(c.key))
        record(s, 'economy', c.name + (after.has(c.key) ? ' online · ' + c.effect : ' offline.'), {
          actor: s.player,
        })
  }
  const incomePlayer = income(s)
  for (const p of activePowers(s.player)) {
    if (!capital(s, p)) continue
    const f = s.factions[p],
      delta = { ...income(s, p), ...reserves(f, s.turn) }
    for (const r of Object.keys(delta)) {
      delta[r] = Math.max(-f[r], delta[r])
      f[r] += delta[r]
    }
    if (recording(s))
      record(s, 'economy', 'Income · ' + amounts(delta), { actor: p, hidden: p !== s.player })
    recover(s, p, log)
    f.orders = orders(s, p)
  }
  reportProgress(s, objectiveBefore, log)
  rewardObjective(s, log)
  s.strikes = []
  if (s.local) delete s.local.assaults
  s.turn++
  record(
    s,
    'system',
    'Turn ' + s.turn + ' begins. ' + s.factions[s.player].orders + ' orders available.',
    { actor: s.player, closedTurn: s.turn - 1 },
  )
  nextDiplomacy(s, log)
  const routes = supply(s)
  for (const home of owned(s)) {
    if (before.has(home) && !routes.has(home))
      ticker(s, name(home) + ' has lost supply. Open a route or send an airlift.', home, s.player)
  }
  for (const home of owned(s)) {
    for (const other of blockaders(s, home)) {
      const key = [s.player, s.map[other].owner].sort().join('-')
      if (s.pacts[key] === s.turn)
        log(s, 'Pact expired. ' + name(other) + ' is blockading ' + name(home) + '.', home, s.player)
    }
  }
  if (s.turn % 5 === 0) s.event = (s.turn / 5 - 1) % events.length
  if (s.event !== null) record(s, 'report', 'Cabinet decision · ' + events[s.event][0])
  for (const c of completed) {
    ticker(s, c.text, c.id, s.player)
  }
  const danger = s.feed.find((e) => e.turn === s.turn - 1 && e.urgent)
  if (!danger && completed.length === 1) return
  ticker(
    s,
    danger?.text ??
      (completed.length
        ? completed.length + ' construction projects completed.'
        : 'Turn ' +
          s.turn +
          ' begins. ' +
          incomePlayer.credits +
          ' credits received. ' +
          s.factions[s.player].orders +
          ' orders available.'),
    danger?.id || capital(s),
    s.player,
  )
}
