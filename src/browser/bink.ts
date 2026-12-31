// Bink in the worker: opens films in the player's files, decodes them and keeps their time. bink-page.ts plays their sound.

import { BINKSURFACE24, BINKSURFACE32, BINKSURFACE555, BINKSURFACE565, type BINK, type BinkLibrary, BINKW32 } from '../engine/bink.ts'
import type { D3DPOINTER } from '../engine/d3d8.ts'
import { type File, File_access, File_seekMode, G } from '../engine/all.ts'
import { BinkAudio, BinkFilm, type BinkVideo, readBinkHead } from '../formats/bink.ts'
import type { Link } from './link.ts'

/** Samples of a film, and when they are to be heard, in milliseconds since 1970. */
export interface BinkSound {
  film: number
  at: number
  rate: number
  channels: Float32Array<ArrayBuffer>[]
}

/** A film has its sound about 0.75 seconds before its pictures. If the engine stands still for longer, the film goes on where it was. */
const PATIENCE = 700
/** So long it takes until the page has got the first sound. */
const LATENCY = 30

class Film implements BINK {
  declare readonly Width: number
  declare readonly Height: number
  declare readonly Frames: number
  FrameNum: number = 1

  declare readonly id: number
  declare readonly file: File
  declare readonly film: BinkFilm
  declare readonly audio: BinkAudio | null
  declare readonly period: number
  declare readonly rate: number
  /** The frame whose picture the decoder holds, 0 for none. */
  private decoded: number = 0
  /** When the first frame was shown, and how many came after it. */
  private start: number = NaN
  private passed: number = 0
  private samples: number = 0

  constructor(id: number, file: File, film: BinkFilm, hasSound: boolean) {
    const { width, height, offsets, rate, rateDiv, tracks } = film.head
    this.id = id
    this.file = file
    this.film = film
    this.Width = width
    this.Height = height
    this.Frames = offsets.length - 1
    this.period = (1000 * rateDiv) / rate
    this.rate = tracks[0]?.rate ?? 0
    this.audio = hasSound && tracks[0] ? new BinkAudio(tracks[0]) : null
  }

  /** By how much the next frame is late. Half a frame early counts as in time, so that frames of the engine that come at the same rate fall between two of these times and not on them. */
  private late(): number {
    return performance.now() - (this.start + (this.passed - 0.5) * this.period)
  }

  wait(): number {
    if (Number.isNaN(this.start)) return 0
    const late = this.late()
    if (late > PATIENCE) this.start += late
    return late < 0 ? 1 : 0
  }

  doFrame(link: Link): void {
    if (Number.isNaN(this.start)) this.start = performance.now()
    if (this.decoded === this.FrameNum) return
    this.decoded = this.FrameNum
    const { audio } = this
    if (!audio) {
      this.film.decode(this.FrameNum - 1, true)
      return
    }
    const pieces: Float32Array[][] = []
    this.film.decode(this.FrameNum - 1, true, (track, words, start, end) => {
      if (track !== 0) return
      audio.begin(words, start, end)
      while (audio.next()) pieces.push(audio.out.map(channel => channel.slice()))
    })
    if (pieces.length === 0) return
    const channels = audio.out.map((_, c) => {
      const whole = new Float32Array(pieces.length * audio.blockLength)
      pieces.forEach((piece, i) => whole.set(piece[c]!, i * audio.blockLength))
      return whole
    })
    const at = performance.timeOrigin + this.start + (1000 * this.samples) / this.rate + LATENCY
    this.samples += channels[0]!.length
    link.send('bink sound', { film: this.id, at, rate: this.rate, channels } satisfies BinkSound, channels.map(channel => channel.buffer))
  }

  /** A film that has fallen behind leaves out pictures, but never the first or the last, for which the game waits. */
  nextFrame(link: Link): void {
    this.FrameNum = (this.FrameNum % this.Frames) + 1
    this.passed++
    while (this.late() > 2 * this.period && this.FrameNum > 1 && this.FrameNum < this.Frames - 1) {
      this.doFrame(link)
      this.FrameNum++
      this.passed++
    }
  }

  /** The pictures before that one are decoded without being seen, since each is made of the one before. */
  goto(frame: number): void {
    const target = Math.max(1, Math.min(frame, this.Frames))
    for (let i = this.decoded < target ? this.decoded + 1 : 1; i < target; i++) this.film.decode(i - 1, true)
    this.decoded = target - 1
    this.FrameNum = target
    this.start = NaN
    this.passed = this.samples = 0
  }
}

// The colours of a pixel are the sum of what its brightness and the two colours of its square give, as BT.601 has it. The tables have the three of them placed in the pixel.
const LOW = 384
type Tables = readonly [red: Uint32Array, green: Uint32Array, blue: Uint32Array]
const place = (keep: number, shift: number, rest = 0): Uint32Array => Uint32Array.from({ length: 1152 }, (_, i) => (((Math.max(0, Math.min(255, i - LOW)) >> (8 - keep)) << shift) | rest) >>> 0)
const tables: Record<number, Tables> = {}
const makers: Record<number, () => Tables> = {
  [BINKSURFACE24]: () => [place(8, 16), place(8, 8), place(8, 0)],
  [BINKSURFACE32]: () => [place(8, 16, 0xff000000), place(8, 8), place(8, 0)],
  [BINKSURFACE555]: () => [place(5, 10), place(5, 5), place(5, 0)],
  [BINKSURFACE565]: () => [place(5, 11), place(6, 5), place(5, 0)],
}
const times = (factor: number, middle: number, more = 0): Int32Array => Int32Array.from({ length: 256 }, (_, i) => Math.round(factor * (i - middle) + more))
const brightness = times(255 / 219, 16, LOW)
const redOfV = times(1.596, 128)
const greenOfU = times(-0.391, 128)
const greenOfV = times(-0.813, 128)
const blueOfU = times(2.018, 128)

export function copyPicture(video: BinkVideo, dest: D3DPOINTER, destpitch: number, destheight: number, destx: number, desty: number, flags: number): void {
  const [reds, greens, blues] = (tables[flags] ??= makers[flags]!())
  const [luma, cb, cr] = [video.planes[0]!, video.planes[1]!, video.planes[2]!]
  const lights = luma.bytes
  const { u8, u16, u32 } = dest
  const size = flags === BINKSURFACE32 ? 4 : flags === BINKSURFACE24 ? 3 : 2
  const width = Math.min(video.width, Math.floor(destpitch / size) - destx)
  const height = Math.min(video.height, destheight - desty)
  for (let y = 0; y < height; y++) {
    let from = y * luma.stride
    let color = (y >> 1) * cb.stride
    let to = dest.offset + (desty + y) * destpitch + destx * size
    if (size === 4) to >>= 2
    else if (size === 2) to >>= 1
    for (let x = 0; x < width; x += 2, color++) {
      const u = cb.bytes[color]!
      const v = cr.bytes[color]!
      const r = redOfV[v]!
      const g = greenOfU[u]! + greenOfV[v]!
      const b = blueOfU[u]!
      const first = brightness[lights[from++]!]!
      const second = brightness[lights[from++]!]!
      const left = reds[first + r]! | greens[first + g]! | blues[first + b]!
      const right = reds[second + r]! | greens[second + g]! | blues[second + b]!
      const isPair = x + 1 < width
      if (size === 2) {
        u16[to++] = left
        if (isPair) u16[to++] = right
      } else if (size === 4) {
        u32[to++] = left
        if (isPair) u32[to++] = right
      } else {
        u8[to++] = left
        u8[to++] = left >> 8
        u8[to++] = left >> 16
        if (!isPair) break
        u8[to++] = right
        u8[to++] = right >> 8
        u8[to++] = right >> 16
      }
    }
  }
}

export function startBink(link: Link): void {
  let opened = 0
  let hasSound = false

  const library: BinkLibrary = {
    BinkOpen(name) {
      const file = G.TheFileSystem!.openFile(name, File_access.READ | File_access.BINARY)
      if (!file) return null
      const read = (offset: number, into: Uint8Array): number => (file.seek(offset, File_seekMode.START) === offset ? Math.max(0, file.read(into, into.length)) : 0)
      const head = readBinkHead(read)
      if (!head) {
        file.close()
        return null
      }
      return new Film(++opened, file, new BinkFilm(head, read), hasSound)
    },
    BinkClose(bnk) {
      const film = bnk as Film
      film.file.close()
      if (film.audio) link.send('bink close', film.id)
    },
    BinkWait: bnk => (bnk as Film).wait(),
    BinkDoFrame(bnk) {
      ;(bnk as Film).doFrame(link)
      return 0
    },
    BinkNextFrame: bnk => (bnk as Film).nextFrame(link),
    BinkGoto: (bnk, frame) => (bnk as Film).goto(frame),
    BinkCopyToBuffer(bnk, dest, destpitch, destheight, destx, desty, flags) {
      copyPicture((bnk as Film).film.video, dest, destpitch, destheight, destx, desty, flags)
      return 0
    },
    BinkSetVolume(bnk, _trackid, volume) {
      const film = bnk as Film
      if (film.audio) link.send('bink volume', { film: film.id, volume: volume / 32768 })
    },
    BinkSetSoundTrack(total_tracks) {
      hasSound = total_tracks > 0
    },
    BinkSoundUseDirectSound() {
      hasSound = true
      return 1
    },
  }
  BINKW32.dll = library
}
