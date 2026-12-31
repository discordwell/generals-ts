// How a checksum comes about: a byte behind each snapshot that goes into it. When two games part, the first byte that differs says by which object.

import { ExperienceTracker, G, type GameMessage, Object as GameObject, type Snapshot, Weapon, XferCRC } from '../../engine/all.ts'

/** GameState::loadGame clears the game before away first. What that has left of the random numbers is what the saved game begins with. */
export function behindReset(act: () => void): void {
  const engine = G.TheGameEngine!
  engine.reset = () => {
    delete (engine as { reset?: () => void }).reset
    engine.reset()
    act()
  }
}

/**
 * The first message that has come to the command list since the last round. While a script holds the time the messages of the rounds before are still there, and `kept` is the last of them,
 * unless a menu has cleared the game away, and the list with it.
 */
export const firstNew = (kept: GameMessage | null): GameMessage | null => (kept?.m_list ? kept.next() : G.TheCommandList!.getFirstMessage())

export class Trail {
  #bytes = new Uint8Array(4096)
  #length = 0
  /** Only where somebody wants to know them. */
  readonly #snapshots: Snapshot[] | null

  constructor(isNamed: boolean) {
    this.#snapshots = isNamed ? [] : null
    const { xferSnapshot } = XferCRC.prototype
    const note = this.#note.bind(this)
    XferCRC.prototype.xferSnapshot = function (snapshot) {
      xferSnapshot.call(this, snapshot)
      if (snapshot !== null) note(this.m_crc, snapshot)
    }
    this.end = () => void (XferCRC.prototype.xferSnapshot = xferSnapshot)
  }

  declare readonly end: () => void

  #note(crc: number, snapshot: Snapshot): void {
    if (this.#length === this.#bytes.length) {
      const more = new Uint8Array(this.#length * 2)
      more.set(this.#bytes)
      this.#bytes = more
    }
    this.#snapshots?.push(snapshot)
    this.#bytes[this.#length++] = crc ^ (crc >>> 8) ^ (crc >>> 16) ^ (crc >>> 24)
  }

  /** Before a checksum. */
  clear(): void {
    this.#length = 0
    if (this.#snapshots) this.#snapshots.length = 0
  }

  get bytes(): Uint8Array {
    return this.#bytes.subarray(0, this.#length)
  }

  /** What stands where the other trail is another one. */
  firstOther(theirs: Uint8Array): string {
    const ours = this.bytes
    const at = ours.findIndex((byte, i) => byte !== theirs[i])
    if (at < 0) return ours.length === theirs.length ? 'the last numbers' : 'more objects there'
    // What an object has of its own comes first and is noted with its experience, then come its weapons.
    const snapshots = this.#snapshots!
    const owner = snapshots.slice(at).find(snapshot => snapshot instanceof GameObject)
    const what = snapshots[at]!
    if (!(owner instanceof GameObject)) return what.constructor.name
    const part = what instanceof ExperienceTracker ? 'place, state, upgrades or experience' : what instanceof Weapon ? `health, bonus or ${what.getName()}` : 'health or bonus'
    return `${part} of ${owner.getTemplate()!.getName()} ${owner.getID()} at ${owner.getPosition()!.x.toFixed(1)}, ${owner.getPosition()!.y.toFixed(1)}`
  }
}
