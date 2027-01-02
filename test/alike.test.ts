// Nothing of the game's goes out in somebody's campaign: a map that was made out of one of its maps is known, in whatever way it came and with half of it changed, and his own is never stopped. Maps of ours stand for the game's here.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type Print, printOf, TheirMaps } from '../src/editor/alike.ts'
import { copy, paste } from '../src/editor/deeds.ts'
import { MapDoc } from '../src/editor/doc.ts'
import type { MapData, Thing } from '../src/editor/map.ts'
import { readMap, writeMap } from '../src/editor/mapfile.ts'
import { startMap } from '../src/editor/start.ts'
import { type GameMap, readMap as readFile } from '../src/formats/map.ts'
import { printArchive, theirsIn, theirSounds } from '../src/browser/page/edit/theirprints.ts'
import type { Files } from '../src/packs/pack.ts'
import { Chance } from '../tools/maps/shape.ts'

const fileOf = (name: string): Uint8Array => readFileSync(new URL(`../maps/${name}/${name}.map`, import.meta.url))
type Short = Pick<GameMap, 'ground' | 'things' | 'sides' | 'teams' | 'areas'>
const river = readFile(fileOf('Reedwater')), hills = readFile(fileOf('Whitehorn')), chance = new Chance(7)
const named = (name: string, map: Short): { name: string; print: Print } => ({ name, print: printOf(map) })
const theirs = new TheirMaps([named('river', river), named('hills', hills)]), behind = (map: Short, besides?: Short): string[] => theirs.behind(printOf(map), besides && printOf(besides)).map(({ name }) => name)

const withHeights = (map: Short, make: (height: number, x: number, y: number, at: number) => number): Short => ({ ...map, ground: { ...map.ground, heights: map.ground.heights.map((height, at) => Math.min(255, Math.max(0, make(height, at % map.ground.width, Math.floor(at / map.ground.width), at)))) } })
const withThings = (map: Short, make: (thing: GameMap['things'][number]) => GameMap['things'][number][]): Short => ({ ...map, things: map.things.flatMap(make) })
const some = (): boolean => chance.from(0, 1) < 0.5, far = (): number => chance.from(-300, 300), waves = (x: number, y: number): number => 60 + 30 * Math.sin(x / 9) * Math.cos(y / 11)
const halfMoved = (map: Short): Short => withThings(map, one => [some() ? one : { ...one, x: one.x + far(), y: one.y + far() }])
/** So many cells less or more on the left and below, and another size */
function cut(map: Short, left: number, below: number, width: number, height: number): Short {
  const heights = new Uint8Array(width * height).fill(20), { ground } = map
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (x + left >= 0 && x + left < ground.width && y + below >= 0 && y + below < ground.height) heights[y * width + x] = ground.heights[(y + below) * ground.width + x + left]!
  return { ...withThings(map, one => { const x = one.x - 10 * left, y = one.y - 10 * below; return x < 0 || y < 0 || x >= 10 * width || y >= 10 * height ? [] : [{ ...one, x, y }] }), ground: { ...ground, width, height, heights } }
}
const { width, height } = river.ground
const WAYS: Record<string, () => Short> = {
  'as it is': () => river,
  'one half of it made anew': () => withThings(withHeights(river, (height, x, y) => x < width / 2 ? waves(x, y) : height), one => one.x < 5 * width ? [] : [one]),
  'the ground raised, and half of the things elsewhere': () => halfMoved(withHeights(river, height => height + 9)),
  'every other corner another one, and half of the things gone': () => withThings(withHeights(river, height => some() ? height + Math.round(chance.from(-3, 3)) : height), one => some() ? [one] : []),
  'cut to a half': () => halfMoved(cut(river, 13, 21, Math.round(width * 0.71), Math.round(height * 0.71))),
  'made larger': () => halfMoved(cut(river, -37, -53, width + 90, height + 100)),
  'its ground alone': () => ({ ...withThings(river, () => []), sides: [], teams: [], areas: [] }),
}
for (const [way, make] of Object.entries(WAYS)) test(`a map of the game is known: ${way}`, () => assert.deepEqual(behind(make()), ['river']))

const fresh = (seed: number, hills: 0 | 0.5 | 1): MapData => startMap({ size: 160, country: 'green', hills, hour: 2, you: 'FactionAmerica', enemy: 'FactionGLA', seed, river: seed % 2 === 0, road: true, village: 3, woods: 1, ambushes: 2 }, { knows: () => true, soldierOf: () => 'Soldier', roomOf: () => 10, widthOf: () => 40 })
/** So much of the one map put onto the other, with the editor's own copy and paste */
function pasted(from: MapData, onto: MapData, part: number): Short {
  const doc = new MapDoc(onto), things = [...from.things.values()].filter(({ id }: Thing) => id % 100 < part * 100).map(({ id }) => id)
  doc.do('', paste(doc.map, () => doc.newId(), copy(from, { things, areas: [] })!, [1400, 1500]).changes)
  return readFile(writeMap(doc.map))
}
/** With its left where its right was, or what was below on the left */
const mirrored = (map: Short): Short => { const { ground: { width, heights } } = map; return { ...withThings(map, one => [{ ...one, x: 10 * width - one.x }]), ground: { ...map.ground, heights: heights.map((_, at) => heights[at - at % width + width - 1 - at % width]!) } } }
const onItsSide = (map: Short): Short => { const { ground: { width, height, heights } } = map; return { ...withThings(map, one => [{ ...one, x: one.y, y: one.x }]), ground: { ...map.ground, width: height, height: width, heights: heights.map((_, at) => heights[at % height * width + Math.floor(at / height)]!) } } }
test('a map of the game that was mirrored or turned is known, and that no changes lead to it', () => {
  const near = (map: Short): [string, boolean][] => theirs.behind(printOf(map)).map(({ name, isTurned }) => [name, isTurned])
  for (const make of [mirrored, onItsSide, (map: Short) => mirrored(onItsSide(map)), (map: Short) => mirrored(WAYS['one half of it made anew']!())]) assert.deepEqual(near(make(river)), [['river', true]])
  assert.deepEqual(near(river), [['river', false]])
})
test('the things of a map of the game that were copied onto another one are known', () => {
  const from = readMap(fileOf('Reedwater'))
  assert.deepEqual(behind(pasted(from, fresh(3, 1), 0.5)), ['river'])
  // One that was opened from the game's list goes out as changes. What was put onto it goes out whole.
  assert.deepEqual(behind(pasted(from, readMap(fileOf('Whitehorn')), 0.5), hills), ['river'])
  assert.deepEqual(behind(halfMoved(hills), hills), [])
  assert.deepEqual(behind(withThings(hills, one => one.x < 2000 ? [one, { ...one, x: one.x + 1234, y: one.y + 60 }] : [{ ...one, x: one.x + 30 }]), hills), [], 'moved together, and copied to its other end')
  assert.deepEqual(behind(pasted(from, readMap(fileOf('Whitehorn')), 0.05), hills), [], 'a small piece is no map')
})

test('a map with nothing on it is known by its words', () => {
  const words = (all: string[]): Short['sides'] => [{ properties: [], buildings: [], scripts: all.map(name => ({ name, isActive: true, isSubroutine: false, scripts: [] })) }]
  const level = (all: string[]): Short => ({ ...river, ground: { ...river.ground, heights: river.ground.heights.map(() => 16) }, things: [], sides: words(all), teams: [], areas: [] }), own = ['The folders of Anna', 'The folders of Fred', 'What a saved game keeps', 'Nobody has been here']
  const maps = new TheirMaps([named('river', river), named('level', level(own))]), of = (map: Short): string[] => maps.behind(printOf(map)).map(({ name }) => name)
  assert.deepEqual(of(level([...own.slice(0, 2), 'Something else entirely'])), ['level'])
  assert.deepEqual(of(level(['A mission of my own', 'The first wave comes'])), [])
  assert.deepEqual(of(level([])), [])
})

test('a map of ours or one that somebody begins anew is never stopped', () => {
  for (const name of ['Cinder Lake', 'Meridian', 'Lantern City']) assert.deepEqual(behind(readFile(fileOf(name))), [], name)
  for (const seed of [1, 2, 3, 4]) for (const hills of [0, 0.5, 1] as const) assert.deepEqual(behind(readFile(writeMap(fresh(seed, hills)))), [], `${seed} ${hills}`)
})

/** An archive as the game has them, with files of these names */
function archive(files: readonly (readonly [name: string, bytes: Uint8Array])[]): Blob {
  const text = new TextEncoder(), heads = files.reduce((sum, [name]) => sum + 9 + name.length, 16), head = new DataView(new ArrayBuffer(heads))
  new Uint8Array(head.buffer).set(text.encode('BIGF'))
  head.setUint32(8, files.length)
  let at = 16, from = heads
  for (const [name, { length }] of files) {
    head.setUint32(at, from)
    head.setUint32(at + 4, length)
    new Uint8Array(head.buffer).set(text.encode(name), at + 8)
    at += 9 + name.length
    from += length
  }
  return new Blob([head.buffer, ...files.map(([, bytes]) => bytes as Uint8Array<ArrayBuffer>)])
}
test('a pack that somebody has put together by hand is told which of its maps are the game\'s', async () => {
  const source = archive([['maps\\reedwater\\reedwater.map', fileOf('Reedwater')], ['maps\\reedwater\\map.str', new Uint8Array(9)], ['maps\\whitehorn\\whitehorn.map', fileOf('Whitehorn')]])
  const all = new TheirMaps(await printArchive({ path: 'Maps.big', size: source.size, time: 0, source: source as File }, 'generals'))
  const maps = new Map([['Mine/Mine.map', writeMap(fresh(5, 0.5))], ['Ford/Ford.map', fileOf('Reedwater')], ['Ford/map.str', new Uint8Array(4)], ['Broken/Broken.map', new Uint8Array(40)]] as const)
  const said = await theirsIn(maps as Files, async map => all.behind(printOf(readFile(map))))
  assert.deepEqual(said.map(({ file, text }) => [file, /"reedwater" from Generals/.test(text)]), [['maps/Ford/Ford.map', true], ['maps/Broken/Broken.map', false]], 'one that nobody can read does not hide the others')
})
test('a voice out of the game is told, and one of his own of the same length is not', async () => {
  const voice = Uint8Array.from({ length: 3000 }, (_, n) => n * 7), own = voice.map((byte, n) => n === 2999 ? byte ^ 1 : byte), source = archive([['data\\audio\\speech\\one.wav', voice], ['data\\audio\\two.wav', new Uint8Array(3000)]])
  const big = (path: string) => ({ path, size: source.size, time: 0, source: source as File }), files = new Map([['assets/mine.wav', own], ['assets/hello.wav', voice], ['assets/picture.png', voice]]) as Files
  for (const path of ['ZH_Generals/SpeechGerman.big', 'AudioZH.big']) assert.deepEqual((await theirSounds(files, [[big(path)], null])).map(({ file }) => file), ['assets/hello.wav'], path)
  assert.deepEqual(await theirSounds(files, [[big('!AnotherMod.big')]]), [], 'what somebody has put there himself is his')
})
