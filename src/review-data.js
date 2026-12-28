import { ids, modern } from './modern.js'
import { ranking } from './engine.js'
import { lineage } from './flows.js'

export function snapshot(s, territories = true) {
  const owners = {}
  for (const id of ids) if (s.map[id].owner) owners[id] = s.map[id].owner
  const { credits, industry, science, influence, munitions, kits } = s.factions[s.player]
  return {
    owners,
    ...(s.local && territories ? { held: { ...s.local.held } } : {}),
    board: ranking(s),
    wallet: { credits, industry, science, influence, munitions, kits },
    winner: s.outcome?.winner,
  }
}

function battle(row) {
  const { actor, action: a, contact: c } = row
  const columns = [a, ...(a.support || [])].map(({ from, units, province }, i) => {
    const entry = c?.forecast?.columns?.[i]?.province ?? province
    return { from, units, ...(Number.isInteger(entry) ? { province: entry } : {}) }
  })
  const committed = columns.reduce((sum, col) => sum + col.units, 0)
  const stats = row.battle || c
  // Older public bulletins only announced captures or a successful defense.
  const won = row.battle?.won ?? (c ? c.result === 'captured' : row.text.includes(' captured '))
  return {
    actor,
    columns,
    to: a.id,
    committed,
    advanced: !!row.battle?.gains,
    defender: row.counterpart ?? c?.defender,
    won,
    attackLoss: stats?.attackLoss,
    defenseLoss: stats?.defenseLoss,
    forecast: c?.forecast,
    defenders: c?.target?.length,
  }
}
function blank() {
  return {
    strikes: 0,
    engaged: 0,
    wins: 0,
    losses: 0,
    unknown: false,
    committed: 0,
    captures: 0,
    joins: 0,
  }
}
function score(owners, powers) {
  const totals = Object.values(owners)
  return powers
    .map((p) => ({ p, land: totals.filter((x) => x === p).length }))
    .sort((a, b) => b.land - a.land)
}

// A review is a projection over the current branch. Never advance a simulation
// or copy unobserved garrisons into the public archive.
export function timeline(rows, live) {
  const events = []
  for (const [row] of lineage(rows))
    if (!row.hidden && !row.failed && row.kind !== 'ui') events.push(row)
  events.reverse()
  const powers = live
    ? Object.keys(live.factions)
    : (events.find((e) => e.frame?.board)?.frame.board.map((r) => r.p) ?? Object.keys(modern.powers))
  const initial = Object.fromEntries(powers.map((p) => [p, p]))
  const first = events.find((e) => e.kind === 'system')
  const complete =
    first?.turn === 1 && (first.phase === 'opening' || first.text.startsWith('New campaign'))
  const frames = [],
    byTurn = new Map()
  function at(turn) {
    if (!byTurn.has(turn)) byTurn.set(turn, { turn, fights: [], changes: [], notices: [] })
    return byTurn.get(turn)
  }
  let opening = complete ? { owners: initial, board: score(initial, powers) } : null
  let partial = !complete
  for (const e of events) {
    if (e.phase === 'opening' && e.frame) opening = e.frame
    const f = at(e.closedTurn ?? e.turn)
    if (e.frame) f.position = e.frame
    if (e.closedTurn) at(e.turn).position = e.frame
    if (e.kind === 'system' && e.text.startsWith('Campaign ended.')) f.winner = e.actor
    if (e.phase === 'continue') delete f.winner
    const a = e.action
    if (a && powers.includes(e.actor)) {
      if (a.kind === 'attack') {
        const fight = battle(e)
        f.fights.push(fight)
        if (fight.advanced) f.notices.push({ text: e.text, actor: e.actor, id: a.id, kind: 'attack' })
        else if (fight.won) f.changes.push({ id: a.id, owner: e.actor, method: 'attack' })
      } else if ((a.kind === 'drone' || a.kind === 'bomb') && e.impact) {
        f.fights.push({
          actor: e.actor,
          defender: e.counterpart,
          to: a.id,
          columns: [{ from: a.from, units: 0 }],
          strike: a.kind,
          committed: 0,
          attackLoss: 0,
          defenseLoss: e.impact.loss,
          impact: e.impact,
        })
      } else if (a.kind === 'join') {
        f.changes.push({ id: a.id, owner: e.actor, method: 'join' })
      }
      if (
        [
          'trade',
          'alliance',
          'sanction',
          'lift',
          'join',
          'research',
          'build',
          'upgrade',
          'move',
          'recruit',
          'objective',
          'relief',
          'post',
          'develop',
          'govern',
          'liberate',
          'airlift',
          'cover',
          'deploy',
        ].includes(a.kind)
      )
        f.notices.push({ text: e.text, actor: e.actor, id: a.id, kind: a.kind })
    } else if (['construction', 'recovery', 'economy'].includes(e.kind))
      f.notices.push({ text: e.text, actor: e.actor, id: e.id, kind: e.kind })
  }
  if (live) at(live.turn).position = snapshot(live)
  let prior = opening
  const counts = Object.fromEntries(powers.map((p) => [p, blank()]))
  const total = blank()
  function append(f, position) {
    const board = position.board.map((r, i) => ({
      ...r,
      ...counts[r.p],
      rank: i + 1,
      delta: r.land - (prior?.board.find((b) => b.p === r.p)?.land ?? r.land),
    }))
    frames.push({
      ...f,
      position: undefined,
      ...position,
      winner: position.winner || f.winner,
      board,
      total: { ...total },
      partial,
    })
    prior = position
  }
  if (opening) append({ turn: 1, opening: true, fights: [], changes: [], notices: [] }, opening)
  for (const f of [...byTurn.values()].sort((a, b) => a.turn - b.turn)) {
    if (!prior && !f.position) continue
    let position = f.position
    if (!position) {
      const owners = { ...prior.owners }
      for (const c of f.changes) owners[c.id] = c.owner
      position = { owners, board: score(owners, powers) }
    }
    for (const fight of f.fights) {
      const { actor, defender, committed, won, attackLoss, defenseLoss } = fight
      const offense = counts[actor],
        defense = counts[defender]
      offense.committed += committed
      total.committed += committed
      if (fight.strike) {
        total.strikes++
        offense.strikes++
        total.losses += defenseLoss
        if (defense) defense.losses += defenseLoss
        continue
      }
      total.engaged++
      offense.engaged++
      if (defense) defense.engaged++
      if (won) {
        offense.wins++
        if (!fight.advanced) {
          offense.captures++
          total.captures++
        }
      } else if (defense) defense.wins++
      for (const [side, n] of [
        [offense, attackLoss],
        [defense, defenseLoss],
      ]) {
        if (n == null) {
          total.unknown = true
          if (side) side.unknown = true
        } else {
          total.losses += n
          if (side) side.losses += n
        }
      }
    }
    for (const c of f.changes)
      if (c.method === 'join') {
        counts[c.owner].joins++
        total.joins++
      }
    append(f, position)
  }
  return frames
}
export function ordered(board, key) {
  return board.slice().sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1) || a.rank - b.rank)
}
