// A letter from the host to one player, written down once for both sides. It says what has changed since what this player is known to have, so a letter that is lost harms nobody and is never sent again.
//
// Both sides keep of each name the rows that were sent, with the numbers of their letters. The head of a letter says which letters have been confirmed, and the newest row out of one of these is what a change is said from.

import { type Coder, NUMBER, oneOf, signed, WIDE, whole, wide } from './bits.ts'
import { F, FIELDS, KIND, LISTED, REST, sayRow } from './row.ts'

/** So many letters back a confirmation counts. Two seconds: whoever hears nothing for longer begins anew. */
export const WINDOW = 64
/** A letter that comes so many letters later than a newer one is not read. */
export const LATEST_BY = 32
/** How a name is listed. */
export const CHANGED = 0, NEW = 1, GONE = 2

export interface Version {
  letter: number
  frame: number
  /** null: gone */
  row: Int32Array | null
  /** The letter from which on a newer one was confirmed. */
  until?: number
}
export interface Listed {
  name: number
  kind: number
  row: Int32Array | null
}
export interface Heard {
  kind: number
  number: number
  /** Names, or -1. When the first one has a name, the place is his and is not said. */
  things: number[]
  x: number
  y: number
  high: number
  end: [x: number, y: number, high: number] | null
  more: number[]
  /** Of what must not get lost: the same number is the same event, told again. -1 for all others */
  serial: number
}
export interface Told {
  kind: number
  /** A name of a thing, or the number of a player */
  about: number
  isOfThing: boolean
  /** null: it is no longer there */
  words: Int32Array | null
}
export interface Letter {
  number: number
  frame: number
  /** The newest letter that is confirmed, and of the WINDOW before it which ones. -1 when there is none */
  base: number
  confirmed: boolean[]
  /** Names go up to here. */
  names: number
  listed: Listed[]
  /** Pairs of a cell and what it is now: 0 never seen, 1 seen once, 2 in sight. By cell. */
  cells: Int32Array
  facts: Int32Array
  events: Heard[]
  /** By `keyOf` */
  notes: Told[]
  /** Of a writer: bytes that those who are gone, have changed and are new have taken (`tookBy`), the notes and the events. */
  took: [gone: number, changed: number, isNew: number, notes: number, events: number]
}
/** The place of a row of this kind in `Letter.took`, and those of notes and events */
export const tookBy = (kind: number): 0 | 1 | 2 => (kind === GONE ? 0 : kind === CHANGED ? 1 : 2)
export const NOTE_KIND = 3, EVENT_KIND = 4
export const keyOf = ({ kind, about, isOfThing }: { kind: number; about: number; isOfThing: boolean }): number => kind * 0x20000 + (isOfThing ? 0x10000 : 0) + about

const KINDS = 6, NUMBERS = 15, NOTES = 4, LATEST = 31
/** Marks of an event: it comes from a thing that has a name, is not on the ground, goes somewhere, has more things, more words, must not get lost */
const MARKS = 6
const at = (() => {
  let next = REST
  return (count: number): number => (next += count) - count
})()
const G = {
  CONFIRMED: at(2), FRAME: at(NUMBER), NAMES: at(NUMBER), FACTS: at(NUMBER), FACT: at(NUMBER), CELLS: at(NUMBER), CELL: at(NUMBER), STATE: at(4),
  EVENTS: at(NUMBER), EVENT: at(1 << 5), MARK: at(MARKS << KINDS), HIGH: at(NUMBER), THINGS: at(NUMBER), HAS_THING: at(1), WORDS: at(NUMBER), WORD: at(4 * WIDE),
  NOTES: at(NUMBER), NOTE: at(1 << NOTES + 1), ABOUT: at(2 * NUMBER), IS_GONE: at(1), IS_AS_LONG: at(1 << NOTES), LONG: at(NUMBER), HAS_TURNED: at(16 << NOTES), TO: at(WIDE << NOTES),
  /** No guesses, but the 31 kinds of events that came last */
  LATEST: at(LATEST),
}
export const GUESSES = at(0)

/** What one side has kept of the letters. */
export class Memory {
  /** Of each name */
  readonly versions: (Version[] | undefined)[] = []
  readonly facts: Version[] = []
  /** By `keyOf` */
  readonly notes = new Map<number, Version[]>()
  readonly guesses = new Map<number, Uint32Array>()
  readonly frames = new Map<number, number>()
  /** Of each name 1 + what `stateOf` says, when that stays so until another row is sent: the only one that he has is older than the window. Or 0 */
  private quiet = new Uint8Array(0)
  /** Of each letter what it has said, and whether it has been confirmed by now. */
  private readonly written = new Map<number, { names: number[]; notes: number[]; isSettled: boolean }>()

  /** The newest that both sides have when this letter is made. What lies before it is forgotten when no letter can come any more that goes on from there. */
  static confirmed(versions: Version[] | undefined, letter: number, isConfirmed: (letter: number) => boolean): Version | null {
    if (!versions) return null
    for (let i = versions.length - 1; i >= 0; i--) if (isConfirmed(versions[i]!.letter)) {
      const found = versions[i]!
      for (let n = i - 1; n >= 0; n--) if (letter > (versions[n]!.until ??= letter) + LATEST_BY) versions.splice(n, 1)
      return found
    }
    return null
  }
  /** What he has of this name: 0 nothing, 1 somebody who stands, 2 somebody who moves. Every letter asks for all names. */
  stateOf(name: number, letter: Letter, isConfirmed: (letter: number) => boolean): number {
    const quiet = this.quiet[name]!
    if (quiet > 0 && letter.base >= 0) return quiet - 1
    const versions = this.versions[name], last = Memory.confirmed(versions, letter.number, isConfirmed)
    if (!last) return 0
    const state = last.row === null ? 0 : last.row[F.SPEED] === 0 ? 1 : 2
    if (versions!.length === 1 && letter.base - last.letter > WINDOW) this.quiet[name] = 1 + state
    return state
  }
  /** So many names are asked for. */
  holds(names: number): void {
    if (this.quiet.length >= names) return
    const { quiet } = this
    this.quiet = new Uint8Array(2 * names)
    this.quiet.set(quiet)
  }
  /** Who reads and who writes may hold different letters for lost. So what a letter has said that was not confirmed while this could still be said goes on both sides, and what is older than the window was confirmed. */
  settle({ base, confirmed }: Letter): void {
    if (base < 0) return
    for (const [number, written] of this.written) {
      const back = base - number
      if (back === 0 || (back > 0 && back <= WINDOW && confirmed[back - 1])) written.isSettled = true
      if (back <= WINDOW) continue
      this.written.delete(number)
      if (written.isSettled) continue
      const others = (versions: Version[] | undefined): Version[] => versions?.filter(({ letter }) => letter !== number) ?? []
      for (const name of written.names) this.versions[name] = others(this.versions[name])
      for (const key of written.notes) this.notes.set(key, others(this.notes.get(key)))
    }
  }
  keep(letter: Letter, guesses: Uint32Array): void {
    const { number, frame } = letter
    for (const { name, row } of letter.listed) {
      if (name < this.quiet.length) this.quiet[name] = 0
      put(this.versions[name] ??= [], { letter: number, frame, row })
    }
    put(this.facts, { letter: number, frame, row: letter.facts })
    for (const note of letter.notes) {
      const key = keyOf(note), versions = this.notes.get(key)
      if (versions) put(versions, { letter: number, frame, row: note.words })
      else this.notes.set(key, [{ letter: number, frame, row: note.words }])
    }
    this.written.set(number, { names: letter.listed.map(({ name }) => name), notes: letter.notes.map(keyOf), isSettled: false })
    this.guesses.set(number, guesses)
    this.frames.set(number, frame)
    // All of them: of those that are lost none would ever come and take its own away.
    for (const all of [this.guesses, this.frames]) for (const old of all.keys()) if (old <= number - 2 * WINDOW) all.delete(old)
  }
}

/** By their letters: one may have overtaken another. */
function put(versions: Version[], version: Version): void {
  let at = versions.length
  while (at > 0 && versions[at - 1]!.letter > version.letter) at--
  versions.splice(at, 0, version)
}

/** Which letters count as confirmed when this one is made. What is still kept of older ones than the window was confirmed: `settle`. */
export function confirmedBy(letter: Letter): (number: number) => boolean {
  const { base, confirmed } = letter
  return number => base >= 0 && number <= base && (number === base || number < base - WINDOW || confirmed[base - number - 1]!)
}

/** The two sides no longer have the same: whoever reads has to ask for everything anew. */
export class Parted extends Error {}

/** More than a letter can have is spoilt, and would keep its reader busy for long. */
const MOST = { names: 65535, facts: 64, cells: 1 << 22, events: 4096, things: 256, more: 64, notes: 65535, words: 4096 }
function upTo(c: Coder, at: number, value: number, most: number): number {
  const number = whole(c, at, value)
  if (number > most) throw new Parted(`${number} of at most ${most}`)
  return number
}

/** All that stands in a letter behind its head of three bytes. `player` is the one to whom it goes. `across`: so many bits has a place on this map. `most`: so many cells of the fog it has. */
export function sayLetter(c: Coder, letter: Letter, memory: Memory, player: number, across: number, most = MOST.cells): void {
  const { base } = letter
  if (base >= 0) for (let i = 0; i < WINDOW; i++) letter.confirmed[i] = c.bit(G.CONFIRMED, letter.confirmed[i] ? 1 : 0) === 1
  memory.settle(letter)
  const isConfirmed = confirmedBy(letter), baseFrame = base >= 0 ? memory.frames.get(base)! : 0
  letter.frame = baseFrame + whole(c, G.FRAME, letter.frame - baseFrame)
  letter.names = upTo(c, G.NAMES, letter.names, MOST.names)

  memory.holds(letter.names)
  let next = 0
  for (let name = 0; name < letter.names; name++) {
    const state = memory.stateOf(name, letter, isConfirmed), isListed = letter.listed[next]?.name === name
    if (!c.bit(LISTED + state, isListed ? 1 : 0)) continue
    const last = Memory.confirmed(memory.versions[name], letter.number, isConfirmed), was = last?.row ?? null
    const listed = isListed ? letter.listed[next]! : letter.listed[next] = { name, kind: 0, row: new Int32Array(FIELDS) }
    const from = c.size
    next++
    const isGone = c.bit(KIND + state, listed.kind === GONE ? 1 : 0)
    listed.kind = isGone ? GONE : was === null || c.bit(KIND + 4, listed.kind === NEW ? 1 : 0) ? NEW : CHANGED
    if (isGone) listed.row = null
    else sayRow(c, listed.row!, listed.kind === NEW ? null : was, listed.kind === NEW ? 0 : letter.frame - last!.frame, player, across)
    letter.took[tookBy(listed.kind)] += c.size - from
  }

  const facts = Memory.confirmed(memory.facts, letter.number, isConfirmed)?.row
  const count = upTo(c, G.FACTS, letter.facts.length, MOST.facts)
  if (letter.facts.length !== count) letter.facts = new Int32Array(count)
  for (let i = 0; i < count; i++) letter.facts[i] = (facts?.[i] ?? 0) + signed(c, G.FACT, letter.facts[i]! - (facts?.[i] ?? 0))

  const cells = upTo(c, G.CELLS, letter.cells.length / 2, most)
  if (letter.cells.length !== 2 * cells) letter.cells = new Int32Array(2 * cells)
  for (let i = 0, last = -1, before = 0; i < cells; i++) {
    last += 1 + upTo(c, G.CELL, letter.cells[2 * i]! - last - 1, most - last - 2)
    letter.cells[2 * i] = last
    before = letter.cells[2 * i + 1] = c.bit(G.STATE + before, letter.cells[2 * i + 1] === 2 ? 1 : 0) ? 2 : c.bit(G.STATE + 3, letter.cells[2 * i + 1] === 0 ? 1 : 0) ? 0 : 1
  }
  const begun = c.size
  sayEvents(c, letter, across)
  const from = c.size
  letter.took[EVENT_KIND] = from - begun
  sayNotes(c, letter, memory, isConfirmed)
  letter.took[NOTE_KIND] = c.size - from

  let sum = letter.listed.length
  for (const { name, row } of letter.listed) for (let i = 0; i < FIELDS; i++) sum = Math.imul(sum ^ (row?.[i] ?? name), 0x01000193)
  for (const value of letter.facts) sum = Math.imul(sum ^ value, 0x01000193)
  for (const { words } of letter.notes) for (const value of words ?? []) sum = Math.imul(sum ^ value, 0x01000193)
  sum = (sum ^ sum >>> 16) & 0xff
  if (c.plain(8, sum) !== sum) throw new Parted(`letter ${letter.number}`)
}

function sayEvents(c: Coder & { readonly guesses?: Uint32Array }, letter: Letter, across: number): void {
  const latest = c.guesses!.subarray(G.LATEST, G.LATEST + LATEST), names = 32 - Math.clz32(letter.names), most = (1 << across - 1) - 1
  const count = upTo(c, G.EVENTS, letter.events.length, MOST.events)
  for (let i = 0; i < count; i++) {
    const event = letter.events[i] ??= { kind: 0, number: 0, things: [], x: 0, y: 0, high: 0, end: null, more: [], serial: -1 }
    let what = event.kind << NUMBERS | event.number
    let place = latest.indexOf(what)
    place = oneOf(c, G.EVENT, 5, place < 0 ? LATEST : place)
    what = place === LATEST ? c.plain(KINDS + NUMBERS, what) : latest[place]!
    latest.copyWithin(1, 0, Math.min(place, LATEST - 1))
    latest[0] = what
    event.kind = what >> NUMBERS
    event.number = what & ((1 << NUMBERS) - 1)
    const { things, more } = event, mark = (n: number, is: boolean): boolean => c.bit(G.MARK + event.kind * MARKS + n, is ? 1 : 0) === 1
    const placeOn = (value: number): number => c.plain(across - 1, Math.max(0, Math.min(most, value)))
    const hasName = mark(0, (things[0] ?? -1) >= 0)
    if (hasName) things[0] = c.plain(names, things[0]!)
    else {
      if (things.length) things[0] = -1
      event.x = placeOn(event.x)
      event.y = placeOn(event.y)
    }
    event.high = !hasName && mark(1, event.high !== 0) ? signed(c, G.HIGH, event.high) : 0
    if (mark(2, event.end !== null)) {
      const end = event.end ??= [0, 0, 0]
      end[0] = placeOn(end[0])
      end[1] = placeOn(end[1])
      end[2] = signed(c, G.HIGH, end[2])
    } else event.end = null
    if (mark(3, things.length > 1)) {
      const others = 1 + upTo(c, G.THINGS, things.length - 2, MOST.things)
      things[0] ??= -1
      for (let n = 1; n <= others; n++) things[n] = c.bit(G.HAS_THING, (things[n] ?? -1) >= 0 ? 1 : 0) ? c.plain(names, things[n]!) : -1
    }
    if (mark(4, more.length > 0)) {
      const words = 1 + upTo(c, G.WORDS, more.length - 1, MOST.more)
      for (let n = 0; n < words; n++) more[n] = wide(c, G.WORD + Math.min(n, 3) * WIDE, more[n] ?? 0)
    }
    event.serial = mark(5, event.serial >= 0) ? c.plain(16, event.serial) : -1
  }
}

function sayNotes(c: Coder, letter: Letter, memory: Memory, isConfirmed: (letter: number) => boolean): void {
  const count = upTo(c, G.NOTES, letter.notes.length, MOST.notes)
  for (let i = 0, last = -1, before = -1; i < count; i++) {
    const note = letter.notes[i] ??= { kind: 0, about: 0, isOfThing: false, words: null }
    const group = oneOf(c, G.NOTE, NOTES + 1, note.kind << 1 | (note.isOfThing ? 1 : 0))
    note.kind = group >> 1
    note.isOfThing = (group & 1) === 1
    last = note.about = (group === before ? last + 1 : 0) + upTo(c, G.ABOUT + (note.isOfThing ? NUMBER : 0), note.about - (group === before ? last + 1 : 0), MOST.names)
    before = group
    if (c.bit(G.IS_GONE, note.words === null ? 1 : 0)) {
      note.words = null
      continue
    }
    const was = Memory.confirmed(memory.notes.get(keyOf(note)), letter.number, isConfirmed)?.row ?? NOTHING
    const words = c.bit(G.IS_AS_LONG + note.kind, !note.words || note.words.length === was.length ? 1 : 0) ? was.length : upTo(c, G.LONG, note.words?.length ?? 0, MOST.words)
    const row = note.words ??= new Int32Array(words)
    if (row.length !== words) throw new Parted(`a note of ${row.length} words and not ${words}`)
    for (let n = 0; n < words; n++) {
      const old = was[n] ?? 0
      row[n] = c.bit(G.HAS_TURNED + note.kind * 16 + Math.min(n, 15), row[n] !== old ? 1 : 0) ? old + wide(c, G.TO + note.kind * WIDE, (row[n]! - old) | 0) : old
    }
  }
}
const NOTHING = new Int32Array(0)
