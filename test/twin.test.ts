// Two relays for one evening: tools/relay/twin.ts. What players notice when the first one dies, comes again, or is only silent for some of them.

import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { type AddressInfo, connect, createServer, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { abreast } from '../src/net/abreast.ts'
import { Client } from '../src/net/client.ts'
import { Ways } from '../src/net/either.ts'
import { reached } from '../src/net/reach.ts'
import { Relay } from '../src/net/relay.ts'
import { Page, relayServer } from '../tools/relay/server.ts'
import { Disk } from '../tools/relay/shelf.ts'
import { Second } from '../tools/relay/twin.ts'

const KEY = 'a key that nobody but these two has'

/** `shut`: only its door is dead, as when the web server before it has ended. */
interface Running { port: number; rooms: ReturnType<typeof relayServer>['rooms']; folder: string; kill(): void; shut(): void }
/** A relay with its own folder, and the port of the other one. */
async function start(context: TestContext, folder: string, port: number, other: number): Promise<Running> {
  const dist = mkdtempSync(join(tmpdir(), 'dist-')), lines = new Set<Socket>()
  writeFileSync(join(dist, 'index.html'), '<meta charset="utf-8">')
  const { server, rooms } = relayServer(new Page(dist, 'go'), { sign: 'go', isProxied: false, hasList: false })
  rmSync(dist, { recursive: true })
  server.on('connection', line => lines.add(line))
  await new Promise<void>(resolve => server.listen(port, '127.0.0.1', resolve))
  await rooms.keepBoth(new Disk(folder), `http://127.0.0.1:${other}`, KEY)
  const shut = (): void => {
    server.close()
    for (const line of lines) line.destroy()
  }
  const kill = (): void => {
    rooms.end()
    shut()
  }
  context.after(kill)
  return { port, rooms, folder, kill, shut }
}
/** Ports that nobody has. */
async function free(count: number): Promise<number[]> {
  const servers = Array.from({ length: count }, () => createServer())
  await Promise.all(servers.map(server => new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))))
  const ports = servers.map(server => (server.address() as AddressInfo).port)
  await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))))
  return ports
}
/** Two that stand by for each other. */
async function startBoth(context: TestContext): Promise<[Running, Running]> {
  const [a, b] = await free(2) as [number, number]
  return Promise.all([start(context, folderFor(context), a, b), start(context, folderFor(context), b, a)])
}
function folderFor(context: TestContext): string {
  const folder = mkdtempSync(join(tmpdir(), 'twin-'))
  context.after(() => rmSync(folder, { recursive: true, force: true }))
  return folder
}

class Player {
  readonly ways: Ways
  readonly client: Client
  /** Of all that the frames have brought so far, by frame. */
  readonly sums: string[] = []
  private readonly seen = createHash('sha1')
  constructor(name: string, code: string, ...relays: Running[]) {
    this.ways = new Ways(relays.map(({ port }) => `ws://127.0.0.1:${port}/go/line`).map(reached(abreast)))
    this.client = new Client({ connect: this.ways.connect, code, token: randomBytes(16), name })
  }
  step(): void {
    const { client } = this
    client.step()
    for (let due = client.due(performance.now(), 5); due > 0; --due) {
      const frame = client.progress.ran + 1
      for (const entry of client.take(frame)!) this.seen.update(`${frame} ${entry.slot} ${'bytes' in entry ? entry.bytes : entry.change}\n`)
      this.sums[frame] = this.seen.copy().digest('hex')
      client.ran(frame, null)
      if (frame % 15 === 0) client.send(randomBytes(30))
    }
  }
}
/** In which a game runs. */
async function play(context: TestContext, relays: Running[], count: number): Promise<{ players: Player[]; until(what: string, is: () => boolean, seconds?: number): Promise<number> }> {
  const players = [new Player('P0', '', ...relays)], timer = setInterval(() => players.forEach(player => player.step()), 5)
  const until = async (what: string, is: () => boolean, seconds = 10): Promise<number> => {
    const began = Date.now()
    while (!is()) {
      if (Date.now() - began > seconds * 1000) assert.fail(`${what}: not in ${seconds} s`)
      await pause(10)
    }
    return (Date.now() - began) / 1000
  }
  context.after(() => {
    clearInterval(timer)
    for (const { client } of players) client.quit()
  })
  const host = players[0]!.client
  await until('a room', () => host.room !== null)
  for (let i = 1; i < count; ++i) players.push(new Player(`P${i}`, host.room!.code, ...relays))
  await until('all there', () => players.every(({ client }) => client.room))
  for (const { client } of players.slice(1)) client.ready()
  await until('all ready', () => host.room!.seats.slice(1, count).every(({ isReady }) => isReady))
  host.tell({ kind: 'start', isWithout: false })
  await until('a game', () => players.every(({ client }) => client.setup))
  for (const { client } of players) client.loaded(100)
  await until('two seconds', () => players.every(({ client }) => client.progress.ran > 60))
  return { players, until }
}
function assertSame(players: Player[]): void {
  const last = Math.min(...players.map(({ client }) => client.progress.ran))
  assert.equal(new Set(players.map(({ sums }) => sums[last])).size, 1, `another game at frame ${last}`)
}

test('when the first relay dies in the middle of a game all are at the second one within seconds, and the game goes on; the first one gives way when it comes again', async context => {
  const [first, second] = await startBoth(context), { folder } = first
  const { players, until } = await play(context, [first, second], 3), { code } = players[0]!.client.room!
  const ran = players[0]!.client.progress.ran
  first.kill()
  const seconds = await until('on at the second one', () => players.every(({ client }) => client.progress.ran > ran + 60), 20)
  assert.ok(seconds < 9, `${seconds} s`)
  assert.deepEqual([players.map(({ ways }) => ways.at), second.rooms.relay.allCodes], [[1, 1, 1], [code]])
  assertSame(players)

  const ended: string[] = []
  const again = await start(context, folder, first.port, second.port)
  again.rooms.relay.machines = { end: (match: string) => ended.push(match) } as never
  assert.deepEqual([again.rooms.relay.allCodes, readdirSync(folder), ended], [[], [], []])
  const now = players[0]!.client.progress.ran
  await until('still on', () => players.every(({ client }) => client.progress.ran > now + 60))
  assertSame(players)
  // Somebody who asks the first one finds the way.
  const late = new Player('late', code, again, second)
  players.push(late)
  await until('the late one there', () => late.client.room !== null, 8)
  assert.equal(late.client.closed, null)
})

test('a room goes over as often as the relay that has it dies, when the other one is there again', async context => {
  const relays = await startBoth(context), { players, until } = await play(context, relays, 3), { code } = players[0]!.client.room!
  for (let at = 0; at < 4; ++at) {
    const which = at % 2, { port, folder } = relays[which]!, other = relays[1 - which]!, { ran } = players[0]!.client.progress
    relays[which]!.kill()
    const seconds = await until(`on at the other one, time ${at + 1}`, () => players.every(({ client }) => client.progress.ran > ran + 60), 20)
    assert.ok(seconds < 9, `${seconds} s`)
    assert.deepEqual(other.rooms.relay.allCodes, [code])
    const again = relays[which] = await start(context, folder, port, other.port), aside = new Disk(new Disk(folder).aside)
    assert.deepEqual(again.rooms.relay.allCodes, [])
    await until('it stands by', () => aside.names().includes(code) && aside.turnsOf(code) === at + 1)
  }
  assertSame(players)
  assert.ok(players.every(({ client }) => client.closed === null))
})

test('a hall full of people behind one address is at the second relay within seconds', async context => {
  const relays = await startBoth(context), { players, until } = await play(context, relays, 8), { code } = players[0]!.client.room!
  for (let i = 0; i < 22; ++i) players.push(new Player(`W${i}`, code, ...relays))
  await until('all there', () => players.every(({ client }) => client.room !== null))
  await pause(1500)
  relays[0].kill()
  const seconds = await until('all at the second one', () => relays[1].rooms.relay.here[0]?.people === players.length, 60)
  assert.ok(seconds < 9, `${seconds} s`)
})

test('two relays that both live and have both had a room agree about who has it now', async context => {
  const relays = await startBoth(context), { players, until } = await play(context, relays, 3), { code } = players[0]!.client.room!
  await pause(1500)
  for (const which of [0, 1]) {
    // Its people cannot reach it, and it can still reach the other one.
    const { port, rooms, shut } = relays[which]!, { ran } = players[0]!.client.progress
    shut()
    await until('on at the other one', () => players.every(({ client }) => client.progress.ran > ran + 60), 20)
    await until('given away', () => rooms.relay.allCodes.length === 0)
    assert.deepEqual(relays[1 - which]!.rooms.relay.allCodes, [code])
    if (which === 1) break
    relays[which]!.kill()
    relays[which] = await start(context, relays[which]!.folder, port, relays[1 - which]!.port)
    await pause(2500)
  }
  assertSame(players)
})

test('when only the door of the first relay is dead it says so itself, and gives its people away to the second one', async context => {
  const [first, second] = await startBoth(context)
  const ended: string[] = []
  const { players, until } = await play(context, [first, second], 3), { code } = players[0]!.client.room!
  first.rooms.relay.machines = { end: (match: string) => ended.push(match) } as never
  await pause(1500)
  const ran = players[0]!.client.progress.ran
  first.shut()
  await until('on at the second one', () => players.every(({ client }) => client.progress.ran > ran + 60), 20)
  assertSame(players)
  await until('given away', () => first.rooms.relay.allCodes.length === 0)
  assert.deepEqual([second.rooms.relay.allCodes, ended], [[code], []])
})

test('whoever takes his own room to the second relay takes no other one with him', async context => {
  const [first, second] = await startBoth(context)
  const { players, until } = await play(context, [first, second], 2), { code } = players[0]!.client.room!
  const strangers = [new Player('S0', '', first, second)]
  players.push(strangers[0]!)
  await until('his room', () => strangers[0]!.client.room !== null)
  const own = strangers[0]!.client.room!.code
  strangers.push(new Player('S1', own, first, second))
  players.push(strangers[1]!)
  await until('both in it', () => strangers[1]!.client.room !== null)
  await pause(3000)
  for (const { client, ways } of strangers) {
    ;(ways['ways'] as unknown[]).shift()
    client['line']!.close()
  }
  await until('it is there', () => second.rooms.relay.allCodes.includes(own), 15)
  await pause(1500)
  assert.deepEqual([first.rooms.relay.allCodes, second.rooms.relay.allCodes], [[code], [own]])
  assert.deepEqual(players.slice(0, 2).map(({ ways }) => ways.at), [0, 0])
})

test('the first relay notices when its line to the second one brings nothing any more, and takes another one', async context => {
  const [a, b] = await free(2) as [number, number], second = await start(context, folderFor(context), b, 1), dead = new Set<Socket>()
  const between = createServer(line => {
    const on = connect(second.port, '127.0.0.1')
    for (const [from, to] of [[line, on], [on, line]] as const) from.on('data', piece => dead.has(line) || to.write(piece)).on('error', () => {})
    lines.push(line)
  }), lines: Socket[] = []
  await new Promise<void>(resolve => between.listen(0, '127.0.0.1', resolve))
  context.after(() => {
    between.close()
    for (const line of lines) line.destroy()
  })
  const first = await start(context, folderFor(context), a, (between.address() as AddressInfo).port)
  for (const line of lines) dead.add(line)
  const host = new Player('P0', '', first), timer = setInterval(() => host.step(), 10)
  context.after(() => {
    clearInterval(timer)
    host.client.quit()
  })
  const aside = new Disk(new Disk(second.folder).aside)
  for (const end = Date.now() + 15_000; Date.now() < end && !(host.client.room && aside.names().length > 0);) await pause(50)
  assert.deepEqual(aside.names(), [host.client.room!.code])
})

test('as long as the first relay lives the second one lets nobody into its rooms, and says nothing that is final', async context => {
  const [first, second] = await startBoth(context)
  const { players, until } = await play(context, [first, second], 2)
  await pause(1500)
  const lost = new Player('lost', players[0]!.client.room!.code, second)
  players.push(lost)
  await pause(4000)
  assert.deepEqual([lost.client.room, lost.client.closed, second.rooms.relay.allCodes], [null, null, []])
  lost.client.quit()
  players.pop()
  // Without the key nobody says anything to it.
  const stranger = new WebSocket(`ws://127.0.0.1:${second.port}/go/twin`)
  let heard = 0
  stranger.onmessage = () => ++heard
  stranger.onopen = () => stranger.send('b key that nobody but these two has')
  await until('sent away', () => stranger.readyState === WebSocket.CLOSED)
  assert.equal(heard, 0)
})

test('the second relay waits until more than half of those who were there knock, or one of them a while later, and nobody else counts', async context => {
  const folder = folderFor(context)
  const first = await start(context, folder, (await free(1))[0]!, 1) // Nobody is there.
  const { players } = await play(context, [first], 3), { code } = players[0]!.client.room!
  await pause(100)
  const other = folderFor(context), aside = new Disk(new Disk(other).aside), relay = new Relay(randomBytes, {}, 'go')
  aside.begin(code, new Disk(folder).read(code)!)
  let now = 0
  const twin = new Second(new Disk(other), aside, relay, KEY, () => now)
  relay.shelf = new Disk(other)
  const [one, two] = aside.rooms(() => true)[0]!.members.map(({ token }) => token) as [string, string]
  assert.equal(twin.ask(code, one), 'elsewhere')
  now = 5000
  assert.deepEqual([twin.knows(code), twin.knows('gonothing')], [true, false])
  assert.deepEqual(['a stranger', 'another', one, one].map(token => twin.ask(code, token)), ['wait', 'wait', 'wait', 'wait'])
  assert.equal(twin.ask('gonothing', two), 'none')
  now = 14_000 // The first one has gone again.
  assert.equal(twin.ask(code, two), 'wait')
  now = 21_000
  assert.equal(twin.ask(code, 'a stranger'), 'here')
  assert.deepEqual(relay.allCodes, [code])
})
