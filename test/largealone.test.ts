// A match of more than eight against computers, out of the menu of a skirmish (src/rust/match/offer.ts): what this computer bears, what the address says, and the numbers on the picture of a map.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { G, type INI, MapCache, parseMapCacheDefinition } from '../src/engine/all.ts'
import { layNumbers } from '../src/browser/page/laynumbers.ts'
import { matchAsked } from '../src/rust/match/asked.ts'
import { bears, type Computer, keepNeeded, mostFor, speedOf, timeOfWork, wordsFor } from '../src/rust/match/strength.ts'

const COUNTS = [16, 32, 64]
const quick: Computer = { work: 0.8, threads: 14, memory: 32, played: {} }, slow: Computer = { work: 3.5, threads: 2, memory: 8, played: {} }

test('a strong computer is offered the most, a weak one fewer, and one that bears none of them the least', () => {
  assert.equal(mostFor(COUNTS, quick), 64)
  assert.ok(mostFor(COUNTS, slow) < 64)
  assert.equal(mostFor(COUNTS, { work: 40, threads: 1, memory: 8, played: {} }), 16)
})
test('more armies never go better, nor does a slower computer or one with fewer threads', () => {
  for (const computer of [quick, slow]) for (let count = 16; count < 64; count++) assert.ok(speedOf(count + 1, computer) <= speedOf(count, computer))
  for (let threads = 1; threads < 16; threads++) assert.ok(speedOf(64, { ...slow, threads: threads + 1 }) >= speedOf(64, { ...slow, threads }))
  assert.ok(speedOf(32, { ...slow, work: 4 }) <= speedOf(32, slow))
})
test('of a number that is too much one reads it before, and which one is not', () => {
  const weak = slow, most = mostFor(COUNTS, weak)
  assert.match(wordsFor(64, COUNTS, weak), /^Too much for this computer: the largest battles would run at \d+ % of full speed\./)
  if (bears(most, weak)) assert.ok(wordsFor(64, COUNTS, weak).endsWith(`${most} armies run at full speed.`))
  assert.equal(wordsFor(64, COUNTS, quick), 'Runs at full speed on this computer.')
  assert.equal(wordsFor(64, COUNTS, { ...quick, memory: 4 }), 'Needs a computer with 8 GB of memory.')
  assert.ok(mostFor(COUNTS, { ...quick, memory: 4 }) < 64)
})
test('what was played here is the truth, for other numbers too', () => {
  const off: Computer = { ...quick, played: { 32: { load: 1.6, minutes: 30 } } }
  assert.equal(Math.round(speedOf(32, off) * 100), 63)
  assert.ok(speedOf(64, off) < speedOf(32, off) && speedOf(16, off) > speedOf(32, off))
  assert.equal(speedOf(64, { ...slow, played: { 64: { load: 0.9, minutes: 40 } } }), 1, 'also when it is better than was thought')
  assert.equal(speedOf(64, { ...slow, played: { 64: { load: 0.1, minutes: 2 } } }), speedOf(64, slow), 'the first minutes do not say how the later ones go')
  assert.equal(speedOf(64, { ...quick, played: { 64: { load: 2, minutes: 2 } } }).toFixed(3), '0.500', 'unless they are too much already')
  const long = { load: 0.8, minutes: 30 }
  assert.equal(keepNeeded(long, { load: 0.2, minutes: 3 }), long)
  assert.deepEqual([keepNeeded(long, { load: 1.2, minutes: 3 }), keepNeeded(long, { load: 0.5, minutes: 12 }), keepNeeded(undefined, { load: 0.2, minutes: 1 })].map(it => it.load), [1.2, 0.5, 0.2])
})
test('the piece of work is over soon, and the quickest round counts', async () => {
  const times = [0, 9, 9, 12, 12, 15, 15, 18, 18, 21, 21, 24, 24, 27, 27, 30, 30, 33]
  let at = 0, rests = 0
  assert.equal(await timeOfWork(() => times[at++]!, async () => void rests++), 3)
  assert.ok(rests < 12)
})

test('the address says how strong the computers are and how many teams there are, and without a word all is as it was', () => {
  const asked = matchAsked(new URLSearchParams('armies=32&map=The Long Thirst&level=brutal&teams=4&play=9'))!
  assert.deepEqual([asked.count, asked.map, asked.level, asked.teams, asked.me], [32, 'The Long Thirst', 'brutal', 4, 9])
  const usual = matchAsked(new URLSearchParams('armies=64&level=harder'))!
  assert.deepEqual([usual.level, usual.teams, usual.me, usual.menu], ['', 0, 0, undefined])
})

test('on each of our maps for more than eight the numbers of all places can be read and do not touch', () => {
  const maps = readdirSync('maps').filter(name => name !== 'plans')
  assert.ok(maps.length >= 7)
  for (const name of maps) {
    const text = readFileSync(`maps/${name}/MapCache.ini`, 'latin1'), at = (word: string): [number, number] => {
      const found = new RegExp(`${word} = X:([-\\d.]+) Y:([-\\d.]+)`).exec(text)!
      return [Number(found[1]), Number(found[2])]
    }
    const [width, height] = at('extentMax'), count = Number(/numPlayers = (\d+)/.exec(text)![1])
    const places = Array.from({ length: count }, (_, i) => at(`Player_${i + 1}_Start`)).map(([x, y]) => ({ x: x / width, y: 1 - y / height }))
    const { size, at: numbers } = layNumbers(places, width / height)
    // In the list of maps the picture is some 220 points wide on a screen of 1440 x 900.
    assert.ok(size * 2.2 >= 8.5, `${name}: letters of ${(size * 2.2).toFixed(1)} points`)
    assert.ok(numbers.every(({ x, y }, i) => Math.hypot(x - places[i]!.x, y - places[i]!.y) < 0.025), `${name}: each stands at its place`)
  }
})

test('a page with room for eight knows all places of a map for 32, or its picture would show eight', () => {
  const before = { TheMapCache: G.TheMapCache, TheNameKeyGenerator: G.TheNameKeyGenerator }, maps = new MapCache()
  Object.assign(G, { TheMapCache: maps, TheNameKeyGenerator: { keyToName: () => 'InitialCameraPosition', nameToKey: () => 1 } })
  try {
    parseMapCacheDefinition({ getNextToken: () => 'maps_5Cwide_5Cwide_2Emap', initFromINI: (map: { m_numPlayers: number; m_waypoints: { x: number }[] }) => {
      map.m_numPlayers = 32
      for (const [i, place] of map.m_waypoints.entries()) place.x = i + 1
    } } as unknown as INI)
  } finally {
    Object.assign(G, before)
  }
  const map = [...maps.values()][0]!
  assert.deepEqual([map.m_numPlayers, map.m_numStarts, map.m_waypoints.get('Player_32_Start')?.x, map.m_waypoints.has('Player_33_Start')], [8, 32, 32, false])
})

test('the small picture of a map fills its square, whatever the shape of the map: the game pulls it over all of it, and the marks lay beside their places', () => {
  for (const name of readdirSync('maps').filter(name => name !== 'plans')) {
    const bytes = readFileSync(`maps/${name}/${name}.tga`), width = bytes[12]! | bytes[13]! << 8, height = bytes[14]! | bytes[15]! << 8
    const light = (row: number): number => bytes.subarray(18 + row * width * 4, 18 + (row + 1) * width * 4).filter((_, i) => i % 4 < 3).reduce((sum, it) => sum + it, 0)
    assert.ok(light(0) > 0 && light(height - 1) > 0, name)
  }
})
