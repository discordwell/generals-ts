import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import { line, Robot, runRelay, World } from '../judge/lines.ts'
import { toBytes } from '../src/net/bytes.ts'
import { Client, type Transport } from '../src/net/client.ts'
import { fromMachine, type Machines, type Match, type Purpose, settingsOf, toMachine } from '../src/net/machines.ts'
import { type Army, GAME, LATECOMERS, type Room, type Seat, SLOTS, THEN, type UpLetter, usualWaiting } from '../src/net/protocol.ts'
import { Relay } from '../src/net/relay.ts'
import { readZip, writeZip } from '../src/formats/zip.ts'

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString('hex')
const ticket = (first: number): Uint8Array => Uint8Array.from({ length: 16 }, (_, i) => i + first)

/** The Rust side reads the same lines: rust/host/src/ours.rs. */
test('the relay and a machine that plays mean the same', () => {
  const setup = {
    name: 'abc-2', number: 2, settings: 'US=1;S=HP1:;', steps: 60, wait: { each: 20, inAll: 300, then: 'lost' } as const, strength: 1, watchDelay: 180, gathering: 120,
    seats: [{ ticket: ticket(0), slot: 0, name: 'Änne', away: 0 }, { ticket: ticket(255), slot: 255, name: 'W', away: 51 }],
    host: ticket(0), map: Uint8Array.of(80, 75, 5, 6),
  }
  const lines = [
    toBytes(toMachine, { kind: 'begin', setup, absent: [3] }), toBytes(toMachine, { kind: 'seat', match: 'abc-2', ticket: new Uint8Array(16).fill(7), name: 'Zoë' }), toBytes(toMachine, { kind: 'end', match: 'abc-2' }),
    toBytes(fromMachine, { kind: 'state', match: 'abc-2', seconds: 300, here: 8, isOver: true, back: 240 }), toBytes(fromMachine, { kind: 'cannot', match: 'abc-2' }), toBytes(toMachine, { kind: 'unseat', match: 'abc-2', ticket: new Uint8Array(16).fill(7) }),
    toBytes(toMachine, { kind: 'over', match: 'abc-2' }), toBytes(toMachine, { kind: 'back', match: 'abc-2', seconds: 240 }), toBytes(toMachine, { kind: 'host', match: 'abc-2', ticket: ticket(255) }),
    toBytes(toMachine, { kind: 'name', match: 'abc-2', ticket: ticket(0), name: 'Player 12' }), toBytes(toMachine, { kind: 'sit', match: 'abc-2', ticket: new Uint8Array(16).fill(7), name: 'Zoë', slot: 12 }),
    toBytes(fromMachine, { kind: 'armies', match: 'abc-2', armies: [{ slot: 12, side: 4, units: 300, buildings: 9 }] }),
    toBytes(toMachine, { kind: 'again', match: 'abc-2', was: new Uint8Array(16).fill(7), ticket: new Uint8Array(16).fill(8) }),
    toBytes(toMachine, { kind: 'save', match: 'abc-2' }), toBytes(toMachine, { kind: 'saved', match: 'abc-2', at: 300, bytes: Uint8Array.of(1, 2, 3) }), toBytes(fromMachine, { kind: 'saved', match: 'abc-2', seconds: 7200, size: 3, at: 0, bytes: Uint8Array.of(1, 2, 3) }),
    toBytes(toMachine, { kind: 'stream', match: 'abc-2', wantsGround: true }), toBytes(fromMachine, { kind: 'ground', match: 'abc-2', bytes: Uint8Array.of(1, 2, 3) }), toBytes(fromMachine, { kind: 'second', match: 'abc-2', names: [{ slot: 7, name: 'Zoë' }], bytes: Uint8Array.of(4, 5) }),
    toBytes(toMachine, { kind: 'along', match: 'abc-2', settings: 'S=HP1:;', map: Uint8Array.of(80, 75) }), toBytes(toMachine, { kind: 'frames', match: 'abc-2', bytes: Uint8Array.of(2, 0, 0, 0, 1, 4) }), toBytes(toMachine, { kind: 'leads', setup }),
    toBytes(toMachine, { kind: 'order', match: 'abc-2', slot: 3, bytes: Uint8Array.of(9) }), toBytes(fromMachine, { kind: 'along', match: 'abc-2', frame: 300, words: [{ frame: 280, sum: 0xfedcba98 }, { frame: 300, sum: 1 }] }),
    toBytes(fromMachine, { kind: 'record', match: 'abc-2', settings: 'US=1;SD=0;S=HP1:;', seconds: 900, how: 'ended', players: [
      { slot: 0, side: 'America', isLed: false, hasWon: true, out: 0, unitsBuilt: 1, unitsLost: 2, unitsDestroyed: 3, buildingsBuilt: 4, buildingsLost: 5, buildingsDestroyed: 6, earned: 70000 },
      { slot: 12, side: 'GLA', isLed: true, hasWon: false, out: 1, unitsBuilt: 0, unitsLost: 0, unitsDestroyed: 0, buildingsBuilt: 0, buildingsLost: 0, buildingsDestroyed: 0, earned: 0 },
    ], recording: [{ name: '1798801234', sum: Uint8Array.from({ length: 32 }, (_, i) => i), size: 300 }] }),
    toBytes(fromMachine, { kind: 'busy', match: 'abc-2' }),
  ]
  assert.equal(lines.map(bytes => `${hex(bytes)}\n`).join(''), readFileSync(new URL('../rust/host/src/wishes.txt', import.meta.url), 'utf8'))
})

/** And this archive: rust/host/src/ownmap.rs. The time in it is the same everywhere. */
test('a machine can read a map that a page has packed', async () => {
  const packed = Uint8Array.from(Buffer.from(readFileSync(new URL('../rust/host/src/ownmap.txt', import.meta.url), 'utf8').trim(), 'hex'))
  const files = [{ name: 'X.map', content: new Uint8Array(300).fill(109), time: new Date(2026, 0, 1) }, { name: 'X.tga', content: new Uint8Array(9), time: new Date(2026, 0, 1) }]
  assert.equal(hex(new Uint8Array(await (await writeZip(files)).arrayBuffer())), hex(packed))
  assert.deepEqual((await readZip(new Blob([packed]))).map(({ name, content }) => [name, content.length]), [['X.map', 300], ['X.tga', 9]])
})

test('a room becomes the line of settings, and nothing that somebody has chosen can end it', () => {
  const seat = (place: number, kind: Seat['kind'], values: Record<string, string>): Seat => ({ place, kind, name: 'X;S=', values: new Map(Object.entries(values)) }) as unknown as Seat
  const seats = [seat(0, 'player', { side: '3', team: '1' }), seat(1, 'computer', { level: 'hard', color: '4' }), seat(2, 'open', {}), seat(3, 'player', { side: '1:;SD=1', start: '2' })]
  const values = new Map([['map', 'Maps\\Meridian\\Meridian.map'], ['cash', '20000'], ['rules', '1'], ['pro', 'a;b:c=1']])
  assert.match(settingsOf({ seats, values }, 77, 'B1*Mine*1|=*Object*A**BuildCost*5'), /:B1\*Mine\*1\|=\*Object\*A\*\*BuildCost\*5:;$/)
  for (const wrong of ['HX,1:', 'B1*a*1:HX', 'B1*a*1;SD=1', 'B1*a\n']) assert.equal(settingsOf({ seats, values }, 77, wrong), settingsOf({ seats, values }, 77), wrong)
  assert.equal(settingsOf({ seats, values }, 77), 'US=1;M=07Maps/Meridian;MC=0;MS=0;SD=77;C=100;SR=0;SC=20000;O=N;S=HP1,0,0,TT,-1,3,-1,1,1:CH,4,-1,-1,-1:X:HP4,0,0,TT,-1,-1,2,-1,1:X:X:X:X:R1:Pabc=1:;')  // Its recording says on which file of the map it was played.
  assert.match(settingsOf({ seats, values: new Map([...values, ['mapCRC', '3463100466 0 0']]) }, 77), /;MC=CE6AB832;/)
})

/** Machines that play whatever they are told. */
class Trial implements Machines {
  readonly begun: Match[] = []
  readonly seats: string[] = []
  readonly ended: string[] = []
  readonly unseated: string[] = []
  state: ReturnType<Machines['stateOf']> = { seconds: 1, isOver: false, back: 0 }
  areThere = true
  readonly canPlayBeside = false
  freeFor(_: string, { isLent }: Purpose): 'server' | null { return this.areThere && isLent ? 'server' : null }
  along(): boolean { return false }
  frames(): void {}
  cameOf(): null { return null }
  comeTo(): number { return 0 }
  leads(): void {}
  order(): void {}
  begin(match: Match): boolean {
    if (this.areThere) this.begun.push(match)
    return this.areThere
  }
  seat(match: string, _: Uint8Array, name: string, slot?: number): void { this.seats.push(`${match} ${name}${slot === undefined ? '' : ` in ${slot}`}`) }
  records: NonNullable<ReturnType<Machines['recordOf']>>[] = []
  recordOf(match: string): ReturnType<Machines['recordOf']> {
    const at = this.records.findIndex(record => record.match === match)
    return at < 0 ? null : this.records.splice(at, 1)[0]!
  }
  armies: Army[] = []
  armiesOf(): readonly Army[] { return this.armies }
  runsOn(): null { return null }
  sizeOf(): number { return 0 }
  unseat(match: string, ticket: Uint8Array): void { this.unseated.push(`${match} ${hex(ticket)}`) }
  end(match: string): void { this.ended.push(match) }
  over(match: string): void { this.ended.push(`${match} over`) }
  back(match: string, seconds: number): void { this.ended.push(`${match} back to ${seconds}`) }
  readonly hosts: string[] = []
  host(_: string, ticket: Uint8Array): void { this.hosts.push(hex(ticket)) }
  save(): void {}
  savedOf(): null { return null }
  readonly moved: string[] = []
  again(match: string, was: Uint8Array, ticket: Uint8Array): void { this.moved.push(`${match} ${hex(was)} ${hex(ticket)}`) }
  readonly named: string[] = []
  name(match: string, ticket: Uint8Array, name: string): void { this.named.push(`${match} ${hex(ticket)} ${name}`) }
  stateOf(): ReturnType<Machines['stateOf']> { return this.state }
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
    host.client.tell({ kind: 'start', isWithout: false })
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
  // What the window of whoever hosts says of it
  assert.deepEqual(relay.list.map(({ phase, game, seconds, isPlayed }) => [phase, game, seconds, isPlayed]), [['playing', 1, 1, true]])
  assert.equal(relay.thin, null)
  assert.deepEqual(relay.seen(world.now).map(({ places, people }) => [places, people.map(({ name, isHost, isHere, away }) => [name, isHost, isHere, away])]), [[8, [['P0', true, true, 0], ['P1', false, true, 0]]]])
  const watcher = join()
  assert.ok(watcher.client.room!.me >= SLOTS)
  assert.deepEqual(machines.seats, [`${code}-1 P2`])
  assert.ok(watcher.client.played)

  // Who is the host of the room is the host of the match.
  assert.equal(hex(match!.host), hex(match!.seats[0]!.ticket))

  // He has the match go back and ends it, and nobody else can.
  assert.equal(host.client.room!.back, null)
  machines.state = { seconds: 200, isOver: false, back: 120 }
  wait(1)
  const back = { kind: 'back', game: 1, frame: host.client.room!.back! } as const
  guest.client.tell(back)
  guest.client.tell({ kind: 'end', game: 1 })
  wait(1)
  assert.deepEqual(machines.ended, [])
  host.client.tell(back)
  host.client.tell({ kind: 'end', game: 1 })
  wait(1)
  assert.deepEqual(machines.ended.splice(0), [`${code}-1 back to 120`, `${code}-1 over`])

  // The first machine is dead, and the second one needs a while.
  machines.state = null
  wait(40)
  assert.equal(guest.client.room!.phase, 'playing')
  machines.state = { seconds: 700, isOver: true, back: 0 }
  wait(1)
  assert.equal(guest.client.room!.phase, 'room')
  machines.state = { seconds: 0, isOver: false, back: 0 }
  start()
  assert.equal(guest.client.played!.match, `${code}-2`)
  assert.equal(machines.begun.length, 2)
  // Both are gone: the match is kept for a new one, and the host can end it.
  machines.state = null
  wait(600)
  assert.equal(guest.client.room!.phase, 'playing')
  machines.ended.splice(0)
  guest.client.tell({ kind: 'end', game: 2 })
  wait(1)
  assert.equal(guest.client.room!.phase, 'playing')
  host.client.tell({ kind: 'end', game: 2 })
  wait(1)
  assert.deepEqual([guest.client.room!.phase, machines.ended.splice(0)], ['room', [`${code}-2`]])

  // A map that only the host has goes to the machine too, and when he is quicker than it the match begins as soon as it is there.
  const own = new Uint8Array(100_000).map((_, i) => i * 7), set = (name: string, value: string): void => host.client.tell({ kind: 'set', place: GAME, name, value })
  machines.state = { seconds: 0, isOver: false, back: 0 }
  set('mapCRC', '77')
  set('map', 'userdata\\maps\\y\\y.map')
  wait(1)
  start()
  assert.equal(machines.begun.length, 2, 'without its map it does not begin')
  host.client.offer('77', own)
  wait(5)
  assert.equal(hex(machines.begun[2]!.map), hex(own))
  assert.equal(guest.client.room!.phase, 'playing')
  machines.state = { seconds: 0, isOver: true, back: 0, isRefused: true }
  wait(1)
  assert.deepEqual([guest.client.room!.phase, guest.client.played!.game, guest.client.played!.match], ['room', 0, `${code}-3`], 'a machine that cannot play it says so')
  machines.state = { seconds: 0, isOver: false, back: 0 }
  start()
  assert.equal(hex(machines.begun[3]!.map), hex(own), 'it is here already')

  // Of a map that is in the pack of the room everybody knows but the machine.
  machines.state = { seconds: 0, isOver: true, back: 0 }
  wait(1)
  set('map', 'maps\\hill\\hill.map')
  set('mapCRC', '4711')
  set('mapOf', 'pack')
  wait(1)
  start()
  assert.equal(machines.begun.length, 4, 'without that map it does not begin')
  const hill = new TextEncoder().encode('a hill')
  machines.state = { seconds: 0, isOver: false, back: 0 }
  host.client.offer('4711', hill)
  wait(5)
  assert.equal(hex(machines.begun[4]!.map), hex(hill))
  set('mapOf', '')

  // His balance set is waited for as well: without it the machine would play another game than the one that everybody has agreed to.
  machines.state = { seconds: 0, isOver: true, back: 0 }
  wait(1)
  const list = `B1*Mine*1${'|-*Object*Hut'.repeat(3000)}`
  set('balance', '0123456789abcdef Mine')
  wait(1)
  start()
  assert.equal(machines.begun.length, 5, 'without its balance set it does not begin')
  machines.state = { seconds: 0, isOver: false, back: 0 }
  host.client.offer('balance 0123456789abcdef', new TextEncoder().encode(list))
  wait(5)
  assert.ok(machines.begun[5]!.settings.endsWith(`:${list}:;`))
  assert.deepEqual(machines.hosts, [])
  host.client.quit()
  wait(200)
  assert.deepEqual(machines.hosts, [hex(machines.begun[5]!.seats[1]!.ticket)], 'and who becomes the host while it goes on, too')
  machines.hosts.splice(0)
  machines.state = null
  wait(5)
  machines.state = { seconds: 20, isOver: false, back: 0 }
  wait(1)
  assert.deepEqual(machines.hosts, [hex(machines.begun[5]!.seats[1]!.ticket)], 'whoever goes on with the match knows only who it was when it began')
})

// It counted them anew: whoever had been in the third match never saw the first one of the new count, and all others waited for him.
/**
 * All that a page knows of its room. What the host sets there counts in every match, whoever plays it, so it has to come to the machine: 'set'. A new one is red here until somebody has said what it is, and below until the machine gets it
 * (RelayRoom.matchOf). Until 2 January 2027 only the first of the three in `wait` did.
 */
const OF_ROOM: Readonly<Record<keyof Room, 'set' | 'who and when' | 'of the relay'>> = {
  values: 'set', wait: 'set', watch: 'set', seats: 'who and when', host: 'who and when', me: 'who and when', battle: 'who and when', back: 'who and when', code: 'of the relay', phase: 'of the relay', game: 'of the relay', seed: 'of the relay', held: 'of the relay',
  slow: 'of the relay', isLocked: 'of the relay', beside: 'of the relay', main: 'of the relay', changes: 'of the relay',
}
/** Another choice than the usual one for each of them, and for each part of it */
const CHOICES: Readonly<Record<string, UpLetter>> = {
  ...Object.fromEntries(Object.entries({ rules: '0', pro: 'a;b', reach: '400', limit: '1', cash: '20000', map: 'maps\\y\\y.map', mapCRC: '77 0 0' }).map(([name, value]) => [`values ${name}`, { kind: 'set', place: GAME, name, value }])),
  'watch': { kind: 'watch', seconds: 180 },
  ...Object.fromEntries(Object.entries({ each: { each: 10 }, inAll: { inAll: 60 }, ...Object.fromEntries(THEN.slice(1).map(then => [`then ${then}`, { then }])) }).map(([name, part]) => [`wait ${name}`, { kind: 'wait', wait: { ...usualWaiting(2), ...part } }])),
}
/** What the machine gets when so many people begin, and what they read in their room then */
function begunWith(people: number, ...letters: UpLetter[]): { match: Match; room: Room } {
  const world = new World(3), relay = new Relay(world.bytes), machines = relay.machines = new Trial(), robots: Robot[] = []
  runRelay(world, relay)
  const wait = (seconds: number): void => void world.runTo(world.now + seconds * 1000)
  for (let i = 0; i < people; ++i) {
    const connect = line(world, relay, { roundTrip: 60, loss: 0, sockets: 1 })
    robots.push(new Robot(world, new Client({ connect, code: robots[0]?.client.room?.code ?? '', token: world.bytes(16), name: `P${i}`, now: () => world.now, life: i + 1 }), {}))
    wait(1)
    if (i === 0 && people > 8) robots[0]!.client.tell({ kind: 'slots', count: people })
  }
  const { client } = robots[0]!
  const usual: Record<string, string> = { antimaphack: '1', rules: '1', cash: '10000', map: 'maps\\x\\x.map', mapCRC: '5 0 0' }
  for (const letter of [...Object.entries(usual).map(([name, value]): UpLetter => ({ kind: 'set', place: GAME, name, value })), ...letters]) client.tell(letter)
  wait(1)
  for (const robot of robots) robot.client.ready()
  wait(1)
  client.tell({ kind: 'start', isWithout: false })
  wait(1)
  const [match] = machines.begun
  assert.ok(match, `a match of ${people} begins`)
  return { match, room: client.room! }
}

test('whatever the host sets in a room counts also where one machine plays the match', () => {
  /** What is another one each time anyhow */
  const plain = ({ match }: { match: Match }): string => JSON.stringify({ ...match, name: '', host: '', seats: match.seats.map(({ slot }) => slot), settings: match.settings.replace(/SD=\d+/, '') })
  const usual = plain(begunWith(2))
  for (const [name, is] of Object.entries(OF_ROOM)) if (is === 'set') assert.ok(Object.keys(CHOICES).some(choice => choice.split(' ')[0] === name), `nobody has tried ${name}`)
  for (const [name, letter] of Object.entries(CHOICES)) {
    const begun = begunWith(2, letter)
    assert.notEqual(plain(begun), usual, `the room has '${name}', and the machine does not know it`)
    assert.deepEqual(begun.match.wait, begun.room.wait, name)
  }
  // And when he has set nothing they read there what the machine does, which has more patience with more than eight, since nobody waits for anybody.
  assert.deepEqual([2, 5, 9, 32].map(people => begunWith(people)).map(({ match, room }) => [match.wait, room.wait]), [usualWaiting(2), usualWaiting(5), { each: 30, inAll: 1800, then: 'computer' }, { each: 20, inAll: 1800, then: 'computer' }].map(wait => [wait, wait]))
})

test('a relay that starts again behind a match of the machine knows how many matches the room has had, and everybody is in the next one', () => {
  const company = new Company(3, { size: 20_000 }), machines = new Trial()
  company.service.relay!.machines = machines
  for (const { room } of company.service.relay!['rooms'].values()) Object.assign(room, { machines })
  company.begin()
  company.tell({ kind: 'end', game: 1 })
  company.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  company.wait(1)
  company.begin()
  assert.deepEqual(machines.begun.map(({ name }) => name), [`${company.room.code}-2`])
  machines.state = { seconds: 9, isOver: true, back: 0 }
  company.wait(10)
  assert.equal(company.room.phase, 'room')
  company.service.end()
  company.wait(1)
  company.service.start()
  company.wait(10)
  company.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '0' })
  company.wait(1)
  company.begin(10)
  assert.deepEqual([company.room.phase, company.room.game], ['playing', 3])
  assert.ok(company.frames().every(ran => ran > 100) && company.isSame(), `${company.frames()}`)
})

test('whoever is sent away has no ticket for the match any more, nor has who watched and left, and one who played comes back to his army', () => {
  const company = new Company(4), machines = company.service.relay!.machines = new Trial()
  // The room was there before the machines.
  for (const { room } of company.service.relay!['rooms'].values()) Object.assign(room, { machines })
  company.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  company.tell({ kind: 'set', place: GAME, name: 'map', value: 'maps\\x\\x.map' })
  company.wait(1)
  company.begin()
  const [match] = machines.begun, ticketOf = (who: number): string => `${match!.name} ${hex(match!.seats[who]!.ticket)}`
  company.tell({ kind: 'remove', id: company.room.seats[2]!.id, isForGood: false })
  company.wait(1)
  assert.deepEqual(machines.unseated, [ticketOf(2)])
  company.tell({ kind: 'hide', id: company.room.seats[1]!.id })
  company.wait(1)
  assert.deepEqual(machines.named, [`${ticketOf(1)} Player 2`])
  // He may come once more, and watches.
  const again = company.come({}, company.tokens[2]!)
  assert.ok(again.client.room!.me >= SLOTS)
  assert.notEqual(hex(again.client.played!.ticket), hex(match!.seats[2]!.ticket))
  for (let times = 0; times < 5; ++times) {
    company.come().client.quit()
    company.wait(1)
  }
  assert.equal(machines.unseated.length, 6)
  company.robots[3]!.client.quit()
  company.wait(1)
  assert.equal(hex(company.come({}, company.tokens[3]!).client.played!.ticket), hex(match!.seats[3]!.ticket))
  assert.equal(machines.unseated.length, 6)
})

test('a relay that cannot know whether its rooms have gone on at another one ends no match when nobody is left in them', () => {
  for (const isSure of [true, false]) {
    const world = new World(4), relay = new Relay(world.bytes, { empty: 20_000, inMatchOfMachine: 20_000 }), machines = relay.machines = new Trial()
    relay.beside = { ask: () => 'none', knows: () => false, isSure }
    runRelay(world, relay)
    let isDead = false
    const connect = line(world, relay, { roundTrip: 60, loss: 0, sockets: 3 }), robots: Robot[] = []
    const wait = (seconds: number): void => void world.runTo(world.now + seconds * 1000)
    for (let i = 0; i < 2; ++i) {
      const dead: Transport = { most: 1000, repeats: 0, send() {}, close() {} }
      robots.push(new Robot(world, new Client({ connect: events => isDead ? dead : connect({ ...events, packet: (...words) => isDead || events.packet(...words) }), code: robots[0]?.client.room?.code ?? '', token: world.bytes(16), name: `P${i}`, now: () => world.now, life: i }), {}))
      wait(2)
    }
    const { client } = robots[0]!
    client.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
    wait(1)
    for (const { client } of robots) client.ready()
    wait(1)
    client.tell({ kind: 'start', isWithout: false })
    wait(2)
    assert.equal(client.room!.phase, 'playing')
    isDead = true
    wait(60)
    assert.deepEqual([relay.allCodes, machines.ended.length], [[], isSure ? 1 : 0])
  }
})

test('whoever comes in the middle of a match of the machine gets the army of a computer there, by another ticket, and the one with which he watched is good for nothing', () => {
  const world = new World(5), relay = new Relay(world.bytes), machines = relay.machines = new Trial()
  runRelay(world, relay)
  const wait = (seconds: number): void => void world.runTo(world.now + seconds * 1000), robots: Robot[] = []
  const join = (): Robot => {
    const connect = line(world, relay, { roundTrip: 60, loss: 0, sockets: 3 })
    const robot = new Robot(world, new Client({ connect, code: robots[0]?.client.room?.code ?? '', token: world.bytes(16), name: `P${robots.length}`, now: () => world.now, life: Math.floor(world.random() * 1e9) }), {})
    robots.push(robot)
    wait(2)
    return robot
  }
  const host = join().client
  for (const [name, value] of [['antimaphack', '1'], ['map', 'maps\\x\\x.map'], [LATECOMERS, '1']] as const) host.tell({ kind: 'set', place: GAME, name, value })
  host.tell({ kind: 'slot', slot: 3, becomes: 'computer' })
  wait(1)
  host.tell({ kind: 'start', isWithout: false })
  wait(1)
  const { code } = host.room!
  assert.equal(relay.entryOf(code), 'late')
  machines.armies = [{ slot: 3, side: 4, units: 12, buildings: 5 }, { slot: 0, side: 4, units: 80, buildings: 5 }]
  assert.equal(relay.entryOf(code), 'take')
  const late = join().client, watched = late.played!
  late.tell({ kind: 'armies' })
  wait(1)
  assert.deepEqual(late.armies!.map(({ slot, units }) => [slot, units]), [[3, 12]])
  late.takeArmy(3)
  wait(1)
  assert.deepEqual([late.room!.me, late.room!.seats[3]!.kind, late.room!.phase], [3, 'player', 'playing'])
  assert.deepEqual(machines.seats, [`${code}-1 P1`, `${code}-1 P1 in 3`])
  assert.deepEqual(machines.unseated, [`${code}-1 ${hex(watched.ticket)}`])
  assert.notEqual(hex(late.played!.ticket), hex(watched.ticket))
  assert.equal(relay.entryOf(code), 'late')
  // The next one comes too late, and watches.
  const next = join().client
  next.takeArmy(3)
  wait(1)
  assert.ok(next.room!.me >= SLOTS)
  assert.deepEqual(next.armies, [])
  machines.state = { seconds: 300, isOver: true, back: 0 }
  wait(2)
  assert.deepEqual([late.room!.phase, late.room!.me], ['room', 3])
})

test('the host alone gets an address for the window of a stream. It shows the whole map: so it is three minutes late for whoever plays himself, and never earlier than for those who watch, also after the relay has started again', () => {
  const company = new Company(3), machines = new Trial(), { service } = company
  const meet = (): void => { for (const { room } of service.relay!['rooms'].values()) Object.assign(room, { machines }) }
  meet()
  const windows = (): [string, number, string | null][] => [...service.relay!.streamed].map(([key, { late, match }]) => [key, late, match])
  const late = (): number => windows()[0]![1], sit = (from: number, to: number, who = 0): void => {
    company.tell({ kind: 'move', from, to }, who)
    company.wait(1)
  }
  company.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
  company.tell({ kind: 'set', place: GAME, name: 'map', value: 'maps\\x\\x.map' })
  company.tell({ kind: 'stream', late: 0 }, 1)
  company.wait(1)
  assert.deepEqual([company.robots[1]!.client.streamWindow, windows()], [null, []])
  // All may watch live, and he asks for the same.
  company.tell({ kind: 'watch', seconds: 0 })
  company.tell({ kind: 'stream', late: 0 })
  company.wait(1)
  const { key } = company.host.streamWindow!
  assert.match(key, /^[0-9a-f]{32}$/)
  assert.equal(company.host.streamWindow!.late, 180, 'he plays')
  company.tell({ kind: 'stream', late: 300 })
  company.wait(1)
  assert.deepEqual(company.host.streamWindow, { key, late: 300 }, 'the address stays the same one')
  company.tell({ kind: 'stream', late: 0 })
  sit(0, SLOTS)
  assert.equal(late(), 0, 'he only watches')
  company.tell({ kind: 'watch', seconds: 60 })
  company.wait(1)
  assert.equal(late(), 60, 'and is no better off than others who watch')
  company.tell({ kind: 'watch', seconds: null })
  company.wait(1)
  assert.equal(late(), 180, 'nobody else may watch')
  company.tell({ kind: 'watch', seconds: 0 })
  company.wait(1)
  // He gives the room to somebody who watches, and plays himself: he knows the address still.
  sit(1, SLOTS + 1, 1)
  company.tell({ kind: 'host', id: company.room.seats.find(({ place }) => place === SLOTS + 1)!.id })
  company.wait(1)
  assert.equal(late(), 0)
  sit(SLOTS, 0)
  assert.equal(late(), 180)
  for (const { client } of company.robots) client.ready()
  company.wait(1)
  company.tell({ kind: 'start', isWithout: false }, 1)
  company.wait(5)
  const code = company.room.code
  assert.deepEqual(windows(), [[key, 180, `${code}-1`]])
  assert.deepEqual([service.relay!.isStreamOf(code, key), service.relay!.isStreamOf(code, '0'.repeat(32)), service.relay!.isStreamOf('nowhere', key)], [true, false, false])
  service.end()
  service.start()
  meet()
  company.wait(5)
  assert.deepEqual(windows(), [[key, 180, `${code}-1`]])
  assert.equal(company.robots[1]!.client.streamWindow, null)
})

test('where whoever runs the relay lends machines for a word, only the room whose host has said it gets one, and nobody can write that he has', () => {
  const world = new World(3), relay = new Relay(world.bytes), machines = relay.machines = Object.assign(new Trial(), { takesPass: (word: string) => word === 'the word of this evening' })
  runRelay(world, relay)
  const wait = (seconds: number): void => void world.runTo(world.now + seconds * 1000)
  const join = (code = ''): { client: Client; token: string } => {
    const token = world.bytes(16), { client } = new Robot(world, new Client({ connect: line(world, relay, { roundTrip: 60, loss: 0, sockets: 3 }), code, token, name: 'P', now: () => world.now, life: Math.floor(world.random() * 1e9) }), {})
    wait(2)
    return { client, token: hex(token) }
  }
  const room = (): { code: string; host: { client: Client; token: string }; guest: { client: Client; token: string }; begin(): void } => {
    const host = join(), { code } = host.client.room!, guest = join(code)
    host.client.tell({ kind: 'set', place: GAME, name: 'antimaphack', value: '1' })
    host.client.tell({ kind: 'set', place: GAME, name: 'map', value: 'maps\\x\\x.map' })
    wait(1)
    return {
      code, host, guest, begin() {
        guest.client.ready()
        wait(1)
        host.client.tell({ kind: 'start', isWithout: false })
        wait(1)
      },
    }
  }
  const strangers = room(), evening = room()
  strangers.host.client.tell({ kind: 'set', place: GAME, name: 'pass', value: '1' })
  wait(1)
  strangers.begin()
  assert.deepEqual([strangers.host.client.room!.values.has('pass'), strangers.host.client.room!.phase, machines.begun.length], [false, 'room', 0])

  const { code, host, guest } = evening
  assert.deepEqual([relay.givePass(code, guest.token, 'the word of this evening'), relay.givePass(code, host.token, 'another word'), relay.givePass(code, '', 'the word of this evening')], [false, false, false])
  assert.ok(relay.givePass(code, host.token, 'the word of this evening'))
  wait(1)
  assert.equal(guest.client.room!.values.get('pass'), '1', 'so each page can show it')
  evening.begin()
  assert.deepEqual([host.client.room!.phase, machines.begun.length], ['playing', 1])
})
