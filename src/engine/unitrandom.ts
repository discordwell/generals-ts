// Random numbers for the fast order (docs/rust.md, The random numbers of the fast order): the same as rust/math/src/unitrandom.rs gives, number by number. The original's are in randomvalue.ts.
// How four numbers are mixed into one is described by Mark Jarzynski and Marc Olano, Hash Functions for GPU Rendering, 2020.

const fround = Math.fround
const { imul } = Math
const first = (v: number): number => (imul(v, 1664525) + 1013904223) | 0

/** Number `count` of a unit in a frame, any of the 2 to the power of 32. */
export function unitRandomValue(seed: number, unit: number, frame: number, count: number): number {
  let x = first(unit), y = first(frame), z = first(count), w = first(seed)
  x = (x + imul(y, w)) | 0
  y = (y + imul(z, x)) | 0
  z = (z + imul(x, y)) | 0
  w = (w + imul(y, z)) | 0
  x ^= x >>> 16
  y ^= y >>> 16
  z ^= z >>> 16
  w ^= w >>> 16
  x = (x + imul(y, w)) | 0
  y = (y + imul(z, x)) | 0
  z = (z + imul(x, y)) | 0
  w = (w + imul(y, z)) | 0
  return (w ^ (w >>> 16)) >>> 0
}

/** One number out of one other, without a pattern, and never the same for two: the finish of Austin Appleby's MurmurHash3. */
export function mix(h: number): number {
  h = imul(h ^ (h >>> 16), 0x85ebca6b)
  h = imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/** Who comes first, drawn by lot anew in each batch of a frame: ascending by `mix(lots(seed, frame, batch) ^ number)`. No two numbers draw the same lot. */
export const lots = (seed: number, frame: number, batch: number): number => mix(mix(seed ^ 0x9e3779b9) ^ (imul(frame, 8) + batch))

/**
 * The stream of a unit in one batch of a frame. A unit that thinks, moves and shoots in one frame does it in three batches, and each has its own numbers: `batch` tells them apart.
 * `unit` is the ObjectID. Nothing of it has to be kept or saved: the next frame begins anew.
 */
export class UnitRandom {
  declare readonly seed: number
  declare readonly unit: number
  declare readonly frame: number
  declare count: number

  constructor(seed: number, unit: number, frame: number, batch: number) {
    this.seed = seed
    this.unit = unit
    this.frame = frame
    this.count = batch << 16
  }

  randomValue(): number { return unitRandomValue(this.seed, this.unit, this.frame, this.count++) }

  /** As GameLogicRandomValue. */
  int(lo: number, hi: number): number {
    const delta = (hi - lo + 1) >>> 0
    return delta === 0 ? hi : ((this.randomValue() % delta) + lo) | 0
  }

  /** As GameLogicRandomValueReal. */
  real(lo: number, hi: number): number {
    const delta = fround(hi - lo)
    return delta <= 0 ? hi : fround(fround(fround(fround(this.randomValue()) * 2 ** -32) * delta) + lo)
  }
}
