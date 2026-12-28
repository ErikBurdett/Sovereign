import ms from 'milsymbol'
import fs from 'node:fs'
import { modern } from '../src/modern.js'
// Reuse affiliation frames at every zoom, with a role mark in detailed views.
const keys = {
  friendly: ['F', '#66e1ff'],
  allied: ['F', '#81f4bb'],
  independent: ['N', '#f0d292'],
  rival: ['H', '#ff8076'],
  unknown: ['U', '#cccfd7'],
}
const symbols = {}
for (const [key, [code, color]] of Object.entries(keys)) {
  const sidc = code === 'U' ? 'SUGPU----------' : 'S' + code + 'GPUCI----I---'
  const symbol = new ms.Symbol(sidc, { size: 48, fill: false, monoColor: color, strokeWidth: 9 })
  if (!symbol.isValid()) throw new Error('Invalid unit symbol ' + sidc)
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(symbol.asSVG())
  const roles = {}
  if (code !== 'U')
    for (const [role, troop] of Object.entries(modern.troops)) {
      const roleId = 'S' + code + 'GP' + troop.symbol.padEnd(6, '-') + '-I---'
      const symbol = new ms.Symbol(roleId, { size: 48, fill: false, monoColor: color, strokeWidth: 9 })
      if (!symbol.isValid()) throw Error('Invalid role symbol ' + roleId)
      roles[role] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(symbol.asSVG())
    }
  symbols[key] = { sidc, color, url, roles }
}
fs.writeFileSync('assets/symbols.json', JSON.stringify(symbols, null, 2) + '\n')
