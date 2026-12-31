// The host's side of one player: what he has been told, what he is told next, and in what order when not everything has room. It reads the World and nothing else.

import { freshGuesses, Writer } from './bits.ts'
import { CHANGED, confirmedBy, GONE, GUESSES, type Heard, type Letter, type Listed, Memory, NEW, sayLetter, WINDOW } from './letter.ts'
import { ahead, F, FIELDS, PLACE, rowOf, TURN } from './row.ts'
import { has, isHeard, M, type World } from './world.ts'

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
const KEY = crypto.getRandomValues(new Uint32Array(1))[0]!
export const lot = (id: number): number => {
  let h = Math.imul(id ^ KEY, 0x85ebca6b)
  h = Math.imul(h ^ h >>> 13, 0xc2b2ae35)
  return (h ^ h >>> 16) >>> 0
}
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
  /** Bits that a row has taken lately, to know how many have room */
  private rowBits = 40
  private waiting: Heard[] = []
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
    for (const event of world.events) if (isHeard(world, event, this.player)) {
      const isEverywhere = event.for === 4
      this.waiting.push({ kind: event.kind, number: event.number, thing: isEverywhere ? -1 : event.thing >= 0 ? -2 - event.thing : -1, x: isEverywhere ? 0 : Math.max(0, Math.round(event.x)), y: isEverywhere ? 0 : Math.max(0, Math.round(event.y)) })
    }
    this.meet(world)
    for (const heard of this.waiting) if (heard.thing < -1) {
      // Of a building that he only remembers it would say that it still stands.
      const known = this.byId.get(world.id[-2 - heard.thing]!)
      heard.thing = known && known.at >= 0 ? known.name : -1
      if (heard.thing >= 0) heard.x = heard.y = 0
    }
  }

  letter(world: World, view: View): Uint8Array {
    const { frame } = world, across = 32 - Math.clz32(Math.max(world.across, 1) * PLACE)
    const isFresh = this.base >= 0 && this.number - this.base > WINDOW
    if (isFresh) this.base = -1
    this.giveUp(frame)
    const letter: Letter = {
      number: this.number, frame, base: this.base, confirmed: Array.from({ length: WINDOW }, (_, i) => this.confirmed.has(this.base - 1 - i)),
      names: this.byName.length, listed: [], cells: this.takeCells(world), facts: world.facts[this.player] ?? new Int32Array(0), events: inPlace(this.waiting),
    }
    this.waiting = []
    this.list(world, view, letter)

    const writer = new Writer(this.base >= 0 ? this.memory.guesses.get(this.base)!.slice() : freshGuesses(GUESSES))
    const before = writer.size
    sayLetter(writer, letter, this.memory, this.player, across)
    if (letter.listed.length > 20) this.rowBits += ((writer.size - before) * 8 / letter.listed.length - this.rowBits) / 8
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
  private meet(world: World): void {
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
    }
    // In an order that he sees himself: by their numbers they would tell who is older.
    const { lot } = this.settings
    strangers.sort((a, b) => world.y[a]! - world.y[b]! || world.x[a]! - world.x[b]! || world.seemsLook[a]! - world.seemsLook[b]! || world.angle[a]! - world.angle[b]! || lot(world.id[a]!) - lot(world.id[b]!))
    let name = 0
    for (const at of strangers) {
      while (this.byName[name]) name++
      this.ending.delete(name)
      const known: Known = { id: world.id[at]!, name, at, sent: null, sentFrame: -1, sentLetter: -1, since: -1, memory: null, cells: null, isBuilding: (world.marks[at]! & M.BUILDING) !== 0 }
      this.byName[name] = known
      this.byId.set(known.id, known)
    }
    for (const known of this.byId.values()) if (known.isBuilding && known.at >= 0) known.cells = world.cells.slice(world.cellsFrom[known.at]!, world.cellsFrom[known.at + 1]!)
  }

  private list(world: World, view: View, letter: Letter): void {
    const { frame } = world, isConfirmed = confirmedBy(letter)
    const wanted: { want: number; listed: Listed; known: Known | null }[] = []
    for (const [name, letter] of this.ending) {
      if (this.confirmed.has(letter)) {
        this.ending.delete(name)
        this.memory.versions[name] = undefined
      } else if (letter < 0 || this.lost.has(letter)) wanted.push({ want: 1e6, listed: { name, kind: GONE, row: null }, known: null })
    }
    for (const known of this.byId.values()) {
      const versions = this.memory.versions[known.name], isLost = this.lost.has(known.sentLetter)
      if (isLost && versions) this.memory.versions[known.name] = versions.filter(({ letter }) => !this.lost.has(letter))
      if (known.at < 0 && known.sent && !isLost) continue
      const has = Memory.confirmed(this.memory.versions[known.name], letter.number, isConfirmed)
      const isKnown = has !== null && has.row !== null && has.letter >= known.since && known.since >= 0
      if (known.at < 0) {
        // Nothing new: he only has to have what he has seen.
        const row = known.sent ?? known.memory
        if (row) wanted.push({ want: 1e4, listed: { name: known.name, kind: NEW, row }, known })
        continue
      }
      const holder = world.holder[known.at]!
      rowOf(world, known.at, this.player, holder >= 0 ? 1 + (this.byId.get(world.id[holder]!)?.name ?? -1) : 0, this.row)
      // Of a lost row nobody knows whether he has it, so it is told again in any case.
      const want = known.sent === null || isLost ? 1e5 : wantOf(this.row, known.sent, frame - known.sentFrame, view)
      if (want >= 1) wanted.push({ want, listed: { name: known.name, kind: isKnown ? CHANGED : NEW, row: this.row.slice() }, known })
    }
    let runs = 0
    for (let i = 0; i < letter.cells.length; i += 2) if (letter.cells[i] !== letter.cells[i - 2]! + 1) runs++
    const room = Math.max(8, Math.floor((this.settings.most * 8 - runs * 8 - letter.cells.length / 8 - letter.events.length * 30) / this.rowBits))
    const told = wanted.length <= room ? wanted : wanted.sort((a, b) => b.want - a.want || a.listed.name - b.listed.name).slice(0, room)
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

const UNSAID = -1

const stateOf = (world: World, cell: number, player: number): number => has(world.clear, cell, player) ? 2 : has(world.explored, cell, player) ? 1 : 0

/** The order in which the engine has them would tell who else is there. */
const inPlace = (events: Heard[]): Heard[] => events.sort((a, b) => a.kind - b.kind || a.number - b.number || a.thing - b.thing || a.y - b.y || a.x - b.x)

function stepOf(length: number, steps: readonly number[]): number {
  const last = steps.at(-1)!
  return steps.find(step => step >= length) ?? Math.ceil(length / last) * last
}

/** 1 and more: it has to be told. It asks what he has on his screen now, which goes on from the last row that was sent. */
function wantOf(row: Int32Array, sent: Int32Array, frames: number, view: View): number {
  const farX = Math.abs(row[F.X]! / PLACE - view.x) / view.across, farY = Math.abs(row[F.Y]! / PLACE - view.y) / view.up, far = Math.max(farX, farY)
  const zone = far <= 1.1 ? 0 : far <= 2.5 ? 1 : 2
  // Nobody sees where exactly a shell is.
  const off = Math.max(Math.abs(row[F.X]! - ahead(sent, frames, 0)), Math.abs(row[F.Y]! - ahead(sent, frames, 1)), PLACE * Math.abs(row[F.HIGH]! - ahead(sent, frames, 2))) / PLACE, place = row[F.MARKS]! & M.SHOT ? off / 4 : off
  const turn = Math.abs(((row[F.ANGLE]! - sent[F.ANGLE]! + 1.5 * TURN) % TURN) - TURN / 2) / (TURN / 180) + Math.abs(((row[F.TURRET]! - sent[F.TURRET]! + 384) % 256) - 128) / (256 / 90)
  let want = place / TOLERANCE[zone]! + turn / (zone === 0 && !(row[F.MARKS]! & M.SHOT) ? 3 : 20)
  if (frames >= WAIT[zone]!) {
    for (let field: number = F.HEALTH; field < FIELDS; field++) if (row[field] !== sent[field]) want++
    // Whoever has stopped must not go on there.
    if ((row[F.SPEED] === 0) !== (sent[F.SPEED] === 0)) want++
  }
  return want
}

