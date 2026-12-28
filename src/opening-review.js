import { runs, openings, seeds } from '../evidence/beacons/openings.json'
import { modern, regions, name } from './modern.js'

const nation = document.querySelector('#trial-nation')
const seed = document.querySelector('#trial-seed')
const list = document.querySelector('#trials')
for (const id of Object.keys(modern.powers).sort((a, b) => name(a).localeCompare(name(b))))
  nation.add(new Option(name(id), id))
for (const n of seeds) seed.add(new Option(n, n))
function showTrials() {
  const chosen = runs.filter(
    ([, power, n]) =>
      (nation.value === 'maritime' ? regions[power].sea.length : nation.value === power) &&
      (!seed.value || String(n) === seed.value),
  )
  list.innerHTML = Object.entries(openings)
    .map(([key, sequence]) => {
      const attempts = chosen.filter(([strategy]) => strategy === key)
      const [first, ...rest] = sequence.map((k) => modern.buildings[k].name)
      const wins = attempts.filter(([, p, , winner]) => p === winner).length
      const count = attempts.length
      const detail =
        count === 1
          ? 'Turn ' +
            attempts[0][4] +
            ' · ' +
            attempts[0][5] +
            ' held · ' +
            name(attempts[0][3]) +
            ' won'
          : count
            ? (attempts.reduce((sum, r) => sum + r[5], 0) / count).toFixed(1) +
              ' territories at finish on average'
            : 'No sea route at the start'
      return `<div class="trial" data-opening="${key}">
     <div><b>${key === 'cooperation' ? first + ' + alliances' : first}</b><span>${rest.join(' → ')}</span></div>
     <div><div class="result"><i><i style="width:${count ? (100 * wins) / count : 0}%"></i></i><b>${count ? wins + ' / ' + count : '—'}</b></div>
     <span>${detail}</span></div></div>`
    })
    .join('')
}
nation.addEventListener('change', showTrials)
seed.addEventListener('change', showTrials)
showTrials()
