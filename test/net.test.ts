import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line, type LineKind, type Machine, Robot, runRelay, World } from '../judge/lines.ts'
import { fromBytes, toBytes, withLength } from '../src/net/bytes.ts'
import { Client } from '../src/net/client.ts'
import { BRIDGED } from '../src/net/line.ts'
import type { Connection } from '../src/net/member.ts'
import { Pace } from '../src/net/pace.ts'
import { downPacket, GAME, PROTOCOL, SLOTS, TOURNAMENT, type UpLetter, upLetter, upPacket, USUAL_SLOTS, usualWaiting } from '../src/net/protocol.ts'
import { Relay } from '../src/net/relay.ts'
import { Inflow } from '../src/net/streams.ts'
import { awakeClock } from '../tools/relay/awake.ts'

/** A room with so many players over lines that lose packets, or none. */
class Table {
  readonly world: World
  readonly relay: Relay
  readonly robots: Robot[] = []
  readonly tokens: Uint8Array[] = []

  constructor(players: number, kind: Partial<LineKind> = {}) {
    this.world = new World(players)
    this.relay = new Relay(this.world.bytes)
    runRelay(this.world, this.relay)
    for (let i = 0; i < players; ++i) this.join(kind)
  }
  page(token: Uint8Array, kind: Partial<LineKind> = {}): Client {
    const code = this.robots[0]?.client.room?.code ?? ''
    return new Client({ connect: line(this.world, this.relay, { roundTrip: 60, loss: 0, sockets: 3, ...kind }), code, token, name: `P${this.robots.length}`, now: () => this.world.now, life: Math.floor(this.world.random() * 1e9) })
  }
  join(kind: Partial<LineKind> = {}, machine: Partial<Machine> = {}): Robot {
    const token = this.world.bytes(16)
    this.tokens.push(token)
    this.robots.push(new Robot(this.world, this.page(token, kind), machine))
    this.wait(2)
    return this.robots.at(-1)!
  }
  wait(seconds: number): void {
    this.world.runTo(this.world.now + seconds * 1000)
  }
  start(): void {
    for (const { client } of this.robots) client.ready()
    this.wait(1)
    this.robots[0]!.client.tell({ kind: 'start', isWithout: false })
    this.wait(5)
  }
  room(who = 0): NonNullable<Client['room']> {
    return this.robots[who]!.client.room!
  }
  frame(who = 0): number {
    return this.robots[who]!.client.progress.ran
  }
}

test('a colour that must be the only one goes to whoever asked first, and nobody chooses for somebody else', () => {
  const table = new Table(3)
  const [host, b, c] = table.robots.map(robot => robot.client)
  b!.ready()
  table.wait(1)
  assert.equal(table.room().seats[1]!.isReady, true)
  c!.tell({ kind: 'set', place: 2, name: 'color', value: '4' })
  table.wait(1)
  b!.tell({ kind: 'set', place: 1, name: 'color', value: '4' })
  b!.tell({ kind: 'set', place: 2, name: 'side', value: 'mine' })
  b!.tell({ kind: 'slot', slot: 5, becomes: 'computer' })
  host!.tell({ kind: 'slot', slot: 4, becomes: 'computer' })
  host!.tell({ kind: 'set', place: 4, name: 'side', value: 'x' })
  table.wait(1)
  const { seats } = table.room()
  assert.deepEqual(seats.map(seat => [seat.kind, seat.isReady, Object.fromEntries(seat.values)]).slice(1, 6), [['player', true, {}], ['player', false, { color: '4' }], ['open', false, {}], ['computer', false, { side: 'x' }], ['open', false, {}]])
})

test('ready stays ready when somebody else comes, goes or chooses, and falls when the map, a rule, or his own place or army changes', () => {
  const table = new Table(3)
  const [host, guest, other] = table.robots.map(robot => robot.client)
  const isReady = (): boolean => table.room().seats.find(({ name }) => name === 'P1')!.isReady
  const after = (...letters: [who: Client | undefined, letter: UpLetter][]): boolean => {
    guest!.ready()
    table.wait(1)
    assert.ok(isReady())
    for (const [who, letter] of letters) who!.tell(letter)
    table.wait(1)
    return isReady()
  }
  assert.ok(after([other, { kind: 'set', place: 2, name: 'side', value: '3' }], [other, { kind: 'move', from: 2, to: 6 }], [other, { kind: 'rename', name: 'Somebody' }]))
  assert.ok(after([host, { kind: 'slot', slot: 4, becomes: 'computer' }], [host, { kind: 'set', place: 4, name: 'team', value: '1' }], [host, { kind: 'slots', count: 12 }], [host, { kind: 'set', place: 0, name: 'color', value: '2' }]))
  table.join()
  assert.ok(isReady())
  table.robots[3]!.client.quit()
  other!.quit()
  table.wait(1)
  assert.ok(isReady())
  for (const letter of [{ kind: 'set', place: GAME, name: 'map', value: 'another' }, { kind: 'set', place: GAME, name: 'rules', value: '1' }, { kind: 'wait', wait: TOURNAMENT }] as const) assert.ok(!after([host, letter]), letter.kind)
  for (const letter of [{ kind: 'set', place: 1, name: 'side', value: '2' }, { kind: 'set', place: 1, name: 'team', value: '2' }, { kind: 'move', from: 1, to: 5 }] as const) assert.ok(!after([guest, letter]), letter.kind)
})

test('nobody starts before all are ready, and all begin the same game', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'start', isWithout: false })
  table.wait(1)
  assert.equal(table.room().phase, 'room')
  table.start()
  const setups = table.robots.map(robot => robot.client.setup!)
  assert.equal(setups[0]!.seed, setups[1]!.seed)
  assert.deepEqual(setups[0]!.seats, setups[1]!.seats)
  assert.ok(table.frame() > 20)
})

test('what a page says of its engine and its files counts also when it comes in the middle of a match', () => {
  const table = new Table(2), [host, guest] = table.robots.map(robot => robot.client)
  const say = (client: Client): void => { for (const name of ['program', 'files']) client.tell({ kind: 'set', place: client.room!.me, name, value: `${name} of his` }) }
  say(host!)
  say(guest!)
  table.wait(1)
  table.start()
  const late = table.join().client
  // Once, as he comes in (LANRoom.OnGameJoin).
  say(late)
  late.tell({ kind: 'set', place: late.room!.me, name: 'side', value: '5' })
  table.wait(1)
  assert.equal(table.room().phase, 'playing')
  for (const client of [host!, guest!, late]) client.leave()
  table.wait(3)
  assert.equal(table.room().phase, 'room')
  late.tell({ kind: 'move', from: late.room!.me, to: 2 })
  table.wait(1)
  assert.deepEqual(Object.fromEntries(table.room().seats[2]!.values), { program: 'program of his', files: 'files of his' })
})

test('nobody is ready for something that he has not seen', () => {
  const table = new Table(2)
  const [host, guest] = table.robots.map(robot => robot.client)
  guest!.ready()
  table.wait(1)
  host!.tell({ kind: 'set', place: GAME, name: 'cash', value: '50000' })
  table.wait(1)
  assert.equal(table.room().seats[1]!.isReady, false)
  host!.tell({ kind: 'set', place: GAME, name: 'cash', value: '5000' })
  host!.step()
  guest!.ready()
  table.wait(1)
  assert.equal(table.room().seats[1]!.isReady, false)
  guest!.ready()
  guest!.tell({ kind: 'set', place: 1, name: 'has', value: 'the map' })
  table.wait(1)
  assert.equal(table.room().seats[1]!.isReady, true)
})

test('the rules change until the host fixes them, and then nobody changes them any more, not even another host', () => {
  const table = new Table(2)
  const [host, guest] = table.robots.map(robot => robot.client)
  const set = (who: Client | undefined, name: string, value: string): string | undefined => {
    who!.tell({ kind: 'set', place: GAME, name, value })
    table.wait(1)
    return table.room(1).values.get(name)
  }
  assert.equal(set(host, 'rules', '1'), '1')
  assert.equal(set(guest, 'fixed', 'rules'), undefined)
  assert.equal(set(host, 'rules', '0'), '0')
  guest!.ready()
  table.wait(1)
  assert.equal(set(host, 'fixed', 'rules'), 'rules')
  assert.equal(table.room().seats[1]!.isReady, true)
  assert.equal(set(host, 'rules', '1'), '0')
  assert.equal(set(host, 'fixed', ''), 'rules')
  assert.equal(set(host, 'cash', '5000'), '5000')
  host!.tell({ kind: 'bye' })
  table.wait(1)
  assert.equal(table.room(1).host, 1)
  assert.equal(set(guest, 'rules', '1'), '0')
})

test('no two players look the same, and in a game nobody takes another name', () => {
  const table = new Table(3)
  const names = (): string[] => table.room().seats.slice(0, 3).map(seat => seat.name)
  const rename = (who: number, name: string): void => {
    table.robots[who]!.client.tell({ kind: 'rename', name })
    table.wait(1)
  }
  rename(0, 'Player number one')
  rename(1, ' \u200Bplayer  \u202Enumber one,')
  rename(2, '\u200B:;')
  assert.deepEqual(names(), ['Player numbe', 'player nu 2', 'P2'])
  table.start()
  rename(1, 'P2')
  assert.equal(names()[1], 'player nu 2')
})

test('whoever is sent away twice does not come again, but another one from his house does', () => {
  const relay = new Relay(new World(1).bytes)
  const host = new Stranger(relay, '', 1)
  const [room] = roomsOf(relay)
  const come = (player: number, address: string): Stranger => new Stranger(relay, room!.code, player, 1, address)
  for (const player of [2, 3]) {
    assert.equal(come(player, 'x').isClosed, false)
    host.tell(0, { kind: 'remove', isForGood: false, id: room!.members.at(-1)!.id })
  }
  assert.deepEqual([come(4, 'x').isClosed, come(5, 'y').isClosed, come(6, '1').isClosed], [true, false, false])
})

test('a short break is no reason to go on without somebody, but many of them are', () => {
  const table = new Table(2)
  table.start()
  const against = (): void => table.robots[0]!.client.tell({ kind: 'without', slot: 1, is: true })
  const stumble = (): boolean => {
    table.robots[1]!.isStopped = true
    table.robots[1]!.client['line']!.close()
    table.wait(3)
    against()
    table.wait(6)
    const { isLetGo } = table.room().seats[1]!
    table.robots[1] = new Robot(table.world, table.page(table.tokens[1]!), {}, 0)
    table.wait(15)
    return isLetGo
  }
  const all = Array.from({ length: 10 }, stumble)
  assert.deepEqual([all[0], all[1], all.at(-1)], [false, false, true])
})

test('a pause ends half a minute after the first one wants to go on, and a wish for one does not last', () => {
  const table = new Table(2)
  table.start()
  const [a, b] = table.robots.map(robot => robot.client)
  a!.askPause(true)
  table.wait(40)
  b!.askPause(true)
  table.wait(5)
  assert.equal(table.room().held, null)
  a!.askPause(true)
  table.wait(60)
  assert.deepEqual(table.room().held, { reason: 'pause', slots: [0, 1], left: 0 })
  b!.askPause(false)
  table.wait(20)
  const { left, ...held } = table.room().held!
  assert.deepEqual(held, { reason: 'pause', slots: [0] })
  assert.ok(left > 20_000 && left <= 30_000)
  table.wait(12)
  assert.deepEqual([table.room().held, table.room().seats[0]!.asksPause], [null, false])
})

test('the clock stands still when all ask for it, and goes on when all have taken it back', () => {
  const table = new Table(2)
  table.start()
  const [a, b] = table.robots.map(robot => robot.client)
  a!.askPause(true)
  table.wait(2)
  assert.equal(table.room().held, null)
  b!.askPause(true)
  table.wait(1)
  const frame = table.frame()
  a!.askPause(false)
  table.wait(5)
  assert.deepEqual([table.frame() - frame, table.room().held?.reason, table.room().held?.slots], [0, 'pause', [1]])
  b!.askPause(false)
  table.wait(5)
  assert.ok(table.frame() - frame > 140, `${table.frame() - frame} frames`)
})

test('orders during a pause, however many, are all kept and do not keep the game from going on', () => {
  const table = new Table(2)
  table.start()
  const seen: number[] = []
  const take = table.robots[0]!.client.take.bind(table.robots[0]!.client)
  table.robots[0]!.client.take = frame => {
    const entries = take(frame)
    for (const entry of entries ?? []) if ('bytes' in entry && entry.bytes.length === 10_000) seen.push(entry.bytes[0]!)
    return entries
  }
  const clients = table.robots.map(robot => robot.client)
  for (const robot of table.robots) robot.ordersInMinute = 0
  for (const client of clients) client.askPause(true)
  table.wait(1)
  const frame = table.frame()
  for (let i = 0; i < 20; ++i) clients[0]!.send(new Uint8Array(10_000).fill(i))
  table.wait(5)
  for (const client of clients) client.askPause(false)
  table.wait(5)
  assert.ok(table.frame() - frame > 140, `${table.frame() - frame} frames`)
  assert.deepEqual(seen, Array.from({ length: 20 }, (_, i) => i))
})

test('thousands of orders without a byte, kept while somebody is waited for, do not end the game', () => {
  const table = new Table(7)
  table.join({ breaks: [[30_000, 60_000]] })
  table.robots[0]!.client.tell({ kind: 'wait', wait: { each: 30, inAll: 180, then: 'computer' } })
  table.wait(1)
  table.start()
  for (const robot of table.robots) robot.ordersInMinute = 0
  table.wait(36 - table.world.now / 1000)
  assert.ok(table.room().held)
  for (const { client } of table.robots.slice(0, 7)) client.send(...Array.from({ length: 2000 }, () => new Uint8Array(0)))
  table.wait(30)
  const frame = table.frame()
  table.wait(5)
  assert.ok(table.frame() - frame > 140, `${table.frame() - frame} frames`)
})

test('a player who goes away while the map loads does not keep the others from playing', () => {
  const table = new Table(2)
  for (const { client } of table.robots) client.ready()
  table.wait(1)
  table.robots[0]!.client.tell({ kind: 'start', isWithout: false })
  table.wait(1)
  table.robots[1]!.isStopped = true
  table.robots[1]!.client['line']!.close()
  table.wait(25)
  assert.equal(table.room().phase, 'loading')
  table.wait(10)
  assert.ok(table.frame() > 60)
  assert.equal(table.room().seats[1]!.isLetGo, true)
})

test('the others wait for a player who is gone until more than half of them go on, and he comes back on another page', () => {
  const table = new Table(4)
  table.start()
  const gone = table.robots[3]!
  gone.isStopped = true
  gone.client['line']!.close()
  table.wait(5)
  const frame = table.frame()
  const without = (who: number): void => table.robots[who]!.client.tell({ kind: 'without', slot: 3, is: true })
  without(0)
  table.wait(3)
  assert.deepEqual([table.frame(), table.room().held], [frame, { reason: 'gone', slots: [3], left: 0 }])
  without(1)
  table.wait(3)
  assert.equal(table.frame(), frame, 'he may still come')
  table.wait(15)
  assert.ok(table.frame() - frame > 250, `${table.frame() - frame} frames`)
  assert.equal(table.room().seats[3]!.isLetGo, true)
  table.robots[3] = new Robot(table.world, table.page(table.tokens[3]!))
  table.wait(20)
  assert.equal(table.room().seats[3]!.isLetGo, false)
  assert.ok(table.frame() - table.frame(3) < 10)
  assert.equal(table.robots[3]!.states[600], table.robots[0]!.states[600])
})

test('one slow machine costs the others nothing, however few they are: its player has his army until he is far behind, then a computer leads it until he keeps up again', () => {
  for (const count of [2, 3, 5, 8]) {
    const table = new Table(count), slow = table.robots[count - 1]!
    table.start()
    const before = table.frame()
    table.wait(15)
    slow['machine'].frame = 80
    table.wait(15)
    assert.deepEqual([table.room().slow, changesOf(table.robots[0]!)], [[count - 1], []])
    table.wait(30)
    assert.deepEqual([changesOf(table.robots[0]!), table.room().held], [[`${count - 1} computer`], null])
    slow['machine'].frame = 3
    table.wait(20)
    assert.deepEqual([...new Set(table.robots.map(robot => changesOf(robot).join()))], [`${count - 1} computer,${count - 1} back`])
    assert.ok(table.frame() - before >= 79 * 30, `${table.frame() - before} frames in 80 seconds with ${count} players`)
    assert.deepEqual([table.room().slow, slow.states[600]], [[], table.robots[0]!.states[600]])
  }
})

test('when the machine of one is too slow for 60 steps a second all go on with 30 from the same frame on, without a wait, until it can do more or is gone', () => {
  const table = new Table(3)
  table.start()
  const before = table.frame()
  table.robots[2]!.client.bears(false)
  table.wait(1)
  table.robots[1]!.client.bears(false)
  table.wait(1)
  table.robots[2]!.client.bears(true)
  table.wait(1)
  assert.deepEqual(table.robots.map(changesOf), Array(3).fill(['2 steps30']))
  assert.equal(new Set(table.robots.map(({ changes }) => changes[0]!.frame)).size, 1)
  table.wait(20)
  table.robots[1]!.client.leave()
  table.wait(1)
  assert.ok(table.frame() - before >= 718, `${table.frame() - before} frames in 24 seconds`)
  assert.deepEqual(changesOf(table.robots[0]!), ['2 steps30', '1 left', '0 steps60'])
  assert.deepEqual([table.room().slow, table.room().held], [[], null])
})

/** The line of a player is cut, and he comes back on another page after so many seconds, or stays away. */
function away(table: Table, who: number, seconds: number): void {
  table.robots[who]!.isStopped = true
  table.robots[who]!.client['line']!.close()
  table.wait(seconds)
  table.robots[who] = new Robot(table.world, table.page(table.tokens[who]!), {}, 0)
}
const changesOf = ({ changes }: Robot): string[] => changes.map(({ slot, change }) => `${slot} ${change}`)

test('when the time of somebody who is gone is up a computer plays for him, in the same frame for all, and he has his army back when he has caught up', () => {
  const table = new Table(3)
  table.start()
  const frame = table.frame()
  away(table, 1, 28)
  assert.ok(table.frame() - frame < 60)
  table.wait(10)
  assert.deepEqual(changesOf(table.robots[1]!), [])
  away(table, 1, 40)
  assert.ok(table.frame() - frame > 300, `${table.frame() - frame} frames`)
  table.wait(15)
  assert.deepEqual(table.robots.map(({ changes }) => changes.map(({ frame }) => frame)), Array(3).fill(table.robots[0]!.changes.map(({ frame }) => frame)))
  assert.deepEqual(table.robots.map(changesOf), Array(3).fill(['1 computer', '1 back']))
})

test('whoever has used up his time in the whole game is no longer waited for', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'wait', wait: { each: 30, inAll: 60, then: 'computer' } })
  table.wait(1)
  table.start()
  for (let time = 0; time < 3; ++time) {
    away(table, 1, 25)
    table.wait(15)
  }
  assert.deepEqual(changesOf(table.robots[0]!), ['1 computer', '1 back'])
  const frame = table.frame()
  away(table, 1, 10)
  assert.ok(table.frame() - frame > 260, `${table.frame() - frame} frames`)
})

test('when the machine of the relay has slept the game goes on, and nobody has lost his time or his place by that', () => {
  const table = new Table(3), { world, relay } = table, awake = awakeClock(() => world.now), { step, open, receive, closed } = relay
  let wakes = 0
  const sleeps = (): boolean => world.now < wakes
  // As tools/relay/rooms.ts has it. What comes while the machine sleeps nobody hears.
  relay.step = now => {
    if (sleeps()) return wakes
    const at = awake()
    return step.call(relay, at) - at + now
  }
  relay.open = (connection, address) => void (sleeps() || open.call(relay, connection, address, awake()))
  relay.receive = (connection, packet) => void (sleeps() || receive.call(relay, connection, packet, awake()))
  relay.closed = connection => void (sleeps() || closed.call(relay, connection, awake()))
  table.robots[0]!.client.tell({ kind: 'wait', wait: TOURNAMENT })
  table.wait(1)
  table.start()
  table.robots[2]!.isStopped = true
  table.robots[2]!.client['line']!.close()
  table.wait(5)
  wakes = world.now + 20 * 60_000
  table.wait(20 * 60 + 1)
  table.robots[2] = new Robot(world, table.page(table.tokens[2]!), {}, 0)
  const frame = table.frame()
  table.wait(40)
  assert.deepEqual(table.robots.map(({ client }) => client.closed), [null, null, null])
  assert.deepEqual(changesOf(table.robots[0]!), [])
  assert.ok(table.frame() - frame > 500, `${table.frame() - frame} frames`)
})

test('in a tournament whoever is gone for too long has lost, but not sooner because the others want it, and he can see the rest', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'wait', wait: TOURNAMENT })
  table.wait(1)
  table.start()
  table.robots[1]!.isStopped = true
  table.robots[1]!.client['line']!.close()
  table.wait(40)
  table.robots[0]!.client.tell({ kind: 'without', slot: 1, is: true })
  table.wait(10)
  assert.deepEqual(changesOf(table.robots[0]!), ['1 stands'])
  table.wait(20)
  assert.deepEqual([changesOf(table.robots[0]!), table.room().seats[1]!.isOut], [['1 stands', '1 lost'], true])
  table.wait(100)
  table.robots[1] = new Robot(table.world, table.page(table.tokens[1]!), {}, 0)
  table.wait(40)
  assert.ok(table.frame() - table.frame(1) < 10)
  assert.deepEqual(changesOf(table.robots[1]!), ['1 stands', '1 lost'])
  table.robots[0]!.client.leave()
  table.wait(2)
  assert.ok(table.robots[1]!.events.some(event => event.includes('"over"')))
})

test('where one loses who is gone for too long a slow machine has as long to be back with the others when it is far behind', () => {
  for (const heals of [true, false]) {
    const table = new Table(2)
    const slow = table.join({}, { frame: 80 })
    table.robots[0]!.client.tell({ kind: 'wait', wait: { each: 10, inAll: 60, then: 'lost' } })
    table.wait(1)
    table.start()
    const before = table.frame()
    for (let time = 0; time < 60 && changesOf(table.robots[0]!).length === 0; ++time) table.wait(1)
    if (heals) slow['machine'].frame = 3
    table.wait(60)
    assert.deepEqual(changesOf(table.robots[0]!), ['2 stands', heals ? '2 back' : '2 lost'])
    assert.ok(table.frame() - before > 60 * 30)
  }
})

test('nobody loses while no other player is there to wait for him', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'wait', wait: { each: 10, inAll: 20, then: 'lost' } })
  table.wait(1)
  table.start()
  table.join()
  for (const robot of table.robots.slice(0, 2)) robot.client['line']!.close()
  for (const robot of table.robots.slice(0, 2)) robot.isStopped = true
  table.wait(25)
  table.robots[0] = new Robot(table.world, table.page(table.tokens[0]!), {}, 0)
  table.wait(5)
  table.robots[1] = new Robot(table.world, table.page(table.tokens[1]!), {}, 0)
  table.wait(10)
  assert.deepEqual([changesOf(table.robots[0]!), table.room().phase], [[], 'playing'])
})

test('only when more than half of all machines are too slow the clock goes as the one in the middle can, and nobody loses his army', () => {
  const played = [1, 2].map(count => {
    const table = new Table(3)
    for (const robot of table.robots.slice(-count)) robot['machine'].frame = 80
    table.start()
    const before = table.frame()
    table.wait(100)
    return [changesOf(table.robots[0]!), Math.round((table.frame() - before) / 1000)]
  })
  assert.deepEqual(played, [[['2 computer'], 3], [[], 1]])
})

test('the clock goes as slow as the last half of the players needs', () => {
  const table = new Table(4)
  table.start()
  for (const robot of table.robots.slice(1).reverse()) {
    robot['machine'].frame = 80
    table.wait(100)
  }
  assert.deepEqual(changesOf(table.robots[0]!), ['3 computer', '2 computer'])
  assert.ok(table.frame() - table.frame(1) < 150)
})

test('the clock goes as slow as the last half of the players needs also when two fall behind at once', () => {
  const table = new Table(6)
  table.start()
  for (const robots of [[5], [4], [1, 2]]) {
    for (const index of robots) table.robots[index]!['machine'].frame = 80
    table.wait(100)
  }
  // The clock goes as slow as the one who is needed, so the other one keeps up again before he is far behind.
  assert.deepEqual(changesOf(table.robots[0]!), ['5 computer', '4 computer'])
  assert.ok(table.frame() - table.frame(2) < 150)
})

test('from five players on nobody stands still for longer than two seconds when one is gone, and he has his army back when he is there again', () => {
  const standing = [4, 5].map(count => {
    const table = new Table(count - 1)
    table.join({ breaks: [[30_000, 50_000]] })
    table.start()
    table.wait(28 - table.world.now / 1000)
    let stood = 0
    for (let tenth = 0; tenth < 400; tenth++) {
      const before = table.frame()
      table.wait(0.1)
      if (table.frame() === before) stood += 0.1
    }
    return [stood > 2, changesOf(table.robots[0]!)]
  })
  assert.deepEqual(standing, [[true, []], [false, ['4 computer', '4 back']]])
})

test('nobody loses his army or the game before he has played its first ten seconds, however slow his machine is at the start', () => {
  const played = [usualWaiting(5), { each: 5, inAll: 20, then: 'lost' } as const].map(wait => {
    const table = new Table(5)
    table.robots[0]!.client.tell({ kind: 'wait', wait })
    table.wait(1)
    table.robots[4]!['machine'].frame = 165
    table.start()
    table.wait(30)
    table.robots[4]!['machine'].frame = 4
    table.wait(40)
    return [changesOf(table.robots[0]!), table.frame() - table.frame(4) < 30]
  })
  assert.deepEqual(played, [[[], true], [[], true]])
})

test('whoever has not been with the others yet keeps his army while he comes, also when he has long begun to play', () => {
  const table = new Table(5)
  table.robots[4]!['machine'].frame = 18_500
  table.start()
  table.wait(5)
  table.robots[4]!['machine'].frame = 30
  while (table.frame(4) < 310) table.wait(0.1)
  const before = table.frame() - table.frame(4)
  table.wait(200)
  assert.deepEqual([before > 450, changesOf(table.robots[0]!), table.frame() - table.frame(4) < 45], [true, [], true])
})

test('whoever stays a few seconds behind has his army back, and the clock does not wait for him', () => {
  const table = new Table(5), behind = (): number => table.frame() - table.frame(4)
  table.start()
  table.wait(15)
  table.robots[4]!['machine'].frame = 20_000
  table.wait(1)
  table.robots[4]!['machine'].frame = 20
  while (behind() < 460) table.wait(0.1)
  while (behind() > 90) table.wait(0.1)
  const robot = table.robots[4]!
  for (let tenth = 0; tenth < 400; tenth++) {
    // Just as quick as the clock.
    robot['machine'].frame = behind() > 90 ? 20 : 45
    table.wait(0.1)
  }
  assert.deepEqual(changesOf(table.robots[0]!), ['4 computer', '4 back'])
  assert.ok(behind() > 60)
  const frame = table.frame()
  table.wait(10)
  assert.ok(table.frame() - frame > 290)
})

test('whoever has used up his time and stumbles again and again keeps his army, and a computer has it only when he is far behind', () => {
  const table = new Table(5)
  table.start()
  const stumble = (seconds: number, count: number): void => {
    for (let round = 0; round < count; round++) {
      table.robots[4]!['machine'].frame = seconds * 1000
      table.wait(1)
      table.robots[4]!['machine'].frame = 4
      table.wait(seconds + 14)
    }
  }
  stumble(8, 30)
  const before = table.frame()
  stumble(8, 5)
  assert.deepEqual(changesOf(table.robots[0]!), [])
  assert.ok(table.frame() - before > 5 * 23 * 30 * 0.97, 'nobody waits for him any more')
  stumble(19, 1)
  assert.deepEqual(changesOf(table.robots[0]!), ['4 computer', '4 back'])
})

test('a machine at more than half speed falls behind too, and then a computer has its army, or in a tournament it loses', () => {
  const ends = [9, 3].map(count => {
    const table = new Table(1)
    table.robots[0]!.client.tell({ kind: 'slots', count: 9 })
    if (count === 3) table.robots[0]!.client.tell({ kind: 'wait', wait: { each: 30, inAll: 180, then: 'lost' } })
    table.wait(1)
    for (let index = 1; index < count; ++index) table.join({}, { frame: index === 1 ? 55 : 4 })
    table.start()
    table.wait(150)
    return changesOf(table.robots[0]!)
  })
  assert.deepEqual(ends, [['1 computer'], ['1 stands', '1 lost']])
})

test('a game does not end when the lines of all its players break off for a while and somebody watches', () => {
  const table = new Table(2)
  table.start()
  const watcher = table.join()
  for (const robot of table.robots.slice(0, 2)) {
    robot.isStopped = true
    robot.client['line']!.close()
  }
  table.wait(20)
  assert.equal(watcher.client.room!.phase, 'playing')
  table.wait(20)
  assert.equal(watcher.client.room!.phase, 'room')
})

test('a line that breaks off while a player catches up, and all wait for him, does not stop him', () => {
  const table = new Table(2)
  table.start()
  table.wait(60)
  table.robots[1]!.isStopped = true
  table.robots[1]!.client['line']!.close()
  const back = table.robots[1] = new Robot(table.world, table.page(table.tokens[1]!))
  back['isReloaded'] = true
  table.wait(6)
  const frame = table.frame()
  assert.ok(table.frame(1) < frame && table.room().held)
  back.client['lost']()
  table.wait(20)
  assert.ok(table.frame() > frame + 200 && table.room().held === null)
})

test('whoever leaves is out in the same frame for all, and after the last one the room plays again', () => {
  const table = new Table(3)
  table.start()
  table.robots[1]!.client.leave()
  table.wait(3)
  assert.equal(table.room().seats[1]!.isOut, true)
  assert.ok(table.frame() - table.frame(1) > 60)
  const frames = Math.min(table.frame(), table.frame(2))
  assert.equal(table.robots[0]!.states[frames], table.robots[2]!.states[frames])
  table.robots[0]!.client.leave()
  table.robots[2]!.client.leave()
  table.wait(1)
  assert.equal(table.room().phase, 'room')
  table.start()
  assert.deepEqual(table.robots.map(robot => [robot.client.setup!.game, robot.client.progress.ran > 20]), [[2, true], [2, true], [2, true]])
})

test('whoever has not begun a game yet stays in the room when it is over already, also when the last of it comes behind that word', () => {
  const table = new Table(2), { world } = table, held: (() => void)[] = []
  let isHeld = true
  // The word that it is over and the frames go over the line side by side. Here all frames but the head of the game come last.
  const late = new Client({
    connect: hears => line(world, table.relay, { roundTrip: 60, loss: 0, sockets: 3 })({ ...hears, packet(bytes, cameAt) {
      const { frames, ...rest } = fromBytes(downPacket, bytes)
      if (!isHeld || !frames || frames.piece.at === 0) return hears.packet(bytes, cameAt)
      hears.packet(toBytes(downPacket, rest), cameAt)
      held.push(() => hears.packet(toBytes(downPacket, { frames }), cameAt))
    } }), code: table.room().code, token: world.bytes(16), name: 'late', now: () => world.now, life: 7,
  })
  const wait = (seconds: number): void => {
    for (let i = 0; i < seconds * 50; ++i) {
      table.wait(0.02)
      late.step()
      late.events()
    }
  }
  wait(1)
  late.tell({ kind: 'move', from: late.room!.me, to: SLOTS })
  wait(1)
  table.start()
  wait(1)
  assert.deepEqual([late.closed, late.room!.me, late.setup?.game], [null, SLOTS, 1])
  for (const { client } of table.robots) client.leave()
  wait(4)
  assert.deepEqual([late.room!.phase, late.setup], ['room', null])
  isHeld = false
  for (const hear of held) hear()
  wait(1)
  assert.deepEqual([late.closed, late.setup, late.progress.closed > 0], [null, null, true])
})

test('the frame in which the states differ is told once, to all', () => {
  const table = new Table(2)
  table.start()
  const { client } = table.robots[1]!
  const ran = client.ran.bind(client)
  client.ran = (frame, sum) => ran(frame, sum === null || frame < 300 ? sum : sum ^ 1)
  table.wait(20)
  for (const robot of table.robots) assert.deepEqual(robot.events.filter(event => event.includes('differs')).map(event => JSON.parse(event.slice(event.indexOf('{'))).frame), [300])
})

test('a file goes from the host to those who lack it, over a line that loses packets', () => {
  const table = new Table(3, { sockets: 0, loss: 0.05, jitter: 20 })
  const map = table.world.bytes(700_000)
  const [host, b, c] = table.robots.map(robot => robot.client)
  host!.tell({ kind: 'set', place: GAME, name: 'mapCRC', value: 'my map' })
  table.wait(1)
  host!.offer('my map', map)
  b!.fetch('my map')
  table.wait(2)
  c!.fetch('my map')
  table.wait(20)
  assert.deepEqual([b, c].map(client => Buffer.compare(client!.file!.bytes ?? new Uint8Array(), map)), [0, 0])
})

test('a saved battle of many megabytes comes in seconds', () => {
  const table = new Table(2), battle = table.world.bytes(3_000_000), [host, b] = table.robots.map(robot => robot.client)
  host!.tell({ kind: 'set', place: GAME, name: 'mapCRC', value: 'large' })
  table.wait(1)
  host!.offer('large', battle)
  table.wait(1)
  b!.fetch('large')
  let seconds = 0
  for (; !b!.file?.bytes && seconds < 60; seconds++) table.wait(1)
  assert.ok(seconds < 12, `${seconds} s`)
})

test('a file comes also when the host has it only later, takes another one in the middle, or is asked for one that he had before', () => {
  for (const way of ['later', 'another', 'before']) {
    const table = new Table(3)
    const map = table.world.bytes(900_000)
    const [host, b, c] = table.robots.map(robot => robot.client)
    const choose = (map: string): void => host!.tell({ kind: 'set', place: GAME, name: 'mapCRC', value: map })
    choose(way === 'another' ? 'old' : 'map')
    table.wait(1)
    if (way === 'another') host!.offer('old', table.world.bytes(900_000))
    if (way === 'before') host!.offer('map', map)
    b!.fetch(way === 'another' ? 'old' : 'map')
    table.wait(0.3)
    if (way === 'before') c!.fetch('old')
    else host!.offer('map', map)
    if (way === 'another') {
      choose('map')
      table.wait(0.2)
      b!.fetch('map')
    }
    table.wait(30)
    assert.equal(Buffer.compare(b!.file?.bytes ?? new Uint8Array(), map), 0, way)
  }
})

test('two who lack different files of the host both get theirs, and his balance set also whoever comes back when the host is gone', () => {
  const table = new Table(4), [host, b, c, d] = table.robots.map(robot => robot.client), map = table.world.bytes(900_000), set = table.world.bytes(40_000)
  const isSame = (client: Client | undefined, bytes: Uint8Array): boolean => Buffer.compare(client!.file?.bytes ?? new Uint8Array(), bytes) === 0
  host!.offer('map', map)
  host!.offer('balance 0123456789abcdef', set)
  host!.tell({ kind: 'set', place: GAME, name: 'balance', value: '0123456789abcdef Mine' })
  host!.tell({ kind: 'set', place: GAME, name: 'mapCRC', value: 'map' })
  table.wait(1)
  b!.fetch('map')
  table.wait(0.2)
  c!.fetch('balance 0123456789abcdef')
  table.wait(30)
  assert.deepEqual([isSame(b, map), isSame(c, set)], [true, true])
  host!.quit()
  table.wait(90)
  d!.fetch('balance 0123456789abcdef')
  table.wait(10)
  assert.ok(isSame(d, set))
})

test('a pack of the host comes to whoever lacks it, and one that is too large for that nobody asks him for', () => {
  const table = new Table(3), [host, b, c] = table.robots.map(robot => robot.client), pack = table.world.bytes(1_500_000)
  host!.offer('pack 0123456789abcdef', pack)
  host!.offer('pack fedcba9876543210', pack)
  host!.tell({ kind: 'set', place: GAME, name: 'pack', value: '0123456789abcdef 1500000 #e8c04a' })
  table.wait(1)
  b!.fetch('pack 0123456789abcdef')
  c!.fetch('pack fedcba9876543210')
  table.wait(40)
  assert.deepEqual([Buffer.compare(b!.file?.bytes ?? new Uint8Array(), pack), c!.file], [0, null], 'and no other one than that of the room')
  host!.tell({ kind: 'set', place: GAME, name: 'pack', value: 'fedcba9876543210 30000000 #e8c04a' })
  table.wait(1)
  c!.fetch('pack fedcba9876543210')
  table.wait(40)
  assert.equal(c!.file, null)
})

/** Says what no client says. */
class Stranger {
  isClosed = false
  private at = 0
  private readonly connection: Connection
  private readonly relay: Relay

  constructor(relay: Relay, code: string, player: number, life = 1, address = `${player}`) {
    this.relay = relay
    this.connection = { most: 0x4000, repeats: 0, send() {}, close: () => void (this.isClosed = true) }
    relay.open(this.connection, address, 0)
    relay.receive(this.connection, toBytes(upPacket, { hello: { protocol: PROTOCOL, code, token: new Uint8Array(16).fill(player), life, name: '', loads: 0, isBack: false, has: null, hasStates: false, fell: null } }), 0)
  }
  tell(now: number, ...letters: UpLetter[]): void {
    const bytes = Buffer.concat(letters.map(letter => withLength(toBytes(upLetter, letter))))
    this.relay.receive(this.connection, toBytes(upPacket, { letters: { at: this.at, bytes } }), now)
    this.at += bytes.length
  }
  ran(now: number, ran: number): void {
    this.relay.receive(this.connection, toBytes(upPacket, { frames: { took: 0, game: 1, confirmed: 0, ran, behind: 0 } }), now)
  }
}
const roomsOf = (relay: Relay) => [...relay['rooms'].values()].map(({ room }) => room)

test('what one player says, and does not hear, takes no more of the memory than it should', () => {
  const relay = new Relay(new World(1).bytes)
  const host = new Stranger(relay, '', 1)
  const [room] = roomsOf(relay)
  const guest = new Stranger(relay, room!.code, 2)
  guest.tell(0, { kind: 'move', from: 1, to: SLOTS })
  for (let now = 0; now < 200_000; now += 100) {
    guest.tell(now, { kind: 'want', name: 'x'.repeat(60) })
    relay.step(now)
    relay.heard(host['connection'], now)
  }
  assert.ok(room!.members[0]!.letters.waiting < 70_000)

  host.tell(200_000, { kind: 'start', isWithout: false }, { kind: 'loaded', game: 1, percent: 100 })
  for (let now = 200_000, frame = 0; now < 400_000; now += 33) {
    relay.step(now)
    for (const { closed } = room!['game']!; frame < closed;) host.tell(now, { kind: 'sum', game: 1, frame: ++frame, sum: 0 })
    host.ran(now, frame)
    relay.heard(guest['connection'], now)
  }
  const game = room!['game']!
  assert.ok(game.closed > 5000, `${game.closed} frames`)
  assert.ok(game['sums'].size < game.closed / 10)

  host.tell(400_000, { kind: 'leave', game: 1 })
  relay.step(400_100)
  host.tell(400_100, { kind: 'file', name: 'map', size: 1000 }, { kind: 'piece', bytes: new Uint8Array(0) })
  assert.equal(host.isClosed, true)
})

test('when memory is short a room of whoever takes the most with all of his together has to go, and never one of the host of the relay as long as there is another', () => {
  const fill = (host: Stranger, size: number): void => host.tell(0, { kind: 'file', name: 'map', size }, { kind: 'piece', bytes: new Uint8Array(size) })
  const relay = new Relay(new World(1).bytes, { bytes: 40_000, bytesOfAddress: 35_000 }), code = relay.stand()
  const own = new Stranger(relay, code, 1, 1, 'one'), match = new Stranger(relay, '', 2, 1, 'two'), many = [3, 4, 5].map(player => new Stranger(relay, '', player, 1, 'three'))
  fill(own, 13_000)
  fill(match, 12_000)
  for (const host of many) fill(host, 8000)
  const left = (): boolean[] => [own, match, ...many].map(({ isClosed }) => !isClosed)
  relay.step(1000)
  assert.deepEqual(left().slice(0, 2), [true, true])
  assert.equal(left().filter(is => is).length, 4)
  // Nobody has so much for himself, also where there is room.
  const other = new Relay(new World(1).bytes, { bytesOfAddress: 20_000 }), alone = [1, 2, 3].map(player => new Stranger(other, '', player, 1, 'three'))
  for (const host of alone) fill(host, 8000)
  other.step(1000)
  assert.equal(alone.filter(({ isClosed }) => isClosed).length, 1)
})

test('many small pieces of a stream that come before the first one do not stop the relay', () => {
  const inflow = new Inflow()
  const start = performance.now()
  for (let at = 20_000; at >= 0; --at) inflow.add({ at, bytes: new Uint8Array(1) })
  assert.ok(performance.now() - start < 1000)
})

test('a line of a player whom the relay has lost is ended without an answer, so that he comes anew', () => {
  const relay = new Relay(new World(1).bytes)
  let answers = 0, isClosed = false
  const connection: Connection = { most: 1200, repeats: 2, send: () => void ++answers, close: () => void (isClosed = true) }
  relay.open(connection, 'a', 0)
  relay.receive(connection, toBytes(upPacket, { confirmed: 5, ping: { id: 9, delay: 50 } }), 0)
  assert.equal(isClosed, true)
  assert.equal(answers, 0)
})

test('the room of an evening goes on counting its games after everybody has gone', () => {
  const relay = new Relay(new World(1).bytes)
  const code = relay.stand()
  for (const game of [1, 2]) {
    const player = new Stranger(relay, code, game)
    player.tell(0, { kind: 'start', isWithout: false })
    assert.equal(relay.list[0]!.game, game)
    relay.closed(player['connection'], 0)
    relay.step(game * 3 * 3600_000)
    assert.equal(relay.counts.rooms, 0)
  }
})

test('whoever leaves his room and makes another one gets another one', () => {
  const relay = new Relay(new World(1).bytes)
  const maker = new Stranger(relay, '', 1)
  new Stranger(relay, roomsOf(relay)[0]!.code, 2)
  maker.tell(0, { kind: 'bye' })
  new Stranger(relay, '', 1, 2)
  assert.equal(roomsOf(relay).length, 2)
})

test('more than thirty-two play in a room that its host has made larger, and each of them counts for himself', () => {
  const table = new Table(1)
  table.robots[0]!.client.tell({ kind: 'slots', count: SLOTS })
  table.robots[0]!.client.tell({ kind: 'wait', wait: { each: 60, inAll: 300, then: 'computer' } })
  table.wait(1)
  for (let i = 1; i < 40; ++i) table.join()
  assert.deepEqual([table.room().seats.length, table.room(39).me], [SLOTS, 39])
  table.robots[0]!.client.tell({ kind: 'slots', count: 8 })
  table.wait(1)
  assert.equal(table.room().seats.length, 40)
  table.start()
  table.robots[7]!.client['line']!.close()
  table.robots[7]!.isStopped = true
  table.robots[39]!.client['line']!.close()
  table.robots[39]!.isStopped = true
  table.wait(3)
  assert.deepEqual(table.room().held, { reason: 'gone', slots: [7, 39], left: 0 })
  for (const { client } of table.robots) client.tell({ kind: 'without', slot: 39, is: true })
  table.wait(35)
  assert.deepEqual(table.room().held, { reason: 'gone', slots: [7], left: 0 })
  table.robots[2]!.client.chat('only he hears it', [38])
  table.wait(1)
  assert.deepEqual(table.robots.flatMap(({ events }, i) => events.some(event => event.includes('only he')) ? [i] : []), [2, 38])
})

test('a machine that hears late and out of order what came while it was busy does not take its line for one that loses packets', () => {
  const table = new Table(2)
  const { world, relay } = table
  let heard: (() => void)[] = [], free: (() => void)[] = []
  const connect = line(world, relay, { roundTrip: 60, loss: 0, sockets: 3 })
  const client = new Client({
    connect: events => connect({ ...events, packet: bytes => void heard.push(() => events.packet(bytes)) }),
    code: table.room().code, token: world.bytes(16), name: 'busy', now: () => world.now, whenFree: then => void free.push(then),
  })
  const round = (): void => {
    client.step()
    const [last, ...others] = heard.splice(0).reverse()
    last?.()
    client.step()
    world.at(world.now + 100, () => {
      client.step()
      for (const hear of [...others, ...heard.splice(0)]) hear()
      for (const then of free.splice(0)) then()
      world.at(world.now + 20, round)
    })
  }
  round()
  table.robots.push(new Robot(world, client))
  table.wait(3)
  table.start()
  table.wait(30)
  assert.ok(client.progress.ran > 500)
  assert.equal(client['losses'].length, 0)
})

test('those who watch come later than the players, and cannot speak to them', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'watch', seconds: 10 })
  table.wait(1)
  table.start()
  const watcher = table.join()
  assert.ok(watcher.client.room!.me >= SLOTS)
  table.wait(30)
  const behind = table.frame() - watcher.client.progress.ran
  assert.ok(behind >= 300 && behind < 320, `${behind} frames`)
  watcher.client.send(new Uint8Array(3))
  watcher.client.chat('they are behind the hill', null)
  table.wait(2)
  assert.deepEqual(table.robots.map(robot => robot.events.some(event => event.includes('hill'))), [false, false, true])
  assert.equal(watcher.states[600], table.robots[0]!.states[600])
})

test('those who watch see the end of a game as late and as slowly as all of it, and then the next one', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'watch', seconds: 10 })
  table.wait(1)
  table.start()
  const watcher = table.join()
  table.wait(30)
  const first = watcher.client.progress.ran
  const end = table.frame()
  for (const { client } of table.robots.slice(0, 2)) client.leave()
  table.wait(3)
  const ran = watcher.client.progress.ran - first
  assert.ok(ran > 80 && ran < 100, `${ran} frames in 3 seconds`)
  table.start()
  table.wait(5)
  assert.equal(watcher.client.setup!.game, 1)
  assert.ok(watcher.client.progress.ran >= end)
  assert.deepEqual(watcher.events.map(event => JSON.parse(event.slice(event.indexOf('{'))).kind).filter(kind => kind !== 'loads' && kind !== 'held' && kind !== 'goes on'), ['over'])
  watcher.client.leave()
  table.wait(20)
  const behind = table.frame() - watcher.client.progress.ran
  assert.deepEqual([watcher.client.setup!.game, behind >= 300 && behind < 320], [2, true])
})

test('another one is the host when the host is away for a while, until he is back', () => {
  const table = new Table(3)
  const hostAfter = (seconds: number): number => (table.wait(seconds), table.room(1).host)
  table.robots[0]!.isStopped = true
  table.robots[0]!.client['line']!.close()
  assert.deepEqual([hostAfter(5), hostAfter(8)], [0, 1])
  table.robots[0] = new Robot(table.world, table.page(table.tokens[0]!))
  assert.equal(hostAfter(3), 0)
  table.robots[0]!.client.quit()
  table.robots[0]!.isStopped = true
  assert.equal(hostAfter(3), 1)
})

test('where the host wants nobody to watch only he does', () => {
  const table = new Table(3)
  const [host, guest, watcher] = table.robots.map(robot => robot.client)
  host!.tell({ kind: 'move', from: 0, to: SLOTS })
  watcher!.tell({ kind: 'move', from: 2, to: SLOTS + 1 })
  table.wait(1)
  host!.tell({ kind: 'watch', seconds: null })
  table.wait(1)
  assert.deepEqual([host!.room!.me, host!.room!.host, watcher!.closed], [SLOTS, SLOTS, 'removed'])
  guest!.tell({ kind: 'move', from: 1, to: SLOTS + 2 })
  guest!.ready()
  table.wait(1)
  host!.tell({ kind: 'start', isWithout: false })
  table.wait(6)
  assert.deepEqual([host!.room!.phase, guest!.slot, table.join().client.closed], ['playing', 1, 'full'])
  assert.ok(host!.progress.ran > 0)
})

test('whoever has been gone for so long that his place was free again goes on with the same page', () => {
  const table = new Table(3)
  table.robots[2]!.client.tell({ kind: 'move', from: 2, to: SLOTS })
  table.robots[1]!.client.tell({ kind: 'set', place: 1, name: 'side', value: 'x' })
  table.wait(1)
  const breakLine = (who: number, seconds: number): void => {
    const { now } = table.world
    table.robots[who]!.client['options'].connect = line(table.world, table.relay, { roundTrip: 60, loss: 0, sockets: 3, breaks: [[now, now + seconds * 1000]] })
    table.robots[who]!.client['line']!.close()
    table.wait(seconds - 5)
  }
  breakLine(1, 90)
  assert.equal(table.room().seats[1]!.kind, 'open')
  table.wait(15)
  assert.deepEqual([table.room().seats[1]!.kind, table.room().seats[1]!.values.get('side'), table.room(1).me], ['player', 'x', 1])
  table.start()
  table.wait(20)
  breakLine(2, 90)
  assert.equal(table.room().seats.length, USUAL_SLOTS)
  table.wait(30)
  assert.deepEqual([table.robots[2]!.client.closed, table.room().seats.length], [null, USUAL_SLOTS + 1])
  assert.ok(table.frame() - table.frame(2) < 10)
  assert.equal(table.robots[2]!.states[3000], table.robots[0]!.states[3000])
})

test('with the same token a second page takes the place of the first', () => {
  const table = new Table(2)
  const first = table.robots[1]!.client
  const second = table.page(table.tokens[1]!)
  table.robots.push(new Robot(table.world, second))
  table.wait(2)
  assert.deepEqual([first.closed, second.room!.me, table.room().seats.filter(seat => seat.kind === 'player').length], ['elsewhere', 1, 2])
})

test('a player who never says anything cannot hold up a letter of another, and orders too large or too many wait instead of being lost', () => {
  const table = new Table(2)
  table.start()
  const { client } = table.robots[1]!
  const orders = Array.from({ length: 60 }, (_, i) => new Uint8Array(20_000).fill(i))
  const seen: number[] = []
  const take = client.take.bind(client)
  client.take = frame => {
    const entries = take(frame)
    for (const entry of entries ?? []) if ('bytes' in entry && entry.bytes.length === 20_000) seen.push(entry.bytes[0]!)
    return entries
  }
  table.robots[1]!.ordersInMinute = 0
  for (const order of orders) client.send(order)
  table.wait(5)
  assert.ok(seen.length < 40)
  table.wait(30)
  assert.deepEqual(seen, orders.map(order => order[0]))
})

test('a vote that is cast while the own line is gone does not count: when both lines were gone the game goes on with both', () => {
  const table = new Table(2)
  table.start()
  const from = table.world.now
  table.robots.forEach(({ client }) => client['line']!.close())
  const away: [number, number][] = [[from, from + 8000]]
  table.robots.forEach((robot, i) => (robot.client['options'].connect = line(table.world, table.relay, { roundTrip: 60 + i * 200, loss: 0, sockets: 3, breaks: away })))
  table.wait(6)
  const frame = table.frame()
  const stood = table.robots.map(({ client }) => client.isLost)
  table.robots.forEach(({ client }, i) => client.tell({ kind: 'without', slot: 1 - i, is: true }))
  table.wait(12)
  const { held, seats } = table.room()
  assert.deepEqual([stood, held, seats.slice(0, 2).map(({ isLetGo, without }) => [isLetGo, without])], [[true, true], null, [[false, []], [false, []]]])
  assert.ok(table.frame() > frame + 100 && table.frame(1) > frame + 100)
})

test('nor does it count when the clock stood still already for the other one, so that the voter has nothing to catch up', () => {
  const table = new Table(2)
  table.start()
  const breakFor = (who: number, seconds: number): void => {
    const { client } = table.robots[who]!
    client['options'].connect = line(table.world, table.relay, { roundTrip: 60, loss: 0, sockets: 3, breaks: [[table.world.now, table.world.now + seconds * 1000]] })
    client['line']!.close()
  }
  breakFor(1, 25)
  table.wait(14)
  breakFor(0, 5)
  table.wait(0.5)
  table.robots[0]!.client.tell({ kind: 'without', slot: 1, is: true })
  table.wait(8)
  const { isLetGo, isHere } = table.room().seats[1]!
  assert.deepEqual([table.room().seats[0]!.without, isLetGo, isHere], [[], false, false])
})

test("what holds up a player's own thread is no uneven line, though what came meanwhile is heard behind more work only", () => {
  const world = new World(1)
  const relay = new Relay(world.bytes)
  runRelay(world, relay)
  let busyUntil = 0
  /** What the thread tells itself comes before what has come from outside, as in Firefox. */
  const whenFree = (then: () => void): void => world.at(busyUntil, then)
  const connect: Client['options']['connect'] = events => line(world, relay, { roundTrip: 60, loss: 0, sockets: 3 })({
    ...events,
    packet(bytes) {
      const hear = (): void => world.now < busyUntil ? world.at(busyUntil + 3, hear) : events.packet(bytes)
      hear()
    },
  })
  const client = new Client({ connect, code: '', token: world.bytes(16), name: 'a', now: () => world.now, whenFree, life: 1 })
  const work = (time: number): void => {
    if (!client.setup) client.step()
    else for (let due = client.due(world.now, 100); due > 0; --due) {
      const frame = client.progress.ran + 1
      client.take(frame)
      client.ran(frame, null)
    }
    busyUntil = world.now + time
  }
  for (let i = 0; i < 60 * 40; ++i) {
    if (i === 60) client.tell({ kind: 'start', isWithout: false })
    if (i === 120) client.loaded(100)
    const isStill = i > 300 && i % 180 === 0
    world.runTo(Math.max(world.now + 1000 / 60, busyUntil))
    if (isStill) world.runTo(busyUntil = world.now + 200) // The garbage is collected.
    work(isStill ? 60 : 4)
    world.runTo(busyUntil)
    if (isStill) work(8)
  }
  assert.ok(client['pace'].cushion < 20, `a cushion of ${client['pace'].cushion} ms`)
  // The map loads for ten seconds, and says now and then how far it is.
  busyUntil = world.now + 10_000
  while (world.now < busyUntil) {
    world.runTo(Math.min(world.now + 100, busyUntil))
    client.step()
  }
  assert.equal(client.isLost, false)
})

test('behind a line that is full one packet may overtake another, and that is no loss: else everything would go again and fill it more', () => {
  const pace = new Pace(), PERIOD = 1000 / 30
  for (let frame = 1; frame <= 30; ++frame) assert.equal(pace.heard(frame * PERIOD + 20, frame * PERIOD + 20, frame, frame * PERIOD, 0, 100, frame), false)
  // All wait for 300 ms now, and two come in the wrong order.
  const at = 32 * PERIOD + 320
  assert.equal(pace.heard(at, at, 32, 32 * PERIOD, 0, 100, 31), false)
  assert.equal(pace.heard(at + 5, at + 5, 31, 31 * PERIOD, 0, 100, 0), false)
  // One that comes much later than those behind it was lost.
  assert.equal(pace.heard(at + 200, at + 200, 33, 33 * PERIOD, 0, 100, 33), false)
  assert.equal(pace.heard(at + 290, at + 290, 30, 30 * PERIOD, 0, 100, 0), true)
})

test('whoever watches sees the match go evenly, also when what came first was a second late: his frames come ten at a time', () => {
  const pace = new Pace(), PERIOD = 1000 / 30
  let have = 0, farthest = 0
  for (let now = 1000; now < 20_000; ++now) {
    const closed = now === 1000 ? 30 : 10 * Math.floor(now / PERIOD / 10)
    if (closed > have) {
      pace.heard(now, now, closed, closed * PERIOD, 0, 100, have + 1)
      have = closed
    }
    if (now > 5000) farthest = Math.max(farthest, pace.time(now) - have)
  }
  assert.ok(farthest < 1 + BRIDGED, `the pictures were ${farthest} frames beyond the last one that had come`)
})

test('whoever gets all of the match, and of whom nothing gets to the relay, reads after some three seconds that his line is not well, and no more when it is', () => {
  const table = new Table(2)
  table.start()
  const { client } = table.robots[1]!, transport = client['line']!, send = transport.send.bind(transport), from = table.world.now
  const after = (seconds: number): boolean => {
    table.wait(from / 1000 + seconds - table.world.now / 1000)
    return client.isLost
  }
  transport.send = () => {}
  const frame = table.frame(1)
  assert.deepEqual([after(1.5), after(5)], [false, true])
  assert.ok(table.frame(1) > frame + 120, 'the match goes on for him')
  transport.send = send
  assert.equal(after(7), false)
})
