// The proof that nothing hidden goes out: a second host is given another world, in which everything is the same that this player may know and all the rest is different. If his letters are the same to the last bit, then nothing of
// the rest is in them: no place, no number, no order, no length.

import { OUTFITS } from '../../src/formats/traits.ts'
import { KIND } from '../../src/seen/kinds.ts'
import { type Event, FOR, has, isHeard, M, MOST_PLAYERS, mayRead, NOBODY, SET, World } from '../../src/seen/world.ts'

export type Random = () => number

/** What a player may know, said apart from the host. In a test with the engine the engine says it. */
export type Allowed = (i: number) => boolean

/** The numbers of things in the other world: each has another one, for the whole game, and who is older cannot be seen by it. */
export class Numbers {
  private readonly of = new Map<number, number>()
  private readonly used = new Set<number>([0])
  private readonly random: Random
  private readonly back = new Map<number, number>()
  constructor(random: Random) { this.random = random }
  /** Its number in the first world, for the lot between two that nobody can tell apart. */
  original(other: number): number { return this.back.get(other) ?? other }
  get(id: number): number {
    let other = this.of.get(id)
    while (other === undefined) {
      const drawn = 1 + Math.floor(this.random() * 0x3fffffff)
      if (this.used.has(drawn)) continue
      this.used.add(drawn)
      this.of.set(id, other = drawn)
      this.back.set(drawn, id)
    }
    return other
  }
}

export function otherWorld(world: World, player: number, allowed: Allowed, numbers: Numbers, random: Random): World {
  const other = new World(), pick = (count: number): number => Math.floor(random() * count)
  const { cellsWide, cellsHigh, across } = world
  Object.assign(other, { frame: world.frame, cellsWide, cellsHigh, across, turned: [...world.turned], allies: world.allies.slice() })

  // What others see and know is theirs.
  other.clear = world.clear.slice()
  other.explored = world.explored.slice()
  for (let n = 0; n < 40; n++) {
    const cell = pick(cellsWide * cellsHigh), someone = pick(MOST_PLAYERS)
    if (someone !== player) (other.clear[SET * cell + (someone >> 5)]! ^= 1 << (someone & 31))
  }
  for (let n = 0; n < 20; n++) other.turned.push(pick(cellsWide * cellsHigh))
  other.turned = [...new Set(other.turned)].sort(() => random() - 0.5)
  other.facts = world.facts.map((facts, i) => i === player ? facts : facts?.map(() => pick(100000)))

  // Rows in another order, some of the hidden ones missing, some twice, all of them different.
  const rows: { from: number; isHidden: boolean }[] = [], holders = new Set(world.holder.subarray(0, world.count))
  for (let i = 0; i < world.count; i++) {
    const isHidden = !allowed(i)
    if (isHidden && world.holder[i]! < 0 && !holders.has(i) && random() < 0.3) continue
    rows.push({ from: i, isHidden })
    if (isHidden && random() < 0.2) rows.push({ from: -1 - i, isHidden })
  }
  for (let i = rows.length - 1; i > 0; i--) {
    const j = pick(i + 1), row = rows[i]!
    rows[i] = rows[j]!
    rows[j] = row
  }
  other.count = rows.length
  other.room(rows.length, world.cells.length * 2)
  const at = new Map(rows.map(({ from }, i) => [from, i]))
  let cells = 0
  rows.forEach(({ from, isHidden }, to) => {
    const i = from < 0 ? -1 - from : from
    for (const name of ['marks', 'owner', 'look', 'seemsLook', 'outfit', 'seemsOutfit', 'seemsOwner', 'x', 'y', 'high', 'angle', 'turret', 'pitch', 'speed', 'drift', 'climb', 'health', 'built', 'level', 'task', 'load', 'progress', 'seemsTask', 'seemsLoad'] as const) other[name][to] = world[name][i]!
    for (let n = 0; n < 4; n++) {
      other.conditions[4 * to + n] = world.conditions[4 * i + n]!
      other.seemsConditions[4 * to + n] = world.seemsConditions[4 * i + n]!
    }
    other.id[to] = from < 0 ? numbers.get(-1 - world.id[i]!) : numbers.get(world.id[i]!)
    other.holder[to] = world.holder[i]! < 0 ? -1 : at.get(world.holder[i]!) ?? -1
    other.cellsFrom[to] = cells
    for (let n = world.cellsFrom[i]!; n < world.cellsFrom[i + 1]!; n++) other.cells[cells++] = world.cells[n]!
    if (world.owner[i] !== player) {
      other.task[to] = pick(60000)
      other.load[to] = pick(60000)
      other.progress[to] = pick(60000)
    }
    if (world.owner[i] === player || world.seemsOwner[i] !== player) {
      other.seemsTask[to] = pick(60000)
      other.seemsLoad[to] = pick(60000)
    }
    if (isHidden) change(other, to)
    else if (!world.isAlly(player, world.owner[i]!)) {
      // Of what he sees he sees the front only.
      other.look[to] = pick(900)
      for (let n = 0; n < 4; n++) other.conditions[4 * to + n] = pick(0x100000000)
      // Whose it is in truth he does not know, and its health in the steps of those to whom it seems to belong.
      const steps = world.isAlly(player, world.seemsOwner[i]!) ? 255 : 32
      if (world.seemsOwner[i] !== NOBODY) other.owner[to] = stranger(world.owner[i]!)
      other.health[to] = Math.max(1e-6, (Math.ceil(world.health[i]! * steps) - 0.02 - 0.9 * random()) / steps)
      if (world.health[i] === 0) other.health[to] = 0
    }
  })
  other.cellsFrom[rows.length] = cells
  other.events = world.events.flatMap(event => {
    if (isHeard(world, event, player)) return { ...there(event), player: event.for === FOR.ALL ? pick(8) : event.player }
    return random() < 0.5 ? [] : { ...event, things: [], more: [pick(100)], for: FOR.PLACE, number: pick(Math.max(1, world.names.length)), cell: darkCell(), x: random() * across, y: random() * across }
  }).sort(() => random() - 0.5)
  other.names = world.names
  for (const [i, events] of world.lasting) if (at.has(i)) other.lasting.set(at.get(i)!, events.map(there))
  other.notes = world.notes.flatMap(note => {
    const isHis = mayRead(world, note, player), about = note.isOfThing ? at.get(note.about) : note.about
    return about === undefined ? [] : isHis ? { ...note, about, things: note.things.map(thing => thing < 0 ? -1 : at.get(thing) ?? -1) } : random() < 0.3 ? [] : { ...note, about, words: note.words.map(() => pick(0x40000000)), things: [], names: note.names.map(() => pick(world.names.length)) }
  }).sort(() => random() - 0.5)
  other.see()
  return other

  /** The same for him. A shot that goes out of his sight may go farther, and somebody may have found others whom he does not see. */
  function there(event: Event): Event {
    const { x, y, high, end } = event, cell = end ? world.cellOf(end[0], end[1], world.cellSize) : 0, isHis = event.for === FOR.SIDE || event.for === FOR.ONE || (cell >= 0 && has(world.clear, cell, player))
    return { ...event, end: end && !isHis ? [x + 2 * (end[0] - x), y + 2 * (end[1] - y), high + 2 * (end[2] - high)] : end, things: [...event.things.map(thing => thing < 0 ? -1 : at.get(thing) ?? -1), ...(event.kind === KIND.PING ? new Array<number>(pick(3)).fill(-1) : [])] }
  }
  function stranger(owner: number): number {
    for (let n = 0; n < 20; n++) {
      const someone = pick(MOST_PLAYERS)
      if (!world.isAlly(player, someone)) return someone
    }
    return owner
  }
  function darkCell(): number {
    for (let n = 0; n < 200; n++) {
      const cell = pick(cellsWide * cellsHigh)
      if (!has(world.clear, cell, player)) return cell
    }
    return -1
  }
  /** Another thing somewhere else, as hidden as this one. */
  function change(to: World, row: number): void {
    const inTheDark = to.cellsFrom[row] === cells || !Array.from(to.cells.subarray(to.cellsFrom[row], cells)).some(cell => has(world.clear, cell, player))
    if (inTheDark && !(to.marks[row]! & M.ALWAYS)) {
      to.marks[row] = to.marks[row]! ^ (random() < 0.3 && to.holder[row]! < 0 ? M.HIDDEN : 0) ^ (random() < 0.1 ? M.DEAD : 0)
      cells = to.cellsFrom[row]!
      for (let left = random() < 0.1 ? 0 : 1 + pick(3); left > 0; left--) {
        const cell = darkCell()
        if (cell >= 0) to.cells[cells++] = cell
      }
    }
    to.owner[row] = stranger(to.owner[row]!)
    to.seemsOwner[row] = pick(64)
    to.look[row] = pick(900)
    to.seemsLook[row] = pick(900)
    to.outfit[row] = pick(OUTFITS)
    to.seemsOutfit[row] = pick(OUTFITS)
    to.x[row] = random() * across
    to.y[row] = random() * across
    to.high[row] = random() * 50
    to.angle[row] = random() * 6
    to.turret[row] = random() * 6
    to.pitch[row] = random()
    to.speed[row] = random() * 3
    to.drift[row] = random()
    to.health[row] = random()
    to.built[row] = pick(100)
    to.level[row] = pick(4)
    to.task[row] = pick(60000)
    for (let n = 0; n < 4; n++) to.conditions[4 * row + n] = to.seemsConditions[4 * row + n] = pick(0x100000000)
  }
}
