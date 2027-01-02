import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company, type CompanyOptions } from '../judge/company.ts'
import { BATTLE, fileOfBattle, fromFile, toFile, wordOf } from '../src/net/battle.ts'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Machines, Match } from '../src/net/machines.ts'
import { joined, withLength } from '../src/net/bytes.ts'
import { anew, Pack } from '../src/net/pack.ts'
import { ANTI_MAPHACK, GAME, LISTED, PASS, SLOTS, slotsIn } from '../src/net/protocol.ts'
import { NOBODY, RUNS } from '../src/net/runs.ts'

/** One evening and the next. */
class Days extends Company {
  constructor(players: number, options: CompanyOptions = {}) {
    super(players, { size: 3000, ...options })
  }
  /** The host presses the button, and has a file. */
  save(): Uint8Array {
    this.tell({ kind: 'save', game: this.room.game })
    this.wait(5)
    const { file } = this.host
    assert.equal(file?.name, BATTLE)
    return file!.bytes!
  }
  open(bytes: Uint8Array): void {
    const battle = fromFile(bytes), word = wordOf(bytes, typeof battle === 'string' ? 0 : battle.seconds)
    this.host.offer(fileOfBattle(word), bytes)
    this.tell({ kind: 'set', place: GAME, name: BATTLE, value: word })
    this.wait(5)
  }
  /** In the room now: each by his name, or the kind of an empty place. */
  get places(): string[] { return this.room.seats.filter(({ place }) => place < SLOTS).map(({ kind, name }) => kind === 'player' ? name : kind) }
}

test('whoever says his name only in the room has his own place in a saved battle, also when he came in under the name that another one had in it', () => {
  // The last one never gave a name, and is called as everybody is who has given none.
  const first = new Days(3)
  first.come({ name: 'Player' })
  first.tell({ kind: 'set', place: 1, name: 'side', value: '4' }, 1)
  first.tell({ kind: 'set', place: 3, name: 'side', value: '2' }, 3)
  first.wait(1)
  first.begin(20)
  first.wait(70)
  const second = new Days(0)
  second.come({ name: 'P0' })
  second.open(first.save())
  second.come({ name: 'Player' })
  assert.deepEqual(second.places.slice(0, 4), ['P0', 'open', 'open', 'Player'])
  second.tell({ kind: 'rename', name: 'P1' }, 1)
  second.wait(1)
  assert.deepEqual(second.places.slice(0, 4), ['P0', 'P1', 'open', 'open'])
  assert.deepEqual([1, 3].map(place => second.room.seats[place]!.values.get('side')), ['4', '2'], 'the armies stay where they were')
  // A name that the battle does not know moves nobody, nor does one whose place is taken.
  second.tell({ kind: 'rename', name: 'Somebody' }, 1)
  second.tell({ kind: 'rename', name: 'P0' }, 1)
  second.wait(1)
  assert.equal(second.robots[1]!.client.room!.me, 1)
  // And who has no name of his own finds the place free that he had.
  second.come({ name: 'Player' })
  assert.equal(second.robots[2]!.client.room!.me, 3)
})

test('a battle that was saved goes on another day: whoever comes has his place by his name, and a computer plays for who does not until he comes', () => {
  const first = new Days(4)
  first.tell({ kind: 'set', place: 3, name: 'side', value: '4' }, 3)
  first.tell({ kind: 'slot', slot: 5, becomes: 'computer' })
  first.tell({ kind: 'set', place: 5, name: 'level', value: 'hard' })
  first.tell({ kind: 'set', place: GAME, name: 'cash', value: '20000' })
  first.wait(1)
  first.begin(20)
  first.robots[2]!.client.send(new Uint8Array([1, 2, 3]))
  first.wait(130)
  const bytes = first.save(), saved = fromFile(bytes)
  assert.ok(typeof saved !== 'string')
  assert.deepEqual([saved.seconds, saved.people.map(({ name }) => name), saved.states.length], [120, ['P0', 'P1', 'P2', 'P3'], 1])
  // Neither a word with which somebody comes in, nor an address.
  for (const token of first.tokens) assert.ok(!Buffer.from(bytes).includes(Buffer.from(token)) && !Buffer.from(bytes).includes(Buffer.from(token).toString('hex')))
  assert.ok(!Buffer.from(bytes).includes('address'))
  assert.ok(first.isSame(), 'and the match goes on meanwhile')
  const then = first.robots[0]!.states.slice(0, 3600)

  // Another room at another relay. They come in another order, one of them is missing, and somebody new is there.
  const second = new Days(0)
  second.come({ name: 'P2' })
  second.open(bytes)
  assert.deepEqual(second.places, ['open', 'open', 'P2', 'open', 'closed', 'computer', 'closed', 'closed'])
  assert.deepEqual([second.room.values.get('cash'), second.room.battle], ['20000', { seconds: 120, people: saved.people }])
  second.come({ name: 'Somebody' })
  assert.ok(second.robots[1]!.client.room!.me >= SLOTS)
  second.come({ name: 'p0' })
  second.come({ name: 'Another' })
  second.tell({ kind: 'rename', name: 'P3' }, 3)
  second.wait(1)
  assert.deepEqual(second.places.slice(0, 4), ['p0', 'open', 'P2', 'P3'])
  // The army is that of the place, and nobody changes anything of what was agreed on.
  second.tell({ kind: 'set', place: 3, name: 'side', value: '2' }, 3)
  second.tell({ kind: 'set', place: GAME, name: 'cash', value: '5' })
  second.tell({ kind: 'slot', slot: 5, becomes: 'open' })
  second.wait(1)
  assert.deepEqual([second.room.seats[3]!.values.get('side'), second.room.values.get('cash'), second.places[5]], ['4', '20000', 'computer'])

  second.begin(20)
  const { seats, phase, game, battle } = second.room
  assert.deepEqual([phase, game, battle], ['playing', 1, null])
  assert.deepEqual(seats.slice(0, 4).map(({ name, isHere, isLetGo }) => [name, isHere, isLetGo]), [['p0', true, false], ['P1', false, true], ['P2', true, false], ['P3', true, false]])
  // They have the state of then, and what comes is the same for all.
  const { states } = second.robots[2]!
  assert.ok(states.length > 3900 && second.isSame())
  assert.deepEqual(second.robots[2]!.changes.map(({ slot, change }) => [slot, change]), [[1, 'computer']])
  assert.ok(then.every((state, frame) => states[frame] === undefined || states[frame] === state), 'as it was then')
  // He comes an hour later, with another browser.
  const token = second.world.bytes(16), hex = Buffer.from(token).toString('hex')
  const ask = (): string => second.service.relay!.claim(second.room.code, hex, 'P1', 'elsewhere', second.world.now)
  assert.equal(ask(), 'asked')
  second.wait(1)
  second.tell({ kind: 'answer', id: second.host.claims[0]!.id, is: true })
  second.wait(1)
  assert.equal(ask(), 'yes')
  const late = second.come({ name: 'P1' }, token)
  second.wait(20)
  assert.deepEqual([late.client.room!.me, second.room.seats[1]!.isLetGo], [1, false])
  assert.ok(second.isSame())
  // And it can be saved again, and the host can go back in it.
  second.wait(70)
  const again = fromFile(second.save())
  assert.ok(typeof again !== 'string' && again.seconds >= 180)
  second.tell({ kind: 'back', game: 1, frame: second.room.back! })
  second.wait(20)
  assert.deepEqual([second.room.game, second.room.phase], [2, 'playing'])
  assert.ok(second.isSame())
})

test('whose armies computers led at the saved moment have them back on the second day, also when it was all of them', () => {
  const first = new Days(3)
  first.begin(75)
  const saved = fromFile(first.save())
  assert.ok(typeof saved !== 'string')
  const bytes = toFile({ ...saved, mark: { ...saved.mark, isLetGo: [0, 1, 2] } }), second = new Days(0)
  for (const name of ['P0', 'P1', 'P2']) second.come({ name })
  second.open(bytes)
  second.begin(20)
  assert.deepEqual([second.room.phase, ...second.room.seats.slice(0, 3).map(({ isHere, isLetGo }) => [isHere, isLetGo])], ['playing', [true, false], [true, false], [true, false]])
  assert.deepEqual(second.robots.map(({ took }) => took.length), [1, 1, 1], 'nobody plays the minute before again')
  assert.ok(second.isSame())
})

test('a battle of hours is there as soon as one of minutes: nobody plays the hours again, nor gets their frames', () => {
  const first = new Days(2)
  first.begin(75)
  const saved = fromFile(first.save())
  assert.ok(typeof saved !== 'string')
  const { mark, room, states: [then] } = saved, frames = 3 * 3600 * 30, pack = new Pack(slotsIn(room))
  const stream = joined([saved.stream, withLength(anew(null)), ...Array.from({ length: frames - mark.frame }, () => withLength(pack.write([])))])
  for (const isLetGo of [[], [0, 1]]) {
    const second = new Days(0)
    for (const name of ['P0', 'P1']) second.come({ name })
    second.open(toFile({ ...saved, seconds: frames / 30, stream, mark: { ...mark, frame: frames, end: stream.length, isLetGo }, states: [{ ...then!, state: { ...then!.state, frame: frames, at: stream.length } }] }))
    second.begin(20)
    assert.deepEqual(second.robots.map(({ took }) => took.length), [1, 1], `led by computers: ${isLetGo.length}`)
    assert.ok(second.robots.every(({ took, client }) => took[0]!.at < second.world.now - 10_000 && client.progress.closed - client.progress.ran < 30), JSON.stringify(second.robots.map(({ took, client }) => [second.world.now - took[0]!.at, client.progress])))
    assert.ok(second.isSame())
  }
})

test('an engine that cannot give its state plays the saved battle again from its beginning', () => {
  const first = new Days(2, { size: 0 })
  first.begin(5)
  first.robots[1]!.client.send(new Uint8Array([7]))
  first.wait(70)
  const bytes = first.save(), then = first.robots[0]!.states
  const second = new Days(0, { size: 0 })
  for (const name of ['P0', 'P1']) second.come({ name })
  // They hear again what they have ordered on the first day.
  for (const robot of second.robots) Object.assign(robot, { isReloaded: true })
  second.open(bytes)
  second.begin(30)
  const { states } = second.robots[1]!
  assert.ok(states.length > 1900 && states.slice(0, 1800).every((state, frame) => state === then[frame]))
  assert.ok(second.isSame())
})

test('only the host saves and opens one, another file is none, and he can play something else after all', () => {
  const first = new Days(2)
  first.begin(20)
  first.tell({ kind: 'save', game: 1 })
  first.wait(5)
  assert.equal(first.host.file, null, 'in its first minute there is nothing to save')
  first.wait(70)
  first.tell({ kind: 'save', game: 1 }, 1)
  first.wait(5)
  assert.equal(first.robots[1]!.client.file, null)
  const bytes = first.save()
  assert.deepEqual([fromFile(new Uint8Array(100)), fromFile(bytes.slice(0, -1)), fromFile(bytes.with(16, 1))], ['other', 'other', 'version'])

  const second = new Days(2)
  second.open(bytes.slice(0, -1))
  assert.deepEqual([second.room.battle, second.room.values.has(BATTLE), second.places.slice(0, 3)], [null, false, ['P0', 'P1', 'open']])
  const word = wordOf(bytes, 60)
  second.robots[1]!.client.offer(fileOfBattle(word), bytes)
  second.tell({ kind: 'set', place: GAME, name: BATTLE, value: word }, 1)
  second.wait(5)
  assert.equal(second.room.battle, null)
  second.open(bytes)
  assert.deepEqual(second.places, ['P0', 'P1', 'closed', 'closed', 'closed', 'closed', 'closed', 'closed'])
  second.tell({ kind: 'set', place: GAME, name: BATTLE, value: '' })
  second.tell({ kind: 'slot', slot: 2, becomes: 'open' })
  second.wait(1)
  assert.deepEqual([second.room.battle, second.places.slice(0, 3)], [null, ['P0', 'P1', 'open']])
  second.begin(5)
  assert.deepEqual([second.room.phase, second.room.back], ['playing', 0])
})

test('a battle from a file that somebody has written himself opens no machine, and promises nothing that is not so', () => {
  const first = new Days(2)
  first.begin(70)
  const saved = fromFile(first.save())
  assert.ok(typeof saved !== 'string')
  const open = (match: Uint8Array, more: readonly (readonly [string, string])[], oneRuns = false): Days => {
    const second = new Days(1)
    for (const { room } of second.service.relay!['rooms'].values()) {
      Object.assign(room, { oneRuns })
      for (const [name, value] of more) room['values'].set(name, value)
    }
    second.open(toFile({ ...saved, match, room: { ...saved.room, values: new Map([...saved.room.values, [PASS, '1'], [RUNS, 'server'], [ANTI_MAPHACK, '1'], [LISTED, 'generals'], ['cash', '12345']]) } }))
    assert.equal(second.room.values.get('cash'), '12345')
    return second
  }
  const of = (days: Days): (string | undefined)[] => [PASS, RUNS, ANTI_MAPHACK, LISTED].map(name => days.room.values.get(name))
  assert.deepEqual(of(open(new Uint8Array(0), [])), [undefined, undefined, undefined, undefined])
  assert.deepEqual(of(open(new Uint8Array(0), [[PASS, '1'], [LISTED, 'zerohour']])), ['1', undefined, undefined, 'zerohour'], 'what is so in this room stays')
  assert.deepEqual(of(open(new Uint8Array(9), [])), [undefined, undefined, '1', undefined], 'the match of a machine is played by one')
  assert.deepEqual(of(open(new Uint8Array(9), [], true)), [undefined, NOBODY, '1', undefined], 'and here is none: the room says that it waits for one')
})

test('where a machine plays the match that one gives it, and another one goes on with it', () => {
  const begun: [Match, { bytes: Uint8Array; absent: number[] } | undefined][] = [], asked: string[] = []
  let saved: { seconds: number; bytes: Uint8Array } | null = null, isOver = false
  const machines: Machines = {
    areThere: true, recordOf: () => null, runsOn: () => null, sizeOf: () => 0, canPlayBeside: false, freeFor: () => 'server', along: () => false, frames() {}, cameOf: () => null, comeTo: () => 0, leads() {}, order() {}, begin: (match, _, saved) => begun.push([match, saved]) > 0, stateOf: () => ({ seconds: 9000, isOver, back: 8940 }), armiesOf: () => [], seat() {}, unseat() {}, end() {}, over() {}, back() {}, host() {}, name() {}, again() {},
    save: match => void asked.push(match), savedOf: () => [saved, saved = null][0],
  }
  const day = (players: number): Days => {
    const days = new Days(players)
    days.service.relay!.machines = machines
    for (const { room } of days.service.relay!['rooms'].values()) Object.assign(room, { machines })
    return days
  }
  const first = day(3)
  first.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  first.tell({ kind: 'set', place: GAME, name: 'map', value: 'maps\\x\\x.map' })
  first.wait(1)
  first.begin()
  first.tell({ kind: 'save', game: 1 })
  first.wait(3)
  assert.deepEqual([asked, first.host.file], [[begun[0]![0].name], null], 'the machine needs a moment')
  const state = Uint8Array.from({ length: 50_000 }, (_, i) => i * i)
  saved = { seconds: 9010, bytes: gzipSync(state) }
  first.wait(3)
  assert.equal(first.host.file, null, 'the host plays himself, and all that the others have is in it')
  first.wait(180)
  const bytes = first.host.file!.bytes!
  first.tell({ kind: 'save', game: 1 })
  first.wait(1)
  saved = { seconds: 9200, bytes: gzipSync(state.subarray(9)) }
  first.wait(3)
  isOver = true
  first.wait(3)
  const last = fromFile(first.host.file!.bytes!)
  assert.equal(typeof last !== 'string' && last.seconds, 9200, 'when it is over he has it at once')
  isOver = false

  const second = day(0)
  second.come({ name: 'P1' })
  for (const { room } of second.service.relay!['rooms'].values()) Object.assign(room, { machines })
  second.open(bytes)
  second.come({ name: 'P2' })
  second.begin()
  const [match, more] = begun[1]!
  assert.deepEqual([more!.absent, gunzipSync(more!.bytes).equals(state)], [[0], true])
  assert.deepEqual(match.seats.map(({ slot, name }) => [slot, name]).sort(), [[0, 'P0'], [1, 'P1'], [2, 'P2']])
  assert.equal(new Set(match.seats.map(({ ticket }) => Buffer.from(ticket).toString('hex'))).size, 3)
  assert.equal(second.robots[1]!.client.played!.match, match.name)
  assert.equal(second.service.relay!.missingFor(second.room.code, ''), 'missing')
})

test('a host who has opened a battle and then lets the last match go on has that one, and behind it an ordinary next one', () => {
  const company = new Days(3)
  company.begin(20)
  company.wait(130)
  const bytes = company.save()
  company.tell({ kind: 'end', game: 1 })
  company.wait(2)
  company.open(bytes)
  assert.ok(company.room.battle !== null)
  company.tell({ kind: 'back', game: 1, frame: company.room.back! })
  company.wait(20)
  assert.deepEqual([company.room.phase, company.room.game, company.room.battle], ['playing', 2, null])
  company.tell({ kind: 'end', game: 2 })
  company.wait(2)
  company.begin(10)
  assert.deepEqual([company.room.phase, company.room.back], ['playing', 0])
  assert.ok(company.frames().every(ran => ran < 600), `it began anew: ${company.frames()}`)
})
