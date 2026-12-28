import { composition } from './divisions.js'
import { modern, ids, name, regions } from './modern.js'
import { orders, resources, visible, owned, capital, quote } from './engine.js'
import { commission } from './construction.js'
import { goalStatus, reportProgress, goals } from './objectives.js'
import { record } from './activity.js'
import { supply } from './logistics.js'
import { regroup } from './provinces.js'
import { setStrength } from './divisions.js'

export const examples = [
  ['help', 'Show commands and examples'],
  ['status', 'National resources and orders'],
  ['inspect BEL', 'Check a territory within your intelligence range'],
  ['goto JPN', 'Locate a territory on the map'],
  ['sigint BEL', 'Review a contact or plan a deployment'],
  ['replay', 'Replay the latest battle or transfer'],
  ['objective reach', 'Choose reach or develop once'],
  ['build FRA factory', 'Start a facility at a friendly site'],
  ['upgrade FRA factory', 'Upgrade a facility'],
  ['rush FRA factory', 'Also cancel, prioritize or demolish'],
  ['research robotics', 'Unlock a technology'],
  [
    'recruit FRA armor',
    'Raise infantry, armor, artillery, marines, aviation, coastal, guards or engineers',
  ],
  ['join CHE', 'Integrate an independent neighbor'],
  ['scan BEL', 'Scout for three turns'],
  ['attack FRA DEU 5 BEL 3', 'Joint attack. Append origin and divisions for each additional order.'],
  ['drone FRA BEL', 'Drone strike from a supplied origin'],
  ['bomb FRA BEL', 'Bombing run from a supplied airfield'],
  ['attack FRA BEL 8', 'Origin, destination, divisions'],
  ['move FRA BEL 3', 'Transfer between friendly neighbors'],
  ['deploy FRA GBR', 'Patrol a crossing'],
  ['recall FRA', 'Return a fleet to its base'],
  ['cover FRA BEL', 'Assign air cover'],
  ['airlift FRA GBR', 'Fly supplies'],
  ['standdown FRA', 'Recall an air wing'],
  ['filters', 'Show activity on the map'],
  ['sanction DEU', 'Impose economic sanctions'],
  ['lift DEU', 'End your sanctions'],
  ['trade DEU', 'Sign a trade pact'],
  ['alliance DEU', 'Optional terms include aid, credits or industry'],
  ['decline DEU', 'Decline an invitation'],
  ['relief BEL', 'Fund local recovery'],
  ['save', 'Save a manual checkpoint'],
  ['load', 'Return to the checkpoint after confirmation'],
  ['end', 'End your turn'],
  ['export', 'Download this campaign log'],
  ['admin on', 'Enable local admin tools after confirmation'],
  [
    'admin give credits 100',
    'Add credits, industry, science or influence. Append a power to target it.',
  ],
  ['admin orders 5', 'Set remaining orders for this turn'],
  ['admin units BEL 10', 'Set a garrison'],
  ['admin finish FRA', 'Finish the active project'],
  ['admin stabilize BEL', 'Restore stability'],
  ['admin inspect DEU', 'Inspect any position'],
  ['admin off', 'Hide private activity and lock tools'],
]
const bad = (message) => {
  throw Error(message)
}
function place(token) {
  token = token.toLowerCase()
  const id = ids.find(
    (n) =>
      n.toLowerCase() === token ||
      name(n).toLowerCase() === token ||
      regions[n].capital?.toLowerCase() === token,
  )
  if (!id) bad('Unknown territory. Use a code such as FRA or a country name.')
  return id
}
function value(n, max) {
  if (!/^[1-9][0-9]*$/.test(n) || Number(n) > max) bad('Use a whole number from 1 to ' + max + '.')
  return Number(n)
}
function keyOf(data, token) {
  const k = Object.keys(data).find(
    (k) => k === token || (data[k].name ?? data[k][0]).toLowerCase() === token,
  )
  if (!k) bad('Choose ' + Object.keys(data).join(', ') + '.')
  return k
}
export function status(s) {
  const f = s.factions[s.player]
  return (
    name(s.player) +
    ' · Turn ' +
    s.turn +
    (s.extended ? '' : '/' + s.turnLimit) +
    ' · ' +
    owned(s).length +
    ' held · ' +
    ['orders', ...resources, 'munitions', 'kits'].map((k) => f[k] + ' ' + k).join(' · ') +
    (s.local ? ' · ' + orders(s) + ' orders next turn' : '')
  )
}
export function inspect(s, id, admin = false) {
  const t = s.map[id]
  let text = name(id) + ' (' + id + ') · ' + name(t.owner)
  if (!admin && !visible(s, id)) return text + ' · Garrison unknown'
  text += ' · ' + t.units + (t.units === 1 ? ' division' : ' divisions')
  text +=
    ' · ' +
    Object.entries(composition(s.roles, t.roster))
      .map(([k, n]) => n + ' ' + modern.troops[k].short)
      .join(' / ')
  if (admin || t.owner === s.player) {
    text += ' · ' + (100 - t.unrest) + '% stability'
    if (t.owner) text += ' · ' + (supply(s, t.owner).has(id) ? 'Supplied' : 'Isolated')
    if (t.buildings.length) text += ' · ' + t.buildings.map((k) => modern.buildings[k].name).join(', ')
    if (t.queue.length) text += ' · Building ' + modern.buildings[t.queue[0].key].name
  }
  return text
}

// Only named game actions are accepted. No JavaScript, shell, or property paths.
export function parseCommand(input) {
  const line = input.trim().replace(/^\//, '').toLowerCase()
  if (!line || line.length > 160 || !/^(?:"[^"]+"|[^"\s]+)(?:\s+(?:"[^"]+"|[^"\s]+))*$/.test(line))
    bad('Enter a command or type help.')
  const words = line.match(/"[^"]+"|[^\s]+/g).map((t) => t.replaceAll('"', ''))
  const user = words[0] === 'user'
  if (user) words.shift()
  const op = words.shift()
  const [a, b, c] = words
  const count = (min, max = min) => {
    if (words.length < min || words.length > max) bad('Check the arguments. Type help for examples.')
  }
  if (op === 'admin') {
    if (user) bad('Admin commands must start with /admin.')
    if (!a) bad('Use admin on or admin off.')
    return { op, args: words }
  }
  if (['status', 'save', 'load', 'end', 'help', 'export', 'replay', 'filters'].includes(op)) {
    count(0)
    return { op }
  }
  if (op === 'sigint' && !words.length) return { op }
  if (['inspect', 'goto', 'sigint'].includes(op)) {
    count(1)
    return { op, id: place(a) }
  }
  let action
  if (['attack', 'move'].includes(op)) {
    count(3, op === 'attack' ? ids.length * 2 + 1 : 3)
    if (words.length % 2 === 0) bad('Add an origin and division count for each attack.')
    action = { kind: op, from: place(a), id: place(b), units: value(c, 99999) }
    if (words.length > 3) {
      action.support = []
      for (let i = 3; i < words.length; i += 2)
        action.support.push({ from: place(words[i]), units: value(words[i + 1], 99999) })
    }
  } else if (['build', 'upgrade', 'demolish', 'prioritize', 'cancel', 'rush'].includes(op)) {
    count(2, 5)
    action = { kind: op, id: place(a), key: keyOf(modern.buildings, words.slice(1).join(' ')) }
  } else if (['drone', 'bomb'].includes(op)) {
    count(2)
    action = { kind: op, from: place(a), id: place(b) }
  } else if (['cover', 'airlift', 'deploy'].includes(op)) {
    count(2)
    action = { kind: op, id: place(a), key: place(b) }
  } else if (
    [
      'sanction',
      'lift',
      'trade',
      'alliance',
      'decline',
      'recruit',
      'join',
      'scan',
      'relief',
      'recall',
      'standdown',
    ].includes(op)
  ) {
    count(1, ['alliance', 'recruit'].includes(op) ? 2 : 1)
    action = { kind: op === 'standdown' ? 'standDown' : op, id: place(a) }
    if (b) action.key = op === 'recruit' ? keyOf(modern.troops, b) : b
  } else if (op === 'research') {
    count(1, 4)
    action = { kind: op, key: keyOf(modern.tech, words.join(' ')) }
  } else if (op === 'objective') {
    count(1)
    if (!Object.hasOwn(goals, a)) bad('Choose reach or develop.')
    action = { kind: op, key: a }
  } else bad('Unknown command. Type help for available orders.')
  return { op: 'order', action }
}
export function playerCommand(s, action) {
  const check = quote(s, action)
  if (!check.ok) bad(check.reason)
  return check
}
export function adminCommand(s, args, enabled) {
  if (!enabled || !s.sandbox) bad('Admin tools are locked. Use admin on to review the effects.')
  const [op, a, b, c] = args
  if (op === 'inspect' && args.length === 2) return inspect(s, place(a), true)
  if (s.outcome || s.event !== null) bad('Resume the campaign or resolve the decision first.')
  let text, id
  const before = goalStatus(s)
  if (op === 'give' && [3, 4].includes(args.length)) {
    if (!resources.includes(a)) bad('Use credits, industry, science or influence.')
    const n = value(b, 10000),
      p = c ? place(c) : s.player
    if (!Object.hasOwn(s.factions, p) || !capital(s, p)) bad('Choose a surviving power.')
    const f = s.factions[p]
    if (f[a] + n > 1000000) bad('Resource limit reached.')
    f[a] += n
    id = capital(s, p)
    text = name(p) + ' received ' + n + ' ' + a + ' · ' + f[a] + ' available.'
  } else if (op === 'orders' && args.length === 2) {
    const n = value(a, 99)
    s.factions[s.player].orders = n
    text = n + ' orders available this turn.'
  } else if (op === 'units' && args.length === 3) {
    id = place(a)
    const n = value(b, 9999)
    setStrength(s, id, n)
    regroup(s, id)
    text = name(id) + ' now has ' + n + (n === 1 ? ' division.' : ' divisions.')
  } else if (op === 'finish' && args.length === 2) {
    id = place(a)
    if (!s.map[id].queue.length) bad('No active project here.')
    text = commission(s.map[id]) + ' completed in ' + name(id) + '.'
  } else if (op === 'stabilize' && args.length === 2) {
    id = place(a)
    if (!s.map[id].unrest) bad('This territory is stable.')
    s.map[id].unrest = 0
    text = name(id) + ' restored to full stability.'
  } else bad('Unknown admin order or arguments. Type help for examples.')
  reportProgress(s, before, (state, detail, id, actor) =>
    record(state, 'report', detail, { id, actor }),
  )
  return text
}
