// Whether a picture would show anything new. Nobody has touched mouse or keys for a while, and then each tape is held against the one before, word by word, in the engine's worker: what is the same is not drawn again, and where only
// clouds, flags, smoke and water go on there are 30 pictures a second, as many as in 2003. docs/two-threads.md, "A quiet machine"

import { HEAD_WORDS, UNIT_WORDS } from './cratelook.ts'
import type { Recorder } from './d3d8record.ts'
import { OP, TELL } from './d3d8tape.ts'
import { D3DTS_TEXTURE0 } from '../engine/d3d8.ts'

/** `none`: the same picture. `calm`: what goes on by itself, for its beauty. `much`: all else, and whenever nobody has looked. */
export type News = 'none' | 'calm' | 'much'

/** Milliseconds without mouse and keys before anybody looks, and before there are fewer pictures. */
const LOOKS_BEHIND = 1000, CALM_BEHIND = 10_000
/** And before the battle behind a menu has fewer, which nobody plays. In 2003 it had 30 from the start. */
const SHOW_BEHIND = 60_000
/** So many tapes in a row have to be calm: in a fight there are some between two shots. */
const STEADY = 30
/** So many in a row were the same: then the engine has nothing to do either. */
const STILL = 30
/** From so many bytes on a tape is that of a battle, and after one that was not calm nobody looks at the next ones. */
const LARGE = 1 << 18
/** So much smoke comes in a frame at most where nothing burns or bursts, and so many single puffs are there. */
const FEW = 12
/** Head of the crate's effects (EffectRows.end): puffs, joints, new pictures, those that are born, those that go, and how often all have moved */
const EFFECTS = { HEAD: 16, PUFFS: 2, JOINTS: 3, PICTURES: 4, BORN: 6, GONE: 7, MOVED: 8 }
/** Head of the crate's frame (RowWriter.end): its number, lights, and the two clocks. Words of a unit: where its animation stands, and its look with the number of the animation above it */
const FRAME = { NUMBER: 1, UNITS: 2, CONTROLS: 3, LIGHTS: 4, CLOCK: 5, LOGIC: 6 }, POSE = 3, LOOK = 6

const isSame = (now: Uint32Array, n: number, before: Uint32Array, b: number, words: number): boolean => {
  for (let i = 0; i < words; i++) if (now[n + i] !== before[b + i]) return false
  return true
}

export class Rest {
  /** When somebody has touched mouse or keys last. */
  private touched = -Infinity
  private words = new Int32Array(0)
  private count = 0
  private piece = new Uint32Array(0)
  /** So many of the next ones nobody looks at. */
  private skips = 0
  private calm = 0
  private nones = 0
  private isCalmNow = false
  /** Whether what one sees is only a show. */
  isShow = (): boolean => false
  /** What was new last, for tools */
  why = ''
  /** What is locked for the next tape is empty: whoever locks it does not fill all of it, and what stood there before would be taken for news. */
  isClean = false

  touch(now: number): void {
    this.touched = now
    this.forget()
  }
  private forget(): void {
    this.count = this.calm = this.nones = 0
    this.isClean = this.isCalmNow = false
  }
  /** Nothing has changed for so long that the engine need not look more often than some times a second. */
  get isStill(): boolean { return this.nones >= STILL }
  /** As the last tape was */
  get isCalm(): boolean { return this.isCalmNow }

  /** What is on the tape that is about to be handed over. */
  look(tape: Pick<Recorder, 'w' | 'count' | 'pieces' | 'bytes'>, now: number): News {
    const news = this.hold(tape, now), is = news === 'much' && now - this.touched >= SHOW_BEHIND && this.isShow() ? 'calm' : news
    this.isCalmNow = is === 'calm'
    return is
  }
  private hold({ w, count, pieces, bytes }: Pick<Recorder, 'w' | 'count' | 'pieces' | 'bytes'>, now: number): News {
    if (now - this.touched < LOOKS_BEHIND || pieces.length > 1) {
      this.forget()
      return 'much'
    }
    if (this.skips > 0) return (this.skips--, 'much')
    const used = (bytes >> 2) + 1, piece = pieces[0]?.u32 ?? new Uint32Array(0), news = this.count > 0 ? this.compare(w, count, piece) : 'much'
    if (news !== 'none') this.keep(w, count, piece.subarray(0, used))
    this.nones = news === 'none' ? this.nones + 1 : 0
    this.calm = news === 'much' ? 0 : this.calm + 1
    if (news === 'much' && bytes > LARGE && this.isClean) this.skips = STEADY
    this.isClean = true
    return news !== 'calm' || (this.calm >= STEADY && now - this.touched >= CALM_BEHIND) ? news : 'much'
  }

  private keep(w: Int32Array, count: number, piece: Uint32Array): void {
    if (this.words.length < count) this.words = new Int32Array(2 * count)
    if (this.piece.length < piece.length) this.piece = new Uint32Array(2 * piece.length)
    this.words.set(w.subarray(0, count))
    this.piece.set(piece)
    this.count = count
  }

  private compare(w: Int32Array, count: number, piece: Uint32Array): News {
    const { words: old, piece: had } = this
    let news: News = 'none', now = 0, was = 0
    while (now < count || was < this.count) {
      // A picture that is written into a texture, as the radar and the fog of war are
      if (now < count && (w[now]! & 255) === OP.PIXELS) {
        news = 'calm'
        now += w[now]! >>> 8
        continue
      }
      if (was < this.count && (old[was]! & 255) === OP.PIXELS) {
        was += old[was]! >>> 8
        continue
      }
      this.why = `command ${w[now]! & 255}`
      if (now >= count || was >= this.count || w[now] !== old[was]) return 'much'
      const size = w[now]! >>> 8, equal = (from: number, to: number): boolean => {
        for (let i = from; i < to; i++) if (w[now + i] !== old[was + i]) return false
        return true
      }
      switch (w[now]! & 255) {
        case OP.WRITEDYNAMIC:
          if (!equal(1, 4) || !equal(6, size)) return 'much'
          if (isSame(piece, w[now + 5]! >> 2, had, old[was + 5]! >> 2, w[now + 3]! + 3 >> 2)) break
          if (w[now + 7] !== 0) return 'much' // Those of somebody who moves
          news = 'calm'
          break
        case OP.DRAWUP:
          if (!equal(1, 3) || !equal(5, size)) return 'much'
          break // What is drawn so covers the screen, and its colour stands among the states.
        case OP.CRATE: {
          const part = this.crate(w[now + 1]!, piece, w[now + 5]! >> 2, w[now + 3]! >> 2, had, old[was + 5]! >> 2, old[was + 3]! >> 2)
          if (part === 'much' || !equal(1, 3)) return 'much'
          if (part === 'calm') news = part
          break
        }
        case OP.TRANSFORM:
          if (w[now + 1] !== old[was + 1]) return 'much'
          if (equal(2, size)) break
          if (w[now + 1]! < D3DTS_TEXTURE0 || w[now + 1]! >= D3DTS_TEXTURE0 + 8) return 'much'
          news = 'calm' // Clouds and water
          break
        case OP.WORLD: case OP.WATER: case OP.TRACKS: // Their last word is the time.
          if (!equal(1, 2)) return 'much'
          if (!equal(2, 3)) news = 'calm'
          break
        case OP.GROUND:
          if (!equal(1, 6)) return 'much'
          if (!equal(6, size)) news = 'calm' // How trees sway
          break
        default:
          if (!equal(1, size)) return 'much'
      }
      now += size
      was += size
    }
    this.why = ''
    return news
  }

  private crate(what: number, now: Uint32Array, n: number, words: number, before: Uint32Array, b: number, hadWords: number): News {
    if (what === TELL.EFFECTS) {
      const isQuiet = now[n + EFFECTS.BORN] === 0 && now[n + EFFECTS.GONE] === 0 && now[n + EFFECTS.MOVED] === 0
      if (isQuiet && words === hadWords && isSame(now, n, before, b, words)) return 'none'
      return now[n + EFFECTS.JOINTS] === 0 && now[n + EFFECTS.PICTURES] === 0 && now[n + EFFECTS.BORN]! <= FEW && now[n + EFFECTS.PUFFS]! <= FEW ? 'calm' : 'much'
    }
    if (words !== hadWords) return 'much'
    if (what !== TELL.FRAME) return isSame(now, n, before, b, words) ? 'none' : 'much'
    if (now[n + FRAME.LIGHTS] !== 0 || now[n + FRAME.UNITS] !== before[b + FRAME.UNITS] || now[n + FRAME.CONTROLS] !== before[b + FRAME.CONTROLS]) return 'much'
    let news: News = now[n + FRAME.CLOCK] === before[b + FRAME.CLOCK] && now[n + FRAME.LOGIC] === before[b + FRAME.LOGIC] ? 'none' : 'calm'
    const units = UNIT_WORDS * now[n + FRAME.UNITS]!
    for (let i = 0; i < words - HEAD_WORDS; i++) {
      const is = now[n + HEAD_WORDS + i]!, had = before[b + HEAD_WORDS + i]!
      if (is === had) continue
      const word = i % UNIT_WORDS
      this.why = `word ${word} of a thing`
      if (i >= units || !(word === POSE || (word === LOOK && ((is ^ had) & 0xffff) === 0))) return 'much' // Whoever goes, turns, shoots or is hit
      news = 'calm' // A flag, or somebody who stands about
    }
    return news
  }
}
