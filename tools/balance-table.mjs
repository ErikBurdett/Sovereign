import { name } from '../src/modern.js'
import { levels } from '../src/strength.js'
import results from '../evidence/readiness/comparison.json' with { type: 'json' }

export function balanceTable(esc) {
  const { games, versions } = results
  const countries = [...new Set(games.map((row) => row[0]))].sort((a, b) =>
    name(a).localeCompare(name(b)),
  )
  const mean = (rows, i) => (rows.reduce((n, r) => n + r[i][0], 0) / rows.length).toFixed(1)
  const filters = ['All difficulties', ...levels]
  const tables = filters
    .map((level, i) => {
      const set = i ? games.filter((row) => row[1] === level) : games
      const body = countries
        .map((id) => {
          const subset = set.filter((row) => row[0] === id)
          const before = mean(subset, 4),
            after = mean(subset, 5)
          return `<tr><th scope="row">${esc(name(id))}</th><td>${before}</td><td>${after}</td></tr>`
        })
        .join('')
      const wins = set.filter((row) => row[5][0] === 1).length
      return `<div ${i ? 'hidden' : ''}><table><caption>Average finishing place · lower is better</caption><thead><tr><th scope="col">Start</th>${versions.map((v) => `<th scope="col">v${esc(v)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
   <p>${wins} wins in ${set.length} simulated campaigns on v${esc(versions[1])}. Each start uses three seeds and two scripted openings per difficulty. Human results may differ.</p></div>`
    })
    .join('')
  return `<details id="balance-compare"><summary>Compare eight starting nations</summary>
 <label>Difficulty <select id="balance-level">${filters.map((label) => `<option>${esc(label)}</option>`).join('')}</select></label>
 <section aria-live="polite">${tables}</section></details>`
}
