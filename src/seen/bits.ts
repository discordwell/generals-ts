// Bits by chance: what often comes costs little. A binary range coder whose guesses learn from each bit. One function says how a letter is made up and serves both ways: a Writer takes the value and gives it back,
// a Reader leaves it aside and gives what stands there.

export interface Coder {
  /** What it is given says nothing. */
  readonly isReader: boolean
  /** 0 or 1. `at` is the place of its guess among the guesses. */
  bit(at: number, value: number): number
  /** `count` bits of which nobody knows anything beforehand. */
  plain(count: number, value: number): number
  /** Of a writer: so many bytes are certain by now. */
  readonly size: number
}

/** So many places does `whole` take, and so many `signed`. */
export const NUMBER = 32

/** A whole number from 0 to 2^30: how many bits it has, then the bits behind the first, of which the uppermost is guessed. */
export function whole(c: Coder, at: number, value: number): number {
  if (!c.isReader && !(value >= 0 && value < 0x3fffffff)) throw new RangeError(`${value} at ${at} is no number for a letter`)
  const all = value + 1
  let bits = 0
  while (c.bit(at + Math.min(bits, 15), all >> (bits + 1) ? 1 : 0)) if (++bits > 30) throw new RangeError('spoilt')
  if (bits === 0) return 0
  const next = c.bit(at + 16 + Math.min(bits, 14), (all >> (bits - 1)) & 1)
  return ((2 | next) << (bits - 1) | (bits > 1 ? c.plain(bits - 1, all & ((1 << (bits - 1)) - 1)) : 0)) - 1
}
export function signed(c: Coder, at: number, value: number): number {
  const size = whole(c, at, Math.abs(value))
  return size && c.bit(at + 31, value < 0 ? 1 : 0) ? -size : size
}
/** Any whole number of 32 bits, of which most are small. It takes WIDE places. */
export const WIDE = NUMBER + 1
export function wide(c: Coder, at: number, value: number): number {
  const isBig = c.bit(at + NUMBER, Math.abs(value) > 0xfffff ? 1 : 0)
  return isBig ? c.plain(32, value) | 0 : signed(c, at, value)
}
/** One of 2^bits things of which some come often. It takes 2^bits places. */
export function oneOf(c: Coder, at: number, bits: number, value: number): number {
  let node = 1
  for (let i = bits - 1; i >= 0; i--) node = node << 1 | c.bit(at + node, (value >> i) & 1)
  return node - (1 << bits)
}

const EVEN = 1024
/** Behind the guesses whoever says a letter keeps what has come last, so they have room for whole numbers. */
export const freshGuesses = (count: number): Uint32Array => new Uint32Array(count).fill(EVEN)

export class Writer implements Coder {
  readonly isReader = false
  readonly guesses: Uint32Array
  private bytes = new Uint8Array(2048)
  private length = 0
  private low = 0
  private range = 0xffffffff
  private held = 0
  private waiting = 1

  constructor(guesses: Uint32Array) { this.guesses = guesses }

  bit(at: number, value: number): number {
    const guess = this.guesses[at]!, bound = (this.range >>> 11) * guess
    if (value === 0) {
      this.range = bound
      this.guesses[at] = guess + ((2048 - guess) >> 5)
    } else {
      this.low += bound
      this.range -= bound
      this.guesses[at] = guess - (guess >> 5)
    }
    if (this.range < 0x1000000) this.grow()
    return value
  }
  plain(count: number, value: number): number {
    for (let i = count - 1; i >= 0; i--) {
      this.range >>>= 1
      if ((value >>> i) & 1) this.low += this.range
      if (this.range < 0x1000000) this.grow()
    }
    return value
  }
  get size(): number { return this.length + this.waiting + 4 }
  end(): Uint8Array {
    for (let i = 0; i < 5; i++) this.shift()
    // The first byte is always 0, and a reader takes what is missing at the end for 0.
    let end = this.length
    while (end > 1 && this.bytes[end - 1] === 0) end--
    return this.bytes.slice(1, end)
  }
  private grow(): void {
    do {
      this.range = (this.range << 8) >>> 0
      this.shift()
    } while (this.range < 0x1000000)
  }
  private shift(): void {
    if (this.low < 0xff000000 || this.low > 0xffffffff) {
      const carry = this.low > 0xffffffff ? 1 : 0
      for (let byte = this.held; this.waiting > 0; this.waiting--, byte = 0xff) this.put((byte + carry) & 0xff)
      this.held = Math.floor(this.low / 0x1000000) & 0xff
    }
    this.waiting++
    this.low = (this.low % 0x1000000) * 256
  }
  private put(byte: number): void {
    if (this.length === this.bytes.length) {
      const bytes = new Uint8Array(2 * this.length)
      bytes.set(this.bytes)
      this.bytes = bytes
    }
    this.bytes[this.length++] = byte
  }
}

export class Reader implements Coder {
  readonly isReader = true
  readonly size = 0
  readonly guesses: Uint32Array
  private readonly bytes: Uint8Array
  private at = 0
  private range = 0xffffffff
  private code = 0

  constructor(guesses: Uint32Array, bytes: Uint8Array) {
    this.guesses = guesses
    this.bytes = bytes
    for (let i = 0; i < 4; i++) this.code = (this.code << 8 | this.next()) >>> 0
  }

  bit(at: number): number {
    const guess = this.guesses[at]!, bound = (this.range >>> 11) * guess
    let value = 0
    if (this.code < bound) {
      this.range = bound
      this.guesses[at] = guess + ((2048 - guess) >> 5)
    } else {
      value = 1
      this.code -= bound
      this.range -= bound
      this.guesses[at] = guess - (guess >> 5)
    }
    if (this.range < 0x1000000) this.grow()
    return value
  }
  plain(count: number): number {
    let value = 0
    for (let i = 0; i < count; i++) {
      this.range >>>= 1
      const bit = this.code >= this.range ? 1 : 0
      if (bit) this.code -= this.range
      value = value << 1 | bit
      if (this.range < 0x1000000) this.grow()
    }
    return value
  }
  private grow(): void {
    do {
      this.range = (this.range << 8) >>> 0
      this.code = (this.code << 8 | this.next()) >>> 0
    } while (this.range < 0x1000000)
  }
  private next(): number { return this.at < this.bytes.length ? this.bytes[this.at++]! : 0 }
}
