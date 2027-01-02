// Whether one map came out of another one, however it was changed, cut, made larger or renamed on its way. Of each map there is a print: pieces of its ground, where its things stand, and its words, each as a sum. Who compares needs the prints alone, so those of the
// game's maps are made once (src/browser/page/edit/theirprints.ts).

import type { GameMap, Thing } from '../formats/map.ts'

/** A piece of the ground is so many corners wide. */
const WIDE = 4
/** With fewer heights in it a piece could lie on any map. */
const BUSY = 6
/** One piece in so many is kept. Which one hangs on what it looks like and not on where it lies, so another map that has it keeps it too. */
const KEPT = 8
/** The ground as one sees it from far off has the middle height of so many corners each way. */
const FAR = 8
/** A word of fewer letters could stand in any map. */
const LONG = 12

/** What is asked of a map */
export type Seen = Pick<GameMap, 'sides' | 'teams' | 'areas'> & { readonly ground: Pick<GameMap['ground'], 'width' | 'height' | 'heights'>; readonly things: readonly Pick<Thing, 'name' | 'x' | 'y'>[] }
export interface Print {
  readonly width: number
  readonly height: number
  /** Each sum once, from the smallest up */
  readonly pieces: Uint32Array
  /** The same, with sums that stay when the map is turned or mirrored */
  readonly turned: Uint32Array
  readonly words: Uint32Array
  readonly far: Float32Array
  /** Of each thing the sum of its name, and its place */
  readonly names: Uint32Array
  readonly places: Float32Array
}

const mixed = (sum: number, more: number): number => {
  const all = Math.imul(sum ^ more, 0x9e3779b1)
  return all ^ (all >>> 15)
}
const sumOf = (text: string): number => {
  let sum = text.length
  for (let n = 0; n < text.length; n++) sum = mixed(sum, text.charCodeAt(n))
  return sum >>> 0
}
const inRow = (sums: Iterable<number>): Uint32Array => Uint32Array.from(new Set(sums)).sort()

/** Of each corner of a piece those beside it in the piece, and how near to the middle it lies: both stay when the piece is turned or mirrored. */
const CORNERS = Array.from({ length: WIDE * WIDE }, (_, at) => {
  const x = at % WIDE, y = Math.floor(at / WIDE), middle = (WIDE - 1) / 2
  return { far: 4 * ((x - middle) ** 2 + (y - middle) ** 2), beside: [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].flatMap(([a, b]) => a! >= 0 && b! >= 0 && a! < WIDE && b! < WIDE ? [b! * WIDE + a!] : []) }
})
function turnedSum(heights: Uint8Array, from: number, width: number): number {
  const at = (n: number): number => heights[from + Math.floor(n / WIDE) * width + n % WIDE]!
  let least = 255, all = 1
  for (let n = 0; n < CORNERS.length; n++) least = Math.min(least, at(n))
  for (let n = 0; n < CORNERS.length; n++) {
    const { far, beside } = CORNERS[n]!
    let sum = 0
    for (const other of beside) sum += at(other) - least
    all = (all + mixed(mixed(mixed(far, at(n) - least), sum), WIDE)) | 0 // In whatever order they come
  }
  return mixed(all, WIDE) >>> 0
}
function piecesOf({ width, height, heights }: Seen['ground']): Pick<Print, 'pieces' | 'turned'> {
  const all: number[] = [], turned: number[] = [], last = WIDE - 1
  for (let j = 0; j + last < height; j++) for (let i = 0; i + last < width; i++) {
    const from = j * width + i, first = heights[from]!
    let sum = 1, seen = 0, count = 0
    for (let y = 0; y < WIDE; y++) for (let x = 0; x < WIDE; x++) {
      const by = heights[from + y * width + x]! - first, bit = 1 << by // By its last five bits: two that share one make it less busy, and no more.
      sum = mixed(sum, by)
      if (!(seen & bit)) {
        seen |= bit
        count++
      }
    }
    if (count < BUSY) continue
    if ((sum >>> 0) % KEPT === 0) all.push(sum >>> 0)
    const other = turnedSum(heights, from, width)
    if (other % KEPT === 0) turned.push(other)
  }
  return { pieces: inRow(all), turned: inRow(turned) }
}
function farOf({ width, height, heights }: Seen['ground']): Float32Array {
  const wide = Math.floor(width / FAR), high = Math.floor(height / FAR), far = new Float32Array(wide * high)
  for (let j = 0; j < high * FAR; j++) for (let i = 0; i < wide * FAR; i++) far[Math.floor(j / FAR) * wide + Math.floor(i / FAR)]! += heights[j * width + i]! / (FAR * FAR)
  return far
}
/** All texts in it: names, comments, what somebody says */
function* textsIn(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value
  else if (Array.isArray(value)) for (const one of value) yield* textsIn(one)
  else if (typeof value === 'object' && value !== null && !ArrayBuffer.isView(value)) for (const one of Object.values(value)) yield* textsIn(one)
}
export function printOf({ ground, things, sides, teams, areas }: Seen): Print {
  const all = things.filter(({ name }) => !name.startsWith('*')) // Way points: those say nothing of what one sees.
  return {
    width: ground.width, height: ground.height, ...piecesOf(ground), far: farOf(ground), words: inRow([...textsIn([sides, teams, areas])].filter(text => text.length >= LONG).map(sumOf)),
    names: Uint32Array.from(all, ({ name }) => sumOf(name.toLowerCase())), places: Float32Array.from(all.flatMap(({ x, y }) => [x, y])),
  }
}

/** How many sums both have, without those that a third one has too */
function shared(a: Uint32Array, b: Uint32Array, besides?: Uint32Array): number {
  let i = 0, j = 0, k = 0, count = 0
  while (i < a.length && j < b.length) {
    const one = a[i]!, other = b[j]!
    if (one < other) i++
    else if (one > other) j++
    else {
      if (besides) while (k < besides.length && besides[k]! < one) k++
      if (besides?.[k] !== one) count++
      i++
      j++
    }
  }
  return count
}
/** How much two grounds of one size rise and fall together, from -1 to 1. Level ground does it with none. */
function together(a: Float32Array, b: Float32Array): number {
  const middle = (all: Float32Array): number => all.reduce((sum, one) => sum + one, 0) / all.length, [ma, mb] = [middle(a), middle(b)]
  let ab = 0, aa = 0, bb = 0
  for (let n = 0; n < a.length; n++) {
    const x = a[n]! - ma, y = b[n]! - mb
    ab += x * y
    aa += x * x
    bb += y * y
  }
  return Math.min(aa, bb) < a.length ? 0 : ab / Math.sqrt(aa * bb)
}

// Where things stand is compared from thing to thing of one name: each such pair says by how much the one map lies beside the other. If one came out of the other many pairs say the same.
const SPOT = 2, VOTES = new Uint8Array(1 << 22), ASKED = 60, ENOUGH = 8
const keyOf = (name: number, x: number, y: number): number => mixed(mixed(name, x), y)
/** How many things stand in the same places on both, wherever the one map lies on the other, or only where it lies if `isInPlace`. Those that stand as on `besides` do not count. */
function sharedThings(old: Print, now: Print, besides?: Print, isInPlace = false): number {
  const round = (at: number): number => Math.round(at / SPOT), byName = new Map<number, number[]>(), its = new Map<number, number[]>()
  const near = (places: Set<number>, name: number, x: number, y: number): boolean => { // A place beside the edge of a spot may have gone to the next one.
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (places.has(keyOf(name, round(x) + dx, round(y) + dy))) return true
    return false
  }
  const placesOf = (print: Print): Set<number> => new Set(Array.from(print.names, (name, n) => keyOf(name, round(print.places[2 * n]!), round(print.places[2 * n + 1]!))))
  const known = besides && placesOf(besides)
  old.names.forEach((name, n) => void (byName.get(name) ?? byName.set(name, []).get(name)!).push(n))
  now.names.forEach((name, n) => { if (byName.has(name) && !(known && near(known, name, now.places[2 * n]!, now.places[2 * n + 1]!))) (its.get(name) ?? its.set(name, []).get(name)!).push(n) })
  let most = 0, by = [0, 0]
  if (!isInPlace) VOTES.fill(0)
  if (!isInPlace) for (const [name, all] of its) {
    const step = Math.max(1, all.length / ASKED)
    for (let k = 0; k < all.length; k += step) {
      const n = all[Math.floor(k)]!, x = now.places[2 * n]!, y = now.places[2 * n + 1]!
      for (const o of byName.get(name)!) {
        const dx = x - old.places[2 * o]!, dy = y - old.places[2 * o + 1]!, at = keyOf(1, round(dx), round(dy)) & (VOTES.length - 1), votes = VOTES[at]!
        if (votes === 255) continue
        VOTES[at] = votes + 1
        if (votes >= most) {
          most = votes + 1
          by = [dx, dy]
        }
      }
    }
  }
  if (!isInPlace && most < ENOUGH) return 0
  const places = placesOf(old)
  let count = 0
  for (const [name, all] of its) for (const n of all) if (near(places, name, now.places[2 * n]! - by[0]!, now.places[2 * n + 1]! - by[1]!)) count++
  return count
}

/** Of the old map's pieces of ground, as they are and `turned` or mirrored, of its things and words so much is in the new one, from 0 to 1, and how much both grounds rise and fall together */
export interface Alike { readonly ground: number; readonly turned: number; readonly things: number; readonly words: number; readonly far: number }
/** With fewer of them the same it may be chance. */
const FEW = { pieces: 50, things: 12, words: 2 } as const
/** What is on `besides` too does not count: it goes out as changes of that one. */
export function alike(old: Print, now: Print, besides?: Print, isInPlace = false): Alike {
  const part = (some: number, all: number, few: number): number => (some < few ? 0 : some / all), isOneSize = old.width === now.width && old.height === now.height
  return {
    ground: part(shared(old.pieces, now.pieces, besides?.pieces), old.pieces.length, FEW.pieces), turned: part(shared(old.turned, now.turned, besides?.turned), old.turned.length, FEW.pieces), things: part(sharedThings(old, now, besides, isInPlace), old.names.length, FEW.things), far: isOneSize && !besides ? together(old.far, now.far) : 0,
    // Usual names of scripts stand in maps that have nothing to do with each other. So they count alone for one that has nothing else, level and empty.
    words: old.pieces.length < FEW.pieces && old.names.length < FEW.things ? part(shared(old.words, now.words, besides?.words), old.words.length, FEW.words) : 0,
  }
}

/** From here on the one map came out of the other. Half of a map changed in any way leaves more, as tried on all maps of both games, and two that have nothing to do with each other have about half of it. */
const LEAST: Alike = { ground: 0.12, turned: 0.12, things: 0.15, words: 0.2, far: 0.9 }
const isNear = (has: Alike): boolean => (Object.keys(LEAST) as (keyof Alike)[]).some(key => has[key] >= LEAST[key])
/** What more maps have belongs to none of them. Gentle slopes look the same everywhere, and turned in every way all the more. */
const COMMON = { words: 3, turned: 12 } as const

/** All maps of the games that this player has */
export class TheirMaps<T extends { readonly print: Print }> {
  private declare readonly all: readonly T[]
  constructor(all: readonly T[]) {
    const rare = (what: keyof typeof COMMON): ((print: Print) => Uint32Array) => {
      const counts = new Map<number, number>()
      for (const { print } of all) for (const sum of print[what]) counts.set(sum, (counts.get(sum) ?? 0) + 1)
      return print => print[what].filter(sum => counts.get(sum)! <= COMMON[what])
    }
    const words = rare('words'), turned = rare('turned')
    this.all = all.map(one => ({ ...one, print: { ...one.print, words: words(one.print), turned: turned(one.print) } }))
  }
  /** Those out of which somebody has made this one, the nearest first. `isTurned`: it lies the other way round there, so nothing on it is in the place where it was. */
  behind(now: Print, besides?: Print): (T & { readonly isTurned: boolean })[] {
    return this.all.flatMap(one => {
      // Somebody may move half of a map to the east, or copy a part of it to its other end. Then it lies there as on no map of theirs, and that holds for its other editions too.
      const isKin = besides !== undefined && isNear({ ...alike(one.print, besides), turned: 0 }), has = alike(one.print, now, besides, isKin)
      return isNear(has) ? [{ one: { ...one, isTurned: has.turned >= LEAST.turned && has.ground < LEAST.ground && has.things < LEAST.things }, much: Math.max(has.ground, has.turned) + has.things + has.words + has.far }] : []
    }).sort((a, b) => b.much - a.much).map(({ one }) => one)
  }
}
