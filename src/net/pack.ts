// The frames of a game, packed by what came before them. The orders of a game are much alike: the same few kinds, the same things to build, the same units chosen again. Each bit is guessed from what stood in such a place before,
// and takes the less room the better the guess was: arithmetic coding, with some guesses mixed, as in the packers of the PAQ family by Matt Mahoney. Whoever has the stream from its beginning has made the same guesses all the way,
// so the packed bytes are the same for everybody. All arithmetic is in whole numbers, so every machine and every language comes to the same. docs/multiplayer.md has it as a rule.

import { Malformed } from './bytes.ts'
import { CHANGES, type FrameEntry } from './line.ts'
import { MOST, SLOTS } from './protocol.ts'

/** How likely something is, of 4096, for its logarithm (that of the odds, 256 for each e) from -2048 to 2048 in steps of 128. */
const STEPS = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4024, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094]
/** The same for each logarithm (+ 2048), and back. */
const chanceOf = new Int16Array(4096)
const logOf = new Int16Array(4096).fill(2047)
for (let log = -2048, next = 0; log < 2048; ++log) {
  const part = log & 127, step = (log >> 7) + 16
  const chance = STEPS[step]! * (128 - part) + STEPS[step + 1]! * part + 64 >> 7
  chanceOf[log + 2048] = chance
  while (next <= chance) logOf[next++] = Math.max(log, -2047)
}

/** So many guesses are mixed. */
const GUESSES = 4
/** What one more bit says of a place that was seen so often: its chance moves by so much, of 65536, of what is missing. */
const PARTS = Int32Array.from({ length: 60 }, (_, times) => Math.floor(65536 / (times + 1.5)))
/** How the guesses are mixed: in another way for each part of a frame, and in an order for how long it has gone on like an earlier one. */
const WAYS = 32
const IN_ORDER = 8
const LONGEST = 15
const LEARNS = 14
/** The orders that are remembered, in bytes, and the places in them. */
const HISTORY = 1 << 16
const PLACES = 1 << 14
/** So many bytes at the beginning of an order have a place of their own. */
const SPOTS = 24
/** More than the relay puts into one frame (FULL in game.ts), also when it is all orders without a byte: each counts as 100 more, for the memory that it takes. */
const LARGEST = 1 << 22

const mix = (a: number, b: number): number => Math.imul(Math.imul(a, 0x2F0B4C47) + b, 0x9E3779B1) ^ a >>> 7

/**
 * A block of the stream that is no frame: what comes behind it is packed as if nothing had come before. Pack never writes one of two bytes with a zero at its end. When the first one is not zero somebody needs the state of the
 * game (handover.ts): behind the next frame all who can say its sum, and whoever sits at the place before this number gives it.
 */
export const anew = (giver: number | null): Uint8Array => Uint8Array.of(giver === null ? 0 : giver + 1, 0)
export const isAnew = (block: Uint8Array): boolean => block.length === 2 && block[1] === 0
export const giverIn = (block: Uint8Array): number | null => block[0] === 0 ? null : block[0]! - 1

/** Both ways: given entries it writes them, without any it reads. The two cannot disagree, since they are the same lines. */
export class Pack {
  // The number between 0 and 1 that is a block. Each bit takes a part of what is left of it.
  private low: number = 0
  private high: number = 0xFFFFFFFF
  private code: number = 0
  private bytes: Uint8Array | number[] = []
  private next: number = 0
  private isWriting = true

  /** For each guess and each place that it goes by: how likely a 1 is, of 65536, and how often the place was seen. */
  private readonly chances: Uint16Array
  private readonly times: Uint8Array
  private readonly shift: number
  private readonly weights = new Int32Array(GUESSES * WAYS).fill(26000)
  private readonly goesBy = new Int32Array(GUESSES)
  private readonly places = new Int32Array(GUESSES)
  private readonly logs = new Int32Array(GUESSES)

  /** All orders one behind the other, round and round, and where in it the same three bytes of the same slot stood last. */
  private readonly history = new Uint8Array(HISTORY)
  private end: number = 0
  private readonly where = new Uint16Array(PLACES)
  private lastSlot: number = 0
  /** The first two bytes of the last order of each slot, and of the one before it. They say what kind of order it is. */
  private readonly last = new Uint16Array(SLOTS)
  private readonly before = new Uint16Array(SLOTS)

  /** The more slots the room has, the more there is to remember. */
  constructor(slots: number) {
    const size = 32 - Math.clz32(Math.max(8, slots) - 1) + 12
    this.chances = new Uint16Array(GUESSES << size).fill(0x8000)
    this.times = new Uint8Array(GUESSES << size)
    this.shift = 32 - size
  }

  /** A frame without entries is no bytes at all. */
  write(entries: readonly FrameEntry[]): Uint8Array {
    if (entries.length === 0) return new Uint8Array(0)
    const bytes: number[] = this.bytes = []
    this.isWriting = true
    this.low = 0
    this.high = 0xFFFFFFFF
    this.entries(entries)
    // The shortest number that is left. The reader finds zeros behind the end.
    let size = 1
    while (Math.ceil(this.low / 2 ** (32 - size * 8)) * 2 ** (32 - size * 8) > this.high) ++size
    const number = Math.ceil(this.low / 2 ** (32 - size * 8))
    for (let shift = size - 1; shift >= 0; --shift) bytes.push(Math.floor(number / 2 ** (shift * 8)) & 255)
    while (bytes.length > 1 && bytes.at(-1) === 0) bytes.pop()
    return Uint8Array.from(bytes)
  }
  read(block: Uint8Array): readonly FrameEntry[] {
    if (block.length === 0) return []
    this.bytes = block
    this.isWriting = false
    this.next = this.low = 0
    this.high = 0xFFFFFFFF
    for (let i = 0; i < 4; ++i) this.take()
    return this.entries(null)
  }
  private take(): void {
    this.code = (this.code << 8 | (this.next < this.bytes.length ? this.bytes[this.next++]! : 0)) >>> 0
  }
  /** `chance`: how likely a 1 is, of 4096. */
  private bit(chance: number, bit: number): number {
    const middle = this.low + Math.floor((this.high - this.low) / 4096) * chance
    if (!this.isWriting) bit = this.code <= middle ? 1 : 0
    if (bit === 1) this.high = middle
    else this.low = middle + 1
    while (((this.low ^ this.high) & 0xFF000000) === 0) {
      if (this.isWriting) (this.bytes as number[]).push(this.high >>> 24)
      else this.take()
      this.low = this.low << 8 >>> 0
      this.high = (this.high << 8 | 255) >>> 0
    }
    return bit
  }
  /** What the guesses go by stands in `goesBy`. */
  private byte(value: number, way: number): number {
    const { goesBy, places, logs, weights, chances, times, shift } = this
    const first = way * GUESSES
    let byte = 1
    for (let i = 7; i >= 0; --i) {
      let sum = 0
      for (let g = 0; g < GUESSES; ++g) {
        const place = Math.imul(goesBy[g]! + Math.imul(byte, 0x3C6EF372), 0x9E3779B1)
        const at = places[g] = (g << 32 - shift) + (Math.imul(place ^ place >>> 15, 0x85EBCA6B) >>> shift)
        const log = logs[g] = times[at] === 0 ? 0 : logOf[chances[at]! >> 4]!
        sum += log * weights[first + g]!
      }
      const chance = chanceOf[Math.max(-2047, Math.min(2047, Math.floor(sum / 65536))) + 2048]!
      const bit = this.bit(chance, value >> i & 1)
      const missed = bit * 4096 - chance
      for (let g = 0; g < GUESSES; ++g) {
        weights[first + g]! += logs[g]! * missed * LEARNS + 0x8000 >> 16
        const at = places[g]!, seen = times[at]!
        chances[at]! += Math.floor((bit * 65535 - chances[at]!) * PARTS[seen]! / 65536)
        if (seen < PARTS.length - 1) times[at] = seen + 1
      }
      byte = byte << 1 | bit
    }
    return byte & 255
  }

  private entries(given: readonly FrameEntry[] | null): readonly FrameEntry[] {
    const entries: FrameEntry[] = []
    let sum = 0, isMore = 1
    while (isMore) {
      const entry = given?.[entries.length]
      const change = this.single(0, 0, entry && 'change' in entry ? CHANGES.indexOf(entry.change) + 1 : 0)
      const slot = this.single(1, this.lastSlot, entry?.slot ?? 0)
      if (slot >= SLOTS || change > CHANGES.length) throw new Malformed('entry')
      this.lastSlot = slot
      if (change > 0) entries.push({ slot, change: CHANGES[change - 1]! })
      else entries.push({ slot, bytes: this.order(slot, entry && 'bytes' in entry ? entry.bytes : null) })
      const last = entries.at(-1)!
      sum += 'bytes' in last ? last.bytes.length + 100 : 100
      if (sum > LARGEST) throw new Malformed('frame')
      isMore = this.single(2, Math.min(entries.length, SPOTS), given && entries.length < given.length ? 1 : 0)
    }
    return entries
  }
  /** A byte beside the orders. */
  private single(way: number, by: number, value: number): number {
    for (let g = 0; g < GUESSES; ++g) this.goesBy[g] = mix(way + 1, g === 0 ? 0 : by + 1)
    return this.byte(value, way)
  }
  private size(slot: number, part: number, value: number): number {
    const { goesBy, last, before } = this
    goesBy[0] = part + 10
    goesBy[1] = mix(part + 20, last[slot]!)
    goesBy[2] = mix(mix(part + 30, last[slot]!), before[slot]!)
    goesBy[3] = mix(goesBy[2]!, slot)
    return this.byte(value, 3 + part)
  }
  private order(slot: number, given: Uint8Array | null): Uint8Array {
    const { goesBy, history, where } = this
    const length = given?.length ?? 0
    let size = this.size(slot, 0, length > 127 ? length & 127 | 128 : length)
    if (size > 127) size = (size & 127) + this.size(slot, 1, length >> 7 & 255) * 128
    if (size > MOST.order) throw new Malformed('order')
    const order = given ?? new Uint8Array(size)
    /** The three bytes before this one, and the first two. */
    let before = 0, kind = 0
    /** What came behind the same three bytes, as long as it goes on alike. */
    let twin = 0, alike = 0
    for (let i = 0; i < size; ++i) {
      if (i === 2) kind = before
      const place = mix(mix(before, slot), Math.min(i, 3)) >>> 18
      if (alike === 0) {
        twin = where[place]!
        if (twin !== 0) alike = 1
      }
      where[place] = this.end
      const guess = alike > 0 ? history[twin]! : 256
      const spot = Math.min(i, SPOTS), about = i < 2 ? i + 1 : kind + 3
      goesBy[0] = mix(about, spot * 300 + Math.min(size, 60))
      goesBy[1] = mix(mix(about, spot + 100), before & 0xFF)
      goesBy[2] = mix(mix(about, 200), before & 0xFFFF)
      goesBy[3] = mix(guess + 5000, Math.min(alike, LONGEST))
      const byte = order[i] = this.byte(given ? given[i]! : 0, IN_ORDER + (i < 2 ? i : 2 + Math.min(alike, LONGEST)))
      if (alike > 0) {
        alike = byte === guess ? alike + 1 : 0
        twin = twin + 1 & HISTORY - 1
      }
      history[this.end] = byte
      this.end = this.end + 1 & HISTORY - 1
      before = (before << 8 | byte) & 0xFFFFFF
    }
    this.before[slot] = this.last[slot]!
    this.last[slot] = kind
    return order
  }
}
