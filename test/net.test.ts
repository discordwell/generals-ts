import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line, type LineKind, type Machine, Robot, runRelay, World } from '../judge/lines.ts'
import { Client } from '../src/net/client.ts'
import { SLOTS, TO_ALL } from '../src/net/protocol.ts'
import { Relay } from '../src/net/relay.ts'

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
    for (const { client } of this.robots) client.tell({ kind: 'ready', is: true })
    this.wait(1)
    this.robots[0]!.client.tell({ kind: 'start' })
    this.wait(5)
  }
  room(who = 0): NonNullable<Client['room']> {
    return this.robots[who]!.client.room!
  }
  frame(who = 0): number {
    return this.robots[who]!.client.progress.ran
  }
}

test('a colour that must be the only one goes to whoever asked first, and a choice takes the ready marks back', () => {
  const table = new Table(3)
  const [host, b, c] = table.robots.map(robot => robot.client)
  b!.tell({ kind: 'ready', is: true })
  table.wait(1)
  assert.equal(table.room().seats[1]!.isReady, true)
  c!.tell({ kind: 'set', place: 2, name: 'color', value: '4', as: 'sole' })
  table.wait(1)
  b!.tell({ kind: 'set', place: 1, name: 'color', value: '4', as: 'sole' })
  b!.tell({ kind: 'set', place: 2, name: 'side', value: 'mine', as: 'choice' })
  b!.tell({ kind: 'slot', slot: 5, becomes: 'computer' })
  host!.tell({ kind: 'slot', slot: 4, becomes: 'computer' })
  host!.tell({ kind: 'set', place: 4, name: 'side', value: 'x', as: 'choice' })
  table.wait(1)
  const { seats } = table.room()
  assert.deepEqual(seats.map(seat => [seat.kind, seat.isReady, Object.fromEntries(seat.values)]).slice(1, 6), [['player', false, {}], ['player', false, { color: '4' }], ['open', false, {}], ['computer', false, { side: 'x' }], ['open', false, {}]])
})

test('nobody starts before all are ready, and all begin the same game', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'start' })
  table.wait(1)
  assert.equal(table.room().phase, 'room')
  table.start()
  const setups = table.robots.map(robot => robot.client.setup!)
  assert.equal(setups[0]!.seed, setups[1]!.seed)
  assert.deepEqual(setups[0]!.seats, setups[1]!.seats)
  assert.ok(table.frame() > 20)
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
  assert.deepEqual([table.frame() - frame, table.room().held], [0, { reason: 'pause', slots: 2 }])
  b!.askPause(false)
  table.wait(5)
  assert.ok(table.frame() - frame > 140, `${table.frame() - frame} frames`)
})

test('orders during a pause, however many, do not keep the game from going on', () => {
  const table = new Table(2)
  table.start()
  const clients = table.robots.map(robot => robot.client)
  for (const robot of table.robots) robot.ordersInMinute = 0
  for (const client of clients) client.askPause(true)
  table.wait(1)
  const frame = table.frame()
  for (let i = 0; i < 20; ++i) clients[i % 2]!.send(new Uint8Array(10_000))
  table.wait(5)
  for (const client of clients) client.askPause(false)
  table.wait(5)
  assert.ok(table.frame() - frame > 140, `${table.frame() - frame} frames`)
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
  assert.deepEqual([table.frame(), table.room().held], [frame, { reason: 'gone', slots: 8 }])
  without(1)
  table.wait(10)
  assert.ok(table.frame() - frame > 250, `${table.frame() - frame} frames`)
  assert.equal(table.room().seats[3]!.isLetGo, true)
  table.robots[3] = new Robot(table.world, table.page(table.tokens[3]!))
  table.wait(20)
  assert.equal(table.room().seats[3]!.isLetGo, false)
  assert.ok(table.frame() - table.frame(3) < 10)
  assert.equal(table.robots[3]!.states[600], table.robots[0]!.states[600])
})

test('the others can go on without a machine that is too slow, and it counts again when it has caught up', () => {
  const table = new Table(2)
  const slow = table.join({}, { frame: 80 })
  table.start()
  table.wait(20)
  assert.equal(table.room().slow, 4)
  const before = table.frame()
  table.wait(10)
  assert.ok(table.frame() - before < 200)
  for (const { client } of table.robots.slice(0, 2)) client.tell({ kind: 'without', slot: 2, is: true })
  table.wait(30)
  const frame = table.frame()
  table.wait(10)
  assert.ok(table.frame() - frame > 290, `${table.frame() - frame} frames`)
  assert.deepEqual([table.room().slow, table.room().seats[2]!.isLetGo], [0, true])
  slow['machine'].frame = 3
  table.wait(20)
  assert.equal(table.room().seats[2]!.isLetGo, false)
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
  host!.offer('my map', map)
  b!.fetch('my map')
  table.wait(2)
  c!.fetch('my map')
  table.wait(20)
  assert.deepEqual([b, c].map(client => Buffer.compare(client!.file!.bytes ?? new Uint8Array(), map)), [0, 0])
})

test('those who watch come later than the players, and cannot speak to them', () => {
  const table = new Table(2)
  table.robots[0]!.client.tell({ kind: 'rules', rules: { wait: 4, watch: 10, out: 0 } })
  table.wait(1)
  table.start()
  const watcher = table.join()
  assert.ok(watcher.client.room!.me >= SLOTS)
  table.wait(30)
  const behind = table.frame() - watcher.client.progress.ran
  assert.ok(behind >= 300 && behind < 320, `${behind} frames`)
  watcher.client.send(new Uint8Array(3))
  watcher.client.chat('they are behind the hill', TO_ALL)
  table.wait(2)
  assert.deepEqual(table.robots.map(robot => robot.events.some(event => event.includes('hill'))), [false, false, true])
  assert.equal(watcher.states[600], table.robots[0]!.states[600])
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
