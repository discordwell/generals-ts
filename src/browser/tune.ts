// Music, an MP3 of minutes. The browser decodes it in pieces, a few seconds ahead of what is heard. An <audio> element would do it by itself, but the keys for media, a headset that is
// pulled out and Safari's rule that a click has to come first for each single one stop it, and it leaves a hole where a piece of music begins anew.

import { mp3Frame, mp3Start, mp3Table } from '../formats/mp3.ts'

/** So many bytes are read at once: 6 to 16 seconds. */
const READ = 1 << 18
/** A frame can need bytes of those before it. So a piece begins with the last ones of the piece before, and what is heard of them is left out. */
const BEFORE = 10

export interface Piece {
  buffer: AudioBuffer
  /** Seconds of the buffer that belong to the piece before */
  lead: number
  /** Seconds from the beginning of the music, which goes on when it comes round, and how many the piece has */
  from: number
  seconds: number
}

export class Tune {
  private declare readonly file: Blob
  private declare readonly loop: boolean
  private declare readonly count: number
  private at = 0
  private seconds = 0
  /** The frames before `at` */
  private before: Uint8Array = new Uint8Array(0)
  private countBefore = 0

  constructor(file: Blob, loop: boolean, count = READ) {
    this.file = file
    this.loop = loop
    this.count = count
  }

  /** The next piece that does not end before `from`, or null at the end. */
  async next(from: number): Promise<Piece | null> {
    for (let hasFrames = true; ;) {
      if (this.at >= this.file.size) {
        if (!this.loop || !hasFrames) return null
        this.at = this.countBefore = 0
        hasFrames = false
      }
      const bytes = await this.read(this.at)
      let i = this.at === 0 ? mp3Start(bytes) : 0
      if (i > bytes.length) { // A picture can stand in the texts at the head.
        this.at = i
        continue
      }
      const starts: number[] = []
      let first = -1
      let samples = 0
      let rate = 0
      while (i + 4 <= bytes.length) {
        const frame = mp3Frame(bytes, i)
        const isLast = frame !== null && this.at + i + frame.length >= this.file.size
        if (!frame || (first < 0 && !isLast && i + frame.length + 4 <= bytes.length && !mp3Frame(bytes, i + frame.length))) {
          i++
          continue
        }
        if (i + frame.length > bytes.length) break
        if (first >= 0 || mp3Table(bytes, i, frame) === null) {
          if (first < 0) first = i
          starts.push(i)
          samples = frame.samples
          rate = frame.rate
        }
        i += frame.length
      }
      this.at += Math.max(1, i)
      if (first < 0) continue
      hasFrames = true

      const seconds = (starts.length * samples) / rate
      const begins = this.seconds
      const { before, countBefore } = this
      const end = i
      this.before = bytes.slice(starts.at(-BEFORE) ?? first, end)
      this.countBefore = Math.min(BEFORE, starts.length)
      this.seconds += seconds
      if (this.seconds <= from) continue

      const piece = new Uint8Array((countBefore && before.length) + end - first)
      if (countBefore) piece.set(before)
      piece.set(bytes.subarray(first, end), piece.length - (end - first))
      const buffer = await new OfflineAudioContext(1, 1, rate).decodeAudioData(piece.buffer)
      // One that takes some samples from the beginning takes them from what is left out.
      const lead = Math.max(0, countBefore * samples - ((countBefore + starts.length) * samples - buffer.length)) / rate
      this.seconds = begins + buffer.duration - lead
      return { buffer, lead, from: begins, seconds: buffer.duration - lead }
    }
  }

  private async read(at: number): Promise<Uint8Array> { return new Uint8Array(await this.file.slice(at, at + this.count).arrayBuffer()) }
}
