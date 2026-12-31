// What a host knows of one frame, as rows, and who may know what of it. Everything that goes to a player is read from here and nowhere else, so whoever wants to prove that nothing hidden goes out has one door to watch.
// docs/seen-only.md says why each rule is as it is.

/** A set of players, 64 of them: two words. */
export type Words = Uint32Array

export const has = (sets: Words, at: number, player: number): boolean => (sets[2 * at + (player >> 5)]! >>> (player & 31) & 1) !== 0
export const add = (sets: Words, at: number, player: number): void => { sets[2 * at + (player >> 5)]! |= 1 << (player & 31) }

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
} as const

export class World {
  frame = 0
  count = 0
  /** Number of the thing for the host. It never goes out: it says how many there were before. */
  id = new Uint32Array(0)
  marks = new Uint16Array(0)
  owner = new Uint8Array(0)
  /** What it looks like, and what and whose it seems to be for those who are not on its side: a bomb in disguise, a building that is only a front. */
  look = new Uint16Array(0)
  seemsLook = new Uint16Array(0)
  seemsOwner = new Uint8Array(0)
  x = new Float32Array(0)
  y = new Float32Array(0)
  /** Above the ground. */
  high = new Float32Array(0)
  angle = new Float32Array(0)
  turret = new Float32Array(0)
  /** In a frame, and from the way it looks to the way it goes. */
  speed = new Float32Array(0)
  drift = new Float32Array(0)
  climb = new Float32Array(0)
  /** Of 1. */
  health = new Float32Array(0)
  built = new Uint8Array(0)
  level = new Uint8Array(0)
  /** What of it is burning, open, firing ...: 128 bits. */
  conditions = new Uint32Array(0)
  /** The same for who is not on its side: a house in which only scouts hide looks empty. */
  seemsConditions = new Uint32Array(0)
  /** For its own side alone: what it is doing, what it has left to fire or carries, how far it is with it. */
  task = new Uint16Array(0)
  load = new Uint16Array(0)
  progress = new Uint16Array(0)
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
  allies: Words = new Uint32Array(128)
  /** Of each player what only his side knows: money, power ... */
  facts: Int32Array[] = []
  events: Event[] = []

  room(count: number, cells: number): void {
    if (this.id.length < count) {
      const size = Math.max(256, 2 * count)
      for (const name of ['id', 'marks', 'owner', 'look', 'seemsLook', 'seemsOwner', 'x', 'y', 'high', 'angle', 'turret', 'speed', 'drift', 'climb', 'health', 'built', 'level', 'task', 'load', 'progress', 'holder'] as const) {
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
    if (this.seenBy.length < 2 * this.count) this.seenBy = new Uint32Array(4 * this.count)
    // Of each player on whose side he is counted, the other way round than `allies`.
    const sides = new Uint32Array(2 * 256)
    for (let player = 0; player < 64; player++) for (let other = 0; other < 64; other++) if (has(this.allies, player, other)) add(sides, other, player)
    for (let word = 0; word < 2; word++) for (let i = 0; i < this.count; i++) {
      const marks = this.marks[i]!
      let seen = 0
      if (marks & M.ALWAYS) seen = -1
      else if (!(marks & (M.INSIDE | M.HIDDEN))) for (let at = this.cellsFrom[i]!; at < this.cellsFrom[i + 1]!; at++) seen |= this.clear[2 * this.cells[at]! + word]!
      if (marks & (M.INSIDE | M.HIDDEN)) seen = 0
      this.seenBy[2 * i + word] = seen | sides[2 * this.owner[i]! + word]!
    }
    for (let i = 0; i < this.count; i++) if (this.marks[i]! & M.RIDES && this.holder[i]! >= 0 && !(this.marks[i]! & (M.INSIDE | M.HIDDEN | M.ALWAYS))) {
      let on = this.holder[i]!
      while (this.marks[on]! & M.RIDES && this.holder[on]! >= 0) on = this.holder[on]!
      for (let word = 0; word < 2; word++) this.seenBy[2 * i + word] = this.seenBy[2 * on + word]! | sides[2 * this.owner[i]! + word]!
    }
  }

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

export interface Event {
  kind: number
  number: number
  x: number
  y: number
  /** Where it is, as a cell, or -1 */
  cell: number
  /** The row of the thing from which it comes, or -1 */
  thing: number
  for: number
  player: number
}

export function isHeard(world: World, event: Event, player: number): boolean {
  switch (event.for) {
    case FOR.ALL: return true
    case FOR.ONE: return event.player === player
    case FOR.SIDE: return world.isAlly(player, event.player)
    case FOR.THING: if (event.thing >= 0) return world.isSeen(event.thing, player) // falls through: whoever is gone was somewhere
    default: return event.cell >= 0 && has(world.clear, event.cell, player)
  }
}
