import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import type { Answer } from '../src/net/claims.ts'
import type { Machines, Match } from '../src/net/machines.ts'
import { GAME, SLOTS } from '../src/net/protocol.ts'
import type { Relay } from '../src/net/relay.ts'

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString('hex')

/** Whoever has lost his browser and everything in it opens the link of the room on another computer. */
class Evening extends Company {
  constructor(players: number) {
    super(players, { size: 2000 })
  }
  get relay(): Relay { return this.service.relay! }
  /** The start page says it once. */
  says(token: Uint8Array, name: string, address = 'elsewhere'): Answer { return this.relay.claim(this.room.code, hex(token), name, address, this.world.now) }
  /** What the host, or somebody else, reads. */
  reads(who = 0): [string, boolean][] {
    this.wait(1)
    return this.robots[who]!.client.claims.map(({ name, isSameHouse }) => [name, isSameHouse])
  }
  answers(is: boolean, who = 0): void {
    this.tell({ kind: 'answer', id: this.robots[who]!.client.claims[0]?.id ?? 1, is }, who)
    this.wait(1)
  }
}

test('whoever comes from another computer has his army back when the host says that it is he, and whoever had his seat before has nothing', () => {
  const evening = new Evening(3)
  evening.begin(40)
  evening.tell({ kind: 'lock', is: true })
  const old = evening.tokens[1]!, token = evening.world.bytes(16)
  assert.equal(evening.relay.missingFor(evening.room.code, ''), '')
  assert.equal(evening.says(token, 'P1'), 'here', 'he is still connected')
  evening.kill(1)
  evening.wait(5)
  assert.deepEqual([evening.relay.missingFor(evening.room.code, hex(token)), evening.relay.entryOf(evening.room.code)], ['missing', 'locked'])
  assert.deepEqual([evening.says(token, 'Somebody'), evening.says(token, ''), evening.says(token, 'P2')], ['nobody', 'nobody', 'here'])
  assert.equal(evening.says(token, ' p1 '), 'asked')
  assert.deepEqual([evening.reads(), evening.reads(2)], [[['P1', false]], []], 'only the host is asked')
  // Nobody but him can say it, and a name alone opens nothing.
  evening.answers(true, 2)
  assert.equal(evening.says(token, 'P1'), 'asked')
  const without = evening.come({ name: 'P1' }, token)
  assert.equal(without.client.closed, 'locked')
  evening.robots.pop()
  evening.tokens.pop()
  evening.answers(true)
  assert.deepEqual([evening.says(token, 'P1'), evening.reads()], ['yes', []])

  evening.tokens[1] = token
  evening.reload(1)
  evening.wait(20)
  const { client } = evening.robots[1]!, { seats, phase } = evening.room
  assert.deepEqual([client.room!.me, phase, seats[1]!.name, seats[1]!.isHere, seats[1]!.isLetGo], [1, 'playing', 'P1', true, false])
  client.send(new Uint8Array([1, 2, 3]))
  evening.wait(3)
  assert.ok(evening.isSame())
  // The browser that had his seat is nobody here, and the room is locked.
  const before = evening.come({ name: 'P1' }, old)
  assert.equal(before.client.closed, 'locked')
  assert.equal(client.room!.me, 1)
})

test('the host says no: the same address can ask once more and then nobody is bothered by it, and two who say the same get one seat', () => {
  const evening = new Evening(3), bytes = (): Uint8Array => evening.world.bytes(16)
  evening.begin(40)
  evening.kill(2)
  evening.wait(5)
  const [stranger, fred] = [bytes(), bytes()]
  for (let times = 0; times < 2; ++times) {
    assert.equal(evening.says(stranger, 'P2', 'of a stranger'), 'asked')
    assert.deepEqual(evening.reads(), [['P2', false]])
    evening.answers(false)
    assert.equal(evening.says(stranger, 'P2', 'of a stranger'), 'no')
  }
  assert.deepEqual([evening.says(stranger, 'P2', 'of a stranger'), evening.says(bytes(), 'P2', 'of a stranger'), evening.reads()], ['no', 'no', []])
  // He comes from the same house as before, and the host sees that.
  const other = bytes()
  assert.deepEqual([evening.says(fred, 'P2', 'address 2'), evening.says(other, 'P2', 'third')], ['asked', 'asked'])
  assert.deepEqual(evening.reads(), [['P2', true], ['P2', false]])
  evening.answers(true)
  assert.deepEqual([evening.says(fred, 'P2', 'address 2'), evening.says(other, 'P2', 'third')], ['yes', 'no'])
  // Who closes the page asks no more.
  evening.kill(1)
  evening.wait(5)
  assert.equal(evening.says(other, 'P1', 'third'), 'asked')
  evening.wait(90)
  assert.deepEqual(evening.reads(), [])
})

test('the host himself is let in by whoever stands in for him, and is the host again; who watches meanwhile gets a page that loads the match anew', () => {
  const evening = new Evening(4)
  evening.tell({ kind: 'host', id: evening.room.seats[1]!.id })
  evening.wait(1)
  evening.tell({ kind: 'host', id: evening.room.seats[0]!.id }, 1)
  evening.wait(1)
  evening.begin(40)
  evening.kill(0)
  evening.wait(5)
  // He did not see the button, and watches by his name.
  const token = evening.world.bytes(16), robot = evening.come({ name: 'P0', code: evening.robots[1]!.client.room!.code }, token)
  assert.ok(robot.client.room!.me >= SLOTS)
  assert.deepEqual([evening.reads(1), evening.reads(2)], [[['P0', false]], []])
  evening.wait(100)
  assert.deepEqual(evening.reads(1), [['P0', false]], 'as long as he is there')
  evening.answers(true, 1)
  assert.equal(robot.client.closed, 'seated')
  evening.robots.pop()
  evening.tokens.pop()
  evening.tokens[0] = token
  evening.reload(0, { code: evening.robots[1]!.client.room!.code })
  evening.wait(20)
  assert.deepEqual([evening.room.me, evening.room.host, evening.room.seats[0]!.isLetGo], [0, 0, false])
  evening.tell({ kind: 'lock', is: true })
  evening.wait(1)
  assert.equal(evening.room.isLocked, true)
  assert.ok(evening.isSame())
  // The match goes back to a moment at which he had his old seat: it is his all the same, also when the relay has ended and begun again.
  evening.wait(70)
  evening.service.end()
  evening.wait(1)
  evening.service.start()
  evening.wait(20)
  evening.tell({ kind: 'back', game: 1, frame: evening.room.back! })
  evening.wait(20)
  assert.deepEqual([evening.room.game, evening.room.me, evening.room.phase], [2, 0, 'playing'])
  assert.ok(evening.isSame())
})

test('where a machine plays the match it hears of his new ticket, more than once, and the old one is good for nothing', () => {
  const evening = new Evening(3), begun: Match[] = [], moved: string[] = []
  let state: ReturnType<Machines['stateOf']> = { seconds: 1, isOver: false, back: 0 }
  const machines: Machines = {
    areThere: true, recordOf: () => null, runsOn: () => null, sizeOf: () => 0, canPlayBeside: false, freeFor: () => 'server', along: () => false, frames() {}, cameOf: () => null, comeTo: () => 0, leads() {}, order() {}, begin: match => begun.push(match) > 0, stateOf: () => state, armiesOf: () => [], seat() {}, unseat() {}, end() {}, over() {}, back() {}, host() {}, name() {}, save() {}, savedOf: () => null,
    again: (match, was, ticket) => void moved.push(`${match} ${hex(was)} ${hex(ticket)}`),
  }
  evening.relay.machines = machines
  for (const { room } of evening.relay['rooms'].values()) Object.assign(room, { machines })
  evening.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  evening.tell({ kind: 'set', place: GAME, name: 'map', value: 'maps\\x\\x.map' })
  evening.wait(1)
  evening.begin()
  evening.kill(1)
  evening.wait(5)
  const token = evening.world.bytes(16), [match] = begun
  assert.equal(evening.says(token, 'P1'), 'asked')
  evening.wait(1)
  // While neither of two machines leads the match nobody could be told.
  state = null
  evening.answers(true)
  assert.deepEqual([evening.says(token, 'P1'), moved], ['asked', []])
  state = { seconds: 9, isOver: false, back: 0 }
  evening.answers(true)
  assert.equal(evening.says(token, 'P1'), 'yes')
  evening.wait(5)
  evening.tokens[1] = token
  evening.reload(1)
  evening.wait(3)
  const { played, room } = evening.robots[1]!.client, word = `${match!.name} ${hex(match!.seats[1]!.ticket)} ${hex(played!.ticket)}`
  assert.deepEqual([room!.me, played!.match], [1, match!.name])
  assert.notEqual(hex(played!.ticket), hex(match!.seats[1]!.ticket))
  assert.ok(moved.length > 3 && moved.every(text => text === word), `${moved.length} times`)
  evening.wait(40)
  const { length } = moved
  evening.wait(10)
  assert.equal(moved.length, length, 'and not for ever')
})

test('a house without power for an hour loses no battle, and somebody who has another computer then has his army back', () => {
  const evening = new Evening(2)
  evening.begin(40)
  const { code } = evening.room
  for (const who of [0, 1]) evening.kill(who)
  evening.wait(3600)
  evening.reload(0, { code })
  evening.wait(20)
  const token = evening.world.bytes(16)
  assert.equal(evening.says(token, 'P1'), 'asked')
  evening.wait(1)
  evening.answers(true)
  evening.tokens[1] = token
  evening.reload(1)
  evening.wait(60)
  const { seats, phase, game } = evening.room
  assert.deepEqual([phase, game, ...seats.slice(0, 2).map(({ isHere, isLetGo, isOut }) => [isHere, isLetGo, isOut])], ['playing', 1, [true, false, false], [true, false, false]])
  const before = evening.frames()
  evening.wait(5)
  assert.ok(evening.frames().every((frame, i) => frame - before[i]! > 130), 'and the clock goes')
  assert.ok(evening.isSame())
})
