// gzip as hard as it goes, for what is packed once and fetched by everybody (store.ts). The same bytes give the same file on every machine. Nobody promises that of node's, which is Chromium's zlib: it finds other repetitions than the usual one, and leaves a twelfth more.

import { crc32 } from '../../src/formats/zip.ts'

// RFC 1951: what stands there is a byte, or a length and how far back the same stands. Bytes, the end and lengths are numbers of one alphabet, distances of another.
const SHORTEST = 3, LONGEST = 258, FARTHEST = 1 << 15, END = 256, LETTERS = 286, DISTANCES = 30, LONGEST_CODE = 15
/** A long number is a letter and bits behind it: the letter says how many, and has the first bits of the number, one of a distance and two of a length. */
const bitsBehind = (number: number, first: number): number => Math.max(0, 31 - Math.clz32(number) - first)
const letterOf = (number: number, first: number): number => (bitsBehind(number, first) << first) + (number >> bitsBehind(number, first))
const LengthLetter = Uint16Array.from({ length: LONGEST + 1 }, (_, length) => (length === LONGEST ? LETTERS - 1 : END + 1 + letterOf(Math.max(0, length - SHORTEST), 2)))
const LengthBits = Uint8Array.from({ length: LONGEST + 1 }, (_, length) => (length === LONGEST ? 0 : bitsBehind(Math.max(0, length - SHORTEST), 2)))
const DistanceLetter = Uint8Array.from({ length: FARTHEST + 1 }, (_, distance) => letterOf(Math.max(0, distance - 1), 1))
/** Behind the letter of a distance */
const bitsOf = (letter: number): number => Math.max(0, (letter >> 1) - 1)

/** So many places with the same three bytes are looked at for each byte. */
const LOOKS = 1024
/** A block, which has codes of its own, may begin after so many bytes. */
const PIECE = 2048
/** So often the shortest way is looked for, each time by the codes that came out of the last one. */
const ROUNDS = 7

/** Where three bytes stood last, and -1 for all between two uses: to make it anew takes longer than a small piece does. */
const last = new Int32Array(1 << 24).fill(-1)
/** What stands earlier and is the same: for each place from `from[place]` on, longer and longer, and each as near as it is to be had */
function repetitions(bytes: Uint8Array, looks: number): { from: Uint32Array; lengths: number[]; distances: number[] } {
  const from = new Uint32Array(bytes.length + 1), lengths: number[] = [], distances: number[] = [], before = new Int32Array(bytes.length), keyAt = (i: number): number => bytes[i]! | (bytes[i + 1]! << 8) | (bytes[i + 2]! << 16)
  for (let i = 0; i < bytes.length; i++) {
    from[i] = lengths.length
    const most = Math.min(LONGEST, bytes.length - i)
    if (most < SHORTEST) continue
    const key = keyAt(i)
    let best = SHORTEST - 1
    for (let at = last[key]!, left = looks; at >= 0 && i - at <= FARTHEST && best < most && left > 0; at = before[at]!, left--) {
      if (bytes[at + best] !== bytes[i + best]) continue
      let length = SHORTEST
      while (length < most && bytes[at + length] === bytes[i + length]) length++
      if (length <= best) continue
      lengths.push(best = length)
      distances.push(i - at)
    }
    before[i] = last[key]!
    last[key] = i
  }
  for (let i = 0; i + SHORTEST <= bytes.length; i++) last[keyAt(i)] = -1
  from[bytes.length] = lengths.length
  return { from, lengths, distances }
}

/** How long the code of each letter is when those that come often have short ones and none has more than `most` bits (package-merge). Two have one at least, as some readers want it. */
function codeLengths(counts: ArrayLike<number>, most: number): Uint8Array {
  const lengths = new Uint8Array(counts.length), letters = Array.from(counts, (_, letter) => letter).filter(letter => counts[letter]! > 0)
  for (let letter = 0; letters.length < 2; letter++) if (!letters.includes(letter)) letters.push(letter)
  letters.sort((a, b) => counts[a]! - counts[b]! || a - b)
  const weights = letters.map(letter => counts[letter]!), rows: boolean[][] = []
  let row = weights
  for (let bits = 1; bits < most; bits++) {
    const next: number[] = [], isLetter: boolean[] = []
    for (let pair = 0, letter = 0; letter < weights.length || pair + 1 < row.length;) {
      const both = pair + 1 < row.length ? row[pair]! + row[pair + 1]! : Infinity
      isLetter.push(letter < weights.length && weights[letter]! <= both)
      if (isLetter.at(-1)) next.push(weights[letter++]!)
      else {
        next.push(both)
        pair += 2
      }
    }
    rows.push(isLetter)
    row = next
  }
  let take = 2 * letters.length - 2
  for (const isLetter of rows.reverse()) {
    let count = 0
    for (let i = 0; i < take; i++) if (isLetter[i]) lengths[letters[count++]!]!++
    take = 2 * (take - count)
  }
  for (let i = 0; i < take; i++) lengths[letters[i]!]!++
  return lengths
}

/** The codes of a block as they stand before it: pairs of a letter of a third alphabet, and the number behind it. 16: the last one 3 to 6 times more, 17 and 18: none for 3 to 10 and for 11 to 138 */
const Behind = new Uint8Array(19).fill(2, 16, 17).fill(3, 17, 18).fill(7, 18), ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]
interface Codes { letters: Uint8Array; distances: Uint8Array; counts: [number, number, number]; said: [letter: number, behind: number][]; saying: Uint8Array; bits: number }
function codesFor(counts: Uint32Array): Codes {
  const letters = codeLengths(counts.subarray(0, LETTERS), LONGEST_CODE), distances = codeLengths(counts.subarray(LETTERS), LONGEST_CODE), said: Codes['said'] = []
  const used = (lengths: Uint8Array): number => lengths.findLastIndex(length => length > 0) + 1, all = [...letters.subarray(0, used(letters)), ...distances.subarray(0, used(distances))]
  for (let i = 0, run: number; i < all.length; i += run) {
    for (run = 1; all[i + run] === all[i]; run++);
    if (all[i] === 0 && run >= 3) said.push(run > 10 ? [18, (run = Math.min(run, 138)) - 11] : [17, run - 3])
    else if (i > 0 && all[i] === all[i - 1] && run >= 3) said.push([16, (run = Math.min(run, 6)) - 3])
    else {
      said.push([all[i]!, 0])
      run = 1
    }
  }
  const often = new Uint32Array(19)
  for (const [letter] of said) often[letter]!++
  const saying = codeLengths(often, 7), last = ORDER.findLastIndex(letter => saying[letter]! > 0) + 1
  let bits = 3 + 14 + 3 * last
  for (const [letter] of said) bits += saying[letter]! + Behind[letter]!
  for (let letter = 0; letter < LETTERS; letter++) bits += counts[letter]! * letters[letter]!
  for (let letter = 0; letter < DISTANCES; letter++) bits += counts[LETTERS + letter]! * distances[letter]!
  return { letters, distances, counts: [used(letters), used(distances), last], said, saying, bits }
}

interface Block { end: number; counts: Uint32Array; codes: Codes }
/** Pieces become one block as long as that saves something, those first that save most. The bits behind the letters are the same either way. */
function blocksOf(pieces: Uint32Array[], length: number): Block[] {
  const blocks = pieces.map((counts, i): Block => ({ end: Math.min(length, (i + 1) * PIECE), counts, codes: codesFor(counts) }))
  const join = (a: Block, b: Block): Block => {
    const counts = a.counts.map((count, letter) => count + b.counts[letter]!)
    counts[END] = 1
    return { end: b.end, counts, codes: codesFor(counts) }
  }
  const joined = blocks.slice(1).map((block, i) => join(blocks[i]!, block)), saves = (i: number): number => blocks[i]!.codes.bits + blocks[i + 1]!.codes.bits - joined[i]!.codes.bits
  while (joined.length > 0) {
    let best = 0
    for (let i = 1; i < joined.length; i++) if (saves(i) > saves(best)) best = i
    if (saves(best) < 0) break
    blocks.splice(best, 2, joined[best]!)
    joined.splice(best, 1)
    if (best > 0) joined[best - 1] = join(blocks[best - 1]!, blocks[best]!)
    if (best < joined.length) joined[best] = join(blocks[best]!, blocks[best + 1]!)
  }
  return blocks
}

class Bits {
  private readonly bytes: number[] = []
  private held = 0
  private count = 0
  put(number: number, bits: number): void {
    for (let i = 0; i < bits; i++) {
      this.held |= ((number >> i) & 1) << this.count
      if (++this.count === 8) {
        this.bytes.push(this.held)
        this.held = this.count = 0
      }
    }
  }
  end(): Uint8Array { return new Uint8Array(this.count > 0 ? [...this.bytes, this.held] : this.bytes) }
}
/** The codes themselves, in order of their lengths and then of their letters, with the first bit lowest */
function writerOf(lengths: Uint8Array, out: Bits): (letter: number) => void {
  const codes = new Uint16Array(lengths.length)
  let code = 0
  for (let bits = 1; bits <= LONGEST_CODE; bits++, code <<= 1) for (let letter = 0; letter < lengths.length; letter++) if (lengths[letter] === bits) {
    for (let bit = 0; bit < bits; bit++) codes[letter]! |= ((code >> bit) & 1) << (bits - 1 - bit)
    code++
  }
  return letter => out.put(codes[letter]!, lengths[letter]!)
}

/** Two numbers for each step: how many bytes it goes, and how far back they stand, less 1. One byte is that byte itself. */
type Steps = number[]
/** The way through these bytes that takes the fewest bits by the codes of these blocks */
function shortest(bytes: Uint8Array, { from, lengths, distances }: ReturnType<typeof repetitions>, blocks: readonly Block[]): Steps {
  const { length } = bytes, bits = new Float64Array(length + 1).fill(Infinity, 1), step = new Uint16Array(length + 1), back = new Uint16Array(length + 1)
  let start = 0
  for (const { end, codes } of blocks.length > 0 ? blocks : [{ end: length, codes: null }]) {
    // What the last way had none of is dear, and not forbidden.
    const letters = Uint8Array.from({ length: LETTERS }, (_, letter) => (codes ? codes.letters[letter] || 13 : 8)), ofLength = LengthLetter.map((letter, length) => letters[letter]! + LengthBits[length]!)
    const ofDistance = Uint8Array.from({ length: DISTANCES }, (_, letter) => (codes ? codes.distances[letter] || 10 : 5) + bitsOf(letter))
    for (let i = start; i < end; i++) {
      const one = bits[i]! + letters[bytes[i]!]!
      if (one < bits[i + 1]!) {
        bits[i + 1] = one
        step[i + 1] = 1
      }
      for (let k = from[i]!, size = SHORTEST; k < from[i + 1]!; k++) {
        const far = bits[i]! + ofDistance[DistanceLetter[distances[k]!]!]!
        for (; size <= lengths[k]!; size++) if (far + ofLength[size]! < bits[i + size]!) {
          bits[i + size] = far + ofLength[size]!
          step[i + size] = size
          back[i + size] = distances[k]! - 1
        }
      }
    }
    start = end
  }
  const steps: Steps = []
  for (let i = length; i > 0; i -= step[i]!) steps.push(back[i]!, step[i]!)
  return steps.reverse()
}
/** How often each letter comes, for each piece, and the bits behind letters in all */
function counted(bytes: Uint8Array, steps: Steps): { pieces: Uint32Array[]; behind: number } {
  const pieces = Array.from({ length: Math.max(1, Math.ceil(bytes.length / PIECE)) }, () => new Uint32Array(LETTERS + DISTANCES).fill(1, END, END + 1))
  let behind = 0
  for (let k = 0, i = 0; k < steps.length; i += steps[k]!, k += 2) {
    const counts = pieces[Math.floor(i / PIECE)]!, size = steps[k]!, letter = DistanceLetter[steps[k + 1]! + 1]!
    if (size === 1) counts[bytes[i]!]!++
    else {
      counts[LengthLetter[size]!]!++
      counts[LETTERS + letter]!++
      behind += LengthBits[size]! + bitsOf(letter)
    }
  }
  return { pieces, behind }
}

function write(bytes: Uint8Array, steps: Steps, blocks: readonly Block[]): Uint8Array {
  const out = new Bits()
  let k = 0, i = 0
  for (const { end, codes: { letters, distances, counts, said, saying } } of blocks) {
    const letter = writerOf(letters, out), distance = writerOf(distances, out), say = writerOf(saying, out)
    out.put(end === bytes.length ? 1 : 0, 1)
    out.put(2, 2)
    out.put(counts[0] - END - 1, 5)
    out.put(counts[1] - 1, 5)
    out.put(counts[2] - 4, 4)
    for (const one of ORDER.slice(0, counts[2])) out.put(saying[one]!, 3)
    for (const [one, behind] of said) {
      say(one)
      out.put(behind, Behind[one]!)
    }
    for (; i < end; i += steps[k]!, k += 2) {
      const size = steps[k]!, back = steps[k + 1]!
      if (size === 1) letter(bytes[i]!)
      else {
        letter(LengthLetter[size]!)
        out.put(size - SHORTEST, LengthBits[size]!)
        distance(DistanceLetter[back + 1]!)
        out.put(back, bitsBehind(back, 1))
      }
    }
    letter(END)
  }
  return out.end()
}

function packing(bytes: Uint8Array, looks: number, rounds: number): { bits: number; steps: Steps; blocks: Block[] } {
  const found = repetitions(bytes, looks)
  let blocks: Block[] = [], best: { bits: number; steps: Steps; blocks: Block[] } | null = null
  for (let round = 0; round < rounds; round++) {
    const steps = shortest(bytes, found, blocks), { pieces, behind } = counted(bytes, steps)
    blocks = blocksOf(pieces, bytes.length)
    const bits = blocks.reduce((sum, { codes }) => sum + codes.bits, behind)
    if (!best || bits < best.bits) best = { bits, steps, blocks }
  }
  return best!
}
/** About how many bits these bytes take, in a small part of the time: to choose between two ways to write the same */
export const roughly = (bytes: Uint8Array): number => packing(bytes, 16, 1).bits

/** No name, no time and no machine stands in it. */
export function gzipped(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const { steps, blocks } = packing(bytes, LOOKS, ROUNDS), packed = write(bytes, steps, blocks), all = new Uint8Array(10 + packed.length + 8), view = new DataView(all.buffer)
  all.set([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 2, 255])
  all.set(packed, 10)
  view.setUint32(all.length - 8, crc32(bytes), true)
  view.setUint32(all.length - 4, bytes.length, true)
  return all
}
