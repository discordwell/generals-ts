// Works on the ground of a map: heights, the textures that lie on it, and where it is too steep. All of it is done to a copy, and what came of it is asked for as changes for doc.ts. It knows nothing of the engine or the page.
//
// A map's file has for each cell a picture, and one or two more that fade in over it. Whoever paints thinks of corners: each has one texture, and the cells follow from their corners, as in our map maker (tools/maps/tiles.ts). So
// the corners are read out of the cells first, and only those cells are made anew whose corners somebody has changed. All others stay as their author left them.

import { layCliffs } from '../../tools/maps/cliffs.ts'
import type { Change, OfCells } from './doc.ts'
import type { Blend, Cliff, Ground, Spot, Texture } from './map.ts'

/** The game's units in a cell, and in a step of the heights */
export const CELL = 10, STEP = 0.625
/** More tiles the original has no room for, in all textures together. One that is 4 wide has 16. */
export const MOST_TILES = 1024
const MOST_BLENDS = 32767, MOST_CLIFFS = 65000
/** From here on between the corners of a cell nobody gets over it (WorldHeightMap::setCellCliffFlagFromHeights). */
const STEEP = 9.8
/** So far around a changed cell others may look at its height when they are hung on a wall (layCliffs). */
const AROUND = 20

const INVERTED = 1, FLIPPED = 2
/** How a picture fades in, by the corners that it has: 1 lower left, 2 lower right, 4 upper right, 8 upper left. Two that lie across are no shape. */
const SHAPES: { readonly [corners: number]: Pick<Shape, 'horiz' | 'vert' | 'right' | 'left' | 'inverted' | 'long'> } = {
  6: shape({ horiz: 1 }), 9: shape({ horiz: 1, inverted: INVERTED }), 12: shape({ vert: 1 }), 3: shape({ vert: 1, inverted: INVERTED }),
  2: shape({ right: 1, inverted: INVERTED }), 4: shape({ right: 1 }), 8: shape({ left: 1 }), 1: shape({ left: 1, inverted: INVERTED }),
  7: shape({ right: 1, inverted: INVERTED, long: 1 }), 14: shape({ right: 1, long: 1 }), 13: shape({ left: 1, long: 1 }), 11: shape({ left: 1, inverted: INVERTED, long: 1 }),
}
interface Shape { horiz: number; vert: number; right: number; left: number; inverted: number; long: number }
function shape(part: Partial<Shape>): Shape { return { horiz: 0, vert: 0, right: 0, left: 0, inverted: 0, long: 0, ...part } }
/** sides of Blend: horiz, vert, right, left, inverted, long */
const sidesOf = ({ horiz, vert, right, left, inverted, long }: Shape, isFlipped: boolean): Uint8Array => Uint8Array.of(horiz, vert, right, left, inverted | (isFlipped ? FLIPPED : 0), long)
const CORNERS = new Map(Object.entries(SHAPES).map(([corners, form]) => [sidesOf(form, false).join(), Number(corners)]))
const cornersOf = ({ sides }: Blend): number => CORNERS.get(Uint8Array.from(sides, (side, i) => (i === 4 ? side & INVERTED : side === 0 ? 0 : 1)).join()) ?? 0
/** A cell is two triangles, and for these corners it is cut the other way. */
const isCutAcross = (corners: number): boolean => corners === 1 || corners === 4 || corners === 14 || corners === 11
const FLAG_VAL = 0x7ada0000

/** A rectangle of corners, with its last ones */
export interface Box { left: number; low: number; right: number; high: number }
const smooth = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

export class GroundWork {
  declare readonly from: Ground
  /** Finer than the file has them, so that many small steps count */
  declare readonly heights: Float32Array
  /** The same as the file will have them */
  declare readonly bytes: Uint8Array
  /** For each corner the number of its texture */
  private kinds: Uint8Array | null = null
  textures: readonly Texture[]
  private blendKinds: Blend[]
  private cliffKinds: Cliff[]
  private readonly knownBlends = new Map<string, number>()
  tiles: Int16Array
  blends: Int16Array
  thirds: Int16Array
  cliffs: Uint16Array
  closed: Uint8Array
  /** The cells that have got another picture, whose heights may be as they were */
  private readonly laid = new Set<number>()
  /** What has been done so far, in corners */
  raised: Box | null = null
  painted: Box | null = null

  constructor(from: Ground) {
    this.from = from
    this.heights = Float32Array.from(from.heights)
    this.bytes = from.heights.slice()
    this.textures = from.textures
    this.blendKinds = [...from.blendKinds]
    this.cliffKinds = [...from.cliffKinds]
    this.tiles = from.tiles.slice()
    this.blends = from.blends.slice()
    this.thirds = from.thirds.slice()
    this.cliffs = from.cliffs.slice()
    this.closed = from.closed.slice()
  }

  // ---- Places

  private get width(): number { return this.from.width }
  private get height(): number { return this.from.height }
  /** A place in the game's units as a corner, with a fraction */
  corner([x, y]: Spot): Spot { return [x / CELL + this.from.border, y / CELL + this.from.border] }
  /** In steps of the file, between the corners too */
  heightAt(at: Spot): number {
    const [fx, fy] = this.corner(at), x = Math.min(this.width - 1.001, Math.max(0, fx)), y = Math.min(this.height - 1.001, Math.max(0, fy)), i = Math.floor(x), j = Math.floor(y), k = j * this.width + i, { heights } = this, u = x - i, v = y - j
    return (heights[k]! * (1 - u) + heights[k + 1]! * u) * (1 - v) + (heights[k + this.width]! * (1 - u) + heights[k + this.width + 1]! * u) * v
  }
  /** All corners up to `reach` cells from a line, with how far away it is and how much of it lies before, both in cells. A line of one place is a disc. */
  near(line: readonly Spot[], reach: number, visit: (k: number, far: number, by: number) => void): Box | null {
    const points = line.map(at => this.corner(at)), { width, height } = this, best = new Map<number, [far: number, by: number]>()
    let before = 0
    for (let s = 0; s < Math.max(1, points.length - 1); s++) {
      const [px, py] = points[s]!, [qx, qy] = points[Math.min(s + 1, points.length - 1)]!, dx = qx - px, dy = qy - py, long = Math.hypot(dx, dy)
      const left = Math.max(0, Math.ceil(Math.min(px, qx) - reach)), right = Math.min(width - 1, Math.floor(Math.max(px, qx) + reach)), low = Math.max(0, Math.ceil(Math.min(py, qy) - reach)), high = Math.min(height - 1, Math.floor(Math.max(py, qy) + reach))
      for (let j = low; j <= high; j++) for (let i = left; i <= right; i++) {
        const t = long ? Math.min(1, Math.max(0, ((i - px) * dx + (j - py) * dy) / (long * long))) : 0, far = Math.hypot(i - px - t * dx, j - py - t * dy), k = j * width + i, was = best.get(k)
        if (far <= reach && (!was || far < was[0])) best.set(k, [far, before + t * long])
      }
      before += long
    }
    let box: Box | null = null
    for (const [k, [far, by]] of best) {
      const i = k % width, j = (k - i) / width
      box = around(box, i, j)
      visit(k, far, by)
    }
    return box
  }

  // ---- Heights

  private set(k: number, height: number): void {
    this.heights[k] = Math.min(255, Math.max(0, height))
    this.bytes[k] = Math.round(this.heights[k]!)
  }
  private note(box: Box | null): void { if (box) this.raised = join(this.raised, box) }
  /** Up, or down with `by` below 0: most in the middle, in steps of the file */
  raise(at: Spot, radius: number, by: number): void { this.note(this.near([at], radius, (k, far) => this.set(k, this.heights[k]! + by * smooth(1 - far / radius)))) }
  /** Towards one height, at once in the middle when `part` is 1 */
  flatten(at: Spot, radius: number, level: number, part: number): void { this.note(this.near([at], radius, (k, far) => this.set(k, this.heights[k]! + (level - this.heights[k]!) * part * smooth(2 - 2 * far / radius)))) }
  soften(at: Spot, radius: number, part: number): void {
    const { heights, width } = this, old = new Map<number, number>()
    const mean = (k: number): number => {
      const i = k % width, j = (k - i) / width
      let sum = 0, count = 0
      for (let y = Math.max(0, j - 1); y <= Math.min(this.height - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(width - 1, i + 1); x++) {
        sum += heights[y * width + x]!
        count++
      }
      return sum / count
    }
    const box = this.near([at], radius, (k, far) => old.set(k, heights[k]! + (mean(k) - heights[k]!) * part * smooth(2 - 2 * far / radius)))
    for (const [k, height] of old) this.set(k, height)
    this.note(box)
  }
  /** As high along a line as `level` says for so many cells of it, flat up to `half` cells on both sides, and soft enough beside it that one gets up and down: three cells, and then as steep as it has to be. Only where `may` allows it */
  level(line: readonly Spot[], half: number, level: (by: number) => number | null, may: (k: number) => boolean = () => true): void {
    this.note(this.near(line, half + 9, (k, far, by) => {
      const at = level(by), over = Math.max(0, far - half), slack = 5 * Math.min(over, 3) + 28 * Math.max(0, over - 3)
      if (at !== null && may(k)) this.set(k, Math.min(at + slack, Math.max(at - slack, this.heights[k]!)))
    }))
  }
  /** From the height at one end to that at the other: what one drives up */
  ramp(from: Spot, to: Spot, half: number): void {
    const [low, high] = [this.heightAt(from), this.heightAt(to)], long = Math.hypot(to[0] - from[0], to[1] - from[1]) / CELL
    if (long > 0) this.level([from, to], half, by => low + (high - low) * by / long)
  }
  /** What `to` makes of a height so many cells beside a line, and after so many of it */
  form(line: readonly Spot[], reach: number, to: (height: number, far: number, by: number) => number): void { this.note(this.near(line, reach, (k, far, by) => this.set(k, to(this.heights[k]!, far, by)))) }

  // ---- Textures

  /** The number of a texture, which comes to the others if it was not there. Null when there is no more room. */
  texture(name: string, wide: number): number | null {
    const at = this.textures.findIndex(texture => texture.name === name)
    if (at >= 0) return at
    const first = this.textures.reduce((most, texture) => Math.max(most, texture.first + texture.count), 0)
    if (first + wide * wide > MOST_TILES) return null
    this.textures = [...this.textures, { first, count: wide * wide, width: wide, old: 0, name }]
    return this.textures.length - 1
  }
  private kindsOf(): Uint8Array {
    if (this.kinds) return this.kinds
    const owner = new Uint8Array(Math.max(1, ...this.textures.map(({ first, count }) => first + count)))
    this.textures.forEach(({ first, count }, n) => owner.fill(n, first, first + count))
    const of = (tile: number): number => owner[tile >> 2] ?? 0
    const masks = this.blendKinds.map(cornersOf), { tiles, blends, thirds } = this
    return (this.kinds = Uint8Array.from(tiles, (tile, k) => {
      const third = thirds[k]!, blend = blends[k]!
      if (third > 0 && masks[third - 1]! & 1) return of(this.blendKinds[third - 1]!.tile)
      if (blend > 0 && masks[blend - 1]! & 1) return of(this.blendKinds[blend - 1]!.tile)
      return of(tile)
    }))
  }
  /** The texture at a place */
  textureAt(at: Spot): Texture | null {
    const [x, y] = this.corner(at), i = Math.min(this.width - 1, Math.max(0, Math.round(x))), j = Math.min(this.height - 1, Math.max(0, Math.round(y)))
    return this.textures[this.kindsOf()[j * this.width + i]!] ?? null
  }
  /** `ragged`: how far its edge goes in and out, as a part of the radius. Only where `may` allows it. */
  paint(line: readonly Spot[], radius: number, texture: number, ragged = 0.25, may: (k: number) => boolean = () => true): void {
    const kinds = this.kindsOf(), changed: number[] = []
    const box = this.near(line, radius * (1 + ragged), (k, far) => {
      if (far > radius * (1 + ragged * wobble(k % this.width, Math.floor(k / this.width))) || kinds[k] === texture || !may(k)) return
      kinds[k] = texture
      changed.push(k)
    })
    if (!box || changed.length === 0) return
    const { width } = this, cells = new Set<number>(), all = { left: Math.max(0, box.left - 2), low: Math.max(0, box.low - 2), right: Math.min(this.width - 1, box.right + 2), high: Math.min(this.height - 1, box.high + 2) }
    changed.push(...this.settle(kinds, all))
    for (const k of changed) for (const cell of [k, k - 1, k - width, k - width - 1]) if (cell >= 0) cells.add(cell)
    for (const k of cells) {
      this.layCell(kinds, k % width, Math.floor(k / width))
      this.laid.add(k)
    }
    this.painted = join(this.painted, all)
  }
  /** All of it anew: `of` gives each corner its texture. */
  cover(of: (k: number) => number): void {
    const kinds = (this.kinds = Uint8Array.from({ length: this.width * this.height }, (_, k) => of(k))), all = { left: 0, low: 0, right: this.width - 1, high: this.height - 1 }
    this.settle(kinds, all)
    for (let k = 0; k < kinds.length; k++) {
      this.layCell(kinds, k % this.width, Math.floor(k / this.width))
      this.laid.add(k)
    }
    this.painted = all
  }
  /** Changes single corners until every cell can be drawn: no texture has two corners that lie across, and no cell has four. */
  private settle(kinds: Uint8Array, { left, low, right, high }: Box): number[] {
    const { width, height } = this, changed: number[] = []
    for (let round = 0, isNew = true; isNew && round < 12; round++) {
      isNew = false
      for (let j = low; j <= Math.min(high, height - 2); j++) for (let i = left; i <= Math.min(right, width - 2); i++) {
        const k = j * width + i, [a, b, c, d] = [kinds[k]!, kinds[k + 1]!, kinds[k + width + 1]!, kinds[k + width]!], isAcross = (a === c && a !== b && a !== d) || (b === d && b !== a && b !== c)
        if (!isAcross && new Set([a, b, c, d]).size < 4) continue
        const top = [k, k + 1, k + width + 1, k + width].reduce((p, q) => (kinds[q]! > kinds[p]! ? q : p))
        kinds[top] = Math.min(a, b, c, d)
        changed.push(top)
        isNew = true
      }
    }
    return changed
  }
  private tileOf(kind: number, i: number, j: number): number {
    const { first, width } = this.textures[kind]!
    return ((first + ((i >> 1) % width) + width * ((j >> 1) % width)) << 2) + 2 * (j & 1) + (i & 1)
  }
  private blendWith(tile: number, corners: number, isFlipped: boolean): number {
    if (this.knownBlends.size === 0) this.blendKinds.forEach((blend, at) => blend.edge === -1 && this.knownBlends.set(`${blend.tile} ${blend.sides.join()}`, at + 1))
    const form = SHAPES[corners]
    if (!form) return 0
    const sides = sidesOf(form, isFlipped), key = `${tile} ${sides.join()}`
    let at = this.knownBlends.get(key)
    if (at === undefined) {
      if (this.blendKinds.length >= MOST_BLENDS) return 0 // The edge is hard there.
      at = this.blendKinds.push({ tile, sides, edge: -1, mark: FLAG_VAL })
      this.knownBlends.set(key, at)
    }
    return at
  }
  private layCell(kinds: Uint8Array, i: number, j: number): void {
    const { width, height } = this, k = j * width + i, right = i < width - 1 ? 1 : 0, up = j < height - 1 ? width : 0
    const corners = [kinds[k]!, kinds[k + right]!, kinds[k + up + right]!, kinds[k + up]!], bits = (kind: number): number => corners.reduce((sum, corner, n) => sum | (corner === kind ? 1 << n : 0), 0)
    const all = [...new Set(corners)].sort((p, q) => p - q)
    this.blends[k] = this.thirds[k] = 0
    if (all.length === 3) {
      // The one with two corners lies below.
      const base = all.find(kind => corners.filter(corner => corner === kind).length === 2)!, [low, high] = all.filter(kind => kind !== base) as [number, number]
      this.tiles[k] = this.tileOf(base, i, j)
      this.blends[k] = this.blendWith(this.tileOf(low, i, j), 15 & ~bits(base), isCutAcross(bits(high)))
      this.thirds[k] = this.blendWith(this.tileOf(high, i, j), bits(high), false)
    } else {
      this.tiles[k] = this.tileOf(all[0]!, i, j)
      if (all.length === 2) this.blends[k] = this.blendWith(this.tileOf(all[1]!, i, j), bits(all[1]!), false)
    }
  }

  // ---- What came of it

  /** As it is at this moment, for whoever shows it. Steepness and walls follow when all is done. */
  now(): Ground { return { ...this.from, heights: this.bytes, tiles: this.tiles, blends: this.blends, thirds: this.thirds, cliffs: this.cliffs, closed: this.closed, textures: this.textures, blendKinds: this.blendKinds, cliffKinds: this.cliffKinds } }

  /** Where nobody gets on the ground, and how textures hang on what is steep: both follow the heights. Before the changes are asked for, and once: it looks at more than one brush. */
  private follow(): void {
    const { width, height, bytes } = this, box = [this.raised, this.painted].reduce<Box | null>((all, one) => (one ? join(all, one) : all), null)
    if (!box) return
    const cells = { left: Math.max(0, box.left - 1), low: Math.max(0, box.low - 1), right: Math.min(width - 2, box.right), high: Math.min(height - 2, box.high) }, row = (width + 7) >> 3
    if (this.raised) {
      const { left, low, right, high } = this.raised
      for (let j = Math.max(0, low - 1); j <= Math.min(height - 2, high); j++) for (let i = Math.max(0, left - 1); i <= Math.min(width - 2, right); i++) {
        const k = j * width + i, now = [bytes[k]!, bytes[k + 1]!, bytes[k + width]!, bytes[k + width + 1]!]
        const old = this.from.heights
        if (now[0] === old[k] && now[1] === old[k + 1] && now[2] === old[k + width] && now[3] === old[k + width + 1]) continue // What somebody has closed by hand stays so.
        this.laid.add(k)
        const at = j * row + (i >> 3), bit = 1 << (i & 7)
        if ((Math.max(...now) - Math.min(...now)) * STEP > STEEP) this.closed[at]! |= bit
        else this.closed[at]! &= ~bit
      }
    }
    // The wall is looked at with what lies around it.
    const left = Math.max(0, cells.left - AROUND), low = Math.max(0, cells.low - AROUND), wide = Math.min(width, cells.right + AROUND + 2) - left, deep = Math.min(height, cells.high + AROUND + 2) - low
    const cut = (from: Uint8Array): Uint8Array => { const to = new Uint8Array(wide * deep); for (let j = 0; j < deep; j++) to.set(from.subarray((low + j) * width + left, (low + j) * width + left + wide), j * wide); return to }
    const cellOf = (k: number): number => (low + Math.floor(k / wide)) * width + left + k % wide
    const { cliffOf, cliffs } = layCliffs(cut(bytes), cut(this.kindsOf()), wide, 0, this.textures.map(({ name, width }) => ({ name, tiles: width })), k => !this.laid.has(cellOf(k)) || this.thirds[cellOf(k)] !== 0)
    for (let k = 0; k < cliffOf.length; k++) {
      const at = cellOf(k), cliff = cliffOf[k] ? cliffs[cliffOf[k]!]! : null
      if (!this.laid.has(at)) continue
      this.cliffs[at] = cliff && this.cliffKinds.length < MOST_CLIFFS ? this.cliffKinds.push({ tile: this.textures[cliff.kind]!.first << 2, corners: cliff.corners.flat(), isTurned: 1, isBent: 0 }) : 0
    }
    this.hung = cells
  }
  private hung: Box | null = null

  changes(): Change[] {
    this.follow()
    const { from, width } = this, all: Change[] = []
    const closed = this.closed.some((byte, at) => byte !== from.closed[at])
    if (this.textures !== from.textures || this.blendKinds.length !== from.blendKinds.length || this.cliffKinds.length !== from.cliffKinds.length || closed) {
      const { textures, blendKinds, cliffKinds } = this
      all.push({ in: 'ground', was: { textures: from.textures, blendKinds: from.blendKinds, cliffKinds: from.cliffKinds, closed: from.closed }, is: { textures, blendKinds, cliffKinds, closed: this.closed } })
    }
    const part = (of: OfCells['of'], box: Box | null, is: Uint8Array | Int16Array | Uint16Array, was: Uint8Array | Int16Array | Uint16Array): void => {
      if (!box) return
      const wide = box.right - box.left + 1, rows = box.high - box.low + 1, take = (list: typeof is): typeof is => {
        const some = new (list.constructor as new (size: number) => typeof is)(wide * rows)
        for (let row = 0; row < rows; row++) some.set(list.subarray((box.low + row) * width + box.left, (box.low + row) * width + box.left + wide), row * wide)
        return some
      }
      const [now, old] = [take(is), take(was)]
      if (now.some((value, at) => value !== old[at])) all.push({ in: 'cells', of, at: box.low * width + box.left, wide, was: old, is: now })
    }
    part('heights', this.raised, this.bytes, from.heights)
    part('tiles', this.painted, this.tiles, from.tiles)
    part('blends', this.painted, this.blends, from.blends)
    part('thirds', this.painted, this.thirds, from.thirds)
    part('cliffs', this.hung, this.cliffs, from.cliffs)
    return all
  }
}
const around = (box: Box | null, i: number, j: number): Box => (box ? { left: Math.min(box.left, i), low: Math.min(box.low, j), right: Math.max(box.right, i), high: Math.max(box.high, j) } : { left: i, low: j, right: i, high: j })
export const join = (a: Box | null, b: Box): Box => (a ? { left: Math.min(a.left, b.left), low: Math.min(a.low, b.low), right: Math.max(a.right, b.right), high: Math.max(a.high, b.high) } : b)
/** From -1 to 1, the same for the same corner, and soft from one to the next */
function wobble(x: number, y: number): number {
  const at = (i: number, j: number): number => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return 2 * (s - Math.floor(s)) - 1 }
  const [u, v] = [x / 3, y / 3], i = Math.floor(u), j = Math.floor(v), a = smooth(u - i), b = smooth(v - j)
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
}
