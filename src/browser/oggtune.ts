// Music of a pack as OGG (Vorbis or Opus), in pieces like an MP3 (tune.ts): a piece is the heads of the file and a few of its pages, which a browser decodes like a file of its own. How long it is stands in the pages.

import { oggPages, oggRate } from '../formats/soundlength.ts'
import type { Piece } from './tune.ts'

/** Seconds of a piece */
const LONG = 10
/** What a decoder gives of the first packets is not whole yet. So a piece begins so many pages before, and what is heard of them is left out. */
const BEFORE = 2
/** Packets that say what the file is: Vorbis has three, Opus two. */
const HEADS = { vorbis: 3, opus: 2 }

interface Page { from: number; to: number; /** Samples from the beginning up to its end */ end: number }

export class OggTune {
  private readonly file: Blob
  private readonly loop: boolean
  private bytes: Uint8Array<ArrayBuffer> | null = null
  private heads = 0
  private pages: Page[] = []
  private rate = 0
  /** The page that comes next, and the time at which this round began */
  private at = 0
  private round = 0
  /** This browser takes the file as a whole or not at all. */
  private whole: AudioBuffer | null = null

  constructor(file: Blob, loop: boolean) {
    this.file = file
    this.loop = loop
  }

  private async open(): Promise<Uint8Array<ArrayBuffer>> {
    const bytes = new Uint8Array(await this.file.arrayBuffer()), rate = oggRate(bytes)
    let left = 0, last = 0
    for (const { from, to, time } of oggPages(bytes)) {
      if (from === 0) left = bytes[from + 27 + bytes[from + 26]!] === 0x4f ? HEADS.opus : HEADS.vorbis // OpusHead
      if (left > 0) {
        for (let i = 0; i < bytes[from + 26]!; i++) if (bytes[from + 27 + i]! < 255) left--
        this.heads = to
      } else this.pages.push({ from, to, end: last = Math.max(last, time ?? last) })
    }
    if (rate === 0 || this.pages.length === 0 || last === 0) throw new Error('This is no OGG with Vorbis or Opus in it.')
    this.rate = rate
    return (this.bytes = bytes)
  }
  private decode(bytes: Uint8Array<ArrayBuffer>): Promise<AudioBuffer> { return new OfflineAudioContext(1, 1, this.rate).decodeAudioData(bytes.slice().buffer) }

  /** The next piece that does not end before `from`, or null at the end. */
  async next(from: number): Promise<Piece | null> {
    const bytes = this.bytes ?? await this.open(), { pages, rate } = this, length = pages.at(-1)!.end / rate
    for (;;) {
      if (this.at >= pages.length) {
        if (!this.loop) return null
        this.at = 0
        this.round += length
      }
      if (this.whole) {
        this.at = pages.length
        if (this.round + length <= from) continue
        return { buffer: this.whole, lead: 0, from: this.round, seconds: length }
      }
      const first = this.at, begins = first === 0 ? 0 : pages[first - 1]!.end, last = pages.findIndex(({ end }, i) => i >= first && (end - begins >= LONG * rate || i === pages.length - 1))
      this.at = last + 1
      const { end } = pages[last]!
      if (end === begins || this.round + end / rate <= from) continue
      const start = Math.max(0, first - BEFORE), part = new Uint8Array(this.heads + pages[last]!.to - pages[start]!.from)
      part.set(bytes.subarray(0, this.heads))
      part.set(bytes.subarray(pages[start]!.from, pages[last]!.to), this.heads)
      const buffer = await this.decode(part).catch(() => null), lead = buffer ? buffer.length - (end - begins) : -1
      // One sample is as good as none, and what is missing at the very beginning is the decoder's own.
      if (!buffer || lead < (first === 0 ? -0.1 : 0) * rate || lead > (begins - (start === 0 ? 0 : pages[start - 1]!.end)) + rate / 2) {
        this.whole = await this.decode(bytes)
        this.at = 0
        continue
      }
      return { buffer, lead: Math.max(0, lead) / rate, from: this.round + begins / rate, seconds: (end - begins + Math.min(0, lead)) / rate }
    }
  }
}
