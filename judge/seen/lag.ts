// How old is what one sees, and how does it move? The same letters over lines of different length, shown 60 times a second in three ways:
//   behind   where it was a frame and a little before the newest letter: between two places that are both known
//   newest   as the letters come: from the newest one on by as much as the next one is still away, a frame at most
//   ahead    where it should be by now, the way of the letter reckoned in
// What turns out wrong in the last two is put right over a tenth of a second.

import { Guest } from '../../src/seen/guest.ts'
import { type Settings, type View, Viewer } from '../../src/seen/host.ts'
import { ahead, F, PLACE } from '../../src/seen/row.ts'
import { M, type World } from '../../src/seen/world.ts'
import type { Random } from './hidden.ts'

export const WAYS = ['behind', 'newest', 'ahead'] as const
type Way = (typeof WAYS)[number]
const FRAME = 1000 / 30, PICTURE = 1000 / 60, KEPT = 64
/** The last letter may be late by so much without a gap. */
const CUSHION = 10, SETTLE = 100

interface Place { x: number; y: number }
interface Row { frame: number; row: Int32Array }
interface Track { rows: Row[]; at: Record<Way, Place | null>; off: Record<Way, Place>; moved: number }
export interface Point { id: number; time: number; true: Place; behind: Place; newest: Place; ahead: Place }

export class Lag {
  readonly rtt: number
  /** Of each way: how far off the truth of this moment, how far off the truth of the moment that it shows, how much a step differs from the true one, and how many steps went backwards. */
  readonly off: Record<Way, number[]> = { behind: [], newest: [], ahead: [] }
  readonly rough: Record<Way, number[]> = { behind: [], newest: [], ahead: [] }
  readonly back: Record<Way, number> = { behind: 0, newest: 0, ahead: 0 }
  readonly film: Point[] = []
  steps = 0
  bytes = 0
  private readonly viewer: Viewer
  private readonly guest: Guest
  private readonly random: Random
  private readonly coming: { at: number; bytes: Uint8Array }[] = []
  private readonly answers: { at: number; said: [number, boolean[]] }[] = []
  private readonly tracks = new Map<string, Track>()
  private readonly truth = new Map<number, Map<number, Place & { angle: number; speed: number }>>()
  private time = 0
  private latest = 0

  private readonly beat: number

  constructor(player: number, world: World, rtt: number, random: Random, settings: Settings, beat: number) {
    this.rtt = rtt
    this.random = random
    this.beat = beat
    this.viewer = new Viewer(player, settings)
    this.guest = new Guest(world.across, world.cellsWide * world.cellsHigh, player)
  }

  frame(world: World, view: View): void {
    const now = world.frame * FRAME, places = new Map<number, Place & { angle: number; speed: number }>()
    for (let i = 0; i < world.count; i++) places.set(world.id[i]!, { x: world.x[i]!, y: world.y[i]!, angle: world.angle[i]!, speed: world.speed[i]! })
    this.truth.set(world.frame, places)
    this.truth.delete(world.frame - KEPT)
    for (const { said } of this.answers.filter(({ at }) => at <= now)) this.viewer.confirm(...said)
    this.answers.splice(0, this.answers.findLastIndex(({ at }) => at <= now) + 1)
    this.viewer.look(world)
    if (world.frame % this.beat === 0) {
      const bytes = this.viewer.letter(world, view)
      this.bytes += bytes.length
      this.latest = Math.max(this.latest, now + this.rtt / 2 + this.random() * 8)
      this.coming.push({ at: this.latest, bytes })
    }
    // The frame before this one is over: the truth between the two is known now.
    if (this.time === 0) this.time = now
    for (; this.time < now; this.time += PICTURE) this.picture(this.time, view)
  }

  private place(id: number, time: number): (Place & { angle: number; speed: number }) | null {
    const frame = Math.floor(time / FRAME + 1e-6), part = time / FRAME - frame, a = this.truth.get(frame)?.get(id), b = this.truth.get(frame + 1)?.get(id)
    return a && b ? { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, angle: a.angle, speed: b.speed } : null
  }

  private picture(time: number, view: View): void {
    while (this.coming.length && this.coming[0]!.at <= time) {
      const letter = this.guest.read(this.coming.shift()!.bytes)!
      this.answers.push({ at: time + this.rtt / 2, said: this.guest.confirmation() })
      for (const { name, row } of letter.listed) {
        const shown = this.guest.shown.get(name)
        if (!row || !shown) continue
        const id = this.viewer.meant(name, letter.number), key = `${name} ${id}`
        let track = this.tracks.get(key)
        if (!track) this.tracks.set(key, track = { rows: [], at: { behind: null, newest: null, ahead: null }, off: { behind: { x: 0, y: 0 }, newest: { x: 0, y: 0 }, ahead: { x: 0, y: 0 } }, moved: -Infinity })
        const before = track.rows.length ? WAYS.map(way => known(track, this.shownAt(way, time))) : null
        track.rows.push({ frame: letter.frame, row })
        if (track.rows.length > 12) track.rows.shift()
        if (before) WAYS.forEach((way, i) => {
          const now = known(track, this.shownAt(way, time)), off = track.off[way]
          if (way !== 'behind') track.off[way] = { x: off.x + before[i]!.x - now.x, y: off.y + before[i]!.y - now.y }
        })
      }
    }
    for (const [key, track] of this.tracks) {
      const [name, id] = key.split(' ').map(Number) as [number, number], shown = this.guest.shown.get(name)
      if (!id || !shown || shown.row !== track.rows.at(-1)!.row) {
        this.tracks.delete(key)
        continue
      }
      const now = this.place(id, time), row = shown.row
      if (!now || row[F.MARKS]! & (M.BUILDING | M.SHOT) || Math.abs(now.x - view.x) > view.across || Math.abs(now.y - view.y) > view.up) {
        track.at = { behind: null, newest: null, ahead: null }
        continue
      }
      const settle = Math.exp(-PICTURE / SETTLE), at = {} as Record<Way, Place>
      for (const way of WAYS) {
        const { x, y } = known(track, this.shownAt(way, time)), off = track.off[way]
        off.x *= settle
        off.y *= settle
        at[way] = { x: x + off.x, y: y + off.y }
      }
      const isMoving = Math.abs(now.speed) > 0.05 || WAYS.some(way => track.at[way] && Math.hypot(at[way].x - track.at[way]!.x, at[way].y - track.at[way]!.y) > 0.05)
      if (isMoving) track.moved = time
      // Whoever has just stopped still belongs to it.
      if (time - track.moved < 1000) {
        this.steps++
        for (const way of WAYS) {
          this.off[way].push(Math.hypot(at[way].x - now.x, at[way].y - now.y))
          const last = track.at[way], shows = this.shownAt(way, time), a = this.place(id, shows - PICTURE), b = this.place(id, shows)
          if (!last || !a || !b) continue
          const dx = at[way].x - last.x, dy = at[way].y - last.y
          this.rough[way].push(Math.hypot(dx - (b.x - a.x), dy - (b.y - a.y)))
          const goes = Math.hypot(b.x - a.x, b.y - a.y)
          if (goes > 0.1 && dx * (b.x - a.x) + dy * (b.y - a.y) < -0.1 * goes) this.back[way]++
        }
        if (this.film.length < 400000) this.film.push({ id, time, true: now, ...at })
      }
      track.at = at
    }
    this.time = time
  }
  /** Of each way: how far beyond the place where a unit stops it is shown before it comes back. */
  stops(): Record<Way, number[]> {
    const found: Record<Way, number[]> = { behind: [], newest: [], ahead: [] }, tracks = new Map<number, Point[]>()
    for (const point of this.film) tracks.get(point.id)?.push(point) ?? tracks.set(point.id, [point])
    for (const points of tracks.values()) for (let i = 12; i + 40 < points.length; i++) {
      const at = points[i]!.true, before = points[i - 12]!.true, went = Math.hypot(at.x - before.x, at.y - before.y)
      // It has gone 2.5 and more in the last fifth of a second, and does not move for the next four fifths.
      if (went < 2.5 || points[i + 40]!.time - points[i - 12]!.time > 53 * PICTURE || points.slice(i, i + 40).some(point => Math.hypot(point.true.x - at.x, point.true.y - at.y) > 0.05)) continue
      for (const way of WAYS) found[way].push(Math.max(0, ...points.slice(i, i + 40).map(point => ((point[way].x - at.x) * (at.x - before.x) + (point[way].y - at.y) * (at.y - before.y)) / went)))
      i += 40
    }
    return found
  }
  /** Of which moment the picture is */
  shownAt(way: Way, time: number): number { return time - (way === 'ahead' ? 0 : this.rtt / 2 + CUSHION + (way === 'behind' ? FRAME : 0)) }
}

/** Where the rows have it at a time: by the last row that is not later. */
function known(track: Track, time: number): Place {
  const frame = time / FRAME
  const by = (at: number): Row => track.rows.findLast(row => row.frame <= at + 1e-6) ?? track.rows[0]!
  const whole = Math.floor(frame + 1e-6), a = by(whole), b = by(whole + 1), part = frame - whole
  const placeOf = ({ row, frame: from }: Row, at: number, axis: 0 | 1): number => ahead(row, Math.max(0, at - from), axis) / PLACE
  const between = (axis: 0 | 1): number => placeOf(a, whole, axis) * (1 - part) + placeOf(b, whole + 1, axis) * part
  return { x: between(0), y: between(1) }
}
