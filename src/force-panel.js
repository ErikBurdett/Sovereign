import { modern } from './modern.js'
import { composition } from './divisions.js'
import symbols from '../assets/symbols.json' with { type: 'json' }

export function mix(roles, roster, short = false) {
  const counts = composition(roles, roster)
  return (
    '<span class="force-mix">' +
    Object.entries(modern.troops)
      .filter(([key]) => counts[key])
      .map(
        ([key, t]) =>
          `<span style="--role:${t.tone}" title="${t.name} · ${t.effect}"><i class="beacon"></i>${counts[key]} ${short ? t.short : t.name}</span>`,
      )
      .join('') +
    '</span>'
  )
}
export function recruitment(selected) {
  return (
    '<div class="recruits">' +
    Object.entries(modern.troops)
      .map(
        ([key, t]) =>
          `<button data-act="role:${key}" aria-pressed="${key === selected}" style="--role:${t.tone}" title="${t.effect}"><i class="beacon"></i><img src="${symbols.friendly.roles[key]}" alt="">${t.name}</button>`,
      )
      .join('') +
    '</div><p class="specialty">' +
    modern.troops[selected].effect +
    '</p>'
  )
}
