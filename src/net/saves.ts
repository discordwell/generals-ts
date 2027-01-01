// The last minutes of a game, so that it can go on from one of them when something has gone wrong with it: a fault that ends the engines of all at the same frame, or an evening on which the relay, the host's page and half of the others end at once.
// docs/multiplayer.md, "Going back", says how.

import { flag, joined, list, record, text, uint, upTo, type ValueOf, word } from './bytes.ts'
import { FRAMES_PER_SECOND, MOST, SLOTS } from './protocol.ts'
import type { Shelf } from './shelf.ts'

/** Frames from one to the next. */
export const EACH = 60 * FRAMES_PER_SECOND
/** So many are kept, beside the beginning. */
const MARKS = 10
/** So many states of engines, which are large. Who watches some minutes late needs one of then. */
const STATES = 5
/** The host goes back by so many frames at least: what stands on the screen of all now may be the fault already. */
const LEAST = 20 * FRAMES_PER_SECOND
/** And so much farther when a state is there and of the later moment none: it is lost when the relay or whoever gives it ends before all of it has come. Then everybody would work out anew what lies between, or all of the game. */
const FARTHER = EACH
/** So long after a full minute its state is there, or has been lost on its way and another one is asked for. */
const COMES = 10 * FRAMES_PER_SECOND

const slots = list(upTo(SLOTS - 1), SLOTS)
/** A moment of a game from which it can go on. */
export const mark = record({
  frame: uint,
  /** So long is the stream of the game behind this frame. */
  end: uint,
  /** Those who were out of the game for good, and those whom the others did not wait for. */
  isOut: slots, isLetGo: slots,
  /** The game had 30 steps a second then, and not 60. */
  isHalved: flag,
})
export type Mark = ValueOf<typeof mark>
/** What an engine has given, and what more than half of them have said to be right. */
export const savedState = record({
  frame: uint,
  /** From this place of the stream on the frames go on. */
  at: uint,
  sum: word, size: upTo(MOST.state),
  /** Where the shelf has it. */
  name: text(MOST.name),
})
export type SavedState = ValueOf<typeof savedState>

/** What a relay without a disk has, and what is gone with it. */
export class Memory implements Shelf {
  private readonly pieces = new Map<string, Uint8Array[]>()

  begin(name: string, bytes: Uint8Array): boolean {
    this.pieces.set(name, [bytes.slice()])
    return true
  }
  add(name: string, bytes: Uint8Array): boolean {
    this.pieces.get(name)?.push(bytes.slice())
    return true
  }
  read(name: string): Uint8Array | null {
    const pieces = this.pieces.get(name)
    return pieces ? joined(pieces) : null
  }
  remove(name: string): void {
    this.pieces.delete(name)
  }
  get size(): number {
    return [...this.pieces.values()].flat().reduce((sum, { length }) => sum + length, 0)
  }
}

/** Of a game that begins: so long is the first block of its stream, which is the room. */
export const beginning = (end: number): { marks: Mark[]; states: SavedState[] } => ({ marks: [{ frame: 0, end, isOut: [], isLetGo: [], isHalved: false }], states: [] })

export class Saves {
  readonly marks: Mark[]
  readonly states: SavedState[]
  private readonly shelf: Shelf
  /** Nobody else has names that begin so. */
  private readonly name: string
  /** The one that comes, as long as the shelf takes it. */
  private coming: string | null = null

  constructor(shelf: Shelf, name: string, { marks, states }: { marks: Mark[]; states: SavedState[] }) {
    this.shelf = shelf
    this.name = name
    this.marks = marks
    this.states = states
  }

  /** Bytes in memory. */
  get size(): number {
    return this.shelf instanceof Memory ? this.shelf.size : 0
  }

  /** Of a moment that is no full minute: whether it is kept when somebody gives his state of it. */
  wants(frame: number): boolean {
    return frame - (this.states.at(-1)?.frame ?? 0) >= EACH / 2
  }
  /** The state of the last minute has not come. `frame`: the game is there now. */
  lacks(frame: number): boolean {
    return frame - (this.states.at(-1)?.frame ?? 0) >= EACH + COMES
  }
  mark(mark: Mark): void {
    this.marks.push(mark)
    if (this.marks.length > MARKS + 1) this.marks.splice(1, 1)
  }
  /** Where the host's button leads to: a little back, and each time farther as long as the game has not come beyond the moment at which it went wrong. `from`: this game has gone on from there, and `reached` is how far the ones before it have come. */
  back(closed: number, from: number, reached: number): number {
    const last = this.marks.findLast(({ frame }) => (closed > reached + LEAST ? frame <= closed - LEAST : frame < from))?.frame ?? 0
    const withState = this.states.findLast(({ frame }) => frame <= last && this.marks.some(mark => mark.frame === frame))?.frame
    return withState !== undefined && last - withState <= FARTHER ? withState : last
  }

  // States of engines. They come in pieces, and go to the shelf as they come, so that a large one holds nobody up.

  private nameOf(frame: number): string {
    return `${this.name}-${frame}`
  }
  /** One at a time: of two the later one. */
  take(frame: number, bytes: Uint8Array, isFirst: boolean): void {
    const name = this.nameOf(frame)
    if (!isFirst && this.coming !== name) return
    if (this.coming !== null && this.coming !== name) this.shelf.remove(this.coming)
    this.coming = (isFirst ? this.shelf.begin(name, bytes) : this.shelf.add(name, bytes)) ? name : null
  }
  /** All of it has come, and it is right. Of those that came soon after another one that one is enough. */
  keep(state: Omit<SavedState, 'name'>): void {
    const name = this.nameOf(state.frame)
    if (this.coming !== name) return
    this.coming = null
    if (!this.wants(state.frame)) return this.shelf.remove(name)
    this.states.push({ ...state, name })
    if (this.states.length > STATES) this.shelf.remove(this.states.shift()!.name)
  }
  /** One of another day, which is whole and right. */
  bring(state: Omit<SavedState, 'name'>, bytes: Uint8Array): void {
    const name = this.nameOf(state.frame)
    if (this.shelf.begin(name, bytes)) this.states.push({ ...state, name })
  }
  read({ name, size }: SavedState): Uint8Array | null {
    const bytes = this.shelf.read(name)
    return bytes?.length === size ? bytes : null
  }
  /** It was not right, or is no longer there. */
  drop(frame: number): void {
    const at = this.states.findIndex(state => state.frame === frame), name = this.nameOf(frame)
    if (at >= 0) this.shelf.remove(this.states.splice(at, 1)[0]!.name)
    if (this.coming === name) {
      this.coming = null
      this.shelf.remove(name)
    }
  }
  /** What is left of it for a game that goes on from this moment, whose stream is longer by so much at its beginning. The rest is thrown away. */
  until(mark: Mark, name: string, shift: number): Saves {
    const isLeft = ({ frame }: { frame: number }): boolean => frame <= mark.frame
    for (const state of this.states) if (!isLeft(state)) this.shelf.remove(state.name)
    return new Saves(this.shelf, name, {
      marks: this.marks.filter(isLeft).map(mark => ({ ...mark, end: mark.end + shift })), states: this.states.filter(isLeft).map(state => ({ ...state, at: state.at + shift })),
    })
  }
  /** Nobody goes back to this game. */
  forget(): void {
    for (const { name } of this.states.splice(0)) this.shelf.remove(name)
    if (this.coming !== null) this.shelf.remove(this.coming)
    this.coming = null
  }
}
