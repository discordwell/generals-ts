// What somebody has changed on a map of the game, and nothing else of it: only that is passed on (docs/campaigns.md). Whoever gets it makes the map whole again out of his own copy of the game.
//
// Nothing of the old map stands in here. What is gone or changed is named by its number and its print, a sum of what it says. Where something new speaks of what was there, as a sentence of a group that the map has, the print of that
// name stands in its place, and a text that was changed has only the new pieces. Of the ground there is how much higher a corner lies, and not how high.

import { sha256 } from '../formats/sha256.ts'
import { THEN, WHEN } from './blanks.ts'
import { type Cells, type Change, inOrder } from './doc.ts'
import type { Area, Folder, Ground, Lists, MapData, Script, Side, Team, Text, Thing } from './map.ts'
import { writeMap } from './mapfile.ts'

type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json }
type Entry = readonly [id: number, print: string]
interface OfList { readonly gone: readonly Entry[]; readonly changed: readonly (readonly [...Entry, patch: Json])[]; readonly new: readonly (readonly [id: number, is: Json])[] }
/** Runs of numbers that are others now: from where on, and by how much. `was`: the print of what stands there before */
interface OfCells { readonly was: string; readonly runs: readonly (readonly [at: number, by: readonly number[]])[] }
export interface MapChanges {
  readonly form: 2
  /** The map of the game: its folder, the sum of its unpacked file, and the last number in it */
  readonly of: { readonly map: string; readonly sum: string; readonly last: number }
  /** The sum of what comes out of the same map */
  readonly sum: string
  readonly size: readonly [width: number, height: number]
  readonly cells: Readonly<Partial<Record<Cells | 'closed', OfCells>>>
  /** Patches of the rest of the ground, the properties of the map, and its light */
  readonly rest: Json
  readonly lists: Readonly<Partial<Record<keyof Lists, OfList>>>
  /** Sides and folders that are as they were, and have something new in them */
  readonly used: Readonly<Partial<Record<keyof Lists, readonly Entry[]>>>
}
export const CHANGES = 'changes.json'

const LISTS = ['sides', 'teams', 'folders', 'scripts', 'things', 'areas', 'links', 'texts'] as const satisfies readonly (keyof Lists)[]
const CELLS = ['heights', 'tiles', 'blends', 'thirds', 'cliffs', 'closed'] as const

// ----------------------------------------------------------- prints

const isGroup = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value) && !ArrayBuffer.isView(value)
/** The same words for the same things, in whatever order they stand in it */
const words = (value: unknown): string => Array.isArray(value) ? `[${value.map(words).join()}]` : value instanceof Uint8Array ? `<${value.join()}>`
  : isGroup(value) ? `{${Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => `${key}:${words(value[key])}`).join()}}` : JSON.stringify(value) ?? 'null'
const text = new TextEncoder()
const print = (value: unknown): string => sha256(text.encode(words(value))).slice(0, 12)
/** What a thing says without its numbers, which are others in another edition of the map */
const own = (one: { id: number }): Record<string, unknown> => {
  const { id: _, side: _s, folder: _f, at: _a, ...rest } = one as unknown as Record<string, unknown>
  return rest
}

// ----------------------------------------------------------- what stands in the old map

/** Words of the original's source and of the game's own lists: they say nothing of the map. */
const isCommon = (value: string): boolean => value === '' || /^[<[]/.test(value) || WHEN.has(value) || THEN.has(value)
/** So many letters in a row that stand in a text of the old map are never written down. */
const RUN = 16

type Piece = string | readonly [print: string, at: number, count: number]
/** Every text and every sentence of a map by its print */
class Known {
  readonly parts = new Map<string, unknown>()
  private readonly texts: string[] = []
  /** Where each run of letters stands in them */
  private runs: Map<string, [text: number, at: number][]> | null = null
  constructor(map: MapData) {
    const see = (value: unknown): void => {
      if (typeof value === 'string') {
        if (isCommon(value)) return
        const key = print(value)
        if (!this.parts.has(key) && value.length >= RUN) this.texts.push(value)
        this.parts.set(key, value)
      } else if (Array.isArray(value)) value.forEach(see)
      else if (isGroup(value)) Object.values(value).forEach(see)
    }
    for (const list of LISTS) for (const one of map[list].values()) see(own(one))
    see(map.world)
    for (const { when, then, otherwise } of map.scripts.values()) for (const sentence of [...when.flat(), ...then, ...otherwise]) this.parts.set(print(sentence), sentence)
  }
  private runsOf(): Map<string, [text: number, at: number][]> {
    if (this.runs) return this.runs
    const runs = this.runs = new Map<string, [text: number, at: number][]>()
    this.texts.forEach((text, n) => {
      for (let at = 0; at + RUN <= text.length; at++) {
        const run = text.slice(at, at + RUN), all = runs.get(run)
        if (all) all.push([n, at])
        else runs.set(run, [[n, at]])
      }
    })
    return runs
  }
  /** What is new in a text, and between it what old texts have: where that stands, and not what it says. Null where nothing of it is old. */
  piecesOf(value: string): Piece[] | null {
    const runs = value.length < RUN ? null : this.runsOf(), pieces: Piece[] = []
    let fresh = ''
    for (let at = 0; at < value.length;) {
      let best: [text: string, at: number, count: number] | null = null
      for (const [n, from] of runs?.get(value.slice(at, at + RUN)) ?? []) {
        const old = this.texts[n]!
        let count = RUN
        while (at + count < value.length && from + count < old.length && old[from + count] === value[at + count]) count++
        if (!best || count > best[2]) best = [old, from, count]
      }
      if (!best) {
        fresh += value[at++]
        continue
      }
      if (fresh !== '') pieces.push(fresh)
      fresh = ''
      pieces.push([print(best[0]), best[1], best[2]])
      at += best[2]
    }
    if (pieces.length === 0) return null
    return fresh === '' ? pieces : [...pieces, fresh]
  }
}

// ----------------------------------------------------------- new things, and patches

// A value stands there as it is. In a group with one of these words it is something else: '=' the print of what the old map has, '~' new pieces of a text and where the old ones between them stand, 'u8' bytes, and '{}' a group that has one of these words itself.
const REFERS = '=', NEAR = '~', BYTES = 'u8', GROUP = '{}'
function written(value: unknown, known: Known, isName = false): Json {
  if (typeof value === 'string') {
    if (isName || isCommon(value)) return value
    const key = print(value)
    if (known.parts.has(key)) return { [REFERS]: key }
    const pieces = known.piecesOf(value)
    return pieces ? { [NEAR]: pieces } : value
  }
  if (value instanceof Uint8Array) return { [BYTES]: [...value] }
  if (Array.isArray(value)) return value.map(one => written(one, known))
  if (!isGroup(value)) return (value ?? null) as Json
  const key = print(value)
  if (known.parts.has(key)) return { [REFERS]: key }
  const is = Object.fromEntries(Object.entries(value).map(([key, one]) => [key, written(one, known)]))
  return Object.keys(is).some(key => [REFERS, NEAR, BYTES, GROUP].includes(key)) ? { [GROUP]: is } : is
}
class Lost extends Error {}
function read(json: Json, known: Known): unknown {
  if (Array.isArray(json)) return json.map(one => read(one, known))
  if (!isGroup(json)) return json
  const old = (key: unknown): unknown => {
    if (!known.parts.has(key as string)) throw new Lost()
    return known.parts.get(key as string)
  }
  const { [REFERS]: refers, [NEAR]: near, [BYTES]: bytes, [GROUP]: group } = json as Record<string, Json>
  if (refers !== undefined) return old(refers)
  if (bytes !== undefined) return Uint8Array.from(bytes as number[])
  if (near !== undefined) return (near as readonly Piece[]).map(piece => typeof piece === 'string' ? piece : String(old(piece[0])).slice(piece[1], piece[1] + piece[2])).join('')
  return Object.fromEntries(Object.entries((group ?? json) as Record<string, Json>).map(([key, one]) => [key, read(one, known)]))
}

// A patch is {v: new value}, {o: {key: patch}, d: [keys that are gone]} or {a: [what a list has now: [from, count] of the old one, or {v: new one}, or {p: [which, patch]}]}.
function patch(was: unknown, is: unknown, known: Known): Json {
  if (isGroup(was) && isGroup(is)) {
    const gone = Object.keys(was).filter(key => was[key] !== undefined && is[key] === undefined)
    return { o: Object.fromEntries(Object.keys(is).filter(key => is[key] !== undefined && (was[key] === undefined || !isEqual(was[key], is[key]))).map(key => [key, was[key] === undefined ? { v: written(is[key], known) } : patch(was[key], is[key], known)])), ...gone.length > 0 && { d: gone } }
  }
  if (!Array.isArray(was) || !Array.isArray(is)) return { v: written(is, known) }
  const at = new Map<string, number[]>(), used = new Set<number>(), all: Json[] = []
  was.forEach((one, n) => { const key = words(one); (at.get(key) ?? at.set(key, []).get(key)!).push(n) })
  const keys = is.map(words), still = new Set(keys)
  let next = 0
  keys.forEach((key, n) => {
    const places = at.get(key), last = all.at(-1)
    if (places) {
      const from = places.includes(next) ? next : places[0]!
      if (Array.isArray(last) && (last[0] as number) + (last[1] as number) === from) all[all.length - 1] = [last[0]!, (last[1] as number) + 1]
      else all.push([from, 1])
      next = from + 1
    } else if (next < was.length && !still.has(words(was[next])) && !used.has(next) && isGroup(was[next]) && isGroup(is[n])) {
      // The one that stood here is no longer there: this is what has become of it.
      used.add(next)
      all.push({ p: [next, patch(was[next], is[n], known)] })
      next++
    } else all.push({ v: written(is[n], known) })
  })
  return { a: all }
}
const isEqual = (a: unknown, b: unknown): boolean => a === b || words(a) === words(b)
function patched(was: unknown, json: Json, known: Known): unknown {
  const { v, o, d, a } = json as { v?: Json; o?: Record<string, Json>; d?: string[]; a?: (Json | { v: Json } | { p: [number, Json] })[] }
  if (o !== undefined) {
    if (!isGroup(was)) throw new Lost()
    const is: Record<string, unknown> = { ...was }
    for (const key of d ?? []) delete is[key]
    for (const [key, one] of Object.entries(o)) is[key] = patched(was[key], one, known)
    return is
  }
  if (a === undefined) return read(v ?? null, known)
  if (!Array.isArray(was)) throw new Lost()
  return a.flatMap((one): unknown[] => {
    if (Array.isArray(one)) {
      const [from, count] = one as [number, number]
      if (from + count > was.length) throw new Lost()
      return was.slice(from, from + count)
    }
    const { p, v } = one as { p?: [number, Json]; v?: Json }
    return [p ? patched(was[p[0]], p[1], known) : read(v ?? null, known)]
  })
}

// ----------------------------------------------------------- the whole

type Numbers = Uint8Array | Int16Array | Uint16Array
/** Between two runs there are at least so many that stay. */
const GAP = 4
function cellsOf(was: Numbers, is: Numbers): OfCells | null {
  const runs: [number, number[]][] = []
  for (let n = 0; n < is.length; n++) {
    if (is[n] === was[n]) continue
    let run = runs.at(-1)
    if (!run || n - run[0] - run[1].length >= GAP) runs.push(run = [n, []])
    while (run[0] + run[1].length < n) run[1].push(0)
    run[1].push(is[n]! - was[n]!)
  }
  return runs.length === 0 ? null : { was: wasOf(was, runs), runs }
}
const wasOf = (was: Numbers, runs: OfCells['runs']): string => print(runs.map(([at, by]) => [...was.subarray(at, at + by.length)]))
/** What is no list of cells, and no number that hangs on the edition */
const restOf = ({ ground: { sizes, textures, edgeTextures, blendKinds, cliffKinds }, world, lights }: MapData) => ({ sizes, textures, edgeTextures, blendKinds, cliffKinds, world, lights })
const lastOf = (map: MapData): number => LISTS.reduce((most, list) => [...map[list].keys()].reduce((a, b) => Math.max(a, b), most), 0)

/** What makes the one map of the other. `sumOfOld` is that of the unpacked file of the game's. */
export function changesOf(old: MapData, now: MapData, map: string, sumOfOld: string): MapChanges {
  if (old.ground.width !== now.ground.width || old.ground.height !== now.ground.height) throw new Error('a map of the game keeps its size, or it is another map')
  const known = new Known(old), lists: Partial<Record<keyof Lists, OfList>> = {}
  for (const list of LISTS) {
    const was = old[list] as ReadonlyMap<number, { id: number }>, is = now[list] as ReadonlyMap<number, { id: number }>, gone: Entry[] = [], changed: [number, string, Json][] = [], made: [number, Json][] = []
    for (const [id, one] of was) {
      const other = is.get(id)
      if (!other) gone.push([id, print(own(one))])
      else if (other !== one && !isEqual(other, one)) changed.push([id, print(own(one)), patch(one, other, known)])
    }
    for (const [id, one] of is) if (!was.has(id)) {
      const { id: _, ...rest } = one
      // A thing has its name from the game's list of units, as in any pack.
      made.push([id, list === 'things' ? { ...written(rest, known) as Record<string, Json>, name: (one as unknown as { name: string }).name } : written(rest, known)])
    }
    if (gone.length + changed.length + made.length > 0) lists[list] = { gone, changed, new: made }
  }
  const used = Object.fromEntries((['sides', 'folders'] as const).map(list => {
    const key = list === 'sides' ? 'side' : 'folder', news = [...now.scripts.values(), ...now.folders.values()].filter(one => old.scripts.get(one.id) !== one && old.folders.get(one.id) !== one), ids = new Set(news.map(one => (one as unknown as Record<string, number>)[key] ?? 0))
    return [list, [...ids].filter(id => old[list].has(id) && !lists[list]?.changed.some(([one]) => one === id)).map((id): Entry => [id, print(own(old[list].get(id)!))])]
  }))
  const cells = Object.fromEntries(CELLS.flatMap(name => { const one = cellsOf(old.ground[name], now.ground[name]); return one ? [[name, one]] : [] }))
  const rest = restOf(old), changes: MapChanges = { form: 2, of: { map, sum: sumOfOld, last: lastOf(old) }, sum: '', size: [old.ground.width, old.ground.height], cells, rest: patch(rest, restOf(now), known), lists, used }
  const { made, lacks } = makeWhole(old, changes)
  if (!made || LISTS.some(list => made[list].size !== now[list].size) || !isEqual(restOf(made), restOf(now))) throw new Error(`the changes do not make the map whole again${lacks > 0 ? `: ${lacks} are missing` : ''}`)
  return { ...changes, sum: sumOf(made) }
}
export const sumOf = (map: MapData): string => sha256(writeMap(map))

/** The map with its changes, out of the player's own copy. `lacks`: so many of the `pieces` are not in it, and then there is no map. */
export function makeWhole(old: MapData, changes: MapChanges): { made: MapData | null; lacks: number; pieces: number } {
  const known = new Known(old), { ground } = old, shift = lastOf(old) - changes.of.last, now: { -readonly [K in keyof MapData]: MapData[K] } = { ...old }
  let lacks = 0, pieces = 0
  const attempt = <T>(act: () => T): T | null => {
    pieces++
    try {
      return act()
    } catch (error) {
      if (!(error instanceof Lost)) throw error
      lacks++
      return null
    }
  }
  if (ground.width !== changes.size[0] || ground.height !== changes.size[1]) return { made: null, lacks: 1, pieces: 1 }
  /** Where the things of the other edition are in this one */
  const moved = new Map<number, number>()
  for (const list of LISTS) {
    const all = old[list] as ReadonlyMap<number, { id: number }>, of = changes.lists[list], wanted = [...of?.gone ?? [], ...of?.changed ?? [], ...changes.used[list] ?? []], byPrint = new Map<string, number[]>()
    if (shift !== 0 || wanted.some(([id, key]) => !all.has(id) || print(own(all.get(id)!)) !== key)) for (const [id, one] of all) { const key = print(own(one)); (byPrint.get(key) ?? byPrint.set(key, []).get(key)!).push(id) }
    for (const [id, key] of wanted) attempt(() => {
      const same = all.get(id), found = same && print(own(same)) === key ? id : byPrint.get(key)?.shift()
      if (found === undefined) throw new Lost()
      moved.set(id, found)
    })
  }
  const numberOf = (id: unknown): number => {
    const n = id as number
    if (n === 0) return 0
    if (n > changes.of.last) return n + shift
    if (shift === 0) return n
    const found = moved.get(n)
    if (found === undefined) throw new Lost()
    return found
  }
  /** The side and the folder of a script are numbers too. */
  const placed = (one: Record<string, unknown>): Record<string, unknown> => ({ ...one, ...'side' in one && { side: numberOf(one.side) }, ...'folder' in one && { folder: numberOf(one.folder) } })
  for (const list of LISTS) {
    const of = changes.lists[list]
    if (!of) continue
    const all = new Map(old[list] as ReadonlyMap<number, { id: number }>)
    for (const [id] of of.gone) if (moved.has(id)) all.delete(moved.get(id)!)
    for (const [id, , json] of of.changed) attempt(() => {
      const here = moved.get(id)
      if (here === undefined) return
      const was = all.get(here)!, is = patched(was, json, known) as Record<string, unknown>, { o = {} } = json as { o?: Record<string, Json> }
      all.set(here, { ...is, ...'side' in o && { side: numberOf(is.side) }, ...'folder' in o && { folder: numberOf(is.folder) }, id: here })
    })
    for (const [id, json] of of.new) attempt(() => all.set(id + shift, { ...placed(read(json, known) as Record<string, unknown>), id: id + shift }))
    Object.assign(now, { [list]: all })
  }
  const cells: Partial<Record<(typeof CELLS)[number], Numbers>> = {}
  for (const name of CELLS) {
    const of = changes.cells[name]
    if (of) attempt(() => {
      const was: Numbers = ground[name]
      if (wasOf(was, of.runs) !== of.was) throw new Lost()
      const is = was.slice()
      for (const [at, by] of of.runs) by.forEach((by, n) => { is[at + n] = was[at + n]! + by })
      cells[name] = is
    })
  }
  attempt(() => {
    const before = restOf(old), { world, lights, ...of } = patched(before, changes.rest, known) as typeof before
    now.world = isEqual(world, before.world) ? old.world : world
    now.lights = isEqual(lights, before.lights) ? old.lights : lights
    // What is as it was stays the same object: by that the file is written in its old form (mapfile.ts).
    const same = <K extends keyof typeof of>(key: K): Pick<Ground, K> => ({ [key]: isEqual(of[key], before[key]) ? ground[key] : of[key] }) as Pick<Ground, K>
    now.ground = { ...ground, ...cells as Partial<Ground>, ...same('sizes'), ...same('textures'), ...same('edgeTextures'), ...same('blendKinds'), ...same('cliffKinds') }
  })
  return { made: lacks === 0 ? now : null, lacks, pieces }
}

// ----------------------------------------------------------- a map of the game that somebody has as a file

/** What a thing is called, by which one knows it again though it says something else now */
const NAMES: Partial<Record<keyof Lists, (one: never) => unknown>> = {
  sides: ({ props }: Side) => props.playerName, teams: ({ props }: Team) => props.teamName, folders: ({ name }: Folder) => name, scripts: ({ name }: Script) => name, areas: ({ name }: Area) => name, texts: ({ name }: Text) => name,
  things: ({ props }: Thing) => props.uniqueID ?? props.waypointName,
}
/** Each of `now` with the number that the same one has in the old map. Who came out of a file has numbers of his own, and changesOf() goes by them. */
export function alignedTo(old: MapData, now: MapData): MapData {
  const to = new Map<number, number>()
  let last = Math.max(lastOf(old), lastOf(now))
  for (const list of LISTS) {
    const was = inOrder(old[list] as ReadonlyMap<number, { id: number }>), is = inOrder(now[list] as ReadonlyMap<number, { id: number }>), free = new Set(was.map(({ id }) => id))
    for (const keyOf of [(one: { id: number }): unknown => print(own(one)), NAMES[list] as ((one: { id: number }) => unknown) | undefined]) {
      const byKey = new Map<unknown, number[]>()
      if (keyOf) for (const one of was) if (free.has(one.id)) { const key = keyOf(one); (byKey.get(key) ?? byKey.set(key, []).get(key)!).push(one.id) }
      if (keyOf) for (const one of is) {
        const key = to.has(one.id) ? undefined : keyOf(one), id = key === undefined ? undefined : byKey.get(key)?.shift()
        if (id === undefined) continue
        to.set(one.id, id)
        free.delete(id)
      }
    }
    for (const { id } of is) if (!to.has(id)) to.set(id, ++last)
  }
  const numberOf = (id: number): number => to.get(id) ?? id, made = { ...now }
  for (const list of LISTS) Object.assign(made, { [list]: new Map([...now[list].values()].map(one => [numberOf(one.id), { ...one, id: numberOf(one.id), ...'side' in one && { side: numberOf(one.side as number) }, ...'folder' in one && { folder: one.folder === 0 ? 0 : numberOf(one.folder as number) } }])) })
  return made
}
/** Whether somebody has made the one map out of the other: a third of its things stand where they stood, or half of its slopes are the same. */
export function isMadeOf(old: MapData, now: MapData): boolean {
  if (old.ground.width !== now.ground.width || old.ground.height !== now.ground.height) return false
  const placeOf = ({ name, x, y }: Thing): string => `${name} ${Math.round(x)} ${Math.round(y)}`, places = new Set([...now.things.values()].map(placeOf)), { heights } = old.ground, its = now.ground.heights
  let same = 0, slopes = 0
  for (let n = 1; n < heights.length; n++) if (heights[n] !== heights[n - 1]) {
    slopes++
    if (heights[n] === its[n] && heights[n - 1] === its[n - 1]) same++
  }
  return [...old.things.values()].filter(thing => places.has(placeOf(thing))).length * 3 > old.things.size || same * 2 > slopes
}

/** The way from one to the other as a deed of the editor, for a map that is opened there again */
export function deedFor(was: MapData, is: MapData): Change[] {
  const all: Change[] = was.ground === is.ground ? [] : [{ in: 'ground', was: was.ground, is: is.ground }]
  if (was.world !== is.world) all.push({ in: 'world', was: was.world, is: is.world })
  if (was.lights !== is.lights) all.push({ in: 'lights', was: was.lights, is: is.lights })
  for (const list of LISTS) {
    const before = was[list] as ReadonlyMap<number, unknown>, now = is[list] as ReadonlyMap<number, unknown>
    for (const id of new Set([...before.keys(), ...now.keys()])) if (before.get(id) !== now.get(id)) all.push({ in: list, was: before.get(id) ?? null, is: now.get(id) ?? null } as Change)
  }
  return all
}

/** As it lies in a pack. A stranger has made it: what is wrong ends with a word. */
export const writeChanges = (changes: MapChanges): Uint8Array<ArrayBuffer> => text.encode(JSON.stringify(changes))
export function readChanges(file: Uint8Array): MapChanges {
  let changes: MapChanges | null = null
  try {
    changes = JSON.parse(new TextDecoder().decode(file)) as MapChanges
  } catch {}
  if (changes?.form !== 2 || typeof changes.of?.map !== 'string' || !/^[\w .'()&-]{1,80}$/.test(changes.of.map) || !isGroup(changes.lists) || !isGroup(changes.used) || !isGroup(changes.cells) || !Array.isArray(changes.size)) throw new Error('these are no changes of a map')
  return changes
}
