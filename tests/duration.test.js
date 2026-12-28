import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  restore,
  extendCampaign,
  endTurn,
  execute,
  continueWorld,
  ranking,
} from '../src/engine.js'
import { ids, calendar, modern } from '../src/modern.js'
import { observe } from '../src/activity.js'
import { builder } from '../src/construction-panel.js'
import { play } from './playthrough.js'
import { campaign } from '../tools/long-game.mjs'

test('a length is a save rule, independent of the starting seed and map', () => {
  const classic = fresh()
  for (const limit of modern.turnLimits) {
    const game = fresh('FRA', 'Standard', 2027, limit)
    assert.deepEqual(game.map, classic.map)
    assert.deepEqual(restore(structuredClone(game)), game)
  }
  assert.equal(classic.turnLimit, 60)
  const old = { ...classic, version: 10 }
  delete old.turnLimit
  const upgraded = restore(old)
  assert.ok(upgraded.local)
  assert.deepEqual({ ...upgraded, local: null }, classic)
  for (const turnLimit of [null, '400', 0, 60.1, 401, Infinity]) {
    assert.throws(() => fresh('FRA', 'Standard', 2027, turnLimit))
    assert.equal(restore({ ...structuredClone(classic), turnLimit }), undefined)
  }
  assert.equal(restore({ ...structuredClone(classic), turnLimit: undefined }), undefined)
  assert.equal(restore({ ...structuredClone(classic), turn: 61 }), undefined)
  assert.ok(restore({ ...structuredClone(classic), extended: true, turn: 401 }))
})

test('extend a live campaign without losing the checkpoint, orders or construction queue', () => {
  const s = fresh()
  s.turn = 59
  assert.ok(execute(s, { kind: 'build', id: 'FRA', key: 'factory' }).ok)
  const checkpoint = structuredClone(s)
  assert.match(builder(s, 'FRA'), /After deadline/)
  const rows = []
  observe(s, (r) => rows.push(r))
  assert.ok(extendCampaign(s, 100))
  assert.match(rows[0].text, /turn 100/)
  assert.doesNotMatch(builder(s, 'FRA'), /After deadline/)
  assert.deepEqual(s, { ...checkpoint, turnLimit: 100 })
  assert.equal(restore(checkpoint).turnLimit, 60)
  for (const n of [60, 100, 500, '400']) assert.equal(extendCampaign(s, n), false)
  assert.ok(extendCampaign(s, 400))
  assert.equal(rows.length, 2)
  assert.equal(extendCampaign({ ...s, turnLimit: 60, extended: true }, 100), false)
  assert.equal(extendCampaign({ ...s, turnLimit: 60, outcome: { winner: 'ESP' } }, 100), false)
})

test('the same fortieth territory ends classic games but leaves long campaigns open for either side', () => {
  for (const player of ['FRA', 'DEU']) {
    for (const limit of [60, 400]) {
      const s = fresh(player, 'Standard', 2027, limit)
      s.factions.FRA.influence = 100
      for (const id of ids.filter((id) => !s.map[id].owner && id !== 'BEL').slice(0, 38))
        s.map[id].owner = 'FRA'
      assert.ok(execute(s, { kind: 'join', id: 'BEL' }, 'FRA').ok)
      assert.equal(ranking(s)[0].land, 40)
      if (limit === 60) assert.equal(s.outcome.winner, 'FRA')
      else assert.equal(s.outcome, null)
    }
  }
})

test('long campaigns can end by world conquest and cannot restart a completed world', () => {
  const s = fresh('FRA', 'Standard', 1, 400)
  for (const id of ids) if (id !== 'BEL') s.map[id].owner = 'FRA'
  s.factions.FRA.influence = 100
  assert.ok(execute(s, { kind: 'join', id: 'BEL' }).ok)
  assert.equal(s.outcome.winner, 'FRA')
  assert.equal(continueWorld(s), false)
})

test('an expansion opening can pass the classic target, win at the deadline and continue', () => {
  const s = play('ESP', 'Standard', 2027, 'industry', 400)
  assert.ok(Math.max(...s.history) >= modern.target)
  assert.equal(s.turn, 400)
  assert.equal(s.outcome.winner, 'ESP')
  assert.match(s.outcome.reason, /Time limit/)
  assert.ok(continueWorld(s))
  endTurn(s)
  assert.equal(s.turn, 401)
  assert.equal(s.outcome, null)
  assert.ok(restore(structuredClone(s)))
})

test('400 turns of legal orders retain every review frame and a bounded autosave', async () => {
  const { game, records, moves } = await campaign('JPN')
  assert.equal(calendar(game.turn), 'April 2060')
  assert.equal(game.history.length, 400)
  assert.equal(game.feed.length, 250)
  assert.equal(game.outcome.winner, 'MEX')
  assert.equal(game.seed, 2545193581)
  assert.equal(moves.length, 158)
  assert.ok(records > 38000)
  const save = JSON.stringify(game)
  assert.ok(Buffer.byteLength(save) < 200000)
  endTurn(game)
  assert.equal(JSON.stringify(game), save)
})
