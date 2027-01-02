import assert from 'node:assert/strict'
import { type ChildProcess, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { downHosted, hostedLine, upHosted } from '../src/net/hosted.ts'
import { fromMachine, type Match, type Purpose, toMachine } from '../src/net/machines.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import { Rooms } from '../tools/relay/rooms.ts'
import { WebSocketLine } from '../tools/relay/websocket.ts'

const ROOM: Purpose = { isBeside: false, isMany: false, isLent: true }

const KEY = '0123456789abcdef0123456789abcdef'
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const until = async (is: () => boolean, what: string): Promise<void> => {
  for (const end = Date.now() + 8000; !is(); await sleep(20)) if (Date.now() > end) throw new Error(what)
}
const listen = async (server: Server): Promise<number> => {
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  return (server.address() as AddressInfo).port
}

/** Stands where rust/host stands: says what it leads, and answers whoever comes as a guest. */
class Machine {
  readonly server = createServer()
  readonly sockets = new Set<Socket>()
  readonly heard: string[] = []
  readonly from = new Set<string>()
  /** The pages that have said who they are. The relay asks for it over each of the three lines of a page, and only the first answer counts, as in rust/host. */
  private readonly known = new Set<string>()
  /** Who has come before it leads waits at its door. */
  private early: (() => void)[] = []
  match = ''
  letters = 0
  private relay: WebSocketLine | null = null
  constructor() {
    this.server.on('connection', socket => this.sockets.add(socket))
    this.server.on('upgrade', (request: IncomingMessage, socket: Socket, head: Buffer) => {
      const line = new WebSocketLine(request, socket, head, 100_000, performance.now())
      if (request.url === '/steer') {
        let isKnown = false
        line.onMessage = bytes => {
          if (!isKnown) {
            isKnown = new TextDecoder().decode(bytes) === KEY
            if (isKnown) this.relay = line
            return this.say()
          }
          const wish = fromBytes(toMachine, bytes)
          this.heard.push(wish.kind)
          if (wish.kind === 'begin') this.match = wish.setup.name
          this.say()
        }
        return
      }
      this.from.add(String(request.headers['x-forwarded-for']))
      assert.match(request.url!, /^\/play\/[0-9a-f]{32}[0-2]$/)
      line.onMessage = bytes => {
        const { hello } = fromBytes(upHosted, bytes), page = request.url!.slice(0, -1)
        if (!hello || this.known.has(page)) return
        this.known.add(page)
        const lets = (): void => line.send(toBytes(downHosted, { letter: { series: hello.series, at: 0, speed: 100, bytes: Uint8Array.of(++this.letters) } }))
        if (this.match === '') this.early.push(lets)
        else lets()
      }
    })
  }
  say(): void {
    if (this.match !== '') for (const lets of this.early.splice(0)) lets()
    this.relay?.send(toBytes(fromMachine, { kind: 'state', match: this.match, seconds: 0, here: 0, isOver: false, back: 0 }))
  }
  die(): void {
    this.server.close()
    for (const socket of this.sockets) socket.destroy()
  }
}

test('the lines of guests are led on to the machine that plays, and to the other one when it dies', async () => {
  const [a, b] = [new Machine(), new Machine()], [portA, portB] = [await listen(a.server), await listen(b.server)]
  const machines = new PlayingMachines(`ws://127.0.0.1:${portA}+ws://127.0.0.1:${portB}`, KEY), rooms = new Rooms({ hasList: false }), relay = createServer()
  rooms.letPlay(machines)
  rooms.take(relay)
  const port = await listen(relay), match: Match = { name: 'abcd-1', number: 1, settings: '', steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 0, seats: [], host: new Uint8Array(16), map: new Uint8Array(0) }
  const line = hostedLine([`ws://127.0.0.1:${port}/play/abcd-1`], new Uint8Array(16))
  const clock = setInterval(() => line.step(performance.now()), 20), news = setInterval(() => [a, b].forEach(it => it.say()), 300)
  try {
    await until(() => machines.areThere, 'no machine is there')
    assert.ok(machines.isHere, 'who plays on this computer could see everything')
    await sleep(200)
    assert.ok(machines.begin(match, ROOM))
    await until(() => a.match === 'abcd-1', 'the first one has heard nothing')
    assert.deepEqual([a.heard, b.heard], [['begin'], []])
    assert.equal(machines.begin({ ...match, name: 'other' }, ROOM), false, 'they stand by for each other, so neither is free')
    await until(() => line.letters().length > 0, 'no letter')
    assert.deepEqual([...a.from], ['127.0.0.1'])
    a.die()
    // As when the second one has worked along and more than half have knocked there.
    await until(() => b.from.size > 0, 'nobody knocks at the second one')
    b.match = 'abcd-1'
    b.say()
    await until(() => line.letters().length > 0, 'no letter of the second one')
    assert.equal(b.letters, 1)
  } finally {
    clearInterval(clock)
    clearInterval(news)
    line.close()
    b.die()
    relay.close()
    machines.close()
  }
})

test('when the machine that plays is gone without a word its guests knock at the other one at once', async () => {
  const [a, b] = [new Machine(), new Machine()], [portA, portB] = [await listen(a.server), await listen(b.server)]
  const machines = new PlayingMachines(`ws://127.0.0.1:${portA}+ws://127.0.0.1:${portB}`, KEY), rooms = new Rooms({ hasList: false }), relay = createServer()
  rooms.letPlay(machines)
  rooms.take(relay)
  const port = await listen(relay), line = hostedLine([`ws://127.0.0.1:${port}/play/abcd-1`], new Uint8Array(16))
  let isGone = false
  const clock = setInterval(() => line.step(performance.now()), 20), news = setInterval(() => (isGone ? [b] : [a, b]).forEach(it => it.say()), 300)
  try {
    await until(() => machines.areThere, 'no machine is there')
    await sleep(200)
    machines.begin({ name: 'abcd-1', number: 1, settings: '', steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 0, seats: [], host: new Uint8Array(16), map: new Uint8Array(0) }, ROOM)
    await until(() => line.letters().length > 0, 'no letter')
    await until(() => a.sockets.size > 3, 'one of his three lines is missing')
    // Its lines stay open, as when its network is gone, and nothing comes over them.
    isGone = true
    a.match = ''
    for (const socket of a.sockets) socket.pause()
    let knocks = 0
    a.server.on('connection', socket => {
      socket.pause()
      ++knocks
    })
    await until(() => b.from.size > 0, 'nobody knocks at the second one')
    assert.equal(knocks, 0, 'he has waited at a door behind which nobody stands')
  } finally {
    clearInterval(clock)
    clearInterval(news)
    line.close()
    a.die()
    b.die()
    relay.close()
    machines.close()
  }
})

test('when the program that plays has ended and is there again at once its guests knock at the one that stood by', () => {
  const machines = new PlayingMachines('call:' + '0'.repeat(64) + '+call:' + '1'.repeat(64), ''), [pair] = machines['pairs'], [a, b] = pair!.machines
  const say = (machine: typeof a, match: string): void => machine!['hear'](toBytes(fromMachine, { kind: 'state', match, seconds: 0, here: 0, isOver: false, back: 0 }))
  const knocks = (): number => Array.from({ length: 30 }, () => pair!.next('abcd-1')).filter(machine => machine === b).length
  say(a, 'abcd-1')
  say(b, '')
  assert.equal(knocks(), 0)
  say(a, '')
  assert.ok(knocks() >= 20, `${knocks()} of 30`)
  // Both say that they lead it, since the first one had no line for a while. The one with the people does.
  const claims = (machine: typeof a, here: number): void => machine!['hear'](toBytes(fromMachine, { kind: 'state', match: 'abcd-1', seconds: 0, here, isOver: false, back: 0 }))
  claims(a, 0)
  claims(b, 5)
  assert.equal(knocks(), 30)
  say(a, '')
  // And back, when that one has led it since.
  say(b, 'abcd-1')
  say(b, '')
  assert.ok(30 - knocks() >= 20)
  machines.close()
})

test('a machine that nobody can call calls the relay: with its secret, for every guest, and again when the line has broken', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'calls-')), secret = 'x'.repeat(64), a = new Machine(), portA = await listen(a.server)
  const machines = new PlayingMachines(`call:${createHash('sha256').update(secret).digest('hex')}`, ''), rooms = new Rooms({ hasList: false })
  const relay = createServer((_, response) => response.writeHead(404).end()), sockets = new Set<Socket>()
  relay.on('connection', socket => sockets.add(socket))
  rooms.letPlay(machines)
  rooms.take(relay)
  const port = await listen(relay), address = `http://127.0.0.1:${port}`
  writeFileSync(join(folder, 'key'), KEY)
  writeFileSync(join(folder, 'secret'), secret)
  writeFileSync(join(folder, 'other'), 'y'.repeat(64))
  const call = (own: string): ChildProcess => spawn(process.execPath, [fileURLToPath(new URL('../tools/machine/calls.mjs', import.meta.url)), String(portA), join(folder, own), join(folder, 'key'), address], { stdio: 'inherit' })
  const match: Match = { name: 'abcd-1', number: 1, settings: '', steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 0, seats: [], host: new Uint8Array(16), map: new Uint8Array(0) }
  const line = hostedLine([`ws://127.0.0.1:${port}/play/abcd-1`], new Uint8Array(16))
  const clock = setInterval(() => line.step(performance.now()), 20), news = setInterval(() => a.say(), 300), callers = [call('other')]
  try {
    await sleep(1500)
    assert.equal(machines.areThere, false, 'without its secret it is nobody')
    // Nor is a line good for anything under which no guest waits.
    const stranger = new WebSocket(`ws://127.0.0.1:${port}/machine/${'0'.repeat(32)}`)
    assert.equal(await new Promise(done => Object.assign(stranger, { onopen: () => done('open'), onerror: () => done('refused') })), 'refused')
    callers.push(call('secret'))
    await until(() => machines.areThere, 'the machine has not called')
    assert.equal(machines.isHere, false)
    assert.ok(machines.begin(match, ROOM))
    await until(() => a.match === 'abcd-1', 'it has heard nothing')
    await until(() => line.letters().length > 0, 'no letter')
    assert.deepEqual([...a.from], ['127.0.0.1'])
    const before = a.letters
    for (const socket of sockets) socket.destroy()
    await until(() => machines.stateOf('abcd-1') !== null, 'it has not called again')
    await until(() => a.letters > before && line.letters().length > 0, 'no letter after the line had broken')
    // When the program ends the line from its machine still stands. Its guests have to knock at another one at once.
    a.die()
    const died = Date.now()
    await until(() => !machines.areThere, 'it still counts as there')
    assert.ok(Date.now() - died < 1500, `it counted as there for ${Date.now() - died} ms`)
  } finally {
    clearInterval(clock)
    clearInterval(news)
    line.close()
    for (const caller of callers) caller.kill()
    a.die()
    relay.close()
    machines.close()
    rmSync(folder, { recursive: true, force: true })
  }
})
