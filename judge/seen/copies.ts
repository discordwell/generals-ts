import type { View } from '../../src/seen/host.ts'
import { NOBODY, SET, World } from '../../src/seen/world.ts'

/** The same game several times side by side, each with players of its own: what 64 cost while the engine has places for eight. */
export function copiesOf(one: World, views: readonly View[], players: number, copies: number): { world: World; views: View[] } {
  const world = new World(), wide = Math.ceil(Math.sqrt(copies)), { cellsWide, cellsHigh, count } = one, size = one.across / Math.max(cellsWide, cellsHigh), cellsOf = one.cellsFrom[count]!
  world.frame = one.frame
  world.names = one.names
  world.cellsWide = cellsWide * wide
  world.cellsHigh = cellsHigh * Math.ceil(copies / wide)
  world.across = Math.max(world.cellsWide, world.cellsHigh) * size
  world.clear = new Uint32Array(SET * world.cellsWide * world.cellsHigh)
  world.explored = new Uint32Array(world.clear.length)
  world.count = copies * count
  world.room(world.count, copies * cellsOf)
  const all: View[] = []
  for (let copy = 0; copy < copies; copy++) {
    const cellX = copy % wide * cellsWide, cellY = Math.floor(copy / wide) * cellsHigh, first = copy * players, from = copy * count
    const cellOf = (cell: number): number => (cellY + Math.floor(cell / cellsWide)) * world.cellsWide + cellX + cell % cellsWide
    const shift = (sets: Uint32Array, to: Uint32Array, at: number, cell: number): void => {
      const set = BigInt(sets[SET * at]!) << BigInt(first)
      to[SET * cell]! |= Number(set & 0xffffffffn)
      to[SET * cell + 1]! |= Number(set >> 32n & 0xffffffffn)
    }
    for (const name of ['marks', 'look', 'seemsLook', 'outfit', 'seemsOutfit', 'high', 'angle', 'turret', 'pitch', 'speed', 'drift', 'climb', 'health', 'built', 'level', 'task', 'load', 'progress', 'seemsTask', 'seemsLoad'] as const) world[name].set(one[name].subarray(0, count) as never, from)
    world.conditions.set(one.conditions.subarray(0, 4 * count), 4 * from)
    world.seemsConditions.set(one.seemsConditions.subarray(0, 4 * count), 4 * from)
    for (let i = 0; i < count; i++) {
      world.id[from + i] = one.id[i]! * copies + copy
      world.owner[from + i] = one.owner[i] === NOBODY ? NOBODY : one.owner[i]! + first
      world.seemsOwner[from + i] = one.seemsOwner[i] === NOBODY ? NOBODY : one.seemsOwner[i]! + first
      world.x[from + i] = one.x[i]! + cellX * size
      world.y[from + i] = one.y[i]! + cellY * size
      world.holder[from + i] = one.holder[i]! < 0 ? -1 : one.holder[i]! + from
      world.cellsFrom[from + i] = copy * cellsOf + one.cellsFrom[i]!
    }
    for (let n = 0; n < cellsOf; n++) world.cells[copy * cellsOf + n] = cellOf(one.cells[n]!)
    for (let cell = 0; cell < cellsWide * cellsHigh; cell++) {
      if (one.clear[SET * cell]) shift(one.clear, world.clear, cell, cellOf(cell))
      if (one.explored[SET * cell]) shift(one.explored, world.explored, cell, cellOf(cell))
    }
    for (const cell of one.turned) world.turned.push(cellOf(cell))
    for (let player = 0; player < players; player++) {
      shift(one.allies, world.allies, player, first + player)
      world.facts.push(one.facts[player]!)
      all.push({ ...views[player]!, x: views[player]!.x + cellX * size, y: views[player]!.y + cellY * size })
    }
    for (const event of one.events) world.events.push({ ...event, x: event.x + cellX * size, y: event.y + cellY * size, cell: event.cell < 0 ? -1 : cellOf(event.cell), things: event.things.map(thing => thing < 0 ? -1 : thing + from), player: event.player === NOBODY ? NOBODY : event.player + first })
  }
  world.cellsFrom[world.count] = copies * cellsOf
  world.see()
  return { world, views: all }
}
