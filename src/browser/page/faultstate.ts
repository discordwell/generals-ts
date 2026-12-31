// The whole state of the simulation in some rounds, as saving writes it, so that two games that part can be laid beside each other: tools/fault.ts asks for it in the page and without a screen.

import { ActiveBody, G, Object as GameObject, PhysicsBehavior, Player, ProductionUpdate, type Ref, type Snapshot, StealthUpdate, Xfer, XferMode } from '../../engine/all.ts'

/** An object or another part of the state: where its bytes lie. */
interface Part {
  name: string
  start: number
  end: number
}

/** Where the bytes of a write begin, and which functions handed them over. */
interface Write {
  at: number
  by: string
}

/** They are others in two games that are the same: a phase for the picture, what is worked out or begun when somebody asks for it, a number that the control bar counts, smoke. Behind each what is noted instead. */
const Unlike = [
  [StealthUpdate, 'm_pulsePhase', 0], [PhysicsBehavior, 'm_velMag', 0], [ProductionUpdate, 'm_uniqueID', 0], [Player, 'm_specialPowerReadyTimerList', []],
  [ActiveBody, 'm_particleSystems', null],
] as const

class StateNote extends Xfer {
  bytes = new Uint8Array(1 << 18)
  length = 0
  readonly parts: Part[] = []
  writes: Write[] | null = null

  constructor() {
    super()
    this.m_xferMode = XferMode.XFER_SAVE
  }
  override close(): void {}
  override beginBlock(): number { return 0 }
  override endBlock(): void {}
  override skip(_dataSize: number): void {}
  /** They count for the client. */
  override xferDrawableID(_id: Ref<number>): void {}

  protected override xferImplementation(data: Uint8Array, dataSize: number): void {
    while (this.length + dataSize > this.bytes.length) {
      const more = new Uint8Array(this.bytes.length * 2)
      more.set(this.bytes)
      this.bytes = more
    }
    this.writes?.push({ at: this.length, by: (new Error().stack ?? '').split('\n').slice(2, 7).map(line => /^ *at (\S+)/.exec(line)?.[1] ?? '').filter(name => !/xferImplementation|\.xfer(Int|Real|Bool|Unsigned|User|Ascii|Unicode|Coord|Object|Version|Short|Byte|Value)/.test(name)).join(' < ') })
    this.bytes.set(data.subarray(0, dataSize), this.length)
    this.length += dataSize
  }

  override xferSnapshot(snapshot: Snapshot | null): void {
    if (snapshot === null) return
    const start = this.length
    const unlike = Unlike.find(([kind]) => snapshot instanceof kind)
    if (unlike === undefined) snapshot.xfer(this)
    else {
      const [, name, instead] = unlike
      const fields = snapshot as unknown as Record<string, unknown>
      const value = fields[name]
      fields[name] = instead
      snapshot.xfer(this)
      fields[name] = value
    }
    if (snapshot instanceof GameObject) this.parts.push({ name: nameOf(snapshot), start, end: this.length })
  }

  part(name: string, snapshot: Snapshot | null): void {
    const start = this.length
    this.xferSnapshot(snapshot)
    this.parts.push({ name, start, end: this.length })
  }
}

const nameOf = (object: GameObject): string => `${object.getTemplate()!.getName()} ${object.getID()}`

const Blocks = {
  teams: () => G.TheTeamFactory, players: () => G.ThePlayerList, scripts: () => G.TheScriptEngine, sides: () => G.TheSidesList, partition: () => G.ThePartitionManager,
} as const

/** Runs behind each round. */
export class States {
  readonly #rounds = new Map<number, { bytes: Uint8Array; parts: Part[]; writes: Write[] | null }>()

  /** With `isNamed` also who wrote each byte, which takes a hundred times as long. */
  take(round: number, isNamed: boolean): void {
    const note = new StateNote()
    if (isNamed) note.writes = []
    // Object::xfer sets the place of the object also when it writes, and the game that is looked at would go on otherwise.
    GameObject.prototype.setTransformMatrix = () => {}
    for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) note.xferSnapshot(object)
    delete (GameObject.prototype as { setTransformMatrix?: unknown }).setTransformMatrix
    for (const [name, block] of Object.entries(Blocks)) note.part(name, block() as Snapshot | null)
    this.#rounds.set(round, { bytes: note.bytes.slice(0, note.length), parts: note.parts, writes: note.writes })
  }

  /** For each round the parts with a sum over the bytes of each. */
  sums(): [round: number, parts: [name: string, sum: number][]][] {
    return [...this.#rounds].map(([round, { bytes, parts }]) => [round, parts.map(({ name, start, end }) => {
      let sum = 2166136261 | 0
      for (let i = start; i < end; i++) sum = Math.imul(sum ^ bytes[i]!, 16777619)
      return [name, sum]
    })])
  }

  bytesOf(round: number, name: string): number[] {
    const kept = this.#rounds.get(round)
    const part = kept?.parts.find(part => part.name === name)
    return kept && part ? [...kept.bytes.subarray(part.start, part.end)] : []
  }

  /** Who wrote the bytes of a part, and where each began. */
  writesOf(round: number, name: string): Write[] | null {
    const kept = this.#rounds.get(round)
    const part = kept?.parts.find(part => part.name === name)
    return kept?.writes && part ? kept.writes.filter(({ at }) => at >= part.start && at < part.end).map(({ at, by }) => ({ at: at - part.start, by })) : null
  }
}
