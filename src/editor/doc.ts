// The map that is being edited, and each deed that was done to it, with the way back. The page has one, and the worker that shows the map has another, which hears the same deeds.

import type { Ground, Lights, Lists, MapData, Props } from './map.ts'

type OfList = { [K in keyof Lists]: { readonly in: K; readonly was: Lists[K] | null; readonly is: Lists[K] | null } }[keyof Lists]
/** The numbers of a piece of the ground, `wide` by as many rows as that gives, from the corner `at` on */
export type Cells = 'heights' | 'tiles' | 'blends' | 'thirds' | 'cliffs'
type Numbers = Uint8Array | Int16Array | Uint16Array
export interface OfCells { readonly in: 'cells'; readonly of: Cells; readonly at: number; readonly wide: number; readonly was: Numbers; readonly is: Numbers }
/** What of the ground is no list of cells: its textures and the kinds of edges, and all of it for a map that gets another size */
export type OfGround = { readonly in: 'ground'; readonly was: Partial<Ground>; readonly is: Partial<Ground> }
export type Change = OfList | OfCells | OfGround | { readonly in: 'world'; readonly was: Props; readonly is: Props } | { readonly in: 'lights'; readonly was: Lights; readonly is: Lights }
/** One step of undo. `name` is for people: 'Move 3 things'. */
export interface Deed { readonly name: string; readonly changes: readonly Change[] }

const isOfList = (change: Change): change is OfList => !['cells', 'ground', 'world', 'lights'].includes(change.in)
const back = (change: Change): Change => ({ ...change, was: change.is, is: change.was }) as Change
/** The same deed the other way round */
export const undone = ({ name, changes }: Deed): Deed => ({ name, changes: changes.map(back).reverse() })

/** Does it to the map. Lists of the ground are changed in place, all else gets a new value, so whoever holds an old one has it as it was. */
export function change(map: MapData, all: readonly Change[]): void {
  for (const one of all) {
    if (one.in === 'world') map.world = one.is
    else if (one.in === 'lights') map.lights = one.is
    else if (one.in === 'ground') map.ground = { ...map.ground, ...one.is }
    else if (one.in === 'cells') {
      const to = map.ground[one.of], rows = one.is.length / one.wide
      for (let row = 0; row < rows; row++) to.set(one.is.subarray(row * one.wide, (row + 1) * one.wide), one.at + row * map.ground.width)
    } else {
      const list = map[one.in] as Map<number, unknown>, { was, is } = one
      if (is) list.set(is.id, is)
      else list.delete(was!.id)
    }
  }
}
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
/** What made `is` out of `was`, done to `now` */
function onto(now: unknown, was: unknown, is: unknown): unknown {
  if (now === was || is === was) return is === was ? now : is
  if (!isRecord(now) || !isRecord(was) || !isRecord(is)) return is
  const all = { ...now }
  for (const key of new Set([...Object.keys(was), ...Object.keys(is)])) {
    if (!(key in is)) delete all[key]
    else if (is[key] !== was[key]) all[key] = onto(now[key], was[key], is[key])
  }
  return all
}
/** A change that was made out of something older than what stands there now. It says what shall be different, and the rest stays as it has become meanwhile: in the same moment in which somebody presses a button of a panel, the field that he leaves by it says what he wrote there. Null: what it is about is gone. */
function upToDate(map: MapData, one: Change): Change | null {
  if (!isOfList(one) || !one.was) return one
  const now = (map[one.in] as ReadonlyMap<number, unknown>).get(one.was.id)
  return now === one.was ? one : now === undefined ? null : { ...one, was: now, is: one.is && onto(now, one.was, one.is) } as Change
}
/** What stands in a list, in the order of the file */
export const inOrder = <T extends { id: number }>(list: ReadonlyMap<number, T>): T[] => [...list.values()].sort((a, b) => a.id - b.id)

/** Whoever wants to know what has changed. `isBack`: it was undone. */
export type Hears = (deed: Deed, by: string) => void

export class MapDoc {
  readonly map: MapData
  /** All that was done, and how many of them count now: behind that is what was undone. */
  readonly deeds: Deed[]
  at: number
  private readonly hearers = new Set<Hears>()
  private last = 0

  constructor(map: MapData, deeds: readonly Deed[] = [], at = deeds.length) {
    this.map = map
    this.deeds = [...deeds]
    this.at = at
    for (const { changes } of this.deeds.slice(0, at)) change(map, changes)
    // A number is never given twice, also not that of one who is gone and may come back.
    for (const list of [map.things, map.areas, map.links, map.sides, map.teams, map.folders, map.scripts, map.texts]) for (const id of list.keys()) this.last = Math.max(this.last, id)
    for (const { changes } of this.deeds) this.learn(changes)
  }

  /** Others give numbers too: the page and the worker have a document each. */
  private learn(changes: readonly Change[]): void { for (const one of changes) if (isOfList(one) && one.is) this.last = Math.max(this.last, one.is.id) }
  /** The number of the next new one in any list */
  newId(): number { return ++this.last }

  /** `by` is who did it, so that he need not hear of it as news: 'stage' for the tools on the map. */
  do(name: string, all: readonly Change[], by = ''): void {
    const changes = all.flatMap(one => upToDate(this.map, one) ?? [])
    if (changes.length === 0) return
    const deed = { name, changes }
    this.learn(changes)
    this.deeds.length = this.at
    this.deeds.push(deed)
    this.at++
    this.tell(deed, by)
  }
  /** The name of what was taken back, or null when nothing was left */
  undo(): string | null {
    const deed = this.deeds[this.at - 1]
    if (!deed) return null
    this.at--
    this.tell(undone(deed), '')
    return deed.name
  }
  redo(): string | null {
    const deed = this.deeds[this.at]
    if (!deed) return null
    this.at++
    this.tell(deed, '')
    return deed.name
  }
  /** Gives the way to stop it */
  hear(hears: Hears): () => void {
    this.hearers.add(hears)
    return () => void this.hearers.delete(hears)
  }
  private tell(deed: Deed, by: string): void {
    change(this.map, deed.changes)
    for (const hears of this.hearers) hears(deed, by)
  }
}
