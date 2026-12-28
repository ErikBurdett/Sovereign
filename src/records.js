import { maxOrders } from './orders.js'
import { provinces } from './provinces.js'
import { ids, modern, regions } from './modern.js'

const count = (n) => Number.isSafeInteger(n) && n >= 0
const nation = (id) => typeof id === 'string' && Object.hasOwn(regions, id)
const pairMap = (m) => m !== null && typeof m === 'object' && !Array.isArray(m)
const turn = (t) => count(t) && t > 0
const seed = (n) => count(n) && n <= 0xffffffff
import { levels } from './strength.js'
const values = ['credits', 'industry', 'science', 'influence', 'orders']

// Validate persisted values before using them in UI, calculations or allocations.
// The solo player controls local files. This is not an authorization boundary.
export function validCampaign(s, powers, eventCount) {
  if (
    !levels.includes(s.level) ||
    !turn(s.turn) ||
    !seed(s.seed) ||
    (s.startSeed !== undefined && !seed(s.startSeed)) ||
    (s.event !== null && (!count(s.event) || s.event >= eventCount)) ||
    (s.outcome !== null &&
      (!powers.includes(s.outcome?.winner) ||
        typeof s.outcome.reason !== 'string' ||
        s.outcome.reason.length > 500)) ||
    !pairMap(s.map) ||
    Object.keys(s.map).length !== ids.length ||
    !s.history.every((n) => count(n) && n <= ids.length) ||
    s.feed.length > 250 ||
    !s.feed.every(
      (e) =>
        turn(e?.turn) &&
        typeof e.text === 'string' &&
        e.text.length <= 4096 &&
        (e.id == null || nation(e.id)) &&
        (e.actor == null || nation(e.actor)),
    )
  )
    return false
  return powers.every((p) => {
    const f = s.factions[p]
    return (
      values.every((k) => count(f[k])) &&
      f.orders <= (s.sandbox === true && p === s.player ? 99 : maxOrders) &&
      pairMap(f.scans) &&
      Object.entries(f.scans).every(([id, until]) => nation(id) && turn(until)) &&
      Array.isArray(f.tech) &&
      new Set(f.tech).size === f.tech.length
    )
  })
}

const date = (t) => typeof t === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(t)
const score = (r) => nation(r?.p) && count(r.units) && count(r.tech) && count(r.land)
export function validArchive(item) {
  return (
    typeof item?.id === 'string' &&
    /^[a-zA-Z0-9-]{10,60}$/.test(item.id) &&
    nation(item.player) &&
    levels.includes(item.level) &&
    date(item.started) &&
    date(item.latest) &&
    (!item.score ||
      (score(item.score) &&
        turn(item.score.turn) &&
        count(item.score.rank) &&
        (!item.score.winner || nation(item.score.winner))))
  )
}

function validFrame(f) {
  return (
    Array.isArray(f.board) &&
    f.board.every(score) &&
    pairMap(f.owners) &&
    (f.held === undefined ||
      (pairMap(f.held) &&
        Object.entries(f.held).every(
          ([key, v]) => String(+key) === key && !!provinces[key] && nation(v),
        ))) &&
    Object.entries(f.owners).every(([id, owner]) => nation(id) && nation(owner)) &&
    (!f.winner || nation(f.winner)) &&
    (!f.wallet ||
      Object.entries(f.wallet).every(
        ([key, n]) => [...values, 'kits', 'munitions'].includes(key) && count(n),
      ))
  )
}

const tracks = (list) =>
  Array.isArray(list) && list.every((k) => typeof k === 'string' && /^[A-Z]{3}-\d+$/.test(k))
function column(c) {
  return nation(c?.from) && tracks(c.origin) && tracks(c.sent) && count(c.attackLoss)
}
function replay(c) {
  return (
    nation(c.from) &&
    nation(c.to) &&
    nation(c.attacker) &&
    (c.defender == null || nation(c.defender)) &&
    turn(c.turn) &&
    tracks(c.sent) &&
    tracks(c.target) &&
    count(c.attackLoss) &&
    count(c.defenseLoss) &&
    ['repelled', 'captured', 'transferred', 'advanced'].includes(c.result) &&
    (c.columns
      ? Array.isArray(c.columns) && c.columns.length > 0 && c.columns.every(column)
      : tracks(c.origin)) &&
    (!c.roles ||
      Object.values(c.roles).every((k) => typeof k === 'string' && Object.hasOwn(modern.troops, k))) &&
    (!c.forecast || [c.forecast.attack, c.forecast.defense, c.forecast.odds].every(Number.isFinite))
  )
}

function validEvent(e) {
  if (
    !turn(e?.turn) ||
    typeof e.text !== 'string' ||
    typeof e.kind !== 'string' ||
    (e.input != null && typeof e.input !== 'string') ||
    (e.time != null && !date(e.time)) ||
    (e.closedTurn != null && !turn(e.closedTurn)) ||
    (e.frame && !validFrame(e.frame)) ||
    (e.contact && !replay(e.contact)) ||
    (e.cost && !Object.values(e.cost).every(Number.isFinite))
  )
    return false
  if (e.failed || !e.action) return true
  const a = e.action
  if (
    !nation(e.actor) ||
    (e.counterpart != null && !nation(e.counterpart)) ||
    (a.id != null && !nation(a.id)) ||
    (a.from != null && !nation(a.from)) ||
    (a.units != null && !count(a.units)) ||
    (a.support &&
      (!Array.isArray(a.support) || !a.support.every((c) => nation(c?.from) && count(c.units))))
  )
    return false
  if (e.battle && (!count(e.battle.attackLoss) || !count(e.battle.defenseLoss))) return false
  if (e.impact && (!count(e.impact.loss) || ![0, 10, 25].includes(e.impact.suppression))) return false
  if (['attack', 'move', 'drone', 'bomb'].includes(a.kind) && (!a.from || !a.id)) return false
  return true
}

// Preserve event indices. Rewind and replay refer to positions in the original log.
export function readEvent(row) {
  if (validEvent(row)) return row
  return {
    kind: 'report',
    turn: turn(row?.turn) ? row.turn : 1,
    text: 'An unreadable local record was skipped.',
  }
}
