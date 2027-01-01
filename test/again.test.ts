import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line, type LineKind, Robot, Service, World } from '../judge/lines.ts'
import { joined, withLength } from '../src/net/bytes.ts'
import { Client } from '../src/net/client.ts'
import { blocksOf } from '../src/net/game.ts'
import { isAnew } from '../src/net/pack.ts'
import { SLOTS, type Waiting } from '../src/net/protocol.ts'
import { fromEntries } from '../src/net/shelf.ts'
import { sumOn } from '../src/net/streams.ts'

/** A game of so many players at a relay that can end. */
class Evening {
  readonly world: World
  readonly service: Service
  readonly robots: Robot[] = []
  private readonly tokens: Uint8Array[] = []
  private code = ''

  constructor(players: number, { wait, watch = 0 }: { wait?: Waiting; watch?: number } = {}) {
    this.world = new World(players)
    this.service = new Service(this.world)
    for (let i = 0; i < players; ++i) this.come()
    const host = this.robots[0]!.client
    host.tell({ kind: 'watch', seconds: watch })
    if (wait) host.tell({ kind: 'wait', wait })
    this.wait(1)
    for (const { client } of this.robots) client.ready()
    this.wait(1)
    host.tell({ kind: 'start', isWithout: false })
    this.wait(5)
  }
  page(token: Uint8Array, kind: Partial<LineKind> = {}): Client {
    this.code ||= this.robots[0]?.client.room?.code ?? ''
    return new Client({ connect: line(this.world, this.service, { roundTrip: 60, loss: 0, sockets: 3, ...kind }, 'the address'), code: this.code, token, name: `P${this.robots.length}`, now: () => this.world.now, life: Math.floor(this.world.random() * 1e9) })
  }
  come(): Robot {
    const token = this.world.bytes(16)
    this.tokens.push(token)
    this.robots.push(new Robot(this.world, this.page(token)))
    this.wait(2)
    return this.robots.at(-1)!
  }
  /** His page is loaded again. */
  reload(who: number): void {
    this.robots[who]!.client['line']?.close()
    this.robots[who]!.reload(this.page(this.tokens[who]!))
  }
  /** His line is gone for so long. */
  breakLine(who: number, seconds: number): void {
    const { client } = this.robots[who]!, { now } = this.world
    client['options'].connect = line(this.world, this.service, { roundTrip: 60, loss: 0, sockets: 3, breaks: [[now, now + seconds * 1000]] })
    client['line']?.close()
  }
  wait(seconds: number): void {
    this.world.runTo(this.world.now + seconds * 1000)
  }
  /** Each time one frame of the game has the same number for all who have it. */
  isSame(): boolean {
    const longest = this.robots.toSorted((a, b) => b.states.length - a.states.length)[0]!.states
    return this.robots.every(({ states }) => states.every((state, frame) => state === longest[frame]))
  }
  frames(): number[] {
    return this.robots.map(({ client }) => client.progress.ran)
  }
  file(): Uint8Array {
    return joined([...this.service.files.values()][0] ?? [])
  }
}

test('when the program of the relay ends, its games go on at the same frame as soon as it has started again, and no order is lost or given twice', () => {
  const evening = new Evening(4)
  evening.robots[3]!.client.leave()
  evening.wait(5)
  for (const pause of [0.1, 3, 20]) {
    const given = evening.robots.map(({ client }) => client.progress.ran)
    evening.service.end()
    evening.wait(0.02)
    evening.robots[1]!.give(Uint8Array.of(1, 2, 3, pause))
    evening.wait(pause)
    evening.service.start()
    evening.wait(8)
    assert.ok(evening.frames().slice(0, 3).every((ran, i) => ran > given[i]! + 60), `${evening.frames()} after ${given}`)
  }
  assert.deepEqual(evening.service.stood.map(size => size > 0), [true, true, true])
  // The robots themselves look whether each of their orders comes back in its turn.
  assert.ok(evening.isSame())
  const { seats, game, phase } = evening.robots[0]!.client.room!
  assert.deepEqual([game, phase, seats[3]!.isOut, seats.slice(0, 4).map(({ name }) => name)], [1, 'playing', true, ['P0', 'P1', 'P2', 'P3']])
  assert.ok(evening.robots.every(({ client }) => client.closed === null))
})

test('somebody who loads his page again after that, or comes to watch, gets the whole game', () => {
  const evening = new Evening(2, { watch: 10 })
  evening.wait(20)
  evening.service.end()
  evening.wait(1)
  evening.service.start()
  evening.reload(1)
  evening.wait(20)
  const watcher = evening.come()
  evening.wait(20)
  assert.ok(watcher.client.room!.me >= SLOTS)
  const [host, guest, late] = evening.frames() as [number, number, number]
  assert.ok(guest > host - 30 && late > host - 330 && late <= host - 300, `${[host, guest, late]}`)
  assert.ok(evening.isSame())
})

test('of a file that ends in the middle, or is spoilt there, what is whole counts', () => {
  const evening = new Evening(2)
  evening.wait(4)
  const file = evening.file()
  const { stream } = fromEntries(file)!
  const whole = [...blocksOf(stream)]
  let frames = 0
  for (let end = 0; end < file.length; ++end) {
    const part = fromEntries(file.subarray(0, end))
    if (!part) continue
    const blocks = [...blocksOf(part.stream)]
    assert.ok(part.size <= end && blocks.length <= whole.length && blocks.length >= frames)
    assert.deepEqual(blocks.at(-1), whole[blocks.length - 1])
    frames = blocks.length
  }
  assert.ok(frames > 100)
  const spoilt = file.slice()
  spoilt[file.length >> 1]! ^= 4
  assert.ok(fromEntries(spoilt)!.size <= file.length >> 1)
})

test('what a power cut has taken of the file the players give back', () => {
  const evening = new Evening(3)
  evening.wait(20)
  const before = evening.frames()
  evening.service.end(1500)
  const { stream } = fromEntries(evening.file())!
  assert.ok([...blocksOf(stream)].length < Math.min(...before) - 50)
  evening.wait(5)
  evening.service.start()
  evening.wait(8)
  assert.ok(evening.frames().every((ran, i) => ran > before[i]! + 60), `${evening.frames()} after ${before}`)
  assert.ok(evening.isSame())
})

test('whoever has more than all others have gone on with begins the game again, and has the same then', () => {
  const evening = new Evening(3, { wait: { each: 5, inAll: 20, then: 'computer' } })
  evening.wait(20)
  const setup = evening.robots[2]!.client.setup
  // Only he has what the file has lost, and the others do not want to wait until his line is there again.
  for (const who of [0, 1]) evening.reload(who)
  evening.service.end(1500)
  evening.breakLine(2, 45)
  evening.service.start()
  evening.wait(8)
  for (const who of [0, 1]) evening.robots[who]!.client.tell({ kind: 'without', slot: 2, is: true })
  evening.wait(62)
  const { client } = evening.robots[2]!
  assert.notEqual(client.setup, setup)
  assert.ok(Math.min(...evening.frames()) > 1000 && Math.max(...evening.frames()) - client.progress.ran < 30, `${evening.frames()}`)
  assert.ok(evening.isSame())
})

test('who was gone when the relay ended, or whose army others lead, is so afterwards, and the time that he has used up stays used', () => {
  const evening = new Evening(3, { wait: { each: 10, inAll: 15, then: 'computer' } })
  evening.breakLine(2, 60)
  evening.wait(14)
  evening.service.end()
  evening.wait(1)
  evening.service.start()
  evening.wait(5)
  assert.deepEqual([evening.robots[0]!.client.room!.held, evening.robots[0]!.client.room!.seats[2]!.isLetGo], [null, true])
  evening.wait(55)
  assert.deepEqual(evening.robots[2]!.changes.map(({ change }) => change), ['computer', 'back'])
  evening.breakLine(2, 60)
  evening.wait(9)
  // Five seconds were left.
  assert.equal(evening.robots[0]!.client.room!.seats[2]!.isLetGo, true)
  evening.wait(70)
  assert.ok(evening.isSame())
})

test('a game that was paused is so afterwards', () => {
  const evening = new Evening(2)
  for (const { client } of evening.robots) client.askPause(true)
  evening.wait(1)
  const frames = evening.frames()
  evening.service.end()
  evening.wait(1)
  evening.service.start()
  evening.wait(50)
  assert.deepEqual([evening.robots[0]!.client.room!.held?.reason, evening.frames()], ['pause', frames])
  for (const { client } of evening.robots) client.askPause(false)
  evening.wait(3)
  assert.ok(evening.frames()[0]! > frames[0]! + 60)
})

test('a room is kept as long as it is there, between two games too, and nothing of it afterwards', () => {
  const evening = new Evening(2)
  const { files } = evening.service
  for (const { client } of evening.robots) client.leave()
  evening.wait(3)
  evening.service.end()
  evening.service.start()
  evening.wait(5)
  assert.deepEqual(evening.robots.map(({ client }) => [client.closed, client.room!.phase]), [[null, 'room'], [null, 'room']])
  assert.equal(files.size, 1)
  for (const { client } of evening.robots) client.quit()
  evening.wait(3)
  assert.equal(files.size, 0)
})

test('with a full disk the game goes on, and is kept again when there is room', () => {
  const evening = new Evening(2)
  const { service } = evening
  service.isFull = true
  evening.wait(40)
  assert.equal(service.files.size, 0)
  service.isFull = false
  evening.wait(40)
  assert.equal(service.files.size, 1)
  const [before] = evening.frames()
  service.end()
  service.start()
  evening.wait(5)
  assert.ok(evening.frames().every(ran => ran > before! + 60))
  assert.ok(evening.isSame())
})

test('what is kept has no address, and a packed frame never looks like the sign that packing begins anew', () => {
  const evening = new Evening(2)
  evening.wait(20)
  const text = Buffer.from(evening.file()).toString('latin1')
  assert.ok(text.includes('P1') && !text.includes('the address'))
  assert.equal([...blocksOf(fromEntries(evening.file())!.stream)].some(({ block }) => isAnew(block)), false)
})

/** He says that he has more of the game than he has got. */
function adds(robot: Robot, bytes: Uint8Array): void {
  const { client } = robot
  client['past'].append(bytes)
  client['sum'] = sumOn(client['sum'], bytes)
}

test('what somebody gives back of a game counts only when all of it is frames', () => {
  for (const bad of [Uint8Array.of(0, 0, 5, 1), joined(Array.from({ length: 300 }, (_, i) => withLength(Uint8Array.from({ length: 40 }, (_, at) => i * 7 + at * 31 + 1))))]) {
    const evening = new Evening(3, { wait: { each: 5, inAll: 20, then: 'computer' } })
    evening.wait(20)
    evening.service.end(1500)
    adds(evening.robots[1]!, bad)
    for (const who of [0, 2]) evening.breakLine(who, 4)
    evening.service.start()
    evening.wait(95) // The others wait a minute for him.
    assert.equal(evening.robots[1]!.client.closed, 'malformed')
    const [a, , c] = evening.frames() as [number, number, number]
    assert.ok(a > 1500 && Math.abs(a - c) < 10, `${evening.frames()}`)
    evening.robots.splice(1, 1)
    assert.ok(evening.isSame())
  }
})

test('without a power cut nobody can have more of a game than the relay, so nobody can add frames to it', () => {
  const evening = new Evening(3)
  evening.wait(20)
  // So everybody has all that there is.
  for (const { client } of evening.robots) client.askPause(true)
  evening.wait(2)
  const { client } = evening.robots[1]!, { setup } = client, before = evening.frames()
  evening.service.end()
  adds(evening.robots[1]!, withLength(client['pack']!.write([{ slot: 0, bytes: Uint8Array.of(9, 9, 9) }])))
  for (const who of [0, 2]) evening.breakLine(who, 2)
  evening.service.start()
  evening.wait(10)
  for (const { client } of evening.robots) client.askPause(false)
  evening.wait(10)
  // The first robot looks itself whether it has given what comes back as its order.
  assert.notEqual(client.setup, setup)
  assert.ok(evening.frames().every((ran, i) => ran > before[i]! + 60), `${evening.frames()} after ${before}`)
  assert.ok(evening.isSame())
})

test('after a power cut nobody can write into the game what the others have not seen', () => {
  const evening = new Evening(3, { wait: { each: 30, inAll: 180, then: 'computer' } })
  evening.wait(20)
  const before = evening.frames(), [, liar] = evening.robots
  evening.service.end(1500)
  // The others have lost, he says, and he is there before them.
  adds(liar!, withLength(liar!.client['pack']!.write([{ slot: 0, change: 'lost' }, { slot: 2, change: 'lost' }])))
  for (const who of [0, 2]) evening.breakLine(who, 2)
  const setups = evening.robots.map(({ client }) => client.setup)
  evening.service.start()
  evening.wait(20)
  assert.ok(evening.frames().every((ran, i) => ran > before[i]! + 60), `${evening.frames()} after ${before}`)
  // Only he has to begin it again.
  assert.deepEqual(evening.robots.map(({ client }, i) => client.setup === setups[i]), [true, false, true])
  assert.deepEqual(evening.robots.map(({ changes }) => changes.filter(({ change }) => change === 'lost').length), [0, 0, 0])
  assert.ok(evening.isSame())
  assert.deepEqual(evening.robots[0]!.client.room!.seats.slice(0, 3).map(({ isOut }) => isOut), [false, false, false])
})

test('after a power cut what only one has counts when it is his own orders, or when nobody is there who could know better', () => {
  for (const isAlone of [false, true]) {
    const evening = new Evening(3)
    evening.wait(20)
    const before = evening.frames()
    evening.service.end(1500)
    const { client } = evening.robots[1]!, { setup } = client
    for (const who of [0, 2]) if (isAlone) evening.breakLine(who, 12); else evening.reload(who)
    evening.service.start()
    evening.wait(isAlone ? 9 : 25)
    if (isAlone) assert.equal(client.setup, setup)
    evening.wait(20)
    assert.ok(evening.frames().every((ran, i) => ran > before[i]! - 60), `${evening.frames()} after ${before}`)
    assert.ok(evening.isSame())
  }
})
