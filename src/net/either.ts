// The ways to a room that two relays keep (tools/relay/twin.ts): the second one lets its people in when the first one is gone.

import type { Connect } from './client.ts'

/** Milliseconds without a word, after which somebody knocks at one after the other. A client whose line has broken off tries again after 200, 600, 1400 and 3000. */
const DEAD = 2800
/** Who is let in hears more than one packet of a connection. */
const LET_IN = 3

export class Ways {
  /** Over which of them something came last. */
  at = 0
  private tried = 0
  private heardAt: number
  private readonly ways: readonly Connect[]
  private readonly now: () => number

  constructor(ways: readonly Connect[], now = (): number => performance.now()) {
    this.ways = ways
    this.now = now
    this.heardAt = now()
  }
  readonly connect: Connect = ({ opened, packet, closed }) => {
    const which = this.tried = this.now() - this.heardAt > DEAD ? (this.tried + 1) % this.ways.length : this.at
    let count = 0
    return this.ways[which]!({
      opened, closed,
      packet: (bytes, cameAt) => {
        if (++count >= LET_IN) {
          this.at = which
          this.heardAt = this.now()
        }
        packet(bytes, cameAt)
      },
    })
  }
}
