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
}
export const SETTINGS: Settings = { most: 1200, steps: [64, 128, 192, 256, 384, 512, 768, 1024, 1200] }

/** Units that a place may be wrong before it is said anew, and frames that anything else may wait: in his view, near it, and elsewhere. */
const TOLERANCE = [0.5, 2, 6], WAIT = [0, 4, 12]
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
  /** For a building: the cells on which it stood when he saw it last */
  cells: Int32Array | null
  isBuilding: boolean
}

export class Viewer {
  readonly player: number
  private readonly settings: Settings
  private readonly memory = new Memory()
  private readonly byId = new Map<number, Known>()
  private readonly byName: (Known | null)[] = []
  /** Names whose end he has not confirmed, each with the letter that said it. */
  private readonly ending = new Map<number, { letter: number; frame: number }>()
  private number = 0
  private base = -1
  private confirmed = new Set<number>()
  private cells = new Uint8Array(0)
  /** Cells whose turn he has not confirmed, each with the letter that said it, or -1. */
  private readonly turned = new Map<number, { letter: number; frame: number }>()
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
    this.confirmed.add(newest)
    before.forEach((is, i) => { if (is) this.confirmed.add(newest - 1 - i) })
    this.base = Math.max(this.base, newest)
    for (const letter of this.confirmed) if (letter < this.base - 2 * WINDOW) this.confirmed.delete(letter)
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
    const letter: Letter = {
      number: this.number, frame, base: this.base, confirmed: Array.from({ length: WINDOW }, (_, i) => this.confirmed.has(this.base - 1 - i)),
      names: this.byName.length, listed: [], cells: this.takeCells(world), facts: world.facts[this.player] ?? new Int32Array(0), events: inPlace(this.waiting),
    }
    this.waiting = []
    this.list(world, view, letter)

    const writer = new Writer(this.base >= 0 ? this.memory.guesses.get(this.base)!.slice() : freshGuesses(GUESSES))
    const before = writer.size
    sayLetter(writer, letter, this.memory, owner => world.isAlly(this.player, owner), across)
    if (letter.listed.length > 20) this.rowBits += ((writer.size - before) * 8 / letter.listed.length - this.rowBits) / 8
    this.memory.keep(letter, writer.guesses)
    const body = writer.end(), bytes = new Uint8Array(stepOf(body.length + 3, this.settings.steps))
    bytes[0] = this.number & 0xff
    bytes[1] = this.number >> 8 & 0xff
    bytes[2] = this.base < 0 ? 0 : this.number - this.base
    bytes.set(body, 3)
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
      if (known.at >= 0 || (known.isBuilding && known.cells && !known.cells.some(cell => has(world.clear, cell, this.player)))) continue
      this.byId.delete(known.id)
      this.byName[known.name] = null
      this.ending.set(known.name, { letter: -1, frame: world.frame })
    }
    // In an order that he sees himself: by their numbers they would tell who is older.
    strangers.sort((a, b) => world.y[a]! - world.y[b]! || world.x[a]! - world.x[b]! || world.seemsLook[a]! - world.seemsLook[b]! || world.angle[a]! - world.angle[b]!)
    let name = 0
    for (const at of strangers) {
      while (this.byName[name]) name++
      this.ending.delete(name)
      const known: Known = { id: world.id[at]!, name, at, sent: null, sentFrame: -1, sentLetter: -1, since: -1, cells: null, isBuilding: (world.marks[at]! & M.BUILDING) !== 0 }
      this.byName[name] = known
      this.byId.set(known.id, known)
    }
    for (const known of this.byId.values()) if (known.isBuilding && known.at >= 0) known.cells = world.cells.slice(world.cellsFrom[known.at]!, world.cellsFrom[known.at + 1]!)
  }

  private list(world: World, view: View, letter: Letter): void {
    const { frame } = world, isConfirmed = confirmedBy(letter)
    const wanted: { want: number; listed: Listed; known: Known | null }[] = []
    for (const [name, end] of this.ending) {
      if (end.letter >= 0 && isConfirmed(end.letter)) {
        this.ending.delete(name)
        this.memory.versions[name] = undefined
      } else if (end.letter < 0 || this.isLost(end.letter, end.frame, frame)) wanted.push({ want: 1e6, listed: { name, kind: GONE, row: null }, known: null })
    }
    for (const known of this.byId.values()) {
      if (known.at < 0) continue
      const has = Memory.confirmed(this.memory.versions[known.name], letter.number, isConfirmed)
      const isKnown = has !== null && has.row !== null && has.letter >= known.since && known.since >= 0
      // A row that nobody has confirmed in time is taken for lost.
      let sent = known.sent, sentFrame = known.sentFrame
      if (sent && this.isLost(known.sentLetter, known.sentFrame, frame)) {
        sent = isKnown ? has.row : null
        sentFrame = isKnown ? has.frame : -1
      }
      const holder = world.holder[known.at]!
      rowOf(world, known.at, this.player, holder >= 0 ? 1 + (this.byId.get(world.id[holder]!)?.name ?? -1) : 0, this.row)
      const want = sent === null ? 1e5 : wantOf(this.row, sent, frame - sentFrame, view)
      if (want >= 1) wanted.push({ want, listed: { name: known.name, kind: isKnown ? CHANGED : NEW, row: this.row.slice() }, known })
    }
    const room = Math.floor((this.settings.most - 3 - letter.cells.length / 4 - letter.events.length * 5) * 8 / this.rowBits)
    if (wanted.length > room) wanted.sort((a, b) => b.want - a.want || a.listed.name - b.listed.name).length = Math.max(8, room)
    for (const { listed, known } of wanted) {
      if (!known) this.ending.set(listed.name, { letter: this.number, frame })
      else {
        if (known.since < 0) known.since = this.number
        known.sent = listed.row
        known.sentFrame = frame
        known.sentLetter = this.number
      }
    }
    letter.listed = wanted.map(({ listed }) => listed).sort((a, b) => a.name - b.name)
  }

  private isLost(letter: number, frame: number, now: number): boolean { return !this.confirmed.has(letter) && (this.base >= letter + OVERTAKEN || now - frame > LOST) && letter >= this.base - WINDOW }

  private takeCells(world: World): Int32Array {
    for (const [cell, { letter }] of this.turned) if (letter >= 0 && this.confirmed.has(letter)) this.turned.delete(cell)
    const due = [...this.turned].filter(([, { letter, frame }]) => letter < 0 || this.isLost(letter, frame, world.frame)).map(([cell]) => cell).sort((a, b) => a - b)
    const pairs = new Int32Array(2 * due.length), said = { letter: this.number, frame: world.frame }
    due.forEach((cell, i) => {
      pairs[2 * i] = cell
      pairs[2 * i + 1] = this.cells[cell] = stateOf(world, cell, this.player)
      this.turned.set(cell, said)
    })
    return pairs
  }

  /** The thing that he means by a name, when he had this letter. A name that has since gone to another means nobody. */
  meant(name: number, letter: number): number {
    const known = this.byName[name]
    return known && known.since >= 0 && known.since <= letter ? known.id : 0
  }
}

const UNSAID = { letter: -1, frame: 0 }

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
  const place = Math.max(Math.abs(row[F.X]! - ahead(sent, frames, 0)), Math.abs(row[F.Y]! - ahead(sent, frames, 1)), Math.abs(row[F.HIGH]! - sent[F.HIGH]!)) / PLACE
  const turn = Math.abs(((row[F.ANGLE]! - sent[F.ANGLE]! + 1.5 * TURN) % TURN) - TURN / 2) / (TURN / 180) + Math.abs(((row[F.TURRET]! - sent[F.TURRET]! + 384) % 256) - 128) / (256 / 90)
  let want = place / TOLERANCE[zone]! + turn / (zone === 0 ? 3 : 20)
  if (frames >= WAIT[zone]!) {
    for (let field: number = F.HEALTH; field < FIELDS; field++) if (row[field] !== sent[field]) want++
    // Whoever has stopped must not go on there.
    if ((row[F.SPEED] === 0) !== (sent[F.SPEED] === 0)) want++
  }
  return want
}

