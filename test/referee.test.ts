// A game with a referee (src/net/referee.ts): who is right when two differ, and whose state goes to whoever needs one.
import assert from 'node:assert/strict'
import { type AddressInfo, createServer, type Socket } from 'node:net'
import { test } from 'node:test'
import { setTimeout as pause } from 'node:timers/promises'
import { line, Robot, Seeing, Service, World } from '../judge/lines.ts'
import { Client } from '../src/net/client.ts'
import { NativeReferees } from '../tools/relay/referee.ts'

class Evening {
  readonly world: World
  readonly service: Service
  readonly robots: Robot[] = []
  referee: Seeing | null = null
  private readonly tokens: Uint8Array[] = []
  private code = ''

  constructor(players: number) {
    this.world = new World(players)
    this.service = new Service(this.world)
    this.service.relay!.referees = { attend: (_name, settings, slots) => {
      assert.match(settings, /;S=HP1,/)
      return this.referee = new Seeing(slots)
    } }
    for (let i = 0; i < players; ++i) {
      this.tokens.push(this.world.bytes(16))
      const robot = new Robot(this.world, this.page(i))
      robot.stateSize = 1 << 20
      this.robots.push(robot)
      this.wait(2)
    }
    for (const { client } of this.robots) client.ready()
    this.wait(1)
    this.robots[0]!.client.tell({ kind: 'start', isWithout: false })
    this.wait(5)
  }
  page(who: number): Client {
    this.code ||= this.robots[0]?.client.room?.code ?? ''
    const { world, service } = this
    return new Client({ connect: line(world, service, { roundTrip: 60, loss: 0, sockets: 3 }), code: this.code, token: this.tokens[who]!, name: `P${who}`, now: () => world.now, life: Math.floor(world.random() * 1e9), hasStates: true })
  }
  reload(who: number): void {
    this.robots[who]!.client['line']?.close()
    this.robots[who]!.reload(this.page(who))
  }
  wait(seconds: number): void { this.world.runTo(this.world.now + seconds * 1000) }
  /** Whether all have the same in the last frame that all have. */
  isSame(): boolean {
    const frame = Math.min(...this.robots.map(({ client }) => client.progress.ran))
    return new Set(this.robots.map(({ states }) => states[frame])).size === 1
  }
  get told(): number[] { return this.robots.map(({ events }) => events.filter(event => event.includes('differs')).length) }
  get took(): number[] { return this.robots.map(({ took }) => took.length) }
}

test('of two alone the referee says who is right, and only the other one hears of it and gets his state', () => {
  const evening = new Evening(2)
  for (const who of [1, 0]) {
    evening.robots[who]!.partsAt = evening.robots[who]!.states.length + 70
    evening.wait(15)
    assert.ok(evening.isSame())
  }
  assert.deepEqual(evening.told, [1, 1])
  assert.deepEqual(evening.took, [1, 1])
  assert.equal(evening.referee!.ended, null)
})

test('somebody who plays alone against computers is put right too', () => {
  const evening = new Evening(1)
  evening.robots[0]!.partsAt = 400
  evening.wait(25)
  assert.deepEqual([evening.told, evening.took], [[1], [1]])
  const { states } = evening.robots[0]!
  assert.equal(states.at(-1), evening.referee!.states[states.length - 1])
})

test('whoever comes back late gets the state of the referee, and no player has to give his', () => {
  const evening = new Evening(2)
  evening.wait(200)
  let given = 0
  for (const { client } of evening.robots) {
    const give = client.give.bind(client)
    client.give = (...state) => {
      given++
      give(...state)
    }
  }
  evening.reload(1)
  evening.wait(15)
  assert.deepEqual([evening.took, given], [[0, 1], 0])
  assert.ok(evening.isSame())
})

test('a referee who has come to something else than all the players goes, and the game goes on without him', () => {
  const evening = new Evening(2)
  evening.referee!.partsAt = 400
  evening.wait(20)
  assert.equal(evening.referee!.ended, 'wrong')
  assert.deepEqual([evening.told, evening.took], [[0, 0], [0, 0]])
  evening.wait(20)
  assert.ok(evening.isSame())
})

test('a relay has no more referees at once than it may, and its log names no room', async context => {
  const lines: Socket[] = [], program = createServer(line => void lines.push(line.on('error', () => {}))), said: string[] = []
  await new Promise<void>(resolve => program.listen(0, '127.0.0.1', resolve))
  context.after(() => program.close())
  const referees = new NativeReferees((program.address() as AddressInfo).port, null, line => void said.push(line), 2)
  const attend = (code: string): boolean => referees.attend(`${code}-1`, 'S=HP1', 2) !== null
  assert.deepEqual(['aaaa', 'bbbb', 'cccc'].map(attend), [true, true, false])
  while (lines.length < 2) await pause(5)
  lines[0]!.destroy()
  while (said.length === 0) await pause(5)
  assert.deepEqual(['dddd', 'eeee'].map(attend), [true, false])
  while (lines.length < 3) await pause(5)
  for (const line of lines) line.destroy()
  while (said.length < 3) await pause(5)
  assert.doesNotMatch(said.join(), /aaaa|bbbb|dddd/)
})
