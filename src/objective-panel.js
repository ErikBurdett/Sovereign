import { btn, flag } from './controls.js'
import { icon } from './icons.js'
import { goals, objective } from './objectives.js'
import { amounts } from './activity.js'
import { name } from './modern.js'

export function regionalPanel(s) {
  const active = s.objective
  const cards = (active ? [active.key] : Object.keys(goals))
    .map((key) => {
      const g = objective(s, key)
      const complete = g.steps.filter((x) => x.done).length
      const label = g.earned
        ? 'Earned · Turn ' + active.earned
        : complete + ' / ' + g.steps.length + ' ready'
      const steps = g.earned
        ? ''
        : g.steps
            .map(({ done, id, details }) =>
              btn(
                'go:' + id,
                flag(id) +
                  '<span>' +
                  name(id) +
                  '</span><small>' +
                  details +
                  '</small>' +
                  icon(done ? 'Check' : 'ChevronRight', 15),
                'goal-step ' + (done ? 'ready' : ''),
              ),
            )
            .join('')
      return `<div class="goal-card"><strong>${icon('Target', 17)}${goals[key]}<small>${label}</small></strong>
    <p>${g.summary}</p>${active ? steps : ''}
    <div class="goal-prize">${icon('Trophy', 15)}${amounts(g.reward)}</div>
    ${active || s.outcome ? '' : btn('choose:' + key, 'Choose ' + goals[key].toLowerCase() + icon('ArrowRight', 16), 'order strong')}</div>`
    })
    .join('')
  return `<section class="regional"><h3>Regional objective</h3><p>${!active ? 'Choose one free objective for this campaign. Hold it through a turn to earn its reward.' : active.earned ? 'Reward collected. Continue toward the global target.' : 'Hold every target through the end of the turn. Gold outlines mark unfinished targets.'}</p>${cards}</section>`
}
