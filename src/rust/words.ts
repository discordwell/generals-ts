// What goes over between src/rust/logic.ts and rust/engine: bytes as `xfer::State` has them on the way there, words of 32 bits on the way back (rust/engine/src/twins.rs).

import { type BitFlags, Coord3D } from '../engine/all.ts'

/** Writes what `xfer::State` reads. */
export class Bytes {
  private data = new Uint8Array(1 << 20)
  private view = new DataView(this.data.buffer)
  private at = 0
  /** To be written once more: a new one for each frame would be a megabyte for each. */
  empty(): this {
    this.at = 0
    return this
  }
  private room(size: number): number {
    if (this.at + size > this.data.length) {
      const larger = new Uint8Array((this.at + size) * 2)
      larger.set(this.data)
      this.data = larger
      this.view = new DataView(larger.buffer)
    }
    const at = this.at
    this.at += size
    return at
  }
  int(...values: number[]): void {
    for (const value of values) {
      const at = this.room(4)
      this.view.setInt32(at, value, true)
    }
  }
  real(...values: number[]): void {
    for (const value of values) {
      const at = this.room(4)
      this.view.setFloat32(at, value, true)
    }
  }
  boolean(value: boolean): void {
    const at = this.room(1)
    this.view.setUint8(at, value ? 1 : 0)
  }
  bytes(values: Uint8Array): void {
    const at = this.room(values.length) // It may move the data.
    this.data.set(values, at)
  }
  ascii(text: string): void {
    this.int(text.length)
    this.bytes(Uint8Array.from(text, letter => letter.charCodeAt(0)))
  }
  bits(flags: BitFlags): void {
    const words = flags.m_bits
    for (let at = 0; at < 4; at++) this.int(words[at] ?? 0)
  }
  list<T>(items: readonly T[], write: (item: T) => void): void {
    this.int(items.length)
    items.forEach(write)
  }
  done(): Uint8Array { return this.data.subarray(0, this.at) }
}

/** Reads the words of twins.rs. */
export class Words {
  private ints = new Int32Array(0)
  private reals = new Float32Array(0)
  private at = 0
  private end = 0
  /** They are copied: whoever reads them calls the program again before he is through. */
  constructor(memory: ArrayBufferLike, from: number, count: number) { this.read(memory, from, count) }
  /** The next ones, into the same room: in each frame there are as many again. */
  read(memory: ArrayBufferLike, from: number, count: number): this {
    if (this.ints.length < count) {
      this.ints = new Int32Array(Math.ceil(1.5 * count))
      this.reals = new Float32Array(this.ints.buffer)
    }
    this.ints.set(new Int32Array(memory, from, count))
    this.at = 0
    this.end = count
    return this
  }
  get int(): number { return this.ints[this.at++]! }
  get real(): number { return this.reals[this.at++]! }
  ints5(): [number, number, number, number, number] { return [this.int, this.int, this.int, this.int, this.int] }
  /** So many words belong together, and whoever reads them may leave some out. */
  part(count: number, read: () => void): void {
    const end = this.at + count
    read()
    this.at = end
  }
  skip(count: number): void { this.at += count }
  get isAtEnd(): boolean { return this.at >= this.end }
  get text(): string {
    const length = this.int, bytes = new Uint8Array(this.ints.buffer, this.at * 4, length)
    this.at += (length + 3) >> 2
    return String.fromCharCode(...bytes)
  }
  coord(into = new Coord3D()): Coord3D {
    into.x = this.real
    into.y = this.real
    into.z = this.real
    return into
  }
  /** One that has no name has flipped in the memory of this machine. In a room it is healed some frames later (rust/line/src/game.rs), and until then the page goes on. */
  bits<T extends BitFlags>(flags: T): T {
    flags.clear()
    for (let at = 0; at < 128; at += 32) for (let word = this.int, bit = at; word !== 0; word >>>= 1, bit++) if (word & 1 && bit < flags.NUMBITS) flags.set(bit)
    return flags
  }
}

/** What stands in front of the rows behind each frame, in this order (`Play::tell` in rust/engine/src/play.rs). src/guest/twins.ts writes it out of the same list, so nobody can forget it there when a word comes to it here. */
const HEAD = ['how', 'frame', 'steps', 'healing', 'healedFrom', 'told'] as const
export type Head = Record<(typeof HEAD)[number], number> & { sums: { frame: number; sum: number }[] }
export const readHead = (words: Words): Head => ({
  ...Object.fromEntries(HEAD.map(name => [name, words.int])) as Record<(typeof HEAD)[number], number>,
  sums: Array.from({ length: words.int }, () => ({ frame: words.int, sum: words.int >>> 0 })),
})
export const wordsOfHead = (head: Head): number[] => [...HEAD.map(name => head[name]), head.sums.length, ...head.sums.flatMap(({ frame, sum }) => [frame, sum])]
