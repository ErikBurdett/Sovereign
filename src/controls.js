import { icon } from './icons.js'
import flags from '../assets/flags.json' with { type: 'json' }
export const flag = (id) => '<img class="flag" alt="" src="' + flags[id] + '">'
export const btn = (doIt, txt, cls = '', title = '', disabled = false) =>
  '<button data-act="' +
  doIt +
  '" class="' +
  cls +
  '" ' +
  (title ? 'title="' + title + '" aria-label="' + title + '"' : '') +
  (disabled ? ' disabled' : '') +
  '>' +
  txt +
  '</button>'
export const tool = (doIt, glyph, title, cls = '') => btn(doIt, icon(glyph, 19), 'tool ' + cls, title)
export const number = (r, n) => '<span class="num ' + r + '">' + icon(r, 15) + ' ' + n + '</span>'

export const orderCommand = (a) => 'do:' + encodeURIComponent(JSON.stringify(a))
