// What tools/thousand.ts says of a match: who was out of step is told by what each machine has written down, and by nobody's own word. Invented matches, without an engine.

import assert from 'node:assert/strict'
import { once } from 'node:events'
import { connect, type Socket } from 'node:net'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { constants, createDeflateRaw } from 'node:zlib'
import { matchOf } from '../tools/thousand/mixture.ts'
import { serve, unpacking } from '../tools/thousand/away.ts'
import { oneLine, type Line } from '../tools/thousand/sum.ts'
import { type Apart, type Facts, judge } from '../tools/thousand/verdict.ts'

const match = { ...matchOf('a night', 1), players: Array.from({ length: 3 }, () => ({ place: 'node' as const, line: '50/0/0', threads: 1, chips: '' as const, isCalled: false })), troubles: { reload: '2:30+2' } }
const two = { ...match, players: match.players.slice(0, 2) }
/** All three played to the score, and nobody noticed anything. */
const fine = (more: Partial<Facts> = {}, players = 3): Facts => ({
  apart: [], partings: [], heardDiffers: [], tookStates: [], otherOrders: [], wrongSums: [], silent: [], engines: [[0, 'a'], [1, 'a'], [2, 'a']].slice(0, players) as [number, string][], ends: [], closedLines: [], changes: [], others: [], hosted: null, endsAt: 180, happened: [{ what: 'reload', who: 2, frame: 1500, seconds: 2 }], stalls: [], load: 0.5,
  players: Array.from({ length: players }, () => ({ isWatching: false, isGone: false, hasScore: true, hereAt: 65, stood: [] })), ...more,
})
const apart = (who: number, more: Partial<Apart> = {}): Apart => ({ who, from: 1200, to: 1240, isToTheEnd: false, isTwice: false, parts: 'Something', ...more })
const healed = (who: number): Facts['partings'][number] => ({ who, frame: 1200, how: 'by playing the last seconds again', differences: 'x: 1 here, 0 there' })
const said = (facts: Facts, of = match): [string, string, boolean | undefined, boolean | undefined][] => judge(of, facts).faults.map(({ cause, name, isHealed, isSeen }) => [cause, name, isHealed, isSeen])

test('nothing is wrong with a good match, and a page that is loaded again is no fault', () => {
  assert.deepEqual(judge(match, fine({ tookStates: [{ who: 2, frame: 1000, was: 0 }], changes: [{ slot: 2, change: 'computer', at: 60 }, { slot: 2, change: 'back', at: 70 }, { slot: 2, change: 'steps30', at: 90 }] })), { faults: [], spoilt: null })
})
test('whoever was healed counts, and it is said whether he was told', () => {
  const bit = 'the same orders, and something else has come out'
  assert.deepEqual(said(fine({ apart: [apart(1)], partings: [healed(1)] })), [['out of step', bit, true, true]])
  assert.deepEqual(said(fine({ apart: [apart(1)] })), [['out of step', `${bit}, healed without a word`, true, false]])
  assert.deepEqual(said(fine({ apart: [apart(1, { isToTheEnd: true })] })), [['out of step', bit, false, true]])
  assert.deepEqual(said(fine({ partings: [healed(1)] })), [['out of step', bit, true, true]], 'his own word is enough')
})
test('of two who differ the one that has healed himself was it, and without a word both are named', () => {
  assert.equal(said(fine({ apart: [apart(0), apart(1)], partings: [healed(1)] }, 2), two).length, 1)
  assert.equal(said(fine({ apart: [apart(0), apart(1)] }, 2), two).length, 2)
})
test('an order that somebody lacks and another version of the engine have their names', () => {
  assert.match(said(fine({ apart: [apart(1)], otherOrders: [{ who: 1, frame: 1199 }] }))[0]![1], /^an order was lost/)
  assert.match(said(fine({ otherOrders: [{ who: 1, frame: 1199 }] }))[0]![1], /^an order was lost.*nothing came of it$/)
  assert.match(said(fine({ apart: [apart(1)], engines: [[0, 'a'], [1, 'b'], [2, 'a']] }))[0]![1], /^another version of the engine/)
  assert.match(said(fine({ engines: [[0, 'a'], [1, 'b'], [2, 'a']] }))[0]![1], /^another version of the engine, and nothing came of it$/)
})
test('who gives other sums than the most counts, and who gives none', () => {
  assert.deepEqual(said(fine({ wrongSums: [{ who: 1, frames: [1200] }] })).map(([cause, , isHealed, isSeen]) => [cause, isHealed, isSeen]), [['out of step', true, false]])
  assert.deepEqual(said(fine({ silent: [{ who: 1, from: 900, to: 3000, isToTheEnd: true }] })).map(([, name, isHealed]) => [name, isHealed]), [['he played on and gave no sums, so nobody could know', false]])
})
test('a program that ends, a line that is closed, an army that is taken, and no score', () => {
  assert.deepEqual(said(fine({ ends: ['1 in frame 400: 1, thread main panicked at object/src/a.rs:62:20:\nsomebody 347 is not here'] })).map(([cause]) => cause), ['ended'])
  assert.deepEqual(said(fine({ closedLines: [{ who: 1, reason: 'elsewhere', frame: 90 }] })).map(([cause]) => cause), ['thrown out'])
  assert.deepEqual(said(fine({ changes: [{ slot: 1, change: 'computer', at: 60 }, { slot: 1, change: 'back', at: 70 }] })).map(([cause]) => cause), ['thrown out'], 'nothing was wrong with his line')
  assert.deepEqual(said(fine({ changes: [{ slot: 2, change: 'computer', at: 60 }] })).map(([cause]) => cause), ['thrown out'], 'he is back and has no army')
  assert.deepEqual(said(fine({ changes: [{ slot: 2, change: 'computer', at: 60 }], endsAt: 90 })), [], 'he came back in the last seconds')
  const players = fine().players.map((player, i) => (i === 1 ? { ...player, hasScore: false } : player))
  assert.deepEqual(said(fine({ players })), [['no score', 'not for all', undefined, undefined]])
})
test('the worker is to blame where it has no memory or no time, but never for a state', () => {
  const noScore = fine().players.map(player => ({ ...player, hasScore: false }))
  assert.notEqual(judge(match, fine({ ends: ['1 in frame 400: SIGKILL, '], players: noScore })).spoilt, null)
  assert.notEqual(judge(match, fine({ load: 4, players: noScore })).spoilt, null)
  const late = ['2 in frame 0: 1, page.waitForEvent: Timeout 30000ms exceeded while waiting for event "worker"']
  assert.notEqual(judge(match, fine({ load: 2, ends: late, players: noScore })).spoilt, null)
  assert.equal(judge(match, fine({ load: 0.3, ends: late, players: noScore })).spoilt, null)
  assert.equal(judge(match, fine({ load: 4, apart: [apart(1)], players: noScore })).spoilt, null)
})
test('somebody whose army is not his again cannot give up, and nobody is to blame that the match does not end', () => {
  const players = fine().players.map(player => ({ ...player, hasScore: false, hereAt: null }))
  assert.match(judge({ ...match, givesUp: [2] }, fine({ players, changes: [{ slot: 2, change: 'computer', at: 60 }] })).spoilt ?? '', /give up/)
})
test('a page whose browser ends is a fault, and is called so', () => {
  const { faults, spoilt } = judge(match, fine({ ends: ['1: The browser keeps no files for this page. UnknownError: The operation failed for an unknown transient reason (e.g. out of memory).\nError: The page has begun anew: Error: page.evaluate: Target crashed'] }))
  assert.equal(spoilt, null)
  assert.deepEqual(faults.map(({ cause, name }) => [cause, name]), [['ended', 'a program ended: the process of the browser itself has ended']])
})
test('a robot that stumbles over its own feet is no fault of the game', () => {
  const ends = (folder: string): string[] => [`1 in frame 3930: 1, TypeError: x is null\n    at Person.shortcut (file:///a/${folder}/people.ts:124:63)\n    at speak (file:///a/judge/netplayer.ts:444:12)`]
  assert.notEqual(judge(match, fine({ ends: ends('judge') })).spoilt, null)
  assert.equal(judge(match, fine({ ends: ends('src/engine') })).spoilt, null)
})
test('a match follows from its night and its number, and in each somebody loads his page again', () => {
  for (let number = 1; number <= 200; number++) {
    const { players, givesUp, teams, troubles, endsAt, computers } = matchOf('a night', number)
    assert.deepEqual(matchOf('a night', number), matchOf('a night', number))
    assert.match(troubles.reload!, /^\d:\d+\+\d+$/)
    assert.equal(players[0]!.place === 'node', true)
    assert.ok(parseFloat(troubles.reload!.split(':')[1]!) < endsAt - 40)
    // One side alone is left when they have given up.
    const sides = teams ? teams.split(',') : players.map((_, i) => String(i))
    assert.equal(new Set(sides.filter((_, i) => !givesUp.includes(i))).size, 1, `${number}: ${sides} ${givesUp} ${computers}`)
  }
  assert.notDeepEqual(matchOf('a night', 1), matchOf('another night', 1))
})
test('the line counts each bad match once, and leaves out what does not count', () => {
  const line = (number: number, more: Partial<Line> = {}): Line => ({ night: 'a', number, way: 'each', what: '', faults: [], spoilt: null, seconds: 1, at: '', ...more })
  const unseen = { cause: 'out of step', name: 'x', isHealed: true, isSeen: false, text: '' } as const, none = { cause: 'no score', name: 'y', text: '' } as const
  assert.equal(oneLine([line(1), line(2, { way: 'machine' }), line(3, { faults: [none, unseen] }), line(4, { faults: [none], spoilt: 'no time' })]),
    'a: 3 matches, 2 without anything; 1 somebody out of step (1 healed, 1 of them seen by nobody). 1 of 2 good where each works it out, 1 of 1 good where one machine plays. 1 more do not count, since the worker had no time or no memory.')
  assert.match(oneLine([line(1), line(1), line(2)]), /: 3 matches \(2 different ones, the others a second time\), 3 without/)
})
test('what was said over a tunnel is heard to the last whole piece when it breaks off', async () => {
  const packing = createDeflateRaw({ flush: constants.Z_SYNC_FLUSH }), pieces: Buffer[] = [], heard: string[] = []
  packing.on('data', (piece: Buffer) => pieces.push(piece))
  for (const line of ['one', 'two', 'three']) await new Promise<void>(done => void packing.write(`${line}\n`, () => done()))
  const unpacked = unpacking(), whole = Buffer.concat(pieces)
  const lines = createInterface(unpacked).on('line', line => heard.push(line)), ends = once(lines, 'close')
  unpacked.end(whole.subarray(0, whole.length - 6))
  await ends
  assert.deepEqual(heard.slice(0, 2), ['one', 'two'])
})
test('a machine whose own matches are over lets those come back who sat there', async () => {
  const key = 'k'.repeat(40)
  let others!: ReturnType<typeof serve>
  const port = await new Promise<number>(ready => { others = serve(0, '/nowhere', key, ready) })
  const over = others.last(), call = (what: object): Socket => {
    const line = connect(port, '127.0.0.1')
    line.write(`${JSON.stringify({ key, ...what })}\n`)
    return line
  }
  const nobodyNew = await call({ kind: 'ask' }).toArray()
  assert.equal(nobodyNew.length, 0)
  const said: string[] = [], line = call({ kind: 'seat', seat: { place: 'node', options: {} }, words: ['--eval', 'process.exit(7)'] })
  await once(createInterface(line.pipe(unpacking())).on('line', text => said.push(text)), 'close')
  line.destroy()
  others.close()
  await over
  assert.ok(said.some(text => text.includes('"exit":7')), said.join())
})
