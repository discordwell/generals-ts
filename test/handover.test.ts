import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line, type LineKind, Narrow, Robot, Service, wordOf, World } from '../judge/lines.ts'
import { Client } from '../src/net/client.ts'
import { SLOTS, STATES, usualWaiting } from '../src/net/protocol.ts'

const MEGABYTE = 1 << 20

/** Players whose engines can give their state, at a relay. */
class Evening {
  readonly world: World
  readonly service: Service
  readonly robots: Robot[] = []
  readonly tokens: Uint8Array[] = []
  private code = ''

  constructor(players: number, { size = MEGABYTE, watch = 0, kind = {}, says = [] }: { size?: number; watch?: number; kind?: Partial<LineKind>; says?: boolean[] } = {}) {
    this.world = new World(players)
    this.service = new Service(this.world)
    for (let i = 0; i < players; ++i) this.come(size, kind, says[i])
    this.robots[0]!.client.tell({ kind: 'watch', seconds: watch })
    // So long that no computer comes meanwhile: this is not about patience.
    this.robots[0]!.client.tell({ kind: 'wait', wait: usualWaiting(2) })
    this.wait(1)
    for (const { client } of this.robots) client.ready()
    this.wait(1)
    this.robots[0]!.client.tell({ kind: 'start', isWithout: false })
    this.wait(5)
  }
  page(token: Uint8Array, hasStates: boolean, kind: Partial<LineKind> = {}): Client {
    this.code ||= this.robots[0]?.client.room?.code ?? ''
    const { world, service } = this
    return new Client({ connect: line(world, service, { roundTrip: 60, loss: 0, sockets: 3, ...kind }), code: this.code, token, name: `P${this.robots.length}`, now: () => world.now, life: Math.floor(world.random() * 1e9), hasStates })
  }
  /** `says`: whether his page says that it could give its state, whatever the engine of this game can. */
  come(size: number, kind: Partial<LineKind> = {}, says = size > 0): Robot {
    const token = this.world.bytes(16)
    this.tokens.push(token)
    const robot = new Robot(this.world, this.page(token, says, kind))
    robot.stateSize = size
    this.robots.push(robot)
    this.wait(2)
    return robot
  }
  reload(who: number, kind: Partial<LineKind> = {}): void {
    const robot = this.robots[who]!
    robot.client['line']?.close()
    robot.reload(this.page(this.tokens[who]!, robot.stateSize > 0, kind))
  }
  wait(seconds: number): void {
    this.world.runTo(this.world.now + seconds * 1000)
  }
  /** Whether all have the same in the last frames, and how far each of them is. */
  isSame(): boolean {
    const frame = Math.min(...this.frames())
    return new Set(this.robots.map(({ states }) => states[frame])).size === 1
  }
  frames(): number[] {
    return this.robots.map(({ client }) => client.progress.ran)
  }
}

test('whoever loads his page again late in a game goes on from the state of another one, and the clock has hardly stood still for him', () => {
  const evening = new Evening(3)
  evening.wait(630) // The one of the last full minute is too old already.
  evening.reload(1)
  evening.wait(20)
  const { took, held } = evening.robots[1]!
  assert.equal(took.length, 1)
  assert.ok(took[0]!.frame > 18_000)
  const [a, b, c] = evening.frames() as [number, number, number]
  assert.ok(Math.abs(a - b) < 10 && Math.abs(a - c) < 10, `${[a, b, c]}`)
  assert.ok(evening.robots[0]!.held < 12_000, `${evening.robots[0]!.held}, ${held}`)
  assert.ok(evening.isSame())
  // His orders come back to him.
  evening.robots[1]!.give(Uint8Array.of(1, 2, 3))
  evening.wait(10)
  assert.ok(evening.isSame())
})

test('whoever comes to watch gets a state that is no later than he may see', () => {
  const evening = new Evening(2, { watch: 60 })
  evening.wait(600)
  const watcher = evening.come(MEGABYTE)
  for (let i = 0; i < 90; ++i) {
    evening.wait(1)
    assert.ok(watcher.states.length - 1 <= evening.frames()[0]! - 1795, `${watcher.states.length} of ${evening.frames()}`)
  }
  assert.ok(watcher.client.room!.me >= SLOTS && watcher.client.progress.ran > evening.frames()[0]! - 1830)
  assert.ok(evening.isSame())
})

test('whoever has parted from the others gets their state, and only he hears of it', () => {
  const evening = new Evening(4)
  for (const who of [2, 0, 2]) {
    const robot = evening.robots[who]!, before = robot.took.length
    robot.partsAt = robot.states.length + 70
    evening.wait(3)
    assert.equal(evening.isSame(), false)
    evening.wait(12)
    assert.equal(robot.took.length, before + 1)
    assert.ok(evening.isSame())
  }
  assert.deepEqual(evening.robots.map(({ events }) => events.filter(event => event.includes('differs')).length), [1, 0, 2, 0])
  assert.ok(evening.robots.every(({ held }) => held < 1000))
})

test('of two alone nobody can say who is right, so both hear it once', () => {
  const evening = new Evening(2)
  evening.robots[1]!.partsAt = 400
  evening.wait(40)
  assert.deepEqual(evening.robots.map(({ events, took }) => [events.filter(event => event.includes('differs')).length, took.length]), [[1, 0], [1, 0]])
})

/** What the engine in Rust does when it hears that the sums differ: it works the last seconds out again. Here both are then as the first one is, or as they were. */
function workOutAgain({ robots: [right, wrong] }: Evening, isHealed: boolean): void {
  const frame = Number(/"frame":(\d+)/.exec(wrong!.events.findLast(event => event.includes('differs'))!)![1])
  const until = wrong!.client.progress.ran
  if (isHealed) for (let at = 0; at <= until; at++) if (right!.states[at] !== undefined) wrong!.states[at] = right!.states[at]!
  for (const { client, states } of [right!, wrong!]) {
    client.again(Array.from({ length: until - frame + 1 }, (_, i) => frame + i).filter(at => at % 100 === 0).map(at => ({ frame: at, sum: wordOf(states[at]!) })))
    if (!isHealed) client.stuck(frame)
  }
}
const told = ({ robots }: Evening): number[] => robots.map(({ events }) => events.filter(event => event.includes('differs')).length)

test('two who have parted work it out again, and then the game goes on as if nothing had been, also the second time', () => {
  const evening = new Evening(2)
  for (const times of [1, 2]) {
    evening.robots[1]!.partsAt = evening.robots[1]!.states.length + 70
    evening.wait(7)
    assert.deepEqual(told(evening), [times, times])
    workOutAgain(evening, true)
    evening.wait(10)
    assert.ok(evening.isSame())
  }
  assert.deepEqual(told(evening), [2, 2])
  assert.deepEqual(evening.robots.map(({ took }) => took.length), [0, 0])
})

test('whoever has healed himself gets his frames again at once, though the state that he does not need any more is still on its way', () => {
  const evening = new Evening(3, { size: 16 * MEGABYTE }), [right, , wrong] = evening.robots as [Robot, Robot, Robot]
  wrong.partsAt = 1850 // A state is asked for behind frame 1800, and that one is there at once for whoever parts soon after.
  while (told(evening)[2] === 0) evening.wait(0.05)
  const frame = Number(/"frame":(\d+)/.exec(wrong.events.findLast(event => event.includes('differs'))!)![1])
  evening.wait(0.3) // It has set out.
  const until = wrong.client.progress.ran
  for (let at = 0; at <= until; at++) wrong.states[at] = right.states[at]!
  wrong.client.again([{ frame, sum: wordOf(wrong.states[frame]!) }])
  for (let second = 0; second < 10; second++) {
    evening.wait(1)
    const { ran, closed } = wrong.client.progress
    assert.ok(closed - ran < 15 && evening.robots[0]!.client.progress.closed - ran < 15, `after ${second + 1} s he is at ${ran}, and the others at ${evening.frames()}`)
  }
  assert.deepEqual(evening.robots.map(({ took }) => took.length), [0, 0, 0])
  assert.ok(evening.isSame())
})

test('whoever is far behind answers each time that his state was asked for', () => {
  const evening = new Evening(3), { client } = evening.robots[1]!
  evening.robots[1]!.isStopped = true
  for (let second = 0; client['have'] < 3700; second++) {
    evening.wait(1)
    client.step()
    assert.ok(second < 300, `only ${client['have']} frames`)
  }
  assert.deepEqual([1800, 2000, 3600].map(frame => client.asks(frame) !== null), [true, false, true])
})

test('when that helps neither of them the second one gets the state of the first', () => {
  const evening = new Evening(2)
  evening.robots[0]!.partsAt = 400
  evening.wait(17)
  assert.deepEqual(told(evening), [1, 1])
  workOutAgain(evening, false)
  evening.wait(15)
  assert.deepEqual(evening.robots.map(({ took }) => took.length), [0, 1])
  assert.ok(evening.isSame())
})

test('a state that is not right is not taken, and the next one comes from somebody else', () => {
  const evening = new Evening(3)
  evening.wait(330)
  const givers: number[] = []
  for (const [i, robot] of evening.robots.entries()) {
    const give = robot.client.give.bind(robot.client)
    robot.client.give = (frame, bytes) => {
      if (givers.push(i) === 1) bytes[500]! ^= 1
      give(frame, bytes)
    }
  }
  evening.reload(2)
  evening.wait(40)
  assert.deepEqual([givers.length, new Set(givers).size], [2, 2])
  assert.equal(evening.robots[2]!.took.length, 2)
  assert.ok(Math.max(...evening.frames()) - evening.frames()[2]! < 10)
  assert.ok(evening.isSame())
})

test('when whoever gives it is gone in the middle, another one gives it', () => {
  const evening = new Evening(3, { kind: { up: new Narrow(3) } })
  evening.wait(300)
  let giver = -1
  for (const [i, robot] of evening.robots.entries()) {
    const give = robot.client.give.bind(robot.client)
    robot.client.give = (frame, bytes) => {
      if (giver < 0) evening.world.at(evening.world.now + 300, () => evening.robots[giver = i]!.client.quit())
      give(frame, bytes)
    }
  }
  evening.reload(2)
  evening.wait(50)
  assert.ok(giver >= 0)
  assert.equal(evening.robots[2]!.took.length, 1)
  const [one, other] = [2, giver === 0 ? 1 : 0].map(who => evening.robots[who]!.states)
  assert.equal(one!.at(-20), other!.at(one!.length - other!.length - 20 || -20))
})

test('engines that cannot give their state play the whole game again, as ever', () => {
  const evening = new Evening(3, { size: 0 })
  evening.wait(200)
  evening.reload(1)
  evening.wait(60)
  assert.deepEqual(evening.robots.map(({ took }) => took.length), [0, 0, 0])
  assert.ok(evening.isSame())
})

test('where one of the players has an engine that cannot give its state the others play that one too, and nobody is asked', () => {
  const evening = new Evening(3, { size: 0, says: [true, true, false] })
  evening.wait(200)
  const { robots } = evening, before = robots.map(({ client }) => client.room!.values.get(STATES))
  evening.robots[0]!.client['line']?.close()
  evening.wait(40)
  assert.deepEqual(before, [undefined, undefined, undefined])
  assert.ok(evening.isSame())
  assert.ok(evening.robots.every(({ client }) => client.setup!.values.get(STATES) === undefined))
  assert.equal(new Evening(2).robots[0]!.client.setup!.values.get(STATES), '1')
})

test('beside a state orders come as quickly as ever, also over a line that it fills', () => {
  const home = new Narrow(5)
  const evening = new Evening(4, { size: 2 * MEGABYTE, kind: { up: new Narrow(2), down: home } })
  const delaysIn = (seconds: number): number => {
    for (const { delays } of evening.robots) delays.length = 0
    evening.wait(seconds)
    return evening.robots.slice(0, 3).flatMap(({ delays }) => delays).sort((a, b) => a - b).at(-4)!
  }
  evening.wait(300)
  const before = delaysIn(60)
  evening.robots[3]!.partsAt = evening.robots[3]!.states.length + 10
  evening.wait(3)
  const meanwhile = delaysIn(20)
  assert.equal(evening.robots[3]!.took.length, 1)
  assert.ok(meanwhile < before + 60, `${meanwhile} ms after ${before}`)
})

test('when a second one parts while the first one waits for the state both get back to the others', () => {
  const evening = new Evening(5)
  evening.robots[0]!.partsAt = 290
  evening.robots[1]!.partsAt = 303
  evening.wait(40)
  assert.deepEqual(evening.robots.map(({ took }) => took.length > 0), [true, true, false, false, false])
  assert.ok(evening.isSame())
})

test('packets that were sent before somebody took the state, and come behind that, say nothing of the frames that he has now', () => {
  const evening = new Evening(3, { kind: { jitter: 150 } })
  for (let i = 0; i < 6; ++i) {
    const robot = evening.robots[2]!
    robot.partsAt = robot.states.length + 40
    evening.wait(50)
    assert.ok(Math.max(...evening.frames()) - robot.states.length < 60, `${evening.frames()}`)
  }
  assert.ok(evening.isSame())
})

test('whoever takes a state that another one has found wrong meanwhile is not left behind', () => {
  const evening = new Evening(5)
  evening.wait(300)
  evening.reload(3)
  evening.reload(4, { roundTrip: 500 })
  const [quick, slow] = evening.robots.slice(3) as [Robot, Robot]
  const state = quick.client.state.bind(quick.client), took = quick.client.took.bind(quick.client)
  quick.client.state = () => slow.took.length > 0 ? state() : null
  quick.client.took = sum => {
    quick.client.took = took
    took(sum ^ 1)
  }
  evening.wait(60)
  assert.ok(slow.took.length > 0 && quick.took.length > 1)
  const frames = evening.frames()
  assert.ok(Math.max(...frames) - Math.min(...frames) < 40, `${frames}`)
  evening.wait(60)
  // The relay hears how far he is, and the clock runs.
  assert.ok(evening.frames().every((ran, i) => ran > frames[i]! + 1790), `${evening.frames()} after ${frames}`)
  assert.deepEqual(evening.robots[0]!.changes, [])
  assert.ok(evening.isSame())
})

test('whoever gives a state that nobody waits for any more stops giving it', () => {
  const evening = new Evening(3)
  evening.wait(330)
  let givers = 0
  for (const { client } of evening.robots) {
    const give = client.give.bind(client), { now } = evening.world
    client.give = (frame, bytes) => {
      if (++givers === 1) {
        client['options'].connect = line(evening.world, evening.service, { roundTrip: 60, loss: 0, sockets: 3, breaks: [[now, evening.world.now + 10_000]] })
        client['line']!.close()
        client['lost']()
      }
      give(frame, bytes)
    }
  }
  evening.reload(2)
  evening.wait(60)
  assert.equal(givers, 2)
  assert.ok(evening.robots.every(({ client }) => client['giving'] === null))
  assert.ok(evening.isSame())
})
