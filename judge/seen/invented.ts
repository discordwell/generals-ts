// A world that is invented here, for tests of src/seen and rust/seen without the game.

import { KIND, NOTE } from '../../src/seen/kinds.ts'
import { outfitOfNumber } from '../../src/engine/outfit.ts'
import { add, FOR, M, NOBODY, SET, World } from '../../src/seen/world.ts'

/** Numbers by chance, the same ones for the same seed */
export function dice(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = Math.imul(state ^ state >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0
    return (Math.imul(state ^ state >>> 13, 0x297a2d39) >>> 0) / 0x100000000
  }
}

export const CELL = 40, WIDE = 40, PLAYERS = 4

/** Four sides, the first two together, walk about, build, hide, get into each other and die. */
export class Invented {
  readonly world = new World()
  private readonly random: () => number
  private readonly things: { id: number; x: number; y: number; angle: number; speed: number; owner: number; look: number; isBuilding: boolean; isHidden: boolean; isFront: boolean; health: number; holder: number; conditions: number }[] = []
  private next = 1

  constructor(seed: number, count: number) {
    this.random = dice(seed)
    const { world } = this
    world.cellsWide = world.cellsHigh = WIDE
    world.names = Array.from({ length: 500 }, (_, i) => `name ${i * 7919 % 500}`)
    world.across = WIDE * CELL
    world.clear = new Uint32Array(SET * WIDE * WIDE)
    world.explored = new Uint32Array(SET * WIDE * WIDE)
    for (let a = 0; a < PLAYERS; a++) for (let b = 0; b < PLAYERS; b++) if (a >> 1 === b >> 1 && (a < 2 || a === b)) add(world.allies, a, b)
    for (let i = 0; i < count; i++) this.make()
  }
  private make(): void {
    const { random } = this, isBuilding = random() < 0.2
    this.things.push({ id: this.next++, x: random() * WIDE * CELL, y: random() * WIDE * CELL, angle: random() * 6.28, speed: isBuilding ? 0 : random() * 2, owner: random() < 0.1 ? NOBODY : Math.floor(random() * PLAYERS), look: Math.floor(random() * 200), isBuilding, isHidden: random() < 0.15, isFront: random() < 0.1, health: 1, holder: 0, conditions: 0 })
    // Two that nobody can tell apart when they come.
    if (random() < 0.1) this.things.push({ ...this.things.at(-1)!, id: this.next++ })
  }
  frame(): World {
    const { world, random } = this
    if (random() < 0.2) this.make()
    for (const thing of this.things) {
      if (random() < 0.03 && !thing.isBuilding) thing.angle += random() - 0.5
      if (random() < 0.02 && !thing.isBuilding) thing.speed = random() < 0.3 ? 0 : random() * 2
      const way = thing.angle + (thing.id % 7 === 0 ? 0.4 : 0)
      thing.x += Math.cos(way) * thing.speed
      thing.y += Math.sin(way) * thing.speed
      if (thing.x < 0 || thing.y < 0 || thing.x >= WIDE * CELL || thing.y >= WIDE * CELL) thing.angle += 2
      if (random() < 0.05) thing.conditions ^= 1 << Math.floor(random() * 30)
      if (random() < 0.05) thing.health -= random() * 0.2
      if (random() < 0.01) thing.isHidden = !thing.isHidden
      if (random() < 0.01 && !thing.isBuilding) thing.holder = thing.holder ? 0 : this.things.find(other => other !== thing && other.owner === thing.owner && !other.holder && !this.things.some(third => third.holder === thing.id))?.id ?? 0
    }
    for (let i = this.things.length - 1; i >= 0; i--) if (this.things[i]!.health <= 0) this.things.splice(i, 1)
    const { things } = this
    for (const thing of things) if (thing.holder && !things.some(({ id }) => id === thing.holder)) thing.holder = 0

    world.frame++
    world.count = things.length
    world.room(things.length, 4 * things.length)
    const clear = world.clear.slice(), explored = world.explored.slice()
    world.clear.fill(0)
    let cells = 0
    things.forEach((thing, i) => {
      const isInside = thing.holder !== 0 && thing.id % 2 === 0
      world.id[i] = thing.id
      world.owner[i] = thing.owner
      world.look[i] = thing.look
      world.seemsLook[i] = thing.isFront ? 201 : thing.look
      world.outfit[i] = outfitOfNumber(thing.id)
      world.seemsOutfit[i] = world.outfit[i]! ^ (thing.isFront ? 85 : 0)
      world.seemsOwner[i] = thing.isFront ? thing.id % 3 === 0 ? 0 : 3 : thing.owner
      world.marks[i] = (thing.isBuilding ? M.BUILDING : 0) | (thing.isHidden ? M.HIDDEN : 0) | (thing.holder ? isInside ? M.INSIDE : M.RIDES : 0)
      // Planes come from outside the map.
      world.x[i] = thing.x + (thing.id % 11 === 0 ? 0.4 * WIDE * CELL : 0)
      world.y[i] = thing.y - (thing.id % 13 === 0 ? 0.4 * WIDE * CELL : 0)
      world.angle[i] = thing.angle
      world.pitch[i] = thing.health
      world.speed[i] = thing.speed
      world.health[i] = thing.health
      world.task[i] = thing.id
      world.seemsTask[i] = thing.speed === 0 ? 0 : 1
      world.seemsLoad[i] = thing.look
      world.conditions[4 * i] = thing.conditions
      world.seemsConditions[4 * i] = thing.conditions & 0xfffff
      world.drift[i] = thing.id % 7 === 0 ? 0.4 : 0
      world.holder[i] = thing.holder ? things.findIndex(({ id }) => id === thing.holder) : -1
      world.cellsFrom[i] = cells
      const cell = world.cellOf(thing.x, thing.y, CELL)
      if (cell >= 0 && !thing.holder) {
        world.cells[cells++] = cell
        if (thing.isBuilding && cell % WIDE < WIDE - 1) world.cells[cells++] = cell + 1
      }
      if (cell >= 0 && thing.owner !== NOBODY) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const x = cell % WIDE + dx, y = Math.floor(cell / WIDE) + dy
        if (x < 0 || y < 0 || x >= WIDE || y >= WIDE) continue
        for (let player = 0; player < PLAYERS; player++) if (world.isAlly(player, thing.owner)) {
          add(world.clear, y * WIDE + x, player)
          add(world.explored, y * WIDE + x, player)
        }
      }
    })
    world.cellsFrom[things.length] = cells
    world.turned = []
    for (let cell = 0; cell < WIDE * WIDE; cell++) if (clear[SET * cell] !== world.clear[SET * cell] || explored[SET * cell] !== world.explored[SET * cell]) world.turned.push(cell)
    world.facts = Array.from({ length: PLAYERS }, (_, player) => Int32Array.of(1000 + world.frame * (player + 1), player, Math.floor(random() * 3)))
    world.events = Array.from({ length: Math.floor(random() * 4) }, () => {
      const thing = random() < 0.5 ? Math.floor(random() * things.length) : -1, x = random() * WIDE * CELL, y = random() * WIDE * CELL
      const end = random() < 0.3 ? [random() * WIDE * CELL, random() * WIDE * CELL, random() * 30] as const : null, other = random() < 0.2 ? [Math.floor(random() * things.length)] : []
      return {
        kind: [0, 1, 2, KIND.PING][Math.floor(random() * 4)]!, number: Math.floor(random() * 500), x, y, high: random() < 0.2 ? random() * 50 : 0, cell: world.cellOf(x, y, CELL), things: [thing, ...other], end, more: random() < 0.3 ? [Math.floor(random() * 50) - 20, Math.floor(random() * 0x100000000) | 0] : [],
        for: [FOR.PLACE, FOR.THING, FOR.SIDE, FOR.ONE, FOR.ALL][Math.floor(random() * 5)]!, player: Math.floor(random() * PLAYERS), isSure: random() < 0.3,
      }
    })
    world.lasting.clear()
    things.forEach((thing, i) => {
      if (thing.id % 17 === 0) world.lasting.set(i, [{ kind: 24, number: thing.id & 3, x: thing.x, y: thing.y, high: 0, cell: world.cellOf(thing.x, thing.y, CELL), things: [i], end: null, more: [1], for: FOR.THING, player: NOBODY, isSure: true }])
    })
    // Of his own each player knows more, and of everybody he knows one thing.
    world.notes = []
    things.forEach((thing, i) => {
      if (thing.isBuilding) world.notes.push({ kind: NOTE.BOXES, about: i, isOfThing: true, for: FOR.THING, player: NOBODY, words: Int32Array.of((world.frame + thing.id) >> 5), things: [], names: [] })
      if (thing.owner === NOBODY) return
      world.notes.push({ kind: 0, about: i, isOfThing: true, for: FOR.ONE, player: thing.owner, words: Int32Array.of(thing.conditions, thing.id, -5, thing.isHidden ? 1 : 0), things: [Math.floor(i / 2), -1], names: [] })
      if (thing.id % 5 === 0) world.notes.push({ kind: 9, about: i, isOfThing: true, for: FOR.THING, player: NOBODY, words: Int32Array.of(thing.look), things: [], names: [] })
      if (thing.isBuilding && world.frame % 300 > 100) world.notes.push({ kind: 1, about: i, isOfThing: true, for: FOR.SIDE, player: thing.owner, words: Int32Array.from({ length: world.frame % 7 }, (_, n) => (world.frame >> 3) * n), things: [], names: [thing.id % 500, 3] })
    })
    for (let player = 0; player < PLAYERS; player++) world.notes.push({ kind: 7, about: player, isOfThing: false, for: FOR.ALL, player, words: Int32Array.of(world.frame >> 6, player), things: [], names: [] })
    world.see()
    return world
  }
}
