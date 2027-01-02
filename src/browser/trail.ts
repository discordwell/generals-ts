// The stretches that vehicles leave behind them, as rust/draw/src/enhance_tracks.rs takes them. Whoever drives is asked again and again where he stands (tracks.ts); his newest stretch grows until it is long or bent enough.

import { type OwnTread, TREADS } from '../formats/ownmodel.ts'

/** So many stretches there are at once, ROWS in enhance_tracks.rs. Then the oldest go. */
const MOST = 1 << 16
/** Words of a stretch: its number, then `Row` of enhance_tracks.rs */
export const WORDS = 13
/** A stretch is told again when its end has moved so far or turned by so much, and another one begins behind so much. */
const STEP = 4, TURN = 0.06, LONG = 24, BENT = 0.3, TURNED = 2.8
/** What has gone straight for so long ends where a bend begins, or it would lie beside where the vehicle was. */
const STRAIGHT = 8
/** Milliseconds: who has stood so long throws up earth when he goes. */
const STOOD = 700

/** What lies there: `Row::lies` */
export const Lies = { GROUND: 0, ROAD: 1, DIRT_ROAD: 2, BRIDGE: 3 } as const
/** What a tread presses into the ground: `pattern` in enhance_tracks.rs */
export const PATTERNS = [...TREADS, 'large tyre', 'bike'] as const

/** In units of the map: how far the middle of a tread lies to the side of the vehicle's own, half of its width, half of what of it lies on the ground, and from one link to the next. */
export interface Tread { aside: number; wide: number; long: number; pitch: number; pattern: OwnTread['pattern'] | (typeof PATTERNS)[number] }

const near = (angle: number): number => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI))
const byte = (value: number): number => Math.max(0, Math.min(255, Math.round(value)))

/** Where a vehicle was when it was last asked, and its newest stretch */
export class Trail {
  readonly tread: Tread
  x = 0
  y = 0
  z = 0
  angle = 0
  /** So far it has driven, and so far turned, for the links to go on where the stretch before ends, those of the inner side behind the others */
  along = 0
  heading = 0
  /** How much its treads slip sideways here, from 0 to 1 */
  slip = 0
  /** So far it has gone of late, and so far turned. A tank turns in jerks, by six degrees in one step, and is told its direction before its place: each of them alone would be somebody who turns on the spot. */
  way = 0
  swing = 0
  /** Somebody sees it on the ground. */
  isThere = false
  /** It has just come there: its track begins softly. */
  isFirst = true
  /** When it moved last */
  time = 0
  /** The stretch, if there is one, and whether it turns on the spot there */
  hasRow = false
  isSmear = false
  lies = 0
  turned = 0
  readonly words = new Uint32Array(WORDS)
  readonly numbers = new Float32Array(this.words.buffer)
  constructor(tread: Tread) { this.tread = tread }

  /** Whether it has gone far enough to be looked at */
  hasMoved(x: number, y: number, angle: number): boolean { return !this.isThere || Math.hypot(x - this.x, y - this.y) >= STEP || Math.abs(near(angle - this.angle)) >= TURN }
  stand(x: number, y: number, z: number, angle: number): void {
    this.x = x
    this.y = y
    this.z = z
    this.angle = angle
  }
}

export class Trails {
  /** So many stretches have begun. */
  private count = 0
  /** What the crate has to hear: stretches that are done, and whose newest one has changed */
  private done = new Uint32Array(WORDS << 8)
  private doneCount = 0
  private readonly changed = new Set<Trail>()

  /** It goes on elsewhere, and its track ends softly. */
  lift(trail: Trail): void {
    if (!trail.isThere) return
    trail.isThere = false
    trail.words[12]! &= ~0xff00
    this.end(trail)
  }

  /** It has come here. `lies`: on what it stands. */
  go(trail: Trail, x: number, y: number, z: number, angle: number, lies: number, time: number): void {
    const turn = near(angle - trail.angle), far = Math.hypot(x - trail.x, y - trail.y), { tread, words, numbers } = trail
    if (!trail.isThere || far > 4 * LONG) { // Somebody was put there, and did not drive.
      this.lift(trail)
      trail.stand(x, y, z, angle)
      trail.heading = angle
      trail.isThere = trail.isFirst = true
      trail.slip = trail.way = trail.swing = 0
      return
    }
    const before = 0.5 * Math.max(0, 1 - far / STEP)
    trail.way = before * trail.way + far
    trail.swing = before * trail.swing + turn
    // The ends of its treads go sideways farther than it goes ahead.
    const aside = Math.abs(trail.swing) * tread.long, isSmear = aside > 1.5 * trail.way, slip = Math.min(1, aside / Math.max(1, trail.way) / 1.5)
    const gone = Math.hypot(trail.x - numbers[1]!, trail.y - numbers[2]!), isStraight = Math.abs(trail.turned) < TURN / 2
    const isLong = Math.abs(trail.turned + turn) > (isSmear ? TURNED : BENT) || (!isSmear && (Math.hypot(x - numbers[1]!, y - numbers[2]!) > LONG || (gone > STRAIGHT && isStraight && Math.abs(turn) >= TURN)))
    const isStart = !isSmear && time - trail.time > STOOD
    if (!trail.hasRow || isLong || isStart || isSmear !== trail.isSmear || lies !== trail.lies) this.begin(trail, isSmear, lies, slip, isStart)
    trail.turned += turn
    words[4] = trail.time = time
    numbers[5] = x
    numbers[6] = y
    numbers[7] = z
    numbers[10] = trail.turned
    words[12] = (words[12]! & 0xff0fffff) | (Math.round(15 * slip) << 20)
    trail.stand(x, y, z, angle)
    trail.slip = slip
    trail.heading += turn
    trail.along += far
    this.changed.add(trail)
  }

  /** A new stretch from where the last one ends */
  private begin(trail: Trail, isSmear: boolean, lies: number, slip: number, isStart: boolean): void {
    this.end(trail)
    const { words, numbers, tread } = trail
    words[0] = this.count++
    numbers[1] = trail.x
    numbers[2] = trail.y
    numbers[3] = trail.z
    numbers[8] = trail.along
    numbers[9] = trail.heading
    words[11] = byte(8 * tread.aside) | (byte(32 * tread.wide) << 8) | (byte(8 * tread.long) << 16) | (byte(32 * tread.pitch) << 24)
    words[12] = (trail.isFirst ? 0 : 255) | (255 << 8) | (Math.round(15 * (trail.isFirst ? slip : trail.slip)) << 16) | (PATTERNS.indexOf(tread.pattern) << 24) | (lies << 27) | (isSmear ? 1 << 29 : 0) | (isStart ? 1 << 30 : 0)
    trail.isSmear = isSmear
    trail.lies = lies
    trail.turned = 0
    trail.isFirst = false
    trail.hasRow = true
  }
  private end(trail: Trail): void {
    if (trail.hasRow) this.add(trail.words)
    trail.hasRow = false
    this.changed.delete(trail)
  }
  private add(row: Uint32Array): void {
    if (this.doneCount === 2 * MOST) { // Nobody has drawn for long: the older half is gone by now.
      this.done.copyWithin(0, WORDS * MOST)
      this.doneCount = MOST
    }
    const at = WORDS * this.doneCount++
    if (at === this.done.length) {
      const more = new Uint32Array(2 * at)
      more.set(this.done)
      this.done = more
    }
    this.done.set(row, at)
  }

  /** What has changed since the last time. It is good until somebody goes on. */
  take(): Uint32Array {
    for (const trail of this.changed) this.add(trail.words)
    const all = this.done.subarray(0, WORDS * this.doneCount)
    this.changed.clear()
    this.doneCount = 0
    return all
  }
}
