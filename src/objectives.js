import { modern, name } from './modern.js'
import { supply } from './logistics.js'
import { amounts } from './activity.js'

export const goals = { reach: 'Regional control', develop: 'Local development' }
export function objective(s, key = s.objective?.key) {
  if (!Object.hasOwn(goals, key)) return null
  const p = s.player
  const [a, b, building] = modern.objectives.regions[p]
  const targets = key === 'reach' ? [p, a, b] : [p, a]
  const routes = supply(s)
  const steps = targets.map((id) => {
    const t = s.map[id]
    const details =
      t.owner !== p
        ? 'Take control'
        : !routes.has(id)
          ? 'Restore supply'
          : id === a && key === 'develop' && t.unrest
            ? 'Restore stability'
            : id === a && key === 'develop' && !t.buildings.includes(building)
              ? 'Build ' + modern.buildings[building].name
              : 'Ready'
    return { id, details, done: details === 'Ready' }
  })
  const summary =
    key === 'reach'
      ? 'Hold and supply ' + targets.map(name).join(', ') + '.'
      : 'Supply ' +
        name(p) +
        ' and ' +
        name(a) +
        '. Reach full stability in ' +
        name(a) +
        ' and operate the ' +
        modern.buildings[building].name.toLowerCase() +
        ' there.'
  const reward = modern.objectives.rewards[key]
  return {
    key,
    summary,
    steps,
    reward,
    ready: steps.every((x) => x.done),
    earned: s.objective?.key === key && !!s.objective.earned,
  }
}
export function goalStatus(s) {
  if (!s.objective || s.objective.earned) return ''
  return objective(s)
    .steps.map((x) => x.details)
    .join('|')
}
export function reportProgress(s, before, log) {
  const now = goalStatus(s)
  if (!now || before === now) return
  const g = objective(s)
  const prev = before.split('|')
  g.steps.forEach(({ id, details }, i) => {
    if (details !== prev[i])
      log(s, goals[g.key] + ' · ' + name(id) + ' · ' + details + '.', id, s.player)
  })
}
export function rewardObjective(s, log) {
  if (!s.objective || s.objective.earned) return
  const g = objective(s)
  if (!g.ready) return
  for (const [k, v] of Object.entries(g.reward)) s.factions[s.player][k] += v
  s.objective.earned = s.turn
  log(s, goals[g.key] + ' completed. ' + amounts(g.reward) + '.', g.steps[1].id, s.player)
}
export function validObjective(s) {
  const g = s.objective
  return (
    g === null ||
    (g &&
      Object.hasOwn(goals, g.key) &&
      (g.earned === null || (Number.isInteger(g.earned) && g.earned > 0 && g.earned <= s.turn)))
  )
}
