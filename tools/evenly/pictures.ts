// What a page shows in each picture, and how evenly that goes: for tools/evenly.ts, and for tools/hosted.ts with --screen.

import type { Worker } from 'playwright'
import { TELL } from '../../src/browser/d3d8tape.ts'
import type { Even } from '../../src/browser/sparing.ts'
import type { Player } from '../../src/browser/d3d8play.ts'

/** A picture */
export interface Seen {
  /** When its turn of the screen was, and which moment of the game it shows, in milliseconds */
  at: number
  moment: number
  camera: [x: number, y: number, z: number]
  /** What was on of the better graphics, and how many turns of the screen a picture stands now */
  enhance: number
  turns: number
  /** What was too much when pictures became fewer last, and whether larger ones were being made */
  why: string
  isMaking: boolean
  /** Milliseconds of the worker for it, and of the card for one of the last */
  took: number
  card: number
  /** Of those that are on their way in it, how many are where they should be, too near to where they were, too far, still there, and farther back */
  ways: [right: number, near: number, far: number, stood: number, back: number]
}

/** In the worker that draws. */
function watch({ FRAME }: { FRAME: number }): void {
  interface Turns { at: number; before: number; tick(at: number): void }
  const it = self as unknown as { player: Player; turns: Turns; even: Even; times: { card: number[] }; seen: Seen[] }, { player, turns } = it, seen: Seen[] = (it.seen = [])
  const { draw, crate } = player, { tick } = turns
  let now = 0, shownAt = 0
  turns.tick = function (at) {
    now = at
    tick.call(this, at)
  }
  /** Where all are in the last two frames that were told, and where each one was in the last picture */
  let before = new Map<number, number[]>(), last = new Map<number, number[]>()
  const places = new Map<number, number[]>()
  if (crate) {
    const { take } = crate
    crate.take = function (what, number, bytes) {
      take.call(this, what, number, bytes)
      if (what !== FRAME) return
      const words = new Uint32Array(bytes.slice().buffer), f32 = new Float32Array(words.buffer)
      before = last
      last = new Map()
      for (let i = 0, at = 8; i < words[2]!; i++, at += 20) last.set(words[at + 12]!, [f32[at]!, f32[at + 1]!, f32[at + 2]!]) // `Head` and `Unit` of rust/draw/src/format.rs
    }
  }
  player.draw = function (phase, sight) {
    const begun = performance.now()
    draw.call(this, phase, sight)
    const took = performance.now() - begun, ways: Seen['ways'] = [0, 0, 0, 0, 0]
    for (const [id, to] of last) {
      const from = before.get(id), old = places.get(id), [x, y] = from ? [to[0]! - from[0]!, to[1]! - from[1]!] : [0, 0], way = Math.hypot(x, y)
      if (!from || way > 50) {
        places.delete(id)
        continue
      }
      const here = from.map((k, i) => k + (to[i]! - k) * phase)
      places.set(id, here)
      if (!old || way < 0.2 || now - shownAt > 60) continue
      // As far as it goes on this way while time passes on the screen
      const should = way * (now - shownAt) / Math.max(1, turns.at - turns.before), went = ((here[0]! - old[0]!) * x + (here[1]! - old[1]!) * y) / way
      ways[went < -0.02 * should ? 4 : went < 0.05 * should ? 3 : went < 0.6 * should ? 1 : went > 1.4 * should ? 2 : 0]++
    }
    for (const id of places.keys()) if (!last.has(id)) places.delete(id)
    // In a script's flight, or behind somebody, nobody tells of each of its moves: then it goes from tape to tape.
    const { before: old } = player as unknown as { before: { f: Float32Array; view: number } | null }, to = player.view, from = old?.view ? old.f.subarray(old.view, old.view + 16) : to
    const view = sight ?? (to && from && to.map((k, i) => from[i]! + (k - from[i]!) * Math.min(1, phase)))
    // The place of the camera: minus what it moves, turned back
    const at = (k: number): number => view ? -(view[12]! * view[k]! + view[13]! * view[k + 1]! + view[14]! * view[k + 2]!) : 0
    seen.push({ at: now, moment: turns.before + phase * (turns.at - turns.before), camera: [at(0), at(4), at(8)], enhance: player.enhance, turns: it.even.turns, why: it.even.why, isMaking: player.larger?.isMaking ?? false, took, card: it.times.card.at(-1) ?? 0, ways })
    shownAt = now
  }
}
export const watchPictures = (painter: Worker): Promise<void> => painter.evaluate(watch, { FRAME: TELL.FRAME })
export const picturesSeen = (painter: Worker): Promise<Seen[]> => painter.evaluate(() => (self as unknown as { seen: Seen[] }).seen)

const a = (number: number): string => number.toFixed(1)
export const middleOf = (numbers: readonly number[], part = 0.5): number => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length * part)] ?? 0
const partOf = (list: readonly number[], is: (one: number) => boolean): string => a(list.filter(is).length / Math.max(1, list.length) * 100)

/** `hertz`: of the screen, or 0 when nobody knows. `right`: of the steps of what moves the part that was as long as it should be */
export function howEvenly(seen: readonly Seen[], hertz: number, hasCamera: boolean): { text: string; turn: number; right: number } {
  const first = seen[0]!.at, seconds = (seen.at(-1)!.at - first) / 1000, gaps = seen.slice(1).map(({ at }, i) => at - seen[i]!.at), turn = hertz ? 1000 / hertz : middleOf(gaps, 0.1)
  const perSecond = Array.from({ length: Math.floor(seconds) }, (_, k) => seen.filter(({ at }) => at >= first + 1000 * k && at < first + 1000 * (k + 1)).length)
  /** How many turns each stands, and beside that how many most of those around it do */
  const stands = gaps.map(gap => Math.round(gap / turn)), usual = stands.map((_, i) => middleOf(stands.slice(Math.max(0, i - 20), i + 21)))
  const moments = gaps.flatMap((gap, i) => gap < 60 ? [(seen[i + 1]!.moment - seen[i]!.moment) / gap] : [])
  const ways = [0, 1, 2, 3, 4].map(k => seen.reduce((sum, { ways }) => sum + ways[k]!, 0)), all = Math.max(1, ways.reduce((sum, count) => sum + count, 0)), of = (k: number): string => `${(ways[k]! / all * 100).toFixed(2)} %`
  // A camera that goes: each step beside those before and behind it
  const rolls = gaps.map((gap, i) => Math.hypot(...[0, 1, 2].map(k => seen[i + 1]!.camera[k]! - seen[i]!.camera[k]!)) / gap)
  const rolling = rolls.flatMap((way, i) => rolls[i - 1]! > 0.01 && rolls[i + 1]! > 0.01 ? [way / ((rolls[i - 1]! + rolls[i + 1]!) / 2)] : [])
  return { turn, right: ways[0]! / all, text: `${a(seen.length / seconds)} pictures a second, ${Math.min(...perSecond)} in the worst one; ${partOf(stands.map((turns, i) => turns - usual[i]!), off => off === 0)} % came after as many turns as those around them
  the moment that a picture shows goes evenly in ${partOf(moments, step => Math.abs(step - 1) < 0.2)} %, stood ${moments.filter(step => Math.abs(step) < 0.02).length} times and went back ${moments.filter(step => step <= -0.02).length} times
  of ${all} steps of what moves ${of(0)} were as long as they should be, ${of(1)} too short, ${of(2)} too long, ${of(3)} none, ${of(4)} back${!hasCamera ? '' : `
  the camera, while it goes: ${partOf(rolling, step => Math.abs(step - 1) < 0.25)} % of ${rolling.length} steps as long as those beside them, ${rolling.filter(step => step < 0.05).length} none`}` }
}
