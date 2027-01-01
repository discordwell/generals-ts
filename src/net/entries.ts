// The frames of a game as a program reads them that plays it along without a page: a referee (referee.ts), or a machine to which the match goes over (goesover.ts). rust/line/src/along.rs is the other end.

import { joined } from './bytes.ts'
import { blocksOf } from './game.ts'
import { CHANGES, type FrameEntry } from './line.ts'
import { giverIn, isAnew, Pack } from './pack.ts'
import type { Store } from './streams.ts'

export const fourBytes = (number: number): Uint8Array => new Uint8Array(new Uint32Array([number]).buffer)
/** The slot, then 0 and an order with its length, or what the relay has written there. */
const bytesOf = (entry: FrameEntry): Uint8Array => ('change' in entry ? Uint8Array.of(entry.slot, CHANGES.indexOf(entry.change) + 1) : joined([Uint8Array.of(entry.slot, 0), fourBytes(entry.bytes.length), entry.bytes]))

export interface FrameRead {
  /** All of them, one behind the other */
  entries: Uint8Array
  /** Behind this frame everybody says the sum of all of his state in the place of a word, and who sits here gives the state itself. */
  giver: number | null
}
export class Reader {
  private readonly slots: number
  private pack: Pack
  /** So much of the stream it has. */
  private at: number
  private giver: number | null = null

  /** From the beginning of a stream, or from a place where it is packed anew. */
  constructor(slots: number, at = 0) {
    this.slots = slots
    this.at = at
    this.pack = new Pack(slots)
  }
  /** What has come since the last call. */
  read(stream: Store): FrameRead[] {
    const from = this.at, frames: FrameRead[] = []
    if (from === stream.length) return frames
    this.at = stream.length
    for (const { at, block } of blocksOf(stream.read(from, stream.length))) {
      if (from === 0 && at === 0) continue // The room
      if (isAnew(block)) {
        this.pack = new Pack(this.slots)
        this.giver = giverIn(block)
        continue
      }
      frames.push({ entries: joined(this.pack.read(block).map(bytesOf)), giver: this.giver })
      this.giver = null
    }
    return frames
  }
}
