// What happens in a mission that somebody makes in the editor: sentences, names, patterns, texts, and what is still missing.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BLANKS, blankOf, healed, type Kind, kindOf, say, sayAll, sayBlank, THEN, valueOf, WHEN } from '../src/editor/blanks.ts'
import { inOrder, MapDoc } from '../src/editor/doc.ts'
import { at, LESSON } from '../src/editor/lesson.ts'
import { FLAG, type Script, type Sentence } from '../src/editor/map.ts'
import { missing, never } from '../src/editor/missing.ts'
import { namesOf, rename, usesOf } from '../src/editor/names.ts'
import { type Ground, NEW, PATTERNS, type PatternName } from '../src/editor/patterns.ts'
import { enemyOf, groupOf, membersOf, nameOf, newSide, playerOf, setCount } from '../src/editor/people.ts'
import { readTexts, writeTexts } from '../src/editor/texts.ts'
import { clock, endOf, Trace, traced } from '../src/editor/trace.ts'
import { empty } from './emptymap.ts'
import { readFileSync } from 'node:fs'
import { readMap, writeMap } from '../src/editor/mapfile.ts'
import { find } from '../src/editor/search.ts'
import { readMap as readFile, type Script as InFile } from '../src/formats/map.ts'
import { getStringCount, parseStringFile, type Readable, StringInfo } from '../src/formats/csf.ts'

/** A map with somebody who plays, and somebody against him */
function field(): { doc: MapDoc; ground: Ground } {
  const doc = new MapDoc(empty()), newId = (): number => doc.newId()
  doc.do('You', newSide(doc.map, newId, 'You', 'You', 'FactionOne', true))
  doc.do('Wolves', newSide(doc.map, newId, 'Wolves', 'The wolves', 'FactionTwo', false))
  doc.do('Men', setCount(doc.map, newId, 'teamYou', 'Man', 3, [100, 100]))
  return { doc, ground: { map: doc.map, newId, soldierOf: side => nameOf(side) === 'You' ? 'Man' : 'Wolf' } }
}
function put(doc: MapDoc, ground: Ground, name: PatternName, ...spots: [number, number][]): Script {
  const { changes, show } = PATTERNS[name].make(ground, spots)
  doc.do(name, changes)
  return doc.map.scripts.get(show)!
}

test('every sentence says itself in words, and each of its blanks is known', () => {
  for (const all of [WHEN, THEN]) {
    assert.equal(new Set([...all.values()].map(({ number }) => number)).size, all.size)
    for (const { name, kinds } of all.values()) {
      const sentence = say(all, name)
      assert.equal(sentence.blanks.length, kinds.length)
      sentence.blanks.forEach((blank, n) => assert.equal(kindOf(blank), kinds[n]))
      assert.doesNotMatch(sayAll(all, sentence), /[{}]|undefined/, name)
    }
  }
  assert.equal(WHEN.size + THEN.size, 446)
})

test('a value lies where the game looks for it', () => {
  assert.deepEqual(blankOf('REAL', 2.5), { kind: 1, int: 0, real: 2.5, text: '' })
  assert.deepEqual(blankOf('TRIGGER_AREA', 'market'), { kind: 9, int: 0, real: 0, text: 'market' })
  assert.deepEqual(blankOf('COORD3D', { x: 1, y: 2, z: 3 }), { kind: 16, at: { x: 1, y: 2, z: 3 } })
  // A kind has its number and its name.
  const kind = blankOf('KIND_OF_PARAM', 'INFANTRY') as { int: number; text: string }
  assert.equal(BLANKS.KIND_OF_PARAM.choices![kind.int]!.value, kind.text)
  assert.equal(valueOf({ ...kind, kind: 27, real: 0, text: '' }), 'INFANTRY')
  assert.equal(sayBlank(blankOf('ANGLE', Math.PI / 2)), '90°')
  assert.equal(sayBlank(blankOf('TRIGGER_AREA')), 'which area?')
  assert.equal(sayAll(WHEN, say(WHEN, 'COUNTER', 'houses', 0, 12)), 'Counter houses IS less than 12')
  assert.equal(sayAll(THEN, { name: '', number: 3, blanks: [] }), "Show 'Victorious' window and end game")
})

test('a new name goes everywhere at once, and nothing else changes', () => {
  const { doc, ground } = field(), { map } = doc
  const ambush = put(doc, ground, 'ambush', [500, 500], [300, 300])
  put(doc, ground, 'wave', [900, 900], [100, 100])
  const before = new Map(map.things), other = inOrder(map.scripts).find(({ name }) => name === 'Wave 1')!
  doc.do('Rename', rename(map, 'area', 'Ambush 1', 'the bend'))
  const now = map.scripts.get(ambush.id)!
  assert.equal(sayAll(WHEN, now.when[0]![0]!), 'the player has units in the bend.')
  assert.equal(sayAll(THEN, now.then[1]!), 'Ambush 1 attack anything in the bend')
  assert.equal(map.scripts.get(other.id), other)
  for (const [id, thing] of before) assert.equal(map.things.get(id), thing)

  doc.do('Rename', rename(map, 'group', 'Ambush 1', 'the hill band'))
  assert.equal(membersOf(map, 'the hill band').length, 6)
  assert.equal(sayAll(THEN, map.scripts.get(ambush.id)!.then[1]!), 'the hill band attack anything in the bend')
  doc.do('Rename', rename(map, 'side', 'Wolves', 'Dogs'))
  assert.ok(groupOf(map, 'teamDogs'))
  assert.equal(groupOf(map, 'the hill band')!.props.teamOwner, 'Dogs')
  assert.equal(playerOf(map)!.props.playerEnemies, 'Dogs')
  assert.equal(nameOf(enemyOf(map)!), 'Dogs')
  doc.do('Rename', rename(map, 'script', 'Wave 1: there', 'they hunt'))
  assert.equal(groupOf(map, 'Wave 1')!.props.teamOnIdleScript, 'they hunt')
  doc.do('Rename', rename(map, 'way point', 'Wave 1: from', 'the pass'))
  assert.equal(groupOf(map, 'Wave 1')!.props.teamReinforcementOrigin, 'the pass')
  assert.deepEqual(missing(map).map(({ says }) => says).filter(says => says.startsWith('There is no')), [])
  while (doc.undo() !== 'wave');
  assert.equal(map.scripts.get(ambush.id), ambush)
})

test('each pattern makes what its own sentences speak of, also when it is put in twice', () => {
  const { doc, ground } = field(), { map } = doc, spots: [number, number][] = [[500, 500], [300, 300]]
  for (const name of Object.keys(PATTERNS) as PatternName[]) for (const _ of [1, 2]) {
    const script = put(doc, ground, name, ...spots.slice(0, PATTERNS[name].asks.length))
    assert.ok(script, name)
  }
  assert.deepEqual(missing(map).map(({ says }) => says), ['Nothing says where one looks at the beginning.'])
  assert.deepEqual(never(map), [])
  const made = usesOf(map).filter(({ isMade, named, in: list }) => isMade && named !== 'counter' && named !== 'flag' && list !== 'scripts')
  assert.equal(new Set(made.map(({ named, name }) => `${named} ${name}`)).size, made.length)
  assert.ok(namesOf(map, 'area').includes('Ambush 2'))
  // Nobody stands in somebody else.
  const men = inOrder(map.things).filter(({ props }) => 'originalOwner' in props)
  for (const one of men) for (const other of men) if (one !== other) assert.ok(Math.hypot(one.x - other.x, one.y - other.y) > 10)
})

test('a mission says what it still lacks, and a press mends it', () => {
  const nobody = empty()
  assert.match(missing(nobody)[0]!.says, /Nobody plays/)
  const { doc, ground } = field(), { map } = doc
  assert.equal(missing(map).length, 3)
  for (const { cure } of missing(map)) doc.do(cure!.says, cure!.pattern ? PATTERNS[cure!.pattern].make(ground, []).changes : cure!.make!(ground))
  assert.match(missing(map).map(({ says }) => says).join(), /^"Won 1": the mission is won as soon as it begins, because nothing on the map belongs to The wolves then/)
  doc.do('somebody of theirs', setCount(map, ground.newId, 'teamWolves', 'Wolf', 1, [900, 900]))
  assert.deepEqual(missing(map), [])
  const camera = [...map.things.values()].find(({ props }) => props.waypointName === 'InitialCameraPosition')!
  doc.do('far away', [{ in: 'things', was: camera, is: { ...camera, x: camera.x + 900 } }])
  const [dark] = missing(map)
  assert.match(dark!.says, /one sees nothing of one's own/)
  doc.do(dark!.cure!.says, dark!.cure!.make!(ground))
  assert.deepEqual(missing(map), [])
  const [side] = map.sides.keys(), bad: Script = { ...NEW, name: 'bad', id: doc.newId(), side: side!, folder: 0, at: 9, isActive: false, then: [say(THEN, 'MOVE_TEAM_TO', 'nobody', undefined), { name: 'FLY', number: 999, blanks: [] }] }
  doc.do('bad', [{ in: 'scripts', was: null, is: bad }])
  assert.deepEqual(missing(map).map(({ says }) => says), ['There is no group "nobody".', '"bad": which way point?', '"bad" has a sentence that nobody knows: FLY.'])
  assert.deepEqual(never(map), [bad])
})

test('a mission that is over as soon as it begins says so', () => {
  const ends = (patterns: readonly (readonly [PatternName, ...(readonly [number, number])[]])[], hasGuard: boolean, hasMen = true): string[] => {
    const { doc, ground } = field(), { map } = doc
    if (!hasMen) doc.do('nobody', setCount(map, ground.newId, 'teamYou', 'Man', 0))
    if (hasGuard) doc.do('guard', setCount(map, ground.newId, 'teamWolves', 'Wolf', 1, [900, 900]))
    for (const [name, ...spots] of patterns) put(doc, ground, name, ...spots.map(([x, y]): [number, number] => [x, y]))
    return missing(map).map(({ says }) => says).filter(says => says.includes('as soon as it begins')).map(says => says.split(',')[0]!)
  }
  const wave = ['wave', [900, 900], [100, 100]] as const, help = ['help', [900, 900], [100, 100]] as const
  // A wave comes a minute later, and until then nobody of theirs is there: played in the engine such a mission is won in its first step.
  assert.deepEqual(ends([wave, ['won'], ['lost']], false), ['"Won 1": the mission is won as soon as it begins'])
  assert.deepEqual(ends([help, ['won'], ['lost']], true, false), ['"Lost 1": the mission is lost as soon as it begins'])
  assert.deepEqual(ends([wave, ['won'], ['lost']], true), [])
  assert.deepEqual(ends([['ambush', [500, 500], [300, 300]], ['won'], ['lost']], false), [])
})

test('a name that differs in one large letter is another one, as in the game', () => {
  const { doc, ground } = field(), { map } = doc, ambush = put(doc, ground, 'ambush', [500, 500], [300, 300])
  doc.do('', [{ in: 'scripts', was: ambush, is: { ...ambush, then: [say(THEN, 'TEAM_HUNT', 'ambush 1'), say(THEN, 'DISABLE_SCRIPT', 'AMBUSH 1')] } }])
  assert.deepEqual(missing(map).map(({ says }) => says).filter(says => says.startsWith('There is no')), ['There is no group "ambush 1".', 'There is no script "AMBUSH 1".'])
})

test('a sentence of an older map has the blanks that the game adds to it', () => {
  const short = (all: ReadonlyMap<string, Kind>, name: string, count: number, from = 0): Sentence => { const one = say(all, name); return { ...one, blanks: one.blanks.slice(from, from + count) } }
  for (const [name, count, added] of [['ZOOM_CAMERA', 2, [0, 0]], ['MOVE_CAMERA_TO', 3, [0, 0]], ['CAMERA_LOOK_TOWARD_WAYPOINT', 2, [0, 0, 0]], ['CAMERA_LOOK_TOWARD_WAYPOINT', 4, [0]], ['SPEECH_PLAY', 1, [1]], ['TEAM_FOLLOW_WAYPOINTS', 2, [1]], ['MAP_REVEAL_ALL', 0, ['']]] as const) {
    const old = short(THEN, name, count), now = healed(THEN, old)
    assert.deepEqual([now.blanks.slice(0, count), now.blanks.slice(count).map(valueOf)], [old.blanks, added], name)
    assert.deepEqual(now.blanks.map(kindOf), say(THEN, name).blanks.map(kindOf), name)
    assert.doesNotMatch(sayAll(THEN, old), /\?$/, name)
  }
  assert.deepEqual(healed(WHEN, short(WHEN, 'SKIRMISH_SPECIAL_POWER_READY', 1, 1)).blanks.map(valueOf), ['<This Player>', ''])
  const whole = say(THEN, 'ZOOM_CAMERA')
  assert.equal(healed(THEN, whole), whole)
})

test('a group gets larger and smaller around the place where it stands', () => {
  const { doc, ground } = field(), { map } = doc, count = (many: number): void => doc.do('count', setCount(map, ground.newId, 'teamYou', 'Man', many))
  const [first] = membersOf(map, 'teamYou')
  count(10)
  assert.equal(membersOf(map, 'teamYou').length, 10)
  for (const { x, y } of membersOf(map, 'teamYou')) assert.ok(Math.hypot(x - first!.x, y - first!.y) < 70)
  count(1)
  assert.deepEqual(membersOf(map, 'teamYou'), [first])
  count(0)
  assert.deepEqual(membersOf(map, 'teamYou'), [])
})

test('the texts of a mission come back from their file, and the game reads the same', () => {
  const said = ['They said: "No \\ never."', 'One line\nand another', 'Schön, dass du da bist', 'Мы ждали вас', '狼来了']
  for (const some of [said.slice(0, 3), said]) {
    const file = writeTexts(new Map(some.map((text, id) => [id, { id, name: `Talk ${id}: text`, text }])))
    assert.deepEqual(readTexts(file).map(({ text }) => text), some)
    const open = (): Readable => { let at = 0; return { read: (buffer, bytes) => { const part = file.subarray(at, at + bytes); buffer.set(part); at += part.length; return part.length } } }
    const all = Array.from({ length: getStringCount(open()) }, () => new StringInfo())
    assert.ok(parseStringFile(open(), all))
    assert.deepEqual(all.slice(0, some.length).map(({ label, text }) => [label, text]), some.map((text, id) => [`Talk ${id}: text`, text]))
  }
  assert.deepEqual(readTexts(new TextEncoder().encode('// a word\n\nMAP:One\n"a\n  b" voice\nEND\n\nMAP:Two\n"c"\nEnd\n')), [{ name: 'MAP:One', text: 'a b' }, { name: 'MAP:Two', text: 'c' }])
})

test('a mission that is tried says which script went off and when, and is the same mission besides', () => {
  const { doc, ground } = field(), { map } = doc, lost = put(doc, ground, 'lost'), ambush = put(doc, ground, 'ambush', [500, 500], [300, 300]), tried = traced(map), trace = new Trace()
  for (const [id, script] of map.scripts) {
    const other = tried.scripts.get(id)!
    assert.deepEqual({ ...other, then: other.then.slice(1) }, script)
    // A deed for when it is not so would end a script that happens once (ScriptEngine::executeScript).
    assert.deepEqual(other.otherwise, [])
  }
  const words = (script: Script): string => valueOf(tried.scripts.get(script.id)!.then[0]!.blanks[0]!) as string
  for (let n = 0; n < 100; n++) trace.hear(words(ambush), 10 + n)
  trace.hear('somebody else', 30)
  trace.hear(words(lost), 130)
  const played = trace.done(135)
  assert.deepEqual(played.scripts.map(({ id, count }) => [id, count]), [[ambush.id, 100], [lost.id, 1]])
  assert.equal(played.scripts[0]!.at[0], 10)
  assert.ok(played.scripts[0]!.at.length < 100)
  assert.equal(endOf(map, played), 'lost')
  assert.equal(clock(130), '2:10')
})

test('a map for a skirmish has room for a mission as soon as somebody plays there', () => {
  const doc = new MapDoc(empty()), newId = (): number => doc.newId(), { map } = doc
  doc.do('spare', Array.from({ length: 13 }, (_, n) => newSide(map, newId, `Skirmish${n}`, `Skirmish${n}`, `Faction${n}`, false)).flat())
  doc.do('men', setCount(map, newId, 'teamSkirmish3', 'Man', 1))
  doc.do('You', newSide(map, newId, 'You', 'You', 'FactionOne', true))
  assert.deepEqual(inOrder(map.sides).map(nameOf), ['Skirmish3', 'You'])
  assert.equal(map.teams.size, 2)
  doc.do('Wolves', newSide(map, newId, 'Wolves', 'Wolves', 'FactionTwo', false))
  assert.equal(nameOf(enemyOf(map)!), 'Wolves')
  while (map.sides.size < 15) doc.do('more', newSide(map, newId, `More${map.sides.size}`, 'More', 'FactionTwo', false))
  assert.throws(() => newSide(map, newId, 'Last', 'Last', 'FactionTwo', false), /room for 15/)
})

test('the lesson goes on by what stands on the map, and not back when something is taken away', () => {
  const { doc, ground } = field(), { map } = doc, done = (): number => at(map, false), side = (id: number, name: string) => ({ id, name, layer: '', number: 1, isWater: true, isRiver: false, riverStart: 0, points: [] })
  assert.equal(done(), 0)
  doc.do('river', [{ in: 'areas', was: null, is: side(doc.newId(), 'River 1') }])
  assert.equal(done(), 1)
  doc.do('road', [{ in: 'things', was: null, is: { id: doc.newId(), name: 'Road', x: 0, y: 0, z: 0, angle: 0, flags: FLAG.roadFrom, props: {} } }])
  doc.do('village', setCount(map, ground.newId, 'teamPlyrCivilian', 'House', 4, [700, 700]))
  assert.equal(done(), 3)
  doc.do('men', setCount(map, ground.newId, 'teamYou', 'Man', 5))
  put(doc, ground, 'ambush', [500, 500], [300, 300])
  assert.equal(done(), 5)
  doc.do('ten', setCount(map, ground.newId, 'Ambush 1', 'Wolf', 10))
  put(doc, ground, 'reached', [700, 700])
  put(doc, ground, 'lost')
  assert.equal(done(), 8)
  assert.equal(at(map, true), LESSON.length)
  doc.undo()
  assert.equal(at(map, false, 8), 8)
})

test('the first game gets sentences by their numbers, and is offered none that came later', () => {
  const file = readFileSync(new URL('../maps/Reedwater/Reedwater.map', import.meta.url))
  for (const isGenerals of [false, true]) {
    const doc = new MapDoc(readMap(file, [], isGenerals)), { map } = doc, newId = (): number => doc.newId()
    doc.do('', newSide(map, newId, 'You', 'You', 'FactionOne', true))
    doc.do('', PATTERNS.lost.make({ map, newId, soldierOf: () => 'Man' }, []).changes)
    const back = readMap(writeMap(map)), script = inOrder(back.scripts).find(({ name }) => name === 'Lost 1')!
    const inFile = readFile(writeMap(map)).sides.flatMap(({ scripts }) => scripts).find(({ name }) => name === 'Lost 1') as InFile
    assert.deepEqual([inFile.when[0]![0]!.name, inFile.then[0]!.name], isGenerals ? ['', ''] : ['PLAYER_ALL_DESTROYED', 'DEFEAT'])
    // In the editor both are the same.
    assert.equal(script.then[0]!.name, 'DEFEAT')
    assert.equal(sayAll(THEN, script.then[0]!), "Show 'Defeated' window and end game")
    assert.equal(missing(back).some(({ says }) => /when this mission is lost|nobody knows/.test(says)), false)
  }
  assert.ok(find(THEN, 'weather').length > 0)
  assert.equal(find(THEN, 'weather', true).length, 0)
  assert.ok(find(THEN, '', true).length > 30)
})

test('of a wave one reads where it goes, and not that it stands there at once', () => {
  const { doc, ground } = field()
  put(doc, ground, 'wave', [200, 200], [700, 700])
  const wave = [...doc.map.scripts.values()].find(({ name }) => name === 'Wave 1')!
  assert.equal(sayAll(THEN, wave.then[0]!), 'Wave 1 arrives, and goes to Wave 1: to.')
  assert.ok(find(THEN, 'spawn').some(({ name }) => name === 'CREATE_REINFORCEMENT_TEAM'), 'by the word of the original one finds it still')
})

test('what is said at the beginning comes one behind the other, so that one can read it', () => {
  const { doc, ground } = field(), { map } = doc
  put(doc, ground, 'talk')
  put(doc, ground, 'task', [500, 500])
  put(doc, ground, 'talk')
  put(doc, ground, 'talk', [700, 700])
  const say = (name: string): string[] => { const { when, then } = [...map.scripts.values()].find(script => script.name === name)!; return [...when.flat().map(one => sayAll(WHEN, one)), ...then.map(one => sayAll(THEN, one)).filter(words => /timer/i.test(words))] }
  assert.deepEqual(['Talk 1', 'Task 1', 'Task 1: after', 'Talk 2', 'Talk 2: after'].map(name => say(name).join(' ')), ['At once.', 'Timer Task 1 has expired.', 'At once. Set timer Task 1 to expire in 8 seconds.', 'Timer Talk 2 has expired.', 'At once. Set timer Talk 2 to expire in 16 seconds.'])
  assert.ok([...map.scripts.values()].some(({ name }) => name === 'Talk 3') && ![...map.scripts.values()].some(({ name }) => name === 'Talk 3: after'), 'who waits at a place waits for nobody else')
  assert.deepEqual(never(map), [])
})
