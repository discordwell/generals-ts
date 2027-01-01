// This is ours and not translated: what every picture asks of all drawables, in arrays of numbers. Of thousands few are in sight, and none of the others is touched.

import type { Coord3D, Drawable } from './all.ts'

/** In `asleep`. What stands still for good is remembered as it was when somebody lost sight of it, so it is asked for that all the same, if not in each frame. */
export const ASLEEP = 1, REMEMBERED = 2
/** Also there: the engine in Rust draws it (src/rust/lent.ts). */
export const LENT = 3
/** LENT, and it stands still for good: if nobody has touched it it is asked in each fourth frame only what has become of it. */
export const STANDS = 4

/** In `shown` of whoever is lent: some of him may be in the picture. */
export const IN_SIGHT = 2

export class DrawableTable {
  /** In the order in which they were made. The list of the client begins with the last one. */
  readonly drawables: (Drawable | null)[] = []
  /** x, y and z of each */
  places = new Float32Array(3 * 1024)
  /** The same as of the last update of the particle systems, for those that have moved since */
  private before = new Float32Array(3 * 1024)
  private movedIn = new Int32Array(1024)
  /** How many updates of the particle systems there were */
  turn = 1
  /** Whether its models do not show its conditions yet (m_isModelDirty) */
  dirty = new Uint8Array(1024)
  /** No point of its models is ever farther from its place than this, and no shadow of a volume begins farther. NaN: Drawable.workOutReach has to say it. */
  reach = new Float32Array(1024)
  shadowReach = new Float32Array(1024)
  /** Whether one of its models can be marked as in sight, or as drawn by the crate. Of whom is lent: IN_SIGHT, or not. */
  shown = new Uint8Array(1024)
  /** Drawable.m_isAsleep. It is out of sight, and `places` has it where it was last said to be. */
  asleep = new Uint8Array(1024)
  /** Something may have become of it: Drawable.touch */
  touched = new Uint8Array(1024)
  private holes = 0
  /** So often the rows have got other numbers. */
  closings = 0

  add(draw: Drawable): number {
    const row = this.drawables.push(draw) - 1
    if (row === this.dirty.length) {
      const { asleep, before, dirty, movedIn, places, reach, shadowReach, shown, touched } = this
      this.touched = new Uint8Array(2 * row)
      this.touched.set(touched)
      this.asleep = new Uint8Array(2 * row)
      this.asleep.set(asleep)
      this.dirty = new Uint8Array(2 * row)
      this.dirty.set(dirty)
      this.places = new Float32Array(6 * row)
      this.places.set(places)
      this.before = new Float32Array(6 * row)
      this.before.set(before)
      this.movedIn = new Int32Array(2 * row)
      this.movedIn.set(movedIn)
      this.reach = new Float32Array(2 * row)
      this.reach.set(reach)
      this.shadowReach = new Float32Array(2 * row)
      this.shadowReach.set(shadowReach)
      this.shown = new Uint8Array(2 * row)
      this.shown.set(shown)
    }
    this.reach[row] = NaN
    this.shown[row] = 1
    this.asleep[row] = 0
    this.touched[row] = 0
    this.dirty[row] = 0
    this.movedIn[row] = 0
    return row
  }

  move(row: number, { x, y, z }: Coord3D): void {
    const { before, movedIn, places } = this, at = 3 * row
    if (movedIn[row] !== this.turn) {
      movedIn[row] = this.turn
      before[at] = places[at]!
      before[at + 1] = places[at + 1]!
      before[at + 2] = places[at + 2]!
    }
    places[at] = x
    places[at + 1] = y
    places[at + 2] = z
  }
  getPlaceBefore(row: number, place: Coord3D): void { this.read(this.movedIn[row] === this.turn ? this.before : this.places, row, place) }
  getPlace(row: number, place: Coord3D): void { this.read(this.places, row, place) }
  private read(from: Float32Array, row: number, place: Coord3D): void {
    place.x = from[3 * row]!
    place.y = from[3 * row + 1]!
    place.z = from[3 * row + 2]!
  }

  remove(row: number): void {
    this.drawables[row] = null
    this.dirty[row] = 0
    this.holes++
  }

  /** Nobody may be on his way through the rows. */
  closeHoles(): void {
    const { asleep, before, dirty, drawables, movedIn, places, reach, shadowReach, shown, touched } = this
    if (this.holes < 256 || this.holes < drawables.length / 4) return
    let to = 0
    for (let from = 0; from < drawables.length; from++) {
      const draw = drawables[from]
      if (!draw) continue
      drawables[to] = draw
      draw.m_row = to
      asleep[to] = asleep[from]!
      touched[to] = touched[from]!
      dirty[to] = dirty[from]!
      movedIn[to] = movedIn[from]!
      reach[to] = reach[from]!
      shadowReach[to] = shadowReach[from]!
      shown[to] = shown[from]!
      places.copyWithin(3 * to, 3 * from, 3 * from + 3)
      before.copyWithin(3 * to, 3 * from, 3 * from + 3)
      to++
    }
    drawables.length = to
    this.holes = 0
    this.closings++
  }
}
