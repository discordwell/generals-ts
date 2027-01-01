import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { line, Robot, runRelay, World } from '../judge/lines.ts'
import { toBytes } from '../src/net/bytes.ts'
import { Client } from '../src/net/client.ts'
import { fromMachine, type Machines, type Match, settingsOf, toMachine } from '../src/net/machines.ts'
import { GAME, type Seat, SLOTS } from '../src/net/protocol.ts'
import { Relay } from '../src/net/relay.ts'

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString('hex')
const ticket = (first: number): Uint8Array => Uint8Array.from({ length: 16 }, (_, i) => i + first)

/** The Rust side reads the same lines: rust/host/src/ours.rs. */
test('the relay and a machine that plays mean the same', () => {
  const setup = {
    name: 'abc-2', number: 2, settings: 'US=1;S=HP1:;', steps: 60, patience: 20, strength: 1, watchDelay: 180, gathering: 120,
    seats: [{ ticket: ticket(0), slot: 0, name: 'Änne' }, { ticket: ticket(255), slot: 255, name: 'W' }],
  }
  const lines = [
    toBytes(toMachine, { kind: 'begin', setup }), toBytes(toMachine, { kind: 'seat', match: 'abc-2', ticket: new Uint8Array(16).fill(7), name: 'Zoë' }), toBytes(toMachine, { kind: 'end', match: 'abc-2' }),
    toBytes(fromMachine, { kind: 'state', match: 'abc-2', seconds: 300, here: 8, isOver: true }),
  ]
  assert.equal(lines.map(bytes => `${hex(bytes)}\n`).join(''), readFileSync(new URL('../rust/host/src/wishes.txt', import.meta.url), 'utf8'))
})

test('a room becomes the line of settings, and nothing that somebody has chosen can end it', () => {
  const seat = (place: number, kind: Seat['kind'], values: Record<string, string>): Seat => ({ place, kind, name: 'X;S=', values: new Map(Object.entries(values)) }) as unknown as Seat
  const seats = [seat(0, 'player', { side: '3', team: '1' }), seat(1, 'computer', { level: 'hard', color: '4' }), seat(2, 'open', {}), seat(3, 'player', { side: '1:;SD=1', start: '2' })]
  const values = new Map([['map', 'Maps\\Meridian\\Meridian.map'], ['cash', '20000'], ['rules', '1'], ['pro', 'a;b:c=1']])
  assert.match(settingsOf({ seats, values }, 77, 'B1*Mine*1|=*Object*A**BuildCost*5'), /:B1\*Mine\*1\|=\*Object\*A\*\*BuildCost\*5:;$/)
  for (const wrong of ['HX,1:', 'B1*a*1:HX', 'B1*a*1;SD=1', 'B1*a\n']) assert.equal(settingsOf({ seats, values }, 77, wrong), settingsOf({ seats, values }, 77), wrong)
  assert.equal(settingsOf({ seats, values }, 77), 'US=1;M=07Maps/Meridian;MC=0;MS=0;SD=77;C=100;SR=0;SC=20000;O=N;S=HP1,0,0,TT,-1,3,-1,1,1:CH,4,-1,-1,-1:X:HP4,0,0,TT,-1,-1,2,-1,1:X:X:X:X:R1:Pabc=1:;')
})

/** Machines that play whatever they are told. */
class Trial implements Machines {
  readonly begun: Match[] = []
  readonly seats: string[] = []
  readonly ended: string[] = []
  state: { seconds: number; isOver: boolean } | null = { seconds: 1, isOver: false }
  areThere = true
  begin(match: Match): boolean {
    if (this.areThere) this.begun.push(match)
    return this.areThere
  }
  seat(match: string, _: Uint8Array, name: string): void { this.seats.push(`${match} ${name}`) }
  end(match: string): void { this.ended.push(match) }
  stateOf(): { seconds: number; isOver: boolean } | null { return this.state }
}

test('a room with Anti-maphack has its matches played by a machine, one after the other, and everybody gets a ticket of his own', () => {
  const world = new World(3), relay = new Relay(world.bytes), machines = relay.machines = new Trial()
  runRelay(world, relay)
  const robots: Robot[] = []
  const join = (): Robot => {
    const connect = line(world, relay, { roundTrip: 60, loss: 0, sockets: 3 })
    const robot = new Robot(world, new Client({ connect, code: robots[0]?.client.room?.code ?? '', token: world.bytes(16), name: `P${robots.length}`, now: () => world.now, life: Math.floor(world.random() * 1e9) }), {})
    robots.push(robot)
    wait(2)
    return robot
  }
  const wait = (seconds: number): void => void world.runTo(world.now + seconds * 1000)
  const [host, guest] = [join(), join()]
  const start = (): void => {
    for (const { client } of robots) client.ready()
    wait(1)
    host.client.tell({ kind: 'start' })
    wait(1)
  }
  host.client.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  host.client.tell({ kind: 'set', place: GAME, name: 'map', value: 'maps\\x\\x.map' })
  wait(1)
  machines.areThere = false
  start()
  assert.equal(host.client.played?.game, 0)
  assert.equal(host.client.room!.phase, 'room')
  machines.areThere = true
  start()
  const [match] = machines.begun, { code } = host.client.room!
  assert.deepEqual([match!.name, match!.number, match!.seats.map(({ slot, name }) => `${slot} ${name}`)], [`${code}-1`, 1, ['0 P0', '1 P1']])
  for (const [i, { client }] of robots.entries()) {
    assert.equal(client.room!.phase, 'playing')
    assert.equal(client.room!.seed, 0)
    assert.equal(client.setup, null)
    assert.deepEqual([client.played!.game, client.played!.match, hex(client.played!.ticket)], [1, `${code}-1`, hex(match!.seats[i]!.ticket)])
  }
  assert.notEqual(hex(match!.seats[0]!.ticket), hex(match!.seats[1]!.ticket))
  const watcher = join()
  assert.ok(watcher.client.room!.me >= SLOTS)
  assert.deepEqual(machines.seats, [`${code}-1 P2`])
  assert.ok(watcher.client.played)

  // The first machine is dead, and the second one needs a while.
  machines.state = null
  wait(40)
  assert.equal(guest.client.room!.phase, 'playing')
  machines.state = { seconds: 700, isOver: true }
  wait(1)
  assert.equal(guest.client.room!.phase, 'room')
  machines.state = { seconds: 0, isOver: false }
  start()
  assert.equal(guest.client.played!.match, `${code}-2`)
  assert.equal(machines.begun.length, 2)
  machines.state = null
  wait(70)
  assert.equal(guest.client.room!.phase, 'room', 'nobody plays it any more')
})
