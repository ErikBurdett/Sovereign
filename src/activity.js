import { capital } from './world.js'

// Keep history outside the deterministic save. Forecasts and cloned states have no listener.
const sinks = new WeakMap()
export function observe(s, write) {
  sinks.set(s, write)
  return () => sinks.delete(s)
}
export const recording = (s) => sinks.has(s)
export function record(s, kind, text, meta = {}) {
  sinks.get(s)?.({ turn: s.turn, kind, text, ...meta })
}
export function orderEvent(s, p, a, result, old) {
  if (!recording(s)) return
  const { id, kind, key } = a
  const own = p === s.player
  const hidden = !(
    own ||
    ['attack', 'bomb', 'drone', 'join', 'alliance', 'trade', 'sanction', 'lift'].includes(kind) ||
    old === s.player ||
    (['deploy', 'cover'].includes(kind) && s.map[key]?.owner === s.player)
  )
  const action = { ...a }
  if (!own && old !== s.player) {
    delete action.divisions
    if (action.support) action.support = action.support.map(({ from, units }) => ({ from, units }))
  }
  // Publish engagement totals without exposing enemy rosters or orders.
  const c = result.contact
  const battle =
    kind === 'attack' && c
      ? {
          won: c.result === 'captured' || c.result === 'advanced',
          ...(c.gains ? { gains: c.gains } : {}),
          attackLoss: c.attackLoss,
          defenseLoss: c.defenseLoss,
        }
      : undefined
  record(s, own ? 'order' : 'ai', result.text || result.reason, {
    actor: p,
    id,
    action,
    source: a.from || capital(s, p),
    counterpart: ['deploy', 'cover', 'airlift'].includes(kind) ? s.map[key]?.owner : old,
    contact: own || old === s.player ? result.contact : undefined,
    battle,
    impact: result.impact,
    cost: result.ok ? result.cost : undefined,
    failed: !result.ok,
    hidden,
  })
}
export const signed = (n) => (n > 0 ? '+' + n : String(n))
export const amounts = (cost) =>
  Object.entries(cost)
    .filter(([, v]) => v)
    .map(([k, v]) => signed(v) + ' ' + k)
    .join(' · ')
