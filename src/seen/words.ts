// A World as words of 32 bits, as rust/seen/src/words.rs writes and reads it: so a test can hold the host in Rust against this one over the same worlds, and the proof (judge/seen/hidden.ts) looks at what the engine in Rust gives.

import { textOf, wordsOf } from './kinds.ts'
import { type Event, type Note, SET, World } from './world.ts'

const float = new Float32Array(1), bits = new Int32Array(float.buffer)
const bitsOf = (value: number): number => { float[0] = value; return bits[0]! }

/** Cells only where they have turned, all of them in the first World of a game. So many names have been put before. */
export function putWorld(world: World, to: number[], names = 0): void {
  const sets = (from: Uint32Array, at: number): void => { for (let n = 0; n < SET; n++) to.push(from[SET * at + n]! | 0) }
  to.push(world.frame, world.count, world.cellsWide, world.cellsHigh, bitsOf(world.across), world.turned.length)
  for (const cell of world.turned) {
    to.push(cell)
    sets(world.clear, cell)
    sets(world.explored, cell)
  }
  const players = Math.ceil((world.allies.findLastIndex(word => word !== 0) + 1) / SET)
  to.push(players)
  for (let player = 0; player < players; player++) sets(world.allies, player)
  for (let i = 0; i < world.count; i++) {
    to.push(world.id[i]! | 0, world.marks[i]!, world.owner[i]!, world.look[i]!, world.seemsLook[i]!, world.seemsOwner[i]!, world.outfit[i]!, world.seemsOutfit[i]!, world.built[i]!, world.level[i]!, world.task[i]!, world.load[i]!, world.progress[i]!, world.seemsTask[i]!, world.seemsLoad[i]!, world.holder[i]!)
    for (const name of FLOATS) to.push(bitsOf(world[name][i]!))
    for (let n = 0; n < 4; n++) to.push(world.conditions[4 * i + n]! | 0)
    for (let n = 0; n < 4; n++) to.push(world.seemsConditions[4 * i + n]! | 0)
    to.push(world.cellsFrom[i + 1]! - world.cellsFrom[i]!, ...world.cells.subarray(world.cellsFrom[i], world.cellsFrom[i + 1]))
  }
  to.push(world.facts.length)
  for (const facts of world.facts) to.push(facts?.length ?? 0, ...(facts ?? []))
  to.push(world.names.length - names)
  for (const name of world.names.slice(names)) to.push(...wordsOf(name))
  const events = (all: readonly Event[]): void => {
    to.push(all.length)
    for (const { kind, number, x, y, high, cell, things, end, more, for: who, player, isSure } of all) {
      to.push(kind, number, bitsOf(x), bitsOf(y), bitsOf(high), cell, things.length, ...things, end ? 1 : 0)
      if (end) to.push(...end.map(bitsOf))
      to.push(more.length, ...more, who, player, isSure ? 1 : 0)
    }
  }
  events(world.events)
  to.push(world.lasting.size)
  for (const [i, all] of world.lasting) {
    to.push(i)
    events(all)
  }
  to.push(world.notes.length)
  for (const { kind, about, isOfThing, for: who, player, words, things, names } of world.notes) to.push(kind, about, isOfThing ? 1 : 0, who, player, words.length, ...words, things.length, ...things, names.length, ...names)
}
const FLOATS = ['x', 'y', 'high', 'angle', 'turret', 'pitch', 'speed', 'drift', 'climb', 'health'] as const

/** The next World out of these words, over the one before. It gives back where the words behind it begin. */
export function takeWorld(world: World, from: Int32Array, at = 0): number {
  const floats = new Float32Array(from.buffer, from.byteOffset, from.length), next = (): number => from[at++]!, float = (): number => floats[at++]!, flag = (): boolean => next() !== 0
  const list = <T>(one: () => T): T[] => Array.from({ length: next() }, one)
  world.frame = next()
  world.count = next()
  world.cellsWide = next()
  world.cellsHigh = next()
  world.across = float()
  const cells = world.cellsWide * world.cellsHigh
  if (world.clear.length !== SET * cells) {
    world.clear = new Uint32Array(SET * cells)
    world.explored = new Uint32Array(SET * cells)
  }
  const sets = (to: Uint32Array, place: number): void => { for (let n = 0; n < SET; n++) to[SET * place + n] = next() }
  world.turned = list(() => {
    const cell = next()
    sets(world.clear, cell)
    sets(world.explored, cell)
    return cell
  })
  world.allies.fill(0)
  for (let player = 0, players = next(); player < players; player++) sets(world.allies, player)
  world.room(world.count, 0)
  let count = 0
  for (let i = 0; i < world.count; i++) {
    for (const name of ['id', 'marks', 'owner', 'look', 'seemsLook', 'seemsOwner', 'outfit', 'seemsOutfit', 'built', 'level', 'task', 'load', 'progress', 'seemsTask', 'seemsLoad', 'holder'] as const) world[name][i] = next()
    for (const name of FLOATS) world[name][i] = float()
    for (let n = 0; n < 4; n++) world.conditions[4 * i + n] = next()
    for (let n = 0; n < 4; n++) world.seemsConditions[4 * i + n] = next()
    world.cellsFrom[i] = count
    const touched = next()
    world.room(0, count + touched)
    for (let n = 0; n < touched; n++) world.cells[count++] = next()
  }
  world.cellsFrom[world.count] = count
  world.facts = list(() => Int32Array.from(list(next)))
  for (let left = next(); left > 0; left--) {
    const long = from[at]!
    world.names.push(textOf(from.subarray(at, at + 1 + Math.ceil(long / 4))))
    at += 1 + Math.ceil(long / 4)
  }
  const events = (): Event[] => list(() => ({
    kind: next(), number: next(), x: float(), y: float(), high: float(), cell: next(), things: list(next), end: flag() ? [float(), float(), float()] : null, more: list(next), for: next(), player: next(), isSure: flag(),
  }))
  world.events = events()
  world.lasting = new Map(list((): [number, Event[]] => [next(), events()]))
  world.notes = list((): Note => ({ kind: next(), about: next(), isOfThing: flag(), for: next(), player: next(), words: Int32Array.from(list(next)), things: list(next), names: list(next) }))
  world.see()
  return at
}
