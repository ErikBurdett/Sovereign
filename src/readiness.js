import { regions } from './modern.js'
// Provincial readiness belongs to the launching territory for this turn.
// Moving, recruiting or swapping the selected divisions cannot reset it.
export function fatigue(s, from) {
  const count = s.local?.assaults?.[from] ?? 0
  return count * 15
}
export function spendReadiness(s, a, captured) {
  if (!s.local) return
  const loads = (s.local.assaults ??= {})
  for (const { from } of [a, ...(a.support ?? [])]) loads[from] = Math.min(2, (loads[from] ?? 0) + 1)
  // An occupation force needs to reorganize before launching another offensive.
  if (captured) loads[a.id] = 1
}
export function validReadiness(s) {
  const loads = s.local.assaults
  return (
    loads === undefined ||
    !!(
      loads &&
      typeof loads === 'object' &&
      !Array.isArray(loads) &&
      Object.entries(loads).every(
        ([id, n]) => Object.hasOwn(regions, id) && s.map[id]?.owner && (n === 1 || n === 2),
      )
    )
  )
}
