// What a host knows of one frame, as rows, and who may know what of it. Everything that goes to a player is read from here and nowhere else, so whoever wants to prove that nothing hidden goes out has one door to watch.
// docs/seen-only.md says why each rule is as it is.

/** A set of players has so many words: 64 may play, and the map has some of its own beside them. */
export const SET = 4
export const MOST_PLAYERS = 32 * SET
export type Words = Uint32Array

export const has = (sets: Words, at: number, player: number): boolean => (sets[SET * at + (player >> 5)]! >>> (player & 31) & 1) !== 0
export const add = (sets: Words, at: number, player: number): void => { sets[SET * at + (player >> 5)]! |= 1 << (player & 31) }

export const NOBODY = 255
/** Marks of a thing. */
export const M = {
  /** Stands for ever: whoever has seen it remembers it as it was. */
  BUILDING: 1,
  /** Hidden by its art, and nobody has found it out. */
  HIDDEN: 2,
  /** Inside something that closes around it: only its own side knows that it is there. */
  INSIDE: 4,
  /** Sits on something and is seen with it. */
  RIDES: 8,
  /** Seen by everybody wherever it is. */
  ALWAYS: 16,
  DEAD: 32,
  /** Hidden by its art, but found out: it glows. */
  FOUND: 64,
  SHOT: 128,
  /** Disabled, in four ways that can be seen. */
  OFF: 256,
  /** For its own side: he has come out of a tunnel a short while ago. */
  TUNNEL: 512,
  /** For its own side: a plane has an order, also while it stands in its place. */
  ORDERED: 1024,
} as const

export class World {
  /** In 30ths of a second, whatever steps the rules take. So are speeds. */
  frame = 0
  count = 0
  /** Number of the thing for the host. It never goes out: it says how many there were before. */
  id = new Uint32Array(0)
  marks = new Uint16Array(0)
  owner = new Uint8Array(0)
  /** What it looks like, and what and whose it seems to be for those who are not on its side: a bomb in disguise, a building that is only a front. */
  look = new Uint16Array(0)
  seemsLook = new Uint16Array(0)
  /** By which it differs from others of its kind to look at, and what of that they see who are not on its side */
  outfit = new Uint32Array(0)
  seemsOutfit = new Uint32Array(0)
  seemsOwner = new Uint8Array(0)
  x = new Float32Array(0)
  y = new Float32Array(0)
  /** Above the ground. */
  high = new Float32Array(0)
  angle = new Float32Array(0)
  /** Of its first turret: from where it looks itself, and how far up */
  turret = new Float32Array(0)
  pitch = new Float32Array(0)
  /** In a frame, and from the way it looks to the way it goes. */
  speed = new Float32Array(0)
  drift = new Float32Array(0)
  climb = new Float32Array(0)
  /** Of 1. */
  health = new Float32Array(0)
  built = new Uint8Array(0)
  /** Its rank in the two lowest bits, and above them what is seen of what it has been through: the first six bits of TOLD (src/engine/stories.ts) */
  level = new Uint8Array(0)
  /** What of it is burning, open, firing ...: 128 bits. */
  conditions = new Uint32Array(0)
  /** For who is not on its side: what can be seen of it. A house in which only scouts hide looks empty, and who reloads says so only where his picture does. */
  seemsConditions = new Uint32Array(0)
  /** For its own side alone: what it is doing, what it has left to fire or carries, how far it is with it. */
  task = new Uint16Array(0)
  load = new Uint16Array(0)
  progress = new Uint16Array(0)
  /** The first two as a true one would have them, for whomever a disguise gives for its owner. */
  seemsTask = new Uint16Array(0)
  seemsLoad = new Uint16Array(0)
  /** On which row it rides or in which it is, or -1. */
  holder = new Int32Array(0)
  /** Its cells are cells[cellsFrom[i]] up to cells[cellsFrom[i + 1] - 1]. */
  cellsFrom = new Uint32Array(1)
  cells = new Int32Array(0)

  /** The longer side of the map */
  across = 0
  cellsWide = 0
  cellsHigh = 0
  /** Of each cell, who looks at it now and who has ever seen it. */
  clear: Words = new Uint32Array(0)
  explored: Words = new Uint32Array(0)
  /** The cells of which one of the two has changed for anybody since the last frame. */
  turned: number[] = []
  /** Of each thing who sees it: isSeen for everybody at once. */
  seenBy: Words = new Uint32Array(0)

  /** Of each player: who is on his side, himself too. Whoever only watches is on every side. */
  allies: Words = new Uint32Array(SET * MOST_PLAYERS)
  /** Of each player what only his side knows: money, power ... */
  facts: Int32Array[] = []
  /** What the events and notes of this game name: effects, sounds, weapons, texts ... Each player gets numbers of his own for them, in the order in which he hears of them. */
  names: string[] = []
  events: Event[] = []
  /** What has happened to a thing and goes on: whoever comes to see it is told it then. By row. */
  lasting = new Map<number, readonly Event[]>()
  notes: Note[] = []

  room(count: number, cells: number): void {
    if (this.id.length < count) {
      const size = Math.max(256, 2 * count)
      for (const name of ['id', 'marks', 'owner', 'look', 'seemsLook', 'outfit', 'seemsOutfit', 'seemsOwner', 'x', 'y', 'high', 'angle', 'turret', 'pitch', 'speed', 'drift', 'climb', 'health', 'built', 'level', 'task', 'load', 'progress', 'seemsTask', 'seemsLoad', 'holder'] as const) {
        const old = this[name], grown = new (old.constructor as new (length: number) => typeof old)(size)
        grown.set(old as never)
        Object.assign(this, { [name]: grown })
      }
      const conditions = new Uint32Array(4 * size), seemsConditions = new Uint32Array(4 * size), cellsFrom = new Uint32Array(size + 1)
      conditions.set(this.conditions)
      seemsConditions.set(this.seemsConditions)
      cellsFrom.set(this.cellsFrom)
      this.conditions = conditions
      this.seemsConditions = seemsConditions
      this.cellsFrom = cellsFrom
    }
    if (this.cells.length < cells) {
      const grown = new Int32Array(Math.max(1024, 2 * cells))
      grown.set(this.cells)
      this.cells = grown
    }
  }

  isAlly(player: number, other: number): boolean { return other !== NOBODY && has(this.allies, player, other) }

  /** Does somebody look at one of its cells for him? One is enough, as in the original. */
  isLit(i: number, player: number): boolean {
    for (let at = this.cellsFrom[i]!; at < this.cellsFrom[i + 1]!; at++) if (has(this.clear, this.cells[at]!, player)) return true
    return false
  }

  /** Does this player see the thing in this frame? The one place where that is decided. */
  isSeen(i: number, player: number): boolean {
    const marks = this.marks[i]!
    if (this.isAlly(player, this.owner[i]!)) return true
    if (marks & (M.INSIDE | M.HIDDEN)) return false
    if (marks & M.ALWAYS) return true
    return marks & M.RIDES && this.holder[i]! >= 0 ? this.isSeen(this.holder[i]!, player) : this.isLit(i, player)
  }

  /** isSeen for all things and all players. A thing asks its few cells once, however many players there are. */
  see(): void {
    if (this.seenBy.length < SET * this.count) this.seenBy = new Uint32Array(2 * SET * this.count)
    // Of each player on whose side he is counted, the other way round than `allies`.
    const sides = new Uint32Array(SET * 256)
    for (let player = 0; player < MOST_PLAYERS; player++) for (let other = 0; other < MOST_PLAYERS; other++) if (has(this.allies, player, other)) add(sides, other, player)
    for (let word = 0; word < SET; word++) for (let i = 0; i < this.count; i++) {
      const marks = this.marks[i]!
      let seen = 0
      if (marks & M.ALWAYS) seen = -1
      else if (!(marks & (M.INSIDE | M.HIDDEN))) for (let at = this.cellsFrom[i]!; at < this.cellsFrom[i + 1]!; at++) seen |= this.clear[SET * this.cells[at]! + word]!
      if (marks & (M.INSIDE | M.HIDDEN)) seen = 0
      this.seenBy[SET * i + word] = seen | sides[SET * this.owner[i]! + word]!
    }
    for (let i = 0; i < this.count; i++) if (this.marks[i]! & M.RIDES && this.holder[i]! >= 0 && !(this.marks[i]! & (M.INSIDE | M.HIDDEN | M.ALWAYS))) {
      let on = this.holder[i]!
      while (this.marks[on]! & M.RIDES && this.holder[on]! >= 0) on = this.holder[on]!
      for (let word = 0; word < SET; word++) this.seenBy[SET * i + word] = this.seenBy[SET * on + word]! | sides[SET * this.owner[i]! + word]!
    }
  }

  /** The longest side of a cell */
  get cellSize(): number { return this.across / Math.max(this.cellsWide, this.cellsHigh) }
  cellOf(x: number, y: number, size: number): number {
    const cellX = Math.floor(x / size), cellY = Math.floor(y / size)
    return cellX < 0 || cellY < 0 || cellX >= this.cellsWide || cellY >= this.cellsHigh ? -1 : cellY * this.cellsWide + cellX
  }
}

/** For whom something is that can be seen or heard and is no thing. */
export const FOR = {
  /** Who sees the place */
  PLACE: 0,
  /** Who sees the thing it comes from */
  THING: 1,
  /** Who is on the side of `player` */
  SIDE: 2,
  /** `player` alone */
  ONE: 3,
  /** Everybody, by the rules of the game: then it goes without place and thing. */
  ALL: 4,
} as const

/** A place and how high above the ground. */
export type At = readonly [x: number, y: number, high: number]

export interface Event {
  /** KIND of kinds.ts, and which of this kind: for the kinds in NAMED its place in World.names. */
  kind: number
  number: number
  x: number
  y: number
  high: number
  /** Where it is, as a cell, or -1 */
  cell: number
  /** The rows of the things that it is about, or -1. It comes from the first one. */
  things: readonly number[]
  /** Where a beam or a shot goes. Whoever does not see this place is told how far he sees it go. */
  end: At | null
  /** Anything else that whoever gets it may know. */
  more: readonly number[]
  for: number
  player: number
  /** It must not get lost: it is told until he has it, and comes once. */
  isSure: boolean
}

/** What does not change with each frame and has no place in a row: a list of numbers about a thing or a player. Of each there is one for each kind, and what is gone is no longer in the World. */
export interface Note {
  /** NOTE of kinds.ts */
  kind: number
  /** The row of a thing, or the number of a player */
  about: number
  isOfThing: boolean
  /** FOR.THING is for all who see the thing that it is about. */
  for: number
  player: number
  words: Int32Array
  /** Rows of things, or -1. Behind the words he gets 1 + his name of each, or 0 for whom he does not see. */
  things: readonly number[]
  /** Places in World.names: behind these he gets his numbers for them. */
  names: readonly number[]
}

export function isHeard(world: World, event: Event, player: number): boolean {
  switch (event.for) {
    case FOR.ALL: return true
    case FOR.ONE: return event.player === player
    case FOR.SIDE: return world.isAlly(player, event.player)
    case FOR.THING: if (event.things.length && event.things[0]! >= 0) return has(world.seenBy, event.things[0]!, player) // falls through: whoever is gone was somewhere
    default: return event.cell >= 0 && has(world.clear, event.cell, player)
  }
}
/** A note about a thing goes only to who sees the thing. */
export function mayRead(world: World, note: Note, player: number): boolean {
  return (!note.isOfThing || has(world.seenBy, note.about, player)) && (note.for === FOR.ALL || note.for === FOR.THING || (note.for === FOR.ONE ? note.player === player : note.for === FOR.SIDE && world.isAlly(player, note.player)))
}
