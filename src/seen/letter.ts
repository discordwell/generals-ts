// A letter from the host to one player, written down once for both sides. It says what has changed since what this player is known to have, so a letter that is lost harms nobody and is never sent again.
//
// Both sides keep of each name the rows that were sent, with the numbers of their letters. The head of a letter says which letters have been confirmed, and the newest row out of one of these is what a change is said from.

import { type Coder, NUMBER, oneOf, signed, whole } from './bits.ts'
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
  /** A name, or -1 */
  thing: number
  x: number
  y: number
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
}

const G = {
  CONFIRMED: REST, FRAME: REST + 2, NAMES: REST + 34, FACTS: REST + 66, FACT: REST + 98, CELLS: REST + 130, CELL: REST + 162, STATE: REST + 194, EVENTS: REST + 198, EVENT: REST + 230, PLACE: REST + 262,
  /** No guesses, but the 31 kinds of events that came last */
  LATEST: REST + 264,
}
export const GUESSES = REST + 295
const LATEST = 31, KINDS = 3, NUMBERS = 13

/** What one side has kept of the letters. */
export class Memory {
  /** Of each name */
  readonly versions: (Version[] | undefined)[] = []
  readonly facts: Version[] = []
  readonly guesses = new Map<number, Uint16Array>()
  readonly frames = new Map<number, number>()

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
  keep(letter: Letter, guesses: Uint16Array): void {
    const { number, frame } = letter
    for (const { name, row } of letter.listed) put(this.versions[name] ??= [], { letter: number, frame, row })
    put(this.facts, { letter: number, frame, row: letter.facts })
    this.guesses.set(number, guesses)
    this.frames.set(number, frame)
    this.guesses.delete(number - 2 * WINDOW)
    this.frames.delete(number - 2 * WINDOW)
  }
}

/** By their letters: one may have overtaken another. */
function put(versions: Version[], version: Version): void {
  let at = versions.length
  while (at > 0 && versions[at - 1]!.letter > version.letter) at--
  versions.splice(at, 0, version)
}

/** Which letters count as confirmed when this one is made. Older ones than the window have long been settled: what is still kept of them was confirmed. */
export function confirmedBy(letter: Letter): (number: number) => boolean {
  const { base, confirmed } = letter
  return number => base >= 0 && number <= base && (number === base || number < base - WINDOW || confirmed[base - number - 1]!)
}

/** The two sides no longer have the same: whoever reads has to ask for everything anew. */
export class Parted extends Error {}

/** More than a letter can have is spoilt, and would keep its reader busy for long. */
const MOST = { names: 65535, facts: 64, cells: 1 << 22, events: 4096 }
function upTo(c: Coder, at: number, value: number, most: number): number {
  const number = whole(c, at, value)
  if (number > most) throw new Parted(`${number} of at most ${most}`)
  return number
}

/** All that stands in a letter behind its head of three bytes. `player` is the one to whom it goes. `across`: so many bits has a place on this map. */
export function sayLetter(c: Coder, letter: Letter, memory: Memory, player: number, across: number): void {
  const { base } = letter
  if (base >= 0) for (let i = 0; i < WINDOW; i++) letter.confirmed[i] = c.bit(G.CONFIRMED, letter.confirmed[i] ? 1 : 0) === 1
  const isConfirmed = confirmedBy(letter), baseFrame = base >= 0 ? memory.frames.get(base)! : 0
  letter.frame = baseFrame + whole(c, G.FRAME, letter.frame - baseFrame)
  letter.names = upTo(c, G.NAMES, letter.names, MOST.names)

  let next = 0
  for (let name = 0; name < letter.names; name++) {
    const last = Memory.confirmed(memory.versions[name], letter.number, isConfirmed), was = last?.row ?? null
    const state = was === null ? 0 : was[F.SPEED] === 0 ? 1 : 2
    const isListed = letter.listed[next]?.name === name
    if (!c.bit(LISTED + state, isListed ? 1 : 0)) continue
    const listed = isListed ? letter.listed[next]! : letter.listed[next] = { name, kind: 0, row: new Int32Array(FIELDS) }
    next++
    const isGone = c.bit(KIND + state, listed.kind === GONE ? 1 : 0)
    listed.kind = isGone ? GONE : was === null || c.bit(KIND + 4, listed.kind === NEW ? 1 : 0) ? NEW : CHANGED
    if (isGone) listed.row = null
    else sayRow(c, listed.row!, listed.kind === NEW ? null : was, listed.kind === NEW ? 0 : letter.frame - last!.frame, player, across)
  }

  const facts = Memory.confirmed(memory.facts, letter.number, isConfirmed)?.row
  const count = upTo(c, G.FACTS, letter.facts.length, MOST.facts)
  if (letter.facts.length !== count) letter.facts = new Int32Array(count)
  for (let i = 0; i < count; i++) letter.facts[i] = (facts?.[i] ?? 0) + signed(c, G.FACT, letter.facts[i]! - (facts?.[i] ?? 0))

  const cells = upTo(c, G.CELLS, letter.cells.length / 2, MOST.cells)
  if (letter.cells.length !== 2 * cells) letter.cells = new Int32Array(2 * cells)
  for (let i = 0, last = -1, before = 0; i < cells; i++) {
    last += 1 + whole(c, G.CELL, letter.cells[2 * i]! - last - 1)
    letter.cells[2 * i] = last
    before = letter.cells[2 * i + 1] = c.bit(G.STATE + before, letter.cells[2 * i + 1] === 2 ? 1 : 0) ? 2 : c.bit(G.STATE + 3, letter.cells[2 * i + 1] === 0 ? 1 : 0) ? 0 : 1
  }
  sayEvents(c, letter, across)

  let sum = letter.listed.length
  for (const { name, row } of letter.listed) for (let i = 0; i < FIELDS; i++) sum = Math.imul(sum ^ (row?.[i] ?? name), 0x01000193)
  for (const value of letter.facts) sum = Math.imul(sum ^ value, 0x01000193)
  sum = (sum ^ sum >>> 16) & 0xff
  if (c.plain(8, sum) !== sum) throw new Parted(`letter ${letter.number}`)
}

function sayEvents(c: Coder & { readonly guesses?: Uint16Array }, letter: Letter, across: number): void {
  const latest = c.guesses!.subarray(G.LATEST, G.LATEST + LATEST), names = 32 - Math.clz32(letter.names)
  const count = upTo(c, G.EVENTS, letter.events.length, MOST.events)
  for (let i = 0; i < count; i++) {
    const event = letter.events[i] ??= { kind: 0, number: 0, thing: -1, x: 0, y: 0 }
    let what = event.kind << NUMBERS | event.number
    let place = latest.indexOf(what)
    place = oneOf(c, G.EVENT, 5, place < 0 ? LATEST : place)
    what = place === LATEST ? c.plain(KINDS + NUMBERS, what) : latest[place]!
    latest.copyWithin(1, 0, Math.min(place, LATEST - 1))
    latest[0] = what
    event.kind = what >> NUMBERS
    event.number = what & ((1 << NUMBERS) - 1)
    if (c.bit(G.PLACE, event.thing >= 0 ? 1 : 0)) event.thing = c.plain(names, event.thing)
    else {
      event.thing = -1
      const most = (1 << across - 1) - 1
      event.x = c.plain(across - 1, Math.min(most, event.x))
      event.y = c.plain(across - 1, Math.min(most, event.y))
    }
  }
}
