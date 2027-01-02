// So many players in a room at a relay that can end, in invented time: for tests of what a room does before, in and after a game.

import { Client } from '../src/net/client.ts'
import { type Room, type UpLetter, USUAL_SLOTS, type Waiting } from '../src/net/protocol.ts'
import { line, type LineKind, type Machine, Robot, Service, World } from './lines.ts'

export interface CompanyOptions {
  /** Whether one machine plays for more than eight (src/net/runs.ts). Without it as the relay has it. */
  oneRuns?: boolean
  /** Bytes of the state that each engine can give. 0: none can. */
  size?: number
  watch?: number | null
  wait?: Waiting
  kind?: Partial<LineKind>
  machine?: Partial<Machine>
}

export class Company {
  readonly world: World
  readonly service: Service
  readonly robots: Robot[] = []
  readonly tokens: Uint8Array[] = []
  private readonly options: CompanyOptions

  /** All sit down, and nobody has begun yet. */
  constructor(players: number, options: CompanyOptions = {}, seed = players) {
    this.options = options
    this.world = new World(seed)
    this.service = new Service(this.world)
    if (options.oneRuns !== undefined) this.service.relay!.oneRuns = options.oneRuns
    for (let i = 0; i < players; ++i) {
      this.come()
      // Over a bad line the first one may not have heard yet which room he has made, and the next one would make his own.
      for (let times = 0; times < 20 && !this.host.room; ++times) this.wait(1)
      if (i === 0 && players > USUAL_SLOTS) this.tell({ kind: 'slots', count: players })
    }
    const { watch, wait } = options
    if (watch !== undefined) this.tell({ kind: 'watch', seconds: watch })
    if (wait) this.tell({ kind: 'wait', wait })
    this.wait(1)
  }
  get host(): Client {
    return this.robots[0]!.client
  }
  get room(): Room {
    return this.host.room!
  }
  /** By the host, or by somebody else. */
  tell(letter: UpLetter, who = 0): void {
    this.robots[who]!.client.tell(letter)
  }
  page(token: Uint8Array, { code = this.robots[0]?.client.room?.code ?? '', name = `P${this.robots.length}`, kind = {}, address = `address ${this.tokens.indexOf(token)}`, fell }: { code?: string; name?: string; kind?: Partial<LineKind>; address?: string; fell?: { game: number; frame: number } } = {}): Client {
    const { world, service, options } = this
    return new Client({
      connect: line(world, service, { roundTrip: 60, loss: 0, sockets: 3, ...options.kind, ...kind }, address), code, token, name, now: () => world.now, life: Math.floor(world.random() * 1e9), hasStates: (options.size ?? 0) > 0, ...(fell && { fell }),
    })
  }
  come(more: { code?: string; name?: string; kind?: Partial<LineKind>; address?: string } = {}, token = this.world.bytes(16)): Robot {
    this.tokens.push(token)
    const robot = new Robot(this.world, this.page(token, more), this.options.machine)
    robot.stateSize = this.options.size ?? 0
    this.robots.push(robot)
    this.wait(1)
    return robot
  }
  /** His page is gone, without a word. */
  kill(who: number): void {
    const { world } = this, robot = this.robots[who]!
    robot.client['line']?.close()
    robot.reload(new Client({ connect: () => ({ most: 0, repeats: 0, send() {}, close() {} }), code: '', token: this.tokens[who]!, name: '', now: () => world.now, life: 0 }))
  }
  /** His page is opened, again or for the first time since it was gone. */
  reload(who: number, more: { code?: string; address?: string; fell?: { game: number; frame: number } } = {}): void {
    const robot = this.robots[who]!
    robot.client['line']?.close()
    robot.reload(this.page(this.tokens[who]!, { name: `P${who}`, ...more }))
  }
  begin(seconds = 5): void {
    for (const { client } of this.robots) client.ready()
    this.wait(1)
    this.tell({ kind: 'start', isWithout: false })
    this.wait(seconds)
  }
  wait(seconds: number): void {
    this.world.runTo(this.world.now + seconds * 1000)
  }
  /** Each time one frame of the game has the same number for all who have it. */
  isSame(): boolean {
    const known: number[] = []
    return this.robots.every(({ states }) => states.every((state, frame) => state === (known[frame] ??= state)))
  }
  frames(): number[] {
    return this.robots.map(({ client }) => client.progress.ran)
  }
}
