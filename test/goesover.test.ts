// A match that each page works out goes over to one machine while it runs (src/net/goesover.ts), with invented engines and a machine that plays along as rust/host does it.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Company } from '../judge/company.ts'
import { mixed, numberIn, wordOf } from '../judge/lines.ts'
import { toHex } from '../src/net/bytes.ts'
import { CHANGES, type FrameEntry } from '../src/net/line.ts'
import type { Machines, Match } from '../src/net/machines.ts'
import { GAME, TOURNAMENT, type Waiting } from '../src/net/protocol.ts'
import { runnerOf } from '../src/net/runs.ts'

class Machine implements Machines {
  free: ReturnType<Machines['freeFor']> = 'server'
  /** What it has come to, and behind which frame. Null: it plays nothing along. */
  state: number | null = null
  frame = 0
  from: { settings: string; map: Uint8Array; state: Uint8Array | null } | null = null
  whose = ''
  words: { frame: number; sum: number }[] = []
  /** It does not get on. */
  isSlow = false
  isGone = false
  /** In this frame something goes wrong in it. */
  partsAt = Infinity
  readonly led: { match: Match; frame: number }[] = []
  readonly ended: string[] = []
  readonly orders: { slot: number; size: number }[] = []
  isOver = false
  readonly areThere = true
  recordOf(): null { return null }
  on: ReturnType<Machines['runsOn']> = null
  runsOn(): ReturnType<Machines['runsOn']> { return this.on }
  sizeOf(): number { return 0 }
  readonly canPlayBeside = false
  freeFor(): ReturnType<Machines['freeFor']> { return this.state === null && this.led.length === 0 ? this.free : null }
  along(match: string, _: unknown, settings: string, map: Uint8Array, state: Uint8Array | null): boolean {
    Object.assign(this, { whose: match, from: { settings, map, state }, since: state ? this.keptAt() : 0, state: state ? numberIn(state) : 0, frame: 0, words: [] })
    return true
  }
  frames(match: string, bytes: Uint8Array): void {
    assert.equal(match, this.whose)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
    for (let at = 0; at < bytes.length;) {
      const end = at + 4 + view.getUint32(at, true)
      for (at += 4; at < end;) {
        const slot = bytes[at]!, what = bytes[at + 1]!, size = what === 0 ? view.getUint32(at + 2, true) : 0, entry: FrameEntry = what === 0 ? { slot, bytes: bytes.subarray(at + 6, at + 6 + size) } : { slot, change: CHANGES[what - 1]! }
        this.state = mixed(this.state!, entry)
        at += what === 0 ? 6 + size : 2
      }
      this.frame += 1
      if (this.frame + this.since === this.partsAt) this.state! ^= 1
      this.state! >>>= 0
      this.words.push({ frame: this.frame, sum: wordOf(this.state!) })
    }
  }
  /** The frame of the state that it was given, which the true one reads in that itself */
  private since = 0
  private readonly keptAt: () => number
  constructor(keptAt: () => number) { this.keptAt = keptAt }
  cameOf(match: string): { frame: number; words: { frame: number; sum: number }[] } | null {
    if (this.isGone || this.state === null || match !== this.whose) return null
    const at = this.since
    return { frame: this.isSlow ? 0 : this.frame + at, words: this.words.splice(0).filter(({ frame }) => (frame + at) % 100 === 0).map(({ frame, sum }) => ({ frame: frame + at, sum })) }
  }
  /** So many have opened a line to it. */
  come = Infinity
  comeTo(match: string): number { return match === this.whose ? this.come : 0 }
  leads(match: Match): void {
    this.led.push({ match, frame: this.frame + this.since })
    this.state = null
  }
  order(_: string, slot: number, bytes: Uint8Array): void { this.orders.push({ slot, size: bytes.length }) }
  end(match: string): void {
    this.ended.push(match)
    this.state = null
  }
  stateOf(): ReturnType<Machines['stateOf']> { return this.led.length > 0 ? { seconds: 100, isOver: this.isOver, back: 0 } : null }
  armiesOf(): [] { return [] }
  begin(): boolean { return false }
  savedOf(): null { return null }
  readonly seated: string[] = []
  seat(_: string, __: Uint8Array, name: string): void { this.seated.push(name) }
  unseat(): void {}
  over(): void {}
  back(): void {}
  host(): void {}
  name(): void {}
  again(): void {}
  save(): void {}
}

function evening(people: number, { oneRuns = true, size = 1 << 16, watch = null, wait, values = {}, file }: { oneRuns?: boolean; size?: number; watch?: number | null; wait?: Waiting; values?: Record<string, string>; file?: Uint8Array } = {}): { company: Company; machine: Machine; part(who: number): void; runs(): string | undefined } {
  const company = new Company(people, { size, ...(watch !== null && { watch }), ...(wait && { wait }) }), [room] = [...company.service.relay!['rooms'].values()].map(({ room }) => room)
  const machine = new Machine(() => room!['game']!.saves.states.at(-1)!.frame)
  Object.assign(room!, { machines: machine, oneRuns })
  for (const [name, value] of Object.entries({ rules: '1', ...values })) company.tell({ kind: 'set', place: GAME, name, value })
  if (file) company.host.offer(values.mapCRC!, file)
  company.wait(1)
  company.begin(5)
  const part = (who: number): void => {
    company.robots[who]!.partsAt = company.robots[who]!.states.length + 30
    company.wait(12)
  }
  return { company, machine, part, runs: () => runnerOf(company.room)?.on }
}

test('who is out of step once heals, and the second time the match goes over to the machine, at a frame that all know', () => {
  const { company, machine, part, runs } = evening(3)
  company.wait(70)
  part(1)
  assert.deepEqual([machine.from, company.robots[1]!.took.length, company.room.phase], [null, 1, 'playing'])
  const ran = company.host.progress.closed
  company.robots[1]!.partsAt = company.robots[1]!.states.length + 30
  for (let tries = 0; machine.led.length === 0 && tries < 200; ++tries) company.wait(0.1)
  // What somebody gives who does not know it yet still counts, and not for ever.
  company.host.send(new Uint8Array(5))
  company.wait(1)
  assert.ok(machine.orders.some(({ slot, size }) => slot === 0 && size === 5))
  const [{ match, frame }] = machine.led as [Machine['led'][number]]
  assert.ok(machine.from!.state !== null && frame > ran, 'it began with the state of a page, and led from a later frame')
  assert.deepEqual([match.name, match.number, match.steps, match.seats.map(({ slot, name }) => `${slot} ${name}`)], [`${company.room.code}-1`, 1, 60, ['0 P0', '1 P1', '2 P2']])
  assert.match(match.settings, /;S=HP1,.*:HP2,.*:HP3,/)
  for (const [i, { client }] of company.robots.entries()) assert.deepEqual([client.played?.game, client.played?.match, client.played?.ticket.join()], [1, match.name, match.seats[i]!.ticket.join()])
  assert.deepEqual([company.room.phase, company.room.game, runs()], ['playing', 1, 'server'])
  company.wait(5)
  const count = machine.orders.length
  company.host.send(new Uint8Array(5))
  company.wait(1)
  assert.equal(machine.orders.length, count)
  // The next match is one like any other.
  machine.isOver = true
  company.wait(2)
  assert.deepEqual([company.room.phase, runs(), company.room.values.get('antimaphack')], ['room', undefined, undefined])
})

test('where whoever is gone for too long loses, the match goes over too, and how much of his time somebody has used up goes with it', () => {
  const { company, machine, part } = evening(3, { wait: TOURNAMENT })
  company.wait(20)
  company.kill(2)
  company.wait(20)
  company.reload(2)
  company.wait(50)
  part(1)
  part(1)
  for (let tries = 0; machine.led.length === 0 && tries < 200; ++tries) company.wait(0.1)
  const { match } = machine.led[0]!
  assert.deepEqual([match.wait, match.seats.map(({ away }) => away > 10), match.seats[0]!.away], [TOURNAMENT, [false, false, true], 0])
})

test('whoever plays on and says no sum counts as out of step, and the second time the match goes over', () => {
  const { company, machine, runs } = evening(3)
  company.wait(70)
  const robot = company.robots[1]!
  robot.says = 'nothing'
  company.wait(20)
  assert.deepEqual([robot.took.length, machine.from], [1, null])
  robot.says = 'nothing'
  for (let tries = 0; machine.led.length === 0 && tries < 200; ++tries) company.wait(0.1)
  company.wait(1)
  assert.deepEqual([machine.led.length, runs()], [1, 'server'])
})

test('two who do not come together again go over to the machine, which has the match from before they parted', () => {
  const { company, machine, part } = evening(2)
  company.wait(70)
  part(0)
  company.wait(5)
  assert.equal(machine.led.length, 1)
  assert.ok(machine.from!.state !== null)
})

// The relay looked for the game of its own, which was gone with the first letter that a machine leads: the room began anew, heard the same letter again and was gone for all.
test('what a page still says of the match that it had itself hurts nobody when a machine leads it', t => {
  const faults = t.mock.method(console, 'error', () => {})
  const { company, machine, part } = evening(3)
  company.wait(70)
  part(1)
  part(1)
  assert.equal(machine.led.length, 1)
  company.tell({ kind: 'loaded', game: 1, percent: 40 }, 2)
  company.tell({ kind: 'late', game: 1, seconds: 30 }, 1)
  company.wait(5)
  assert.deepEqual([faults.mock.callCount(), company.robots.map(({ client }) => client.closed), company.room.phase], [0, [null, null, null], 'playing'])
})

test('without a state it plays the match from its first frame', () => {
  const { machine, part } = evening(3)
  part(2)
  part(2)
  assert.deepEqual([machine.from?.state, machine.led.length], [null, 1])
})

test('everybody has a ticket before the last frame, and the machine leads when their lines are there, or when one takes too long', () => {
  for (const isLost of [false, true]) {
    const { company, machine, part } = evening(3)
    company.wait(70)
    part(1)
    machine.come = 2
    company.robots[1]!.partsAt = company.robots[1]!.states.length + 30
    for (let tries = 0; !company.host.played && tries < 200; ++tries) company.wait(0.1)
    const { ticket } = company.host.played!, closed = company.host.progress.closed
    assert.ok(company.robots.every(({ client }) => client.played?.match === `${company.room.code}-1`))
    company.wait(1)
    assert.deepEqual([machine.led.length, company.room.phase], [0, 'playing'])
    assert.ok(company.host.progress.closed > closed + 20, 'their own match goes on meanwhile')
    machine.isGone = isLost
    company.wait(3)
    assert.deepEqual(machine.led.map(({ match }) => match.seats[0]!.ticket.join()), isLost ? [] : [ticket.join()])
    const last = company.host.progress.closed
    company.wait(2)
    assert.equal(company.host.progress.closed > last, isLost, 'without the machine it stays with the pages')
  }
})

test('a room in the public list goes over to a server and never to the computer of a player, and one that is entered by its link to either', () => {
  for (const isListed of [true, false]) for (const isServer of [true, false]) {
    const { company, machine, part, runs } = evening(3, { values: isListed ? { online: '1' } : {} })
    if (!isServer) machine.free = machine.on = { token: toHex(company.tokens[2]!) }
    company.wait(70)
    part(1)
    part(1)
    const goesOver = isServer || !isListed
    assert.deepEqual([machine.led.length, runs(), company.room.phase], [goesOver ? 1 : 0, goesOver ? (isServer ? 'server' : 'person') : undefined, 'playing'], `${isListed ? 'in the list' : 'by link'}, ${isServer ? 'a server' : 'a player'}`)
  }
})

test('a map of the host goes to the machine with the match, and without it the match stays with the pages', () => {
  for (const hasCome of [true, false]) {
    const { company, machine, part } = evening(3, { values: { mapCRC: '7 7 7', map: 'userdata/maps/mine/mine.map' }, file: hasCome ? Uint8Array.of(5, 6, 7) : undefined })
    company.wait(70)
    part(1)
    part(1)
    assert.deepEqual(machine.from?.map, hasCome ? Uint8Array.of(5, 6, 7) : undefined)
    assert.deepEqual(machine.led.map(({ match }) => match.map), hasCome ? [Uint8Array.of(5, 6, 7)] : [])
  }
})

test('a machine that is slow, or comes to something else than the players, never leads, and all go on', () => {
  for (const fault of ['slow', 'other'] as const) {
    const { company, machine, part } = evening(3)
    company.wait(70)
    part(1)
    if (fault === 'slow') machine.isSlow = true
    else machine.partsAt = company.host.progress.closed + 40
    part(1)
    company.wait(fault === 'slow' ? 125 : 5)
    assert.deepEqual([machine.led.length, machine.ended, company.room.phase], [0, [`${company.room.code}-1`], 'playing'], fault)
    const before = company.host.progress.ran
    company.wait(5)
    assert.ok(company.host.progress.ran > before + 100)
  }
})

test('somebody whose computer is too slow has the match from the machine soon, before it is given to a computer', () => {
  const { company, machine } = evening(3), slow = company.robots[2]!
  company.wait(70)
  Object.assign(slow['machine'], { frame: 50 })
  company.wait(5)
  assert.equal(machine.from, null, 'first all have 30 steps a second for him')
  slow.client.bears(false)
  for (let tries = 0; machine.led.length === 0 && tries < 300; ++tries) {
    company.wait(0.1)
    assert.equal(company.room.seats[2]!.isLetGo, false)
  }
  assert.equal(machine.led.length, 1)
})

test('a match goes to no page of somebody who was out of step, and nobody who only watches can move it', () => {
  const { company, machine, part } = evening(3, { watch: 0 }), { relay } = company.service, may = (): boolean[] => company.tokens.map(token => relay!.mayPlay(company.room.code, toHex(token)))
  company.wait(70)
  company.come()
  company.wait(20)
  assert.deepEqual(may(), [true, true, true, false])
  part(3)
  part(3)
  company.reload(3, { fell: { game: 1, frame: 100 } })
  company.wait(5)
  company.reload(3, { fell: { game: 1, frame: 2000 } })
  company.wait(5)
  assert.equal(machine.from, null)
  part(1)
  assert.deepEqual(may(), [true, false, true, false])
  machine.free = { token: toHex(company.tokens[1]!) }
  part(1)
  assert.equal(machine.led.length, 0)
  company.tell({ kind: 'end', game: company.room.game })
  company.wait(2)
  assert.deepEqual(may(), [true, true, true, false], 'the next match is another one')
})

test('whoever plays the match for all now is named in the room, also when that changes while it runs, and nobody else has all of it where the host has chosen that', () => {
  const { company, machine, part, runs } = evening(3), { relay } = company.service, follows = (): boolean[] => company.tokens.map(token => relay!.mayFollow(company.room.code, toHex(token)))
  company.wait(70)
  assert.deepEqual(follows(), [false, false, false])
  part(1)
  part(1)
  assert.deepEqual([machine.led.length, runs(), follows()], [1, 'server', [true, false, true]])
  machine.on = { token: toHex(company.tokens[2]!) }
  company.wait(1)
  assert.deepEqual(runnerOf(company.room), { on: 'person', name: 'P2', plays: true, standsBy: '' })
  machine.on = null
  company.wait(1)
  assert.equal(runs(), 'person', 'as long as nobody else has it')
})

test('whoever watches later sees what he has not seen yet, and comes to the machine behind that, or when the match is over', () => {
  for (const isOver of [false, true]) {
    const { company, machine, part } = evening(3, { watch: 20 })
    company.wait(40)
    const watcher = company.come(), ran = (): number => watcher.client.progress.ran
    company.wait(70)
    part(1)
    part(1)
    assert.equal(machine.led.length, 1)
    const { match, frame } = machine.led[0]!
    assert.deepEqual(match.seats.map(({ slot }) => slot), [0, 1, 2])
    assert.ok(frame - ran() > 5 * 30, `he is ${frame - ran()} frames behind`)
    for (const robot of company.robots) Object.assign(robot, { ordersInMinute: 0, orders: [] })
    company.wait(4)
    assert.deepEqual([watcher.client.played, machine.seated], [null, []])
    if (isOver) machine.isOver = true
    company.wait(isOver ? 1 : 12)
    assert.deepEqual([machine.seated, watcher.client.played?.match, isOver || ran() === frame], [['P3'], match.name, true])
  }
})

test('where two differ and nobody knows who is right, only the computer of the host can have the match', () => {
  for (const who of [0, 1]) {
    const { company, part } = evening(2)
    company.wait(70)
    part(who)
    assert.deepEqual(company.tokens.map(token => company.service.relay!.mayPlay(company.room.code, toHex(token))), [true, false])
  }
})

test('it stays as it was where the lead has not turned it on, no machine is free, or the rules are those of the original', () => {
  for (const why of ['off', 'none', 'original', 'old pages'] as const) {
    const { company, machine, part } = evening(3, { oneRuns: why !== 'off', size: why === 'old pages' ? 0 : 1 << 16 })
    if (why === 'none') machine.free = null
    if (why === 'original') Object.assign(company.service.relay!['rooms'].values().next().value!.room['values'].set('rules', '0'), {})
    company.wait(70)
    part(1)
    part(1)
    assert.deepEqual([machine.from, machine.led.length, company.room.phase], [null, 0, 'playing'], why)
  }
})
