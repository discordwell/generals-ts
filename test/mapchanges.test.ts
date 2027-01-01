// Of a map of the game only what somebody has changed is passed on. One of our own maps, with a mission on it, stands for it here.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { say, sayAll, THEN, WHEN } from '../src/editor/blanks.ts'
import { alignedTo, changesOf, isMadeOf, makeWhole, type MapChanges, readChanges, sumOf, writeChanges } from '../src/editor/changes.ts'
import { type Change, inOrder, MapDoc } from '../src/editor/doc.ts'
import type { MapData, Script } from '../src/editor/map.ts'
import { besideOf, readMap, writeMap } from '../src/editor/mapfile.ts'
import { rename } from '../src/editor/names.ts'
import { PATTERNS } from '../src/editor/patterns.ts'
import { nameOf, newSide, playerOf, setCount } from '../src/editor/people.ts'

const LETTER = 'They have taken the old mill above the river, and whoever comes too near is shot at from its roof.'
/** What the game has: a file, and the texts beside it */
const theirs = ((): { bytes: Uint8Array; beside: { name: string; bytes: Uint8Array }[] } => {
  const doc = new MapDoc(readMap(readFileSync(new URL('../maps/Reedwater/Reedwater.map', import.meta.url)))), { map } = doc, newId = (): number => doc.newId(), ground = { map, newId, soldierOf: () => 'Soldier' }
  const does = (changes: readonly Change[]): void => doc.do('', changes)
  does(newSide(map, newId, 'Millers', 'The millers', 'FactionOne', true))
  does(newSide(map, newId, 'TollBand', 'The band at the bridge', 'FactionTwo', false))
  does(setCount(map, newId, 'teamMillers', 'Soldier', 4, [600, 600]))
  for (const name of ['ambush', 'wave', 'won', 'lost'] as const) does(PATTERNS[name].make(ground, [[900, 900], [700, 700]]).changes)
  does(rename(map, 'group', 'Ambush 1', 'Secret riders'))
  does([{ in: 'texts', was: null, is: { id: newId(), name: 'Letter', text: LETTER } }])
  return { bytes: writeMap(map), beside: besideOf(map, []) as { name: string; bytes: Uint8Array }[] }
})()
const open = (): MapData => readMap(theirs.bytes, theirs.beside)
const named = (map: MapData, name: string): Script => [...map.scripts.values()].find(script => script.name === name)!

/** A good deal of everything that one does in the editor */
function edited(): { doc: MapDoc; map: MapData } {
  const doc = new MapDoc(open()), { map } = doc, newId = (): number => doc.newId(), things = inOrder(map.things), set = (was: Script, more: Partial<Script>): void => doc.do('', [{ in: 'scripts', was, is: { ...was, ...more } }])
  doc.do('', [{ in: 'things', was: things[5]!, is: { ...things[5]!, x: things[5]!.x + 30 } }, { in: 'things', was: things[9]!, is: null }])
  doc.do('', setCount(map, newId, 'Secret riders', 'Tank', 2))
  doc.do('', PATTERNS.task.make({ map, newId, soldierOf: () => 'Soldier' }, [[1200, 800]]).changes)
  const ambush = named(map, 'Ambush 1'), wave = named(map, 'Wave 1')
  set(ambush, { then: [ambush.then[1]!, say(THEN, 'TEAM_HUNT', 'Secret riders'), ambush.then[0]!, ambush.then[2]!], easy: false })
  set(wave, { then: [wave.then[0]!, say(THEN, 'SET_MILLISECOND_TIMER', 'Wave 1', 90)] })
  // A copy of theirs, with one sentence more
  doc.do('', [{ in: 'scripts', was: null, is: { ...ambush, id: newId(), at: 99, name: 'Ambush once more', when: [[...ambush.when[0]!, say(WHEN, 'FLAG', 'night', 1)]] } }])
  const letter = [...map.texts.values()].find(({ name }) => name === 'Letter')!
  doc.do('', [{ in: 'texts', was: letter, is: { ...letter, text: LETTER.replace('from its roof', 'from the bell tower') } }])
  doc.do('', rename(map, 'side', 'TollBand', 'Wolves'))
  const at = 300 * map.ground.width + 200, was = map.ground.heights.slice(at, at + 20)
  doc.do('', [{ in: 'cells', of: 'heights', at, wide: 20, was, is: was.map(height => height + 6) }, { in: 'world', was: map.world, is: { ...map.world, weather: 1 } }])
  return { doc, map }
}
const everyText = (value: unknown, all = new Set<string>()): Set<string> => {
  if (typeof value === 'string') all.add(value)
  else if (value instanceof Map) for (const one of value.values()) everyText(one, all)
  else if (typeof value === 'object' && value !== null && !ArrayBuffer.isView(value)) for (const one of Object.values(value)) everyText(one, all)
  return all
}

test('the changes of a map make it whole again out of the same one, to the byte', () => {
  const { map } = edited(), file = writeChanges(changesOf(open(), map, 'Reedwater', 'sum')), changes = readChanges(file), { made, lacks } = makeWhole(open(), changes)
  assert.equal(lacks, 0)
  assert.ok(made)
  assert.equal(sumOf(made), changes.sum)
  for (const list of ['things', 'areas', 'links', 'sides', 'teams', 'folders', 'scripts', 'texts'] as const) assert.deepEqual(inOrder<{ id: number }>(made[list]), inOrder<{ id: number }>(map[list]), list)
  assert.deepEqual([made.world, made.lights], [map.world, map.lights])
  for (const cells of ['heights', 'tiles', 'blends', 'thirds', 'cliffs', 'closed'] as const) assert.ok(Buffer.compare(Buffer.from(made.ground[cells].buffer), Buffer.from(map.ground[cells].buffer)) === 0, cells)
  assert.ok(Buffer.compare(writeMap(made), writeMap(map)) === 0)
  assert.ok(file.length < 20_000, `${file.length} bytes`)
  // Nothing changed is hardly anything.
  const nothing = changesOf(open(), open(), 'Reedwater', 'sum')
  assert.deepEqual([nothing.lists, nothing.cells], [{}, {}])
})

test('nothing of the map itself stands in its changes', () => {
  const { map } = edited(), file = new TextDecoder().decode(writeChanges(changesOf(open(), map, 'Reedwater', 'sum'))), old = open()
  const texts = [...everyText([old.sides, old.teams, old.scripts, old.areas, old.texts, old.things])].filter(text => text.length >= 5 && !WHEN.has(text) && !THEN.has(text) && !/^[<[]/.test(text) && text !== 'Soldier')
  assert.ok(texts.includes('Secret riders') && texts.includes('TollBand') && texts.includes('Ambush 1') && texts.includes(LETTER))
  // 'Ambush once more' is the name that somebody has given.
  for (const text of texts) assert.ok(!file.replaceAll('Ambush once more', '').includes(text), text)
  for (let at = 0; at + 24 < LETTER.length; at++) assert.ok(!file.includes(LETTER.slice(at, at + 24)), LETTER.slice(at, at + 24))
  assert.ok(file.includes('bell tower') && file.includes('Wolves'))
})

test('of a text that was changed in several places only the new words are passed on', () => {
  const doc = new MapDoc(open()), { map } = doc, letter = [...map.texts.values()].find(({ name }) => name === 'Letter')!, now = LETTER.replace('They have', 'Wolves have').replace('above the river', 'by the lake').replace('its roof', 'the trees')
  doc.do('', [{ in: 'texts', was: letter, is: { ...letter, text: now } }])
  const changes = changesOf(open(), map, 'Reedwater', 'sum'), file = new TextDecoder().decode(writeChanges(changes))
  for (let at = 0; at + 16 <= LETTER.length; at++) assert.ok(!file.includes(LETTER.slice(at, at + 16)), LETTER.slice(at, at + 16))
  assert.equal(makeWhole(open(), changes).made!.texts.get(letter.id)!.text, now)
})

test('a map of the game that somebody has saved and opened from a file is known again, and only its changes go out', () => {
  const { map } = edited(), file = readMap(writeMap(map), besideOf(map, []) as { name: string; bytes: Uint8Array }[]), own = readMap(readFileSync(new URL('../maps/Whitehorn/Whitehorn.map', import.meta.url)))
  assert.deepEqual([isMadeOf(open(), file), isMadeOf(open(), own)], [true, false])
  const changes = changesOf(open(), alignedTo(open(), file), 'Reedwater', 'sum'), words = writeChanges(changes), { made } = makeWhole(open(), readChanges(words))
  assert.equal(sumOf(made!), changes.sum)
  assert.ok(words.length < 30_000, `${words.length} bytes`)
  const say = (map: MapData): unknown => [inOrder(map.sides).map(side => [nameOf(side), side.props.playerEnemies]), inOrder(map.scripts).map(({ name, then, when }) => [name, when, then]).sort(), inOrder(map.things).map(({ name, x, y, props }) => JSON.stringify([name, x, y, props])).sort(), inOrder(map.texts).map(({ name, text }) => [name, text]).sort()]
  assert.deepEqual(say(made!), say(map))
  for (const script of made!.scripts.values()) assert.ok(made!.sides.has(script.side))
  for (const text of [LETTER, 'Secret riders', 'Ambush 1: text']) assert.ok(!new TextDecoder().decode(words).includes(text), text)
})

/** The same map as others may have it: two things more at its beginning, so that all numbers are others, and one script less */
function edition(change: (doc: MapDoc) => void): MapData {
  const doc = new MapDoc(open())
  change(doc)
  const { map } = doc, [first] = inOrder(map.things), shifted = new Map(map.things)
  shifted.set(first!.id - 0.5, { ...first!, id: first!.id - 0.5, x: first!.x + 1 })
  return readMap(writeMap({ ...map, things: shifted }), besideOf(map, []))
}
test('in another edition of the map each piece is looked for, and one that is missing keeps it from beginning', () => {
  const { map } = edited(), changes = changesOf(open(), map, 'Reedwater', 'sum')
  const other = edition(() => {}), { made, lacks } = makeWhole(other, changes)
  assert.equal(lacks, 0)
  assert.equal(made!.things.size, map.things.size + 1)
  const script = named(made!, 'Ambush once more')
  assert.equal(nameOf(made!.sides.get(script.side)!), nameOf(playerOf(made!)!))
  assert.equal(script.then.map(one => sayAll(THEN, one)).length, 3)
  assert.equal([...made!.sides.values()].filter(side => nameOf(side) === 'Wolves').length, 1)

  const less = makeWhole(edition(doc => { const was = named(doc.map, 'Ambush 1'); doc.do('', [{ in: 'scripts', was, is: null }]) }), changes)
  assert.equal(less.made, null)
  assert.ok(less.lacks > 0 && less.lacks < less.pieces / 4, `${less.lacks} of ${less.pieces}`)
  const ground = edition(doc => { const at = 300 * doc.map.ground.width + 205; doc.do('', [{ in: 'cells', of: 'heights', at, wide: 1, was: doc.map.ground.heights.slice(at, at + 1), is: Uint8Array.of(99) }]) })
  assert.equal(makeWhole(ground, changes).lacks, 1)
})

test('changes of a stranger that are broken end with a word', () => {
  assert.throws(() => readChanges(new TextEncoder().encode('{"form":1}')), /no changes of a map/)
  assert.throws(() => readChanges(new TextEncoder().encode('hello')), /no changes of a map/)
  const good = changesOf(open(), edited().map, 'Reedwater', 'sum'), bad = (change: Partial<MapChanges>): MapChanges => readChanges(writeChanges({ ...good, ...change }))
  assert.throws(() => bad({ of: { ...good.of, map: '..\\..\\x' } }), /no changes of a map/)
  assert.equal(makeWhole(open(), bad({ size: [1, 1] })).made, null)
})
