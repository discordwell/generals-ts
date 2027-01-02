// The host's side of one player: what he has been told, what he is told next, and in what order when not everything has room. It reads the World and nothing else.

import { freshGuesses, Writer } from './bits.ts'
import { CHANGED, confirmedBy, EVENT_KIND, GONE, GUESSES, type Heard, keyOf, type Letter, type Listed, Memory, NEW, sayLetter, type Told, tookBy, WINDOW } from './letter.ts'
import { KIND, NAMED, NOTE, wordsOf } from './kinds.ts'
import { ahead, F, FIELDS, PITCH, PLACE, rowOf, TURN } from './row.ts'
import { type At, type Event, FOR, has, isHeard, M, mayRead, SET, type World } from './world.ts'

/** What his screen shows, as he says it himself. */
export interface View {
  x: number
  y: number
  /** Half of what is seen each way */
  across: number
  up: number
}
export interface Settings {
  /** Bytes that a letter may have. More waits. */
  most: number
  /** Letters are as long as one of these, or a multiple of the last. */
  steps: readonly number[]
  /** Who of two that look the same, and come into sight at the same moment and place, is named first: a lot that says nothing of their numbers. */
  lot: (id: number) => number
}
/** `key` is the host's secret. */
export const lotOf = (key: number) => (id: number): number => {
  let h = Math.imul(id ^ key, 0x85ebca6b)
  h = Math.imul(h ^ h >>> 13, 0xc2b2ae35)
  return (h ^ h >>> 16) >>> 0
}
export const lot = lotOf(crypto.getRandomValues(new Uint32Array(1))[0]!)
export const SETTINGS: Settings = { most: 1200, steps: [64, 128, 192, 256, 384, 512, 768, 1024, 1200], lot }

/** Units that a place may be wrong before it is said anew, and frames that anything else may wait: in his view, near it, and elsewhere. */
const TOLERANCE = [1, 3, 8], WAIT = [0, 4, 12]
/** What was not confirmed is lost when so many later letters could have been, or after so many frames. */
const OVERTAKEN = 4, LOST = 24

interface Known {
  id: number
  name: number
  /** Row in the World of this frame, or -1 */
  at: number
  /** The last row that was sent, and when. */
  sent: Int32Array | null
  sentFrame: number
  sentLetter: number
  /** Letter of the row with which it got its name */
  since: number
  /** What he was told last of a building that he does not see now, for whoever comes back */
  memory: Int32Array | null
  /** For a building: the cells on which it stood when he saw it last */
  cells: Int32Array | null
  isBuilding: boolean
}

/** An event that must not get lost, until he has it. */
interface Sure {
  heard: Heard
  /** The numbers of its things: until it is told again one of them may have left his sight. */
  ids: number[]
  /** The letter that said it, or -1 */
  letter: number
}
/** A note as he was told it last. */
interface Kept {
  words: Int32Array | null
  /** He has seen it so, and no letter has had room for it yet. */
  seen: Int32Array | null
  letter: number
  round: number
}

export class Viewer {
  readonly player: number
  private readonly settings: Settings
  private memory = new Memory()
  private readonly byId = new Map<number, Known>()
  private readonly byName: (Known | null)[] = []
  /** Names whose end he has not confirmed, each with the letter that said it. */
  private readonly ending = new Map<number, number>()
  private number = 0
  private base = -1
  private readonly confirmed = new Set<number>()
  /** Letters from which nothing has come back, with their frames. When one is given up it stays lost, also when its confirmation comes after all: what was in it has been told again. */
  private readonly open = new Map<number, number>()
  private readonly lost = new Set<number>()
  private cells = new Uint8Array(0)
  /** Cells whose turn he has not confirmed, each with the letter that said it, or -1. */
  private readonly turned = new Map<number, number>()
  /** Bits that one of each has taken lately (`Letter.took`), to know how many have room */
  private readonly bitsOf: [gone: number, changed: number, isNew: number, notes: number, events: number] = [8, 40, 200, 100, 60]
  private waiting: Heard[] = []
  private sure: Sure[] = []
  private serial = 0
  /** By `keyOf`, with the name of the thing */
  private readonly notes = new Map<number, Kept>()
  private round = 0
  /** His number of each name of the World, and of these numbers the texts, and the letter that has said it first and is not lost: -1 when none has, -2 when he has it for sure. */
  private readonly numbers = new Map<number, number>()
  private readonly texts: { words: Int32Array; letter: number }[] = []
  /** Of everybody whom he sees he is told once more what goes on with him. */
  private isAnew = false
  private readonly row = new Int32Array(FIELDS)

  constructor(player: number, settings = SETTINGS) {
    this.player = player
    this.settings = settings
  }

  /** What his machine says it has: the newest letter, and of the WINDOW before it which ones. */
  confirm(newest: number, before: readonly boolean[]): void {
    if (newest >= this.number) return
    for (let letter = newest, i = -1; i < before.length; letter--, i++) {
      if ((i >= 0 && !before[i]) || !this.open.delete(letter)) continue
      this.confirmed.add(letter)
      this.base = Math.max(this.base, letter)
    }
    for (const letters of [this.confirmed, this.lost]) for (const letter of letters) if (letter < this.base - 2 * WINDOW) letters.delete(letter)
    // No letter goes on from an older one any more.
    for (const letter of this.memory.guesses.keys()) if (letter < this.base) this.memory.guesses.delete(letter)
    this.sure = this.sure.filter(({ letter }) => letter < 0 || !this.confirmed.has(letter))
  }
  private giveUp(now: number): void {
    for (const [letter, frame] of this.open) if (this.base >= letter + OVERTAKEN || now - frame > LOST) {
      this.open.delete(letter)
      this.lost.add(letter)
    }
  }

  /** He comes back, or his machine and this have parted: from the next letter on he is told everything anew, also what he only remembers. */
  again(): void {
    this.memory = new Memory()
    this.base = -1
    this.confirmed.clear()
    this.open.clear()
    this.lost.clear()
    this.number = 0
    this.ending.clear()
    for (const [key, { words, seen }] of this.notes) {
      if (key & 0x10000 && STAYS.has(Math.floor(key / 0x20000)) && this.byName[key & 0xffff]?.isBuilding) this.notes.set(key, { words: null, seen: seen ?? words, letter: UNSAID, round: 0 })
      else this.notes.delete(key)
    }
    this.isAnew = true
    for (const text of this.texts) text.letter = UNSAID
    for (const sure of this.sure) sure.letter = UNSAID
    for (let cell = 0; cell < this.cells.length; cell++) if (this.cells[cell]) this.turned.set(cell, UNSAID)
    for (const known of this.byId.values()) {
      known.memory = known.sent ?? known.memory
      known.sent = null
      known.since = -1
    }
  }

  /** The World of this frame, before its letter. It has to be called for each frame, since what turns and what is heard is told once. */
  look(world: World): void {
    if (this.cells.length !== world.cellsWide * world.cellsHigh) {
      this.cells = new Uint8Array(world.cellsWide * world.cellsHigh)
      for (let cell = 0; cell < this.cells.length; cell++) if (stateOf(world, cell, this.player)) this.turned.set(cell, UNSAID)
    }
    for (const cell of world.turned) if (stateOf(world, cell, this.player) !== this.cells[cell]) this.turned.set(cell, UNSAID)
    const strangers = this.meet(world), heard: { heard: Heard; ids: number[]; isSure: boolean }[] = []
    for (const event of world.events) if (isHeard(world, event, this.player)) heard.push(this.hear(world, event))
    if (world.lasting.size) for (const known of this.isAnew ? this.byId.values() : strangers) for (const event of world.lasting.get(known.at) ?? []) if (isHeard(world, event, this.player)) heard.push({ ...this.hear(world, event), isSure: true })
    this.isAnew = false
    // The order in which the engine has them would tell who else is there.
    const named = (a: Heard, b: Heard): number => a.kind === b.kind && NAMED.has(a.kind) ? compare(world.names[a.number]!, world.names[b.number]!) : 0
    heard.sort((a, b) => named(a.heard, b.heard) || order(a.heard, b.heard))
    for (const { heard: one, ids, isSure } of heard) {
      if (NAMED.has(one.kind)) one.number = this.numberOf(world, one.number)
      if (!isSure) this.waiting.push(one)
      else {
        this.sure.push({ heard: one, ids, letter: UNSAID })
      }
    }
  }
  private numberOf(world: World, name: number): number {
    const number = this.numbers.get(name) ?? this.numbers.size
    if (number === this.texts.length) {
      this.numbers.set(name, number)
      this.texts.push({ words: wordsOf(world.names[name]!), letter: UNSAID })
    }
    return number
  }
  private hear(world: World, event: Event): { heard: Heard; ids: number[]; isSure: boolean } {
    const { kind, number, isSure } = event, isForAll = event.for === FOR.ALL, more = [...event.more], nameAt = (thing: number): number => (thing < 0 ? -1 : this.nameOf(world.id[thing]!))
    // Of those that somebody has found he hears whom he sees himself, and not how many others there are.
    const things = isForAll ? [] : kind === KIND.PING ? event.things.filter((thing, i) => i === 0 || nameAt(thing) >= 0) : event.things
    const x = isForAll ? 0 : Math.max(0, Math.round(event.x)), y = isForAll ? 0 : Math.max(0, Math.round(event.y)), high = isForAll ? 0 : Math.round(event.high)
    // His own side knows where its shots go. Of any other he sees them go as far as he sees.
    const end = isForAll || !event.end ? null : event.for === FOR.ONE || event.for === FOR.SIDE ? event.end : this.cut(world, event, event.end)
    const names = things.map(nameAt)
    return { heard: { kind, number, things: names, x, y, high, end: end && [Math.max(0, Math.round(end[0])), Math.max(0, Math.round(end[1])), Math.round(end[2])], more, serial: -1 }, ids: things.map(thing => thing < 0 ? 0 : world.id[thing]!), isSure }
  }
  /** Of a building that he only remembers a name would say that it still stands. */
  private nameOf(id: number): number {
    const known = this.byId.get(id)
    return known && known.at >= 0 ? known.name : -1
  }
  /** As far as he sees it go: to the edge of the last cell in sight. Each cell on the way counts, so that this place does not say how much farther it goes. */
  private cut(world: World, { x, y, high }: Event, end: At): At {
    const size = world.cellSize, dx = end[0] - x, dy = end[1] - y
    let cellX = Math.floor(x / size), cellY = Math.floor(y / size)
    for (;;) {
      const acrossX = dx === 0 ? Infinity : ((cellX + (dx > 0 ? 1 : 0)) * size - x) / dx, acrossY = dy === 0 ? Infinity : ((cellY + (dy > 0 ? 1 : 0)) * size - y) / dy, part = acrossX < acrossY ? acrossX : acrossY
      if (!(part < 1)) return end
      if (acrossX < acrossY) cellX += dx > 0 ? 1 : -1
      else cellY += dy > 0 ? 1 : -1
      const isOnMap = cellX >= 0 && cellY >= 0 && cellX < world.cellsWide && cellY < world.cellsHigh
      if (!isOnMap || !has(world.clear, cellY * world.cellsWide + cellX, this.player)) return [x + dx * part, y + dy * part, high + (end[2] - high) * part]
    }
  }

  letter(world: World, view: View): Uint8Array {
    const { frame } = world, across = 32 - Math.clz32(Math.max(world.across, 1) * PLACE)
    const isFresh = this.base >= 0 && this.number - this.base > WINDOW
    if (isFresh) this.base = -1
    this.giveUp(frame)
    const letter: Letter = {
      number: this.number, frame, base: this.base, confirmed: Array.from({ length: WINDOW }, (_, i) => this.confirmed.has(this.base - 1 - i)),
      names: this.byName.length, listed: [], cells: this.takeCells(world), facts: world.facts[this.player] ?? new Int32Array(0), events: this.takeEvents(world, view), notes: [], took: [0, 0, 0, 0, 0],
    }
    // Before anybody asks what he has: a row that nobody has confirmed would count as his for this once, as it goes out of the window, and the one that he has would be forgotten for it.
    this.memory.settle(letter)
    this.list(world, view, letter)

    const writer = new Writer(this.base >= 0 ? this.memory.guesses.get(this.base)!.slice() : freshGuesses(GUESSES))
    sayLetter(writer, letter, this.memory, this.player, across)
    const counts = [0, 0, 0, letter.notes.length, letter.events.length]
    for (const { kind } of letter.listed) counts[tookBy(kind)]!++
    for (const [i, count] of counts.entries()) if (count > 0) this.bitsOf[i]! += (Math.max(letter.took[i]! * 8, count) / count - this.bitsOf[i]!) * Math.min(count, ENOUGH) / ENOUGH / 8
    this.memory.keep(letter, writer.guesses)
    const body = writer.end(), bytes = new Uint8Array(stepOf(body.length + 3, this.settings.steps))
    bytes[0] = this.number & 0xff
    bytes[1] = this.number >> 8 & 0xff
    bytes[2] = this.base < 0 ? 0 : this.number - this.base
    bytes.set(body, 3)
    this.open.set(this.number, frame)
    this.number++
    return bytes
  }

  /** Who comes into his sight gets a name, and who has left it loses it. What stands for ever stays until its place is seen without it. */
  private meet(world: World): Known[] {
    for (const known of this.byId.values()) known.at = -1
    const strangers: number[] = []
    for (let i = 0; i < world.count; i++) {
      if (!has(world.seenBy, i, this.player)) continue
      const known = this.byId.get(world.id[i]!)
      if (known) known.at = i
      else strangers.push(i)
    }
    for (const known of this.byId.values()) {
      if (known.at >= 0 || (known.isBuilding && known.cells && (known.sent ?? known.memory) && !known.cells.some(cell => has(world.clear, cell, this.player)))) continue
      this.byId.delete(known.id)
      this.byName[known.name] = null
      this.ending.set(known.name, UNSAID)
      for (let kind = 0; kind < 16; kind++) this.notes.delete(keyOf({ kind, about: known.name, isOfThing: true }))
    }
    // In an order that he sees himself: by their numbers they would tell who is older.
    const { lot } = this.settings
    strangers.sort((a, b) => world.y[a]! - world.y[b]! || world.x[a]! - world.x[b]! || world.seemsLook[a]! - world.seemsLook[b]! || world.angle[a]! - world.angle[b]! || lot(world.id[a]!) - lot(world.id[b]!))
    let name = 0
    const met: Known[] = []
    for (const at of strangers) {
      // Nobody gets a name of which he may still think that it is somebody else's.
      while (this.byName[name] || this.ending.has(name)) name++
      const known: Known = { id: world.id[at]!, name, at, sent: null, sentFrame: world.frame, sentLetter: -1, since: -1, memory: null, cells: null, isBuilding: (world.marks[at]! & M.BUILDING) !== 0 }
      this.byName[name] = known
      this.byId.set(known.id, known)
      met.push(known)
    }
    for (const known of this.byId.values()) if (known.isBuilding && known.at >= 0) known.cells = world.cells.slice(world.cellsFrom[known.at]!, world.cellsFrom[known.at + 1]!)
    return met
  }

  private list(world: World, view: View, letter: Letter): void {
    const { frame } = world, isConfirmed = confirmedBy(letter)
    const wanted: { want: number; listed: Listed; known: Known | null }[] = []
    for (const [name, letter] of this.ending) {
      if (this.confirmed.has(letter)) this.ending.delete(name)
      else if (letter < 0 || this.lost.has(letter)) wanted.push({ want: 1e6, listed: { name, kind: GONE, row: null }, known: null })
    }
    for (const known of this.byId.values()) {
      const isLost = this.lost.has(known.sentLetter)
      if (known.at < 0 && known.sent && !isLost) continue
      const has = Memory.confirmed(this.memory.versions[known.name], letter.number, isConfirmed)
      if (known.at < 0) {
        // Nothing new: he only has to have what he has seen.
        const row = known.sent ?? known.memory
        if (row) wanted.push({ want: zoneOf(row, view) === 0 ? IN_VIEW : PAST * waits(Math.min(LONG, frame - known.sentFrame)), listed: { name: known.name, kind: NEW, row }, known })
        continue
      }
      const holder = world.holder[known.at]!
      rowOf(world, known.at, this.player, holder >= 0 ? 1 + (this.byId.get(world.id[holder]!)?.name ?? -1) : 0, this.row)
      // What it wears is said of somebody new and with another look (`sayRow`). Else it has to be the same.
      const was = has?.row ?? null, isKnown = was !== null && has!.letter >= known.since && known.since >= 0 && (was[F.OUTFIT] === this.row[F.OUTFIT] || was[F.LOOK] !== this.row[F.LOOK])
      // Of a lost row nobody knows whether he has it, so it is told again in any case.
      const frames = frame - known.sentFrame, isNew = known.sent === null || isLost, want = isNew ? newsOf(this.row, frames, view) : wantOf(this.row, known.sent!, frames, view)
      if (want >= 1) wanted.push({ want: isNew ? want : Math.min(SETTLES, want * NEARER[zoneOf(this.row, view)]! * waits(frames)), listed: { name: known.name, kind: isKnown ? CHANGED : NEW, row: this.row.slice() }, known })
    }
    let runs = 0
    for (let i = 0; i < letter.cells.length; i += 2) if (letter.cells[i] !== letter.cells[i - 2]! + 1) runs++
    const bits = FILLED * (this.settings.most * 8) - runs * 8 - letter.cells.length / 8 - letter.events.length * this.bitsOf[EVENT_KIND]
    const counts: [number, number, number] = [0, 0, 0], [gone, changed, isNew, note] = this.bitsOf
    for (const { listed } of wanted) counts[tookBy(listed.kind)]++
    const all = counts[0] * gone + counts[1] * changed + counts[2] * isNew
    // Notes have what rows leave them, and always a quarter.
    letter.notes = this.takeNotes(world, letter.events, Math.max(LEAST_NOTES, Math.floor(Math.max(bits / 4, bits - all) / note)))
    const left = bits - letter.notes.length * note
    let room = wanted.length
    if (all > left) {
      wanted.sort((a, b) => b.want - a.want || a.listed.name - b.listed.name)
      room = 0
      for (let sum = 0; room < wanted.length; room++) {
        sum += this.bitsOf[tookBy(wanted[room]!.listed.kind)]!
        if (sum > left && room >= LEAST_ROWS) break
      }
    }
    const told = wanted.slice(0, room)
    // He has seen it, and is told so later, also when it is out of sight by then.
    for (const { listed, known } of wanted.slice(told.length)) if (known?.isBuilding && !known.sent) known.memory = listed.row
    for (const { listed, known } of told) {
      if (!known) this.ending.set(listed.name, this.number)
      else {
        if (known.since < 0) known.since = this.number
        known.sent = listed.row
        known.sentFrame = frame
        known.sentLetter = this.number
      }
    }
    letter.listed = told.map(({ listed }) => listed).sort((a, b) => a.name - b.name)
  }

  /** What has changed of the notes that he may read, and what was lost of them: first what this letter names, then his own, then whoever has waited longest. */
  private takeNotes(world: World, events: readonly Heard[], room: number): Told[] {
    const due: { key: number; note: Told; letter: number }[] = [], names = new Set<number>()
    for (const { kind, number } of events) if (NAMED.has(kind)) names.add(number)
    this.round++
    // By their keys, since in the order of the engine new names would tell who else is there.
    const his = world.notes.filter(note => mayRead(world, note, this.player)).map(note => ({ note, about: note.isOfThing ? this.nameOf(world.id[note.about]!) : note.about })).filter(({ about }) => about >= 0)
      .map(({ note, about }) => ({ note, about, key: keyOf({ kind: note.kind, about, isOfThing: note.isOfThing }) })).sort((a, b) => a.key - b.key)
    for (const { note, about, key } of his) {
      const { kind, isOfThing, things, names: named } = note, numbers = named.map(name => this.numberOf(world, name))
      const words = things.length + named.length === 0 ? note.words : Int32Array.of(...note.words, ...things.map(thing => 1 + (thing < 0 ? -1 : this.nameOf(world.id[thing]!))), ...numbers)
      let kept = this.notes.get(key)
      if (!kept) this.notes.set(key, kept = { words: null, seen: null, letter: UNSAID, round: 0 })
      kept.round = this.round
      kept.seen = null
      if (kept.letter >= 0 && !this.lost.has(kept.letter) && kept.words && isSame(kept.words, words)) continue
      for (const number of numbers) names.add(number)
      due.push({ key, note: { kind, about, isOfThing, words }, letter: kept.letter })
    }
    for (const [key, kept] of this.notes) {
      if (kept.round === this.round) continue
      const note = { kind: Math.floor(key / 0x20000), about: key & 0xffff, isOfThing: (key & 0x10000) !== 0 }, known = note.isOfThing ? this.byName[note.about] : null
      if (known?.isBuilding && known.at < 0 && STAYS.has(note.kind)) {
        const words = kept.seen ?? kept.words
        if (words && (kept.seen || this.lost.has(kept.letter))) due.push({ key, note: { ...note, words }, letter: kept.letter })
        continue
      }
      if (kept.words === null && this.confirmed.has(kept.letter)) this.notes.delete(key)
      else if (kept.words !== null || kept.letter < 0 || this.lost.has(kept.letter)) due.push({ key, note: { ...note, words: null }, letter: kept.letter })
    }
    if (due.length > room) {
      due.sort((a, b) => Number(a.note.isOfThing) - Number(b.note.isOfThing) || a.letter - b.letter || a.key - b.key)
      for (const { key, note } of due.splice(room)) if (note.isOfThing && STAYS.has(note.kind)) this.notes.get(key)!.seen = note.words
    }
    for (const { key, note } of due) Object.assign(this.notes.get(key)!, { words: note.words, seen: null, letter: this.number })
    // Until he has a name for sure each letter that uses it says it.
    for (const number of names) {
      const text = this.texts[number]!
      if (text.letter >= 0 && this.confirmed.has(text.letter)) text.letter = SETTLED
      if (text.letter === SETTLED) continue
      if (text.letter < Math.max(0, this.base - 2 * WINDOW) || this.lost.has(text.letter)) text.letter = this.number
      const note = { kind: NOTE.NAME, about: number, isOfThing: false, words: text.words }
      due.push({ key: keyOf(note), note, letter: 0 })
    }
    return due.sort((a, b) => a.key - b.key).map(({ note }) => note)
  }

  /** What must not get lost, and of the rest what is nearest to his view, as far as there is room. */
  private takeEvents(world: World, view: View): Heard[] {
    const both = Math.max(LEAST_ROWS, Math.floor(this.settings.most * 8 / 3 / this.bitsOf[EVENT_KIND])), waits = ({ letter }: Sure): boolean => letter < 0 || this.lost.has(letter)
    if (this.sure.filter(waits).length > both) this.tidy()
    const told = this.sure.filter(waits).slice(0, both), room = Math.max(LEAST_ROWS, both - told.length)
    for (const sure of told) {
      // Only what is told has one: see `takeEvents` in rust/seen/src/host.rs.
      if (sure.heard.serial < 0) sure.heard.serial = this.serial++ & 0xffff
      sure.letter = this.number
      sure.heard.things = sure.ids.map((id, i) => sure.heard.things[i] === this.nameOf(id) ? sure.heard.things[i]! : -1)
    }
    const far = ({ x, y }: Heard): number => Math.max(Math.abs(x - view.x) / view.across, Math.abs(y - view.y) / view.up)
    // Whoever watches would hear of all that goes on between sixty-four, and it would leave no room for where they are. Of what is alike and far from his view one is enough: the sound that carries over the whole map.
    const isWatching = world.allies.subarray(SET * this.player, SET * this.player + SET).every(word => word === 0xffffffff), alike = new Set<number>()
    const isNew = ({ kind, number }: Heard): boolean => alike.size < alike.add(kind * 0x10000 + number).size
    const waiting = this.waiting.sort(order).filter(heard => !isWatching || far(heard) <= BEYOND || isNew(heard))
    this.waiting = []
    const near = waiting.length <= room ? waiting : waiting.map((heard, i) => ({ heard, i, far: far(heard) })).sort((a, b) => a.far - b.far || a.i - b.i).slice(0, room).sort((a, b) => a.i - b.i).map(({ heard }) => heard)
    return [...told.map(({ heard }) => ({ ...heard, things: [...heard.things] })), ...near]
  }

  /** More waits for him than one letter has room for: see `tidy` in rust/seen/src/host.rs. */
  private tidy(): void {
    const newer = new Set<string>()
    this.sure = this.sure.toReversed().filter(({ heard: { kind, number, more }, ids, letter }) => {
      const id = ids.find(id => id !== 0), which = GOES_ON.get(kind)
      if (id === undefined || which === undefined) return true
      const key = `${kind} ${id} ${which === 'number' ? number : which === 'words' ? `${more[0] ?? 0} ${kind === KIND.SMOKE_ENDS ? more[1] ?? 0 : 0}` : ''}`, isLast = !newer.has(key)
      newer.add(key)
      return letter >= 0 && !this.lost.has(letter) || isLast && this.byId.has(id)
    }).toReversed()
  }

  private takeCells(world: World): Int32Array {
    for (const [cell, letter] of this.turned) if (this.confirmed.has(letter)) this.turned.delete(cell)
    const due = [...this.turned].filter(([, letter]) => letter < 0 || this.lost.has(letter)).map(([cell]) => cell).sort((a, b) => a - b)
    const pairs = new Int32Array(2 * due.length)
    due.forEach((cell, i) => {
      pairs[2 * i] = cell
      pairs[2 * i + 1] = this.cells[cell] = stateOf(world, cell, this.player)
      this.turned.set(cell, this.number)
    })
    return pairs
  }

  /** The thing that he means by a name, when he had this letter. A name that has since gone to another means nobody. */
  meant(name: number, letter: number): number {
    const known = this.byName[name]
    return known && known.since >= 0 && known.since <= letter ? known.id : 0
  }
}

const UNSAID = -1, SETTLED = -2

const stateOf = (world: World, cell: number, player: number): number => has(world.clear, cell, player) ? 2 : has(world.explored, cell, player) ? 1 : 0

/** So much of a letter is given away by what rows, notes and events take on the whole: a letter that is longer than its packet costs a second one. */
const FILLED = 0.9
/** Kinds that say how something goes on with a thing, and by what two of them are about the same, if they have the same thing: GOES_ON in rust/seen/src/host.rs. */
const GOES_ON = new Map<number, 'only' | 'number' | 'words'>([
  [KIND.LOOP, 'number'], [KIND.LASER, 'only'], [KIND.ANIMATION_AT, 'only'], [KIND.DEBRIS, 'only'], [KIND.UPLINK, 'only'], [KIND.SMOKE, 'words'], [KIND.SMOKE_ENDS, 'words'], [KIND.DECAL, 'words'], [KIND.DECAL_MOVES, 'words'], [KIND.DECAL_ENDS, 'words'], [KIND.TINT, 'number'],
  [KIND.OFFSET, 'only'], [KIND.HIDDEN, 'only'], [KIND.GRID, 'only'], [KIND.GUNS, 'only'], [KIND.WAVE, 'only'], [KIND.ROPE, 'number'],
])
/** So many notes and rows a letter has at least, when there are any, however much else is in it. */
const LEAST_NOTES = 4, LEAST_ROWS = 8
/** So many of a kind in one letter say as much of their length as any number of them. Each letter says something of it: see `learn` in rust/seen/src/host.rs. */
const ENOUGH = 8
/** What is farther from the middle of his view than so many times half of it he neither sees nor hears. */
const BEYOND = 2.5
/** Of notes that anybody may read who sees the thing: what he has seen so stays so for him when he looks away. */
const STAYS: ReadonlySet<number> = new Set([NOTE.SEEMS, NOTE.BOXES])

const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0
/** An order of events that says nothing but what is in them. */
function order(a: Heard, b: Heard): number {
  return a.kind - b.kind || a.number - b.number || inTurn(a.things, b.things) || a.y - b.y || a.x - b.x || a.high - b.high || inTurn(a.more, b.more) || inTurn(a.end ?? [], b.end ?? [])
}
function inTurn(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length && i < b.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!
  return a.length - b.length
}
const isSame = (a: Int32Array, b: Int32Array): boolean => a === b || (a.length === b.length && a.every((word, i) => word === b[i]))

function stepOf(length: number, steps: readonly number[]): number {
  const last = steps.at(-1)!
  return steps.find(step => step >= length) ?? Math.ceil(length / last) * last
}

/** How much he wants what is new to him, and a building that he only remembers and does not look at: that comes between things that move. What he has already never counts more than SETTLES. */
const FRESH = 1e5, IN_VIEW = 1e4, PAST = 3, SETTLES = 9e3
/** What is new outside of his view, and when it is a shell, debris or somebody dead: in a war of sixty-four there are more of these in each moment than a letter has room for, and whoever he looks at would wait for them all. */
const NEW_THERE = 5, SHOT_THERE = 1
/** What he remembers does not count more for ever, since in a long match there is much of it for whoever comes back. */
const LONG = 300
/** When not everything has room: how much more it counts in his view and near it. What he looks at is right first, however much goes on elsewhere. */
const NEARER = [20, 3, 1]
/** And how much more when nothing has been said of it for so many frames. Or what has changed a little and stays so, as a building that is finished, would wait for ever behind those that move. */
const waits = (frames: number): number => 1 + Math.max(0, frames) / 30
/** Whoever is farther from his place than so many times what may be off is no worse than that. Or there would always be somebody who is worse than whoever waits. */
const FAR = 10
/** How much he wants what he does not have, or of which nobody knows whether he has it, when he could have had it for so many frames. */
function newsOf(row: Int32Array, frames: number, view: View): number {
  const zone = zoneOf(row, view)
  return zone === 0 ? FRESH : Math.min(SETTLES, (row[F.MARKS]! & (M.SHOT | M.DEAD) ? SHOT_THERE : NEW_THERE) * NEARER[zone]! * waits(frames))
}
/** 0: in his view, 1: near it, 2: elsewhere */
function zoneOf(row: Int32Array, view: View): 0 | 1 | 2 {
  const far = Math.max(Math.abs(row[F.X]! / PLACE - view.x) / view.across, Math.abs(row[F.Y]! / PLACE - view.y) / view.up)
  return far <= 1.1 ? 0 : far <= 2.5 ? 1 : 2
}
/** 1 and more: it has to be told. It asks what he has on his screen now, which goes on from the last row that was sent. */
function wantOf(row: Int32Array, sent: Int32Array, frames: number, view: View): number {
  const zone = zoneOf(row, view)
  // Nobody sees where exactly a shell is.
  const off = Math.max(Math.abs(row[F.X]! - ahead(sent, frames, 0)), Math.abs(row[F.Y]! - ahead(sent, frames, 1)), PLACE * Math.abs(row[F.HIGH]! - ahead(sent, frames, 2))) / PLACE, place = row[F.MARKS]! & M.SHOT ? off / 4 : off
  const turn = Math.abs(((row[F.ANGLE]! - sent[F.ANGLE]! + 1.5 * TURN) % TURN) - TURN / 2) / (TURN / 180) + Math.abs(((row[F.TURRET]! - sent[F.TURRET]! + 384) % 256) - 128) / (256 / 90) + Math.abs(((row[F.PITCH]! - sent[F.PITCH]! + 1.5 * PITCH) % PITCH) - PITCH / 2) / (PITCH / 90)
  let want = Math.min(FAR, place / TOLERANCE[zone]!) + turn / (zone === 0 && !(row[F.MARKS]! & M.SHOT) ? 3 : 20)
  if (frames >= WAIT[zone]!) {
    for (let field: number = F.HEALTH; field < FIELDS; field++) if (row[field] !== sent[field]) want++
    // Whoever has stopped must not go on there.
    if ((row[F.SPEED] === 0) !== (sent[F.SPEED] === 0)) want++
  }
  return want
}

