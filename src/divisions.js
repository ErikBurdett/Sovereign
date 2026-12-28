import { ids, modern } from './modern.js'

// A track number belongs to its recruiting territory. Occupation and transfers
// never renumber a division, and disbanded numbers are not reissued.
export const roleOf = (roles, key) => roles?.[key] ?? 'infantry'
export function composition(roles, roster) {
  const counts = {}
  for (const key of roster) {
    const type = roleOf(roles, key)
    counts[type] = (counts[type] || 0) + 1
  }
  return counts
}
export function snapshotRoles(s, ids) {
  return Object.fromEntries(ids.filter((key) => s.roles[key]).map((key) => [key, s.roles[key]]))
}
export function setStrength(s, id, total, role = 'infantry') {
  const t = s.map[id]
  if (total < t.roster.length) for (const code of t.roster.splice(total)) delete s.roles[code]
  while (t.roster.length < total) {
    const code = id + '-' + String(++t.issued).padStart(2, '0')
    t.roster.push(code)
    if (role !== 'infantry') s.roles[code] = role
  }
  t.units = t.roster.length
}
export function raiseInitial(s, id) {
  const t = s.map[id]
  t.roster = []
  t.issued = 0
  setStrength(s, id, t.units)
}
export function validRosters(s) {
  const seen = new Set()
  for (const id of ids) {
    const { units, roster, issued } = s.map[id]
    if (
      !Array.isArray(roster) ||
      roster.length !== units ||
      !Number.isSafeInteger(issued) ||
      issued < 1
    )
      return false
    for (const key of roster) {
      if (typeof key !== 'string' || !/^[A-Z]{3}-(?:0[1-9]|[1-9]\d+)$/.test(key) || seen.has(key))
        return false
      const home = s.map[key.slice(0, 3)]
      if (!home || Number(key.slice(4)) > home.issued) return false
      seen.add(key)
    }
  }
  return (
    !!s.roles &&
    typeof s.roles === 'object' &&
    !Array.isArray(s.roles) &&
    Object.entries(s.roles).every(
      ([code, role]) =>
        seen.has(code) &&
        typeof role === 'string' &&
        Object.hasOwn(modern.troops, role) &&
        role !== 'infantry',
    )
  )
}
export function validDetachment(t, units, divisions) {
  if (divisions === undefined) return true
  if (!Array.isArray(divisions) || divisions.length !== units || new Set(divisions).size !== units)
    return false
  const roster = new Set(t.roster)
  return divisions.every((id) => roster.has(id))
}
// The order of committed divisions is also their order of march. Losses come
// from the front. Survivors of a repulsed attack stay at their origin.
export function formation(s, a) {
  const src = s.map[a.from],
    dest = s.map[a.id]
  if (a.support?.length) {
    const columns = [a, ...a.support].map(({ from, units, divisions }) => {
      const origin = s.map[from].roster.slice()
      return { from, origin, sent: divisions?.slice() ?? origin.slice(0, units) }
    })
    // Interleave the columns, preserving each local order of march.
    const sent = []
    for (let i = 0; i < Math.max(...columns.map((c) => c.sent.length)); i++)
      for (const col of columns) if (i < col.sent.length) sent.push(col.sent[i])
    return {
      turn: s.turn,
      from: a.from,
      to: a.id,
      attacker: src.owner,
      defender: dest.owner,
      target: dest.roster.slice(),
      kind: a.kind,
      roles: snapshotRoles(s, [...dest.roster, ...columns.flatMap((col) => col.origin)]),
      columns,
      sent,
    }
  }
  return {
    turn: s.turn,
    from: a.from,
    to: a.id,
    attacker: src.owner,
    defender: dest.owner,
    roles: snapshotRoles(s, [...src.roster, ...dest.roster]),
    origin: src.roster.slice(),
    target: dest.roster.slice(),
    sent: a.divisions?.slice() ?? src.roster.slice(0, a.units),
    kind: a.kind,
  }
}
export function afterAction(group) {
  const { sent, attackLoss, defenseLoss, result } = group
  const gone = new Set(
    result === 'repelled' || result === 'advanced' ? sent.slice(0, attackLoss) : sent,
  )
  return {
    ...(group.columns
      ? {
          columns: group.columns.map((c) => ({
            ...c,
            origin: c.origin.filter((key) => !gone.has(key)),
          })),
        }
      : { origin: group.origin.filter((key) => !gone.has(key)) }),
    target:
      result === 'transferred'
        ? group.target.concat(sent)
        : result === 'captured'
          ? sent.slice(attackLoss)
          : group.target.slice(defenseLoss),
    defender: result === 'captured' ? group.attacker : group.defender,
  }
}
export function resolveFormation(s, group, won, attackLoss, defenseLoss, advance = false) {
  const src = s.map[group.from],
    dest = s.map[group.to]
  const result =
    group.kind === 'move' ? 'transferred' : advance ? 'advanced' : won ? 'captured' : 'repelled'
  const contact = { ...group, result, attackLoss, defenseLoss }
  if (group.columns) {
    const fallen = new Set(group.sent.slice(0, attackLoss))
    contact.columns = group.columns.map((c) => ({
      ...c,
      attackLoss: c.sent.filter((key) => fallen.has(key)).length,
    }))
  }
  const after = afterAction(contact)
  for (const key of group.sent.slice(0, attackLoss)) delete s.roles[key]
  for (const key of group.target.slice(0, defenseLoss)) delete s.roles[key]
  for (const { from, origin } of after.columns || [{ from: group.from, origin: after.origin }]) {
    s.map[from].roster = origin
    s.map[from].units = origin.length
  }
  dest.roster = after.target
  dest.units = dest.roster.length
  return {
    ...contact,
    remaining: after.columns?.reduce((n, c) => n + c.origin.length, 0) ?? src.units,
    holding: dest.units,
  }
}
