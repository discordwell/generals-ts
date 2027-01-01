import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company, type CompanyOptions } from '../judge/company.ts'
import { Countdown, GATHERS, NEXT } from '../src/net/beside.ts'
import type { Client } from '../src/net/client.ts'
import type { Match, Purpose } from '../src/net/machines.ts'
import { GAME, type Room, SLOTS, slotsIn, STARTS } from '../src/net/protocol.ts'

/** A match in which some are out, with pages that go to the room beside it as those of players do. */
class Evening extends Company {
  constructor(players: number, options: CompanyOptions = {}) {
    super(players, options)
    this.service.relay!.wall = () => this.world.now
    this.begin()
  }
  codes = new Map<number, string>()
  /** He has lost, and presses the button. */
  goes(...who: number[]): void {
    for (const i of who) this.tell({ kind: 'aside' }, i)
    this.wait(1)
    for (const i of who) {
      const { aside } = this.robots[i]!.client
      assert.ok(aside && aside.code !== '', `a place for ${i}`)
      this.codes.set(i, aside.code)
      this.reload(i, { code: aside.code })
    }
    this.wait(1)
    this.looks(...who)
  }
  /** What a page says when it has looked at the map. */
  looks(...who: number[]): void {
    for (const side of who.map(i => this.at(i))) if (!side.values.has('mapCRC')) for (const [name, value] of [['map', 'small'], ['mapCRC', '77 0 0'], ['places', '8']] as const) this.robots[this.hostOf(side)]!.client.tell({ kind: 'set', place: GAME, name, value })
    for (const i of who) this.robots[i]!.client.tell({ kind: 'set', place: this.at(i).me, name: 'has', value: '77 0 0' })
    this.wait(1)
  }
  at(who: number): Room { return this.robots[who]!.client.room! }
  hostOf(room: Room): number { return this.robots.findIndex(({ client }) => client.room?.code === room.code && client.room.me === room.host) }
  returns(...who: number[]): void {
    for (const i of who) {
      this.robots[i]!.client.quit()
      this.reload(i, { code: this.room.code })
    }
    this.wait(2)
  }
  people(room: Room): string { return room.seats.filter(({ kind, place }) => kind === 'player' && place < SLOTS).map(({ name }) => name).join(' ') }
}
const isOver = (client: Client): boolean => client.room!.phase === 'room'

test('those who are out play beside the match, keep their places in it, and are asked back when it ends', () => {
  const evening = new Evening(6)
  evening.goes(3, 4)
  const side = evening.at(3)
  assert.notEqual(side.code, evening.room.code)
  assert.deepEqual([evening.people(side), side.main], ['P3 P4', { code: evening.room.code, isPlaying: true, isMany: false, starts: '', needs: [] }])
  assert.equal(evening.room.beside, 2)
  assert.deepEqual(evening.room.seats.filter(({ isBeside }) => isBeside).map(({ place, isHere }) => [place, isHere]), [[3, false], [4, false]])
  assert.equal(evening.room.held, null, 'nobody waits for them')
  // Nor does whoever looks after the machines take them for lost.
  assert.deepEqual(evening.service.relay!.seen(evening.world.now).map(({ isBeside, people }) => [isBeside, people.filter(({ isHere }) => isHere).length]), [[false, 6], [true, 2]])
  // It begins by itself a minute after two are there.
  evening.wait(GATHERS / 1000 - 5)
  assert.equal(evening.at(3).phase, 'room')
  evening.wait(12)
  assert.equal(evening.at(3).phase, 'playing')
  assert.ok(evening.robots[4]!.client.progress.ran > 30)
  // The large match ends. Theirs goes on.
  const before = evening.world.now
  for (const i of [0, 1, 2, 5]) evening.tell({ kind: 'leave', game: 1 }, i)
  evening.wait(3)
  assert.ok(isOver(evening.host))
  const { main } = evening.at(4)
  assert.equal(main!.isPlaying, false)
  assert.ok(Math.abs(Number(main!.starts) - before - NEXT) < 3000)
  assert.equal(evening.room.values.get(STARTS), main!.starts)
  assert.equal(evening.at(3).phase, 'playing')
  evening.returns(3)
  assert.deepEqual([evening.at(3).code, evening.at(3).me, evening.room.beside], [evening.room.code, 3, 1])
  // Nobody waits for the one who is not back: he watches this match, and has his place again behind it.
  for (const i of [1, 2, 3, 5]) evening.robots[i]!.client.ready()
  evening.wait(1)
  evening.tell({ kind: 'start', isWithout: false })
  evening.wait(8)
  assert.equal(evening.room.phase, 'playing')
  assert.equal(evening.people(evening.room), 'P0 P1 P2 P3 P5')
  assert.equal(evening.room.values.get(STARTS), undefined)
  evening.returns(4)
  assert.ok(evening.at(4).me >= SLOTS)
  evening.tell({ kind: 'end', game: 2 })
  evening.wait(3)
  assert.equal(evening.at(4).me, 4)
})

test('it begins at once when all in it are ready, and not before somebody has the map', () => {
  const evening = new Evening(5)
  evening.goes(2, 3)
  evening.robots[2]!.client.ready()
  evening.wait(2)
  assert.equal(evening.at(2).phase, 'room')
  evening.robots[3]!.client.ready()
  evening.wait(1)
  assert.notEqual(evening.at(2).phase, 'room')
  // Nobody who has pressed the button finds a match in which he can only watch, because all others were ready before his page was there.
  const third = new Evening(5)
  third.goes(2, 3)
  third.tell({ kind: 'aside' }, 4)
  third.wait(1)
  for (const i of [2, 3]) third.robots[i]!.client.ready()
  third.wait(5)
  assert.equal(third.at(2).phase, 'room')
  third.reload(4, { code: third.at(2).code })
  third.wait(1)
  third.looks(4)
  third.robots[4]!.client.ready()
  third.wait(2)
  assert.notEqual(third.at(2).phase, 'room')
  assert.equal(third.people(third.at(2)).split(' ').length, 3)
  const other = new Evening(5)
  other.goes(2, 3)
  other.robots[3]!.client.tell({ kind: 'set', place: other.at(3).me, name: 'has', value: '' })
  other.wait(GATHERS / 1000 + 20)
  assert.equal(other.at(2).phase, 'room')
  other.looks(3)
  other.wait(12)
  assert.notEqual(other.at(2).phase, 'room')
})

test('who comes while a match beside it runs, or when eight are there, gathers in another room', () => {
  const evening = new Evening(20)
  evening.goes(...Array.from({ length: 11 }, (_, i) => i + 3))
  const rooms = new Map<string, number>()
  for (let i = 3; i < 14; ++i) rooms.set(evening.at(i).code, (rooms.get(evening.at(i).code) ?? 0) + 1)
  assert.deepEqual([...rooms.values()], [8, 3])
  assert.equal(evening.room.beside, 11)
  evening.wait(GATHERS / 1000 + 8)
  assert.deepEqual([evening.at(3).phase, evening.at(13).phase], ['playing', 'playing'])
  evening.goes(14)
  assert.equal(evening.people(evening.at(14)), 'P14')
  evening.wait(GATHERS / 1000 + 8)
  assert.equal(evening.at(14).phase, 'room', 'one alone waits')
})

test('only people of the first room get in, and whom its host sends away is out there too', () => {
  const evening = new Evening(4)
  evening.goes(2, 3)
  const { code } = evening.at(2)
  const stranger = evening.come({ code })
  evening.wait(1)
  assert.equal(stranger.client.closed, 'locked')
  evening.tell({ kind: 'remove', id: evening.room.seats[3]!.id, isForGood: false })
  evening.wait(3)
  assert.deepEqual([evening.robots[3]!.client.closed, evening.people(evening.at(2)), evening.room.beside], ['removed', 'P2', 1])
})

test('the host can have none: nobody begins one any more, and one that runs goes on', () => {
  const evening = new Evening(6)
  evening.goes(2, 3)
  evening.wait(GATHERS / 1000 + 8)
  assert.equal(evening.at(2).phase, 'playing')
  evening.tell({ kind: 'besides', are: false }, 1) // He is no host.
  evening.tell({ kind: 'besides', are: false })
  evening.wait(1)
  assert.equal(evening.room.beside, null)
  evening.tell({ kind: 'aside' }, 4)
  evening.wait(2)
  assert.deepEqual(evening.robots[4]!.client.aside, { code: '' })
  assert.equal(evening.at(2).phase, 'playing')
  for (const i of [2, 3]) evening.tell({ kind: 'leave', game: 1 }, i)
  evening.wait(GATHERS / 1000 + 10)
  assert.equal(evening.at(2).phase, 'room')
})

test('whose page comes neither there nor back loses his place as anybody does, and who watches can play beside it too', () => {
  const evening = new Evening(4)
  const watcher = evening.robots.length
  evening.come()
  evening.wait(5)
  assert.ok(evening.at(watcher).me >= SLOTS)
  evening.goes(watcher, 3)
  assert.equal(evening.people(evening.at(3)), `P${watcher} P3`)
  evening.kill(3)
  evening.wait(100)
  assert.equal(evening.at(watcher).phase, 'room')
  assert.equal(evening.room.beside, 2, 'he may still come back there')
  evening.wait(40)
  assert.deepEqual([evening.room.beside, evening.room.seats[3]!.kind], [1, 'player'])
})

test('all of it stands again when the relay has ended', () => {
  const evening = new Evening(5, { size: 2000 })
  evening.goes(3, 4)
  evening.wait(GATHERS / 1000 + 8)
  assert.equal(evening.at(3).phase, 'playing')
  evening.service.end()
  evening.wait(1)
  evening.service.start()
  evening.service.relay!.wall = () => evening.world.now
  evening.wait(10)
  assert.deepEqual([evening.at(3).phase, evening.at(3).main?.code, evening.room.beside, evening.room.phase], ['playing', evening.room.code, 2, 'playing'])
  for (const i of [0, 1, 2]) evening.tell({ kind: 'leave', game: 1 }, i)
  evening.wait(3)
  assert.equal(evening.at(4).main?.isPlaying, false)
  evening.returns(3, 4)
  assert.deepEqual([evening.at(3).me, evening.at(4).me, evening.room.beside], [3, 4, 0])
})

test('somebody who comes in the last seconds has time for the map, and one who goes stops the clock', () => {
  const countdown = new Countdown(), one = { isReady: false, hasMap: true }
  assert.equal(countdown.look(0, [one], 0, true), false)
  assert.equal(countdown.at, null)
  countdown.look(1000, [one, one], 0, true)
  assert.equal(countdown.at, 1000 + GATHERS)
  countdown.look(GATHERS, [one, one, one], 0, true)
  assert.equal(countdown.at, GATHERS + 8000)
  assert.equal(countdown.look(GATHERS + 8000, [one, one, one], 0, true), true)
  countdown.look(GATHERS + 8001, [one], 0, true)
  assert.equal(countdown.at, null)
  // Two are there and ready, and a third has pressed the button: they wait for him, but not for ever.
  const ready = { isReady: true, hasMap: true }, other = new Countdown()
  assert.equal(other.look(0, [ready], 1, true), false)
  assert.equal(other.at, GATHERS)
  assert.equal(other.look(1000, [ready, ready], 1, true), false)
  assert.equal(other.look(GATHERS, [ready, ready], 1, true), true)
  assert.equal(other.look(GATHERS + 1, [ready, ready], 0, true), true)
})

test('when the host goes back to a moment before somebody was out he is told that he has his army again, and has it when he comes', () => {
  const evening = new Evening(5, { size: 2000 })
  evening.wait(70)
  evening.goes(3, 4)
  assert.deepEqual(evening.at(3).main!.needs, [])
  evening.tell({ kind: 'back', game: 1, frame: evening.room.back! })
  evening.wait(15)
  assert.deepEqual([evening.at(3).main!.needs.toSorted(), evening.at(3).main!.isPlaying], [[0, 1], true])
  evening.returns(3)
  evening.wait(20)
  const mine = evening.room.seats[3]!
  assert.deepEqual([mine.isOut, mine.isLetGo, mine.isHere, mine.isBeside], [false, false, true, false])
  assert.deepEqual(evening.at(4).main!.needs, [evening.at(4).me])
})

test('whoever is out of a match beside the first one plays the next one there, and counts as one who is beside it', () => {
  const evening = new Evening(7)
  evening.goes(2, 3, 4)
  evening.wait(GATHERS / 1000 + 8)
  const { code } = evening.at(2)
  assert.equal(evening.at(2).phase, 'playing')
  evening.goes(5)
  evening.goes(4)
  assert.notEqual(evening.at(4).code, code)
  assert.equal(evening.people(evening.at(4)), 'P5 P4')
  assert.equal(evening.room.beside, 4)
  evening.wait(70)
  assert.deepEqual([evening.at(4).phase, evening.room.beside, evening.at(2).phase], ['playing', 4, 'playing'])
})

/** A machine for matches beside a large one. */
function withMachine(evening: Evening): { begun: [match: Match, isBeside: boolean][]; canPlayBeside: boolean; isOver: boolean } {
  const machines = {
    begun: [] as [Match, boolean][], canPlayBeside: true, areThere: true, isOver: false,
    freeFor: (): 'server' | null => (machines.canPlayBeside ? 'server' : null), along: () => false, frames() {}, cameOf: () => null, comeTo: () => 0, leads() {}, order() {},
    begin(match: Match, { isBeside }: Purpose) { return machines.canPlayBeside && (machines.begun.push([match, isBeside]), true) },
    stateOf: () => ({ seconds: 1, isOver: machines.isOver, back: 0 }), recordOf: () => null, runsOn: () => null, sizeOf: () => 0, armiesOf: () => [], seat() {}, unseat() {}, end() {}, over() {}, back() {}, host() {}, name() {}, again() {}, save() {}, savedOf: () => null,
  }
  evening.service.relay!.machines = machines
  return machines
}

test('with a machine for it more than eight play in one room beside the large match, and it is a small one again when they are few', () => {
  const evening = new Evening(20), machines = withMachine(evening)
  evening.goes(...Array.from({ length: 11 }, (_, i) => i + 3))
  const side = evening.at(3)
  assert.ok(Array.from({ length: 11 }, (_, i) => evening.at(i + 3).code).every(code => code === side.code))
  assert.deepEqual([slotsIn(evening.at(3)), side.values.get('antimaphack'), side.values.get('rules')], [16, '1', '1'])
  evening.tell({ kind: 'set', place: GAME, name: 'places', value: '16' }, evening.hostOf(side))
  evening.wait(GATHERS / 1000 + 8)
  assert.equal(evening.at(13).phase, 'playing')
  assert.deepEqual(machines.begun.map(([{ seats }, isBeside]) => [seats.length, isBeside]), [[11, true]])
  // While it runs nobody can join, and no second one is as large.
  machines.canPlayBeside = false
  evening.goes(14, 15)
  assert.deepEqual([slotsIn(evening.at(14)), evening.at(14).values.get('antimaphack')], [8, undefined])
  machines.isOver = true
  evening.wait(2)
  assert.equal(evening.at(3).phase, 'room')
  evening.returns(3, 4, 5, 6)
  evening.wait(2)
  assert.deepEqual([slotsIn(evening.at(7)), evening.at(7).values.get('antimaphack')], [8, undefined])
})

test('when that machine has gone in the last moment they work it out themselves', () => {
  const evening = new Evening(20), machines = withMachine(evening)
  evening.goes(...Array.from({ length: 10 }, (_, i) => i + 3))
  evening.tell({ kind: 'set', place: GAME, name: 'places', value: '16' }, evening.hostOf(evening.at(3)))
  machines.canPlayBeside = false
  evening.wait(GATHERS / 1000 + 10)
  assert.deepEqual([evening.at(3).phase, evening.at(3).values.get('antimaphack'), machines.begun.length], ['playing', undefined, 0])
  assert.ok(evening.robots[12]!.client.progress.ran > 20)
})

test('when all who were in a match of the machine are out and play beside it, it is over', () => {
  const evening = new Evening(3), machines = withMachine(evening)
  evening.tell({ kind: 'end', game: 1 })
  evening.wait(3)
  evening.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  evening.wait(1)
  const usual = Object.assign(machines, { over() { machines.isOver = true }, begin: () => true })
  for (const { room } of evening.service.relay!['rooms'].values()) Object.assign(room, { machines }) // It was there before the machine was.
  evening.begin(2)
  assert.equal(evening.room.phase, 'playing')
  evening.goes(1, 2)
  evening.wait(5)
  assert.equal(usual.isOver, false)
  evening.goes(0)
  evening.wait(3)
  assert.deepEqual([usual.isOver, evening.at(1).main!.isPlaying], [true, false])
})
