// The other end: what a player's machine makes of the letters. It has nothing else of the game.

import { freshGuesses, Reader } from './bits.ts'
import { GONE, GUESSES, type Heard, keyOf, LATEST_BY, type Letter, Memory, Parted, sayLetter, WINDOW } from './letter.ts'
import { NOTE, textOf } from './kinds.ts'
import { PLACE } from './row.ts'

export interface Shown {
  name: number
  /** As it was told last, and in which frame of the host. */
  row: Int32Array
  frame: number
  letter: number
}

export class Guest {
  readonly shown = new Map<number, Shown>()
  readonly cells: Uint8Array
  facts: Int32Array = new Int32Array(0)
  frame = 0
  newest = -1
  /** The notes as they are now, by `keyOf`. */
  readonly notes = new Map<number, { words: Int32Array | null; letter: number }>()
  private readonly serials = new Set<number>()
  private readonly memory = new Memory()
  private readonly player: number
  private readonly bits: number
  private readonly got = new Set<number>()
  private readonly cellLetters: Int32Array
  private readonly ends = new Map<number, number>()

  /** What he knows of the map before the first letter. */
  constructor(across: number, cells: number, player: number) {
    this.bits = 32 - Math.clz32(Math.max(across, 1) * PLACE)
    this.cells = new Uint8Array(cells)
    this.cellLetters = new Int32Array(cells).fill(-1)
    this.player = player
  }

  /** null: it comes too late. When it throws Parted this guest is of no use any more: a new one, and Viewer.again(). */
  read(bytes: Uint8Array): Letter | null {
    const low = bytes[0]! | bytes[1]! << 8, back = bytes[2]!
    // The number goes on beyond two bytes.
    const number = low + 65536 * Math.round((Math.max(0, this.newest) - low) / 65536)
    if (number <= this.newest - LATEST_BY) return null
    const base = back === 0 ? -1 : number - back
    const guesses = base < 0 ? freshGuesses(GUESSES) : this.memory.guesses.get(base)?.slice()
    if (!guesses) throw new Parted(`letter ${number} goes on from ${base}, which is not here`)
    const letter: Letter = { number, frame: 0, base, confirmed: new Array<boolean>(WINDOW).fill(false), names: 0, listed: [], cells: new Int32Array(0), facts: new Int32Array(0), events: [], notes: [], took: [0, 0, 0, 0, 0] }
    const reader = new Reader(guesses, bytes.subarray(3))
    sayLetter(reader, letter, this.memory, this.player, this.bits, this.cells.length)
    this.memory.keep(letter, reader.guesses)
    this.memory.guesses.delete(base - WINDOW)
    this.got.add(number)
    for (const old of this.got) if (old <= number - 2 * WINDOW) this.got.delete(old)

    for (const { name, kind, row } of letter.listed) {
      if ((this.shown.get(name)?.letter ?? -1) > number || (this.ends.get(name) ?? -1) > number) continue // A letter that was overtaken
      if (kind === GONE) {
        this.shown.delete(name)
        this.ends.set(name, number)
        for (let kind = 0; kind < 16; kind++) this.notes.delete(keyOf({ kind, about: name, isOfThing: true }))
      } else this.shown.set(name, { name, row: row!, frame: letter.frame, letter: number })
    }
    for (let i = 0; i < letter.cells.length; i += 2) {
      const cell = letter.cells[i]!
      if (this.cellLetters[cell]! > number) continue
      this.cellLetters[cell] = number
      this.cells[cell] = letter.cells[i + 1]!
    }
    for (const note of letter.notes) {
      const key = keyOf(note)
      if ((this.notes.get(key)?.letter ?? -1) <= number && !(note.isOfThing && (this.ends.get(note.about) ?? -1) > number)) this.notes.set(key, { words: note.words, letter: number })
    }
    letter.events = letter.events.filter(({ serial }) => this.isNew(serial))
    if (number > this.newest) {
      this.newest = number
      this.frame = letter.frame
      this.facts = letter.facts
    }
    return letter
  }

  /** The text of a number in an event or a note */
  text(number: number): string {
    const words = this.notes.get(keyOf({ kind: NOTE.NAME, about: number, isOfThing: false }))?.words
    return words ? textOf(words) : ''
  }

  /** What must not get lost may come twice. */
  private isNew(serial: Heard['serial']): boolean {
    if (serial < 0) return true
    if (this.serials.has(serial)) return false
    this.serials.add(serial)
    this.serials.delete(serial + 0x8000 & 0xffff)
    return true
  }

  /** What he tells the host he has. */
  confirmation(): [newest: number, before: boolean[]] {
    return [this.newest, Array.from({ length: WINDOW }, (_, i) => this.got.has(this.newest - 1 - i))]
  }
}
