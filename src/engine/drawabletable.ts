// This is ours and not translated: what every picture asks of all drawables, in arrays of numbers. Of thousands few are in sight, and none of the others is touched.

import type { Drawable } from './all.ts'

export class DrawableTable {
  /** In the order in which they were made. The list of the client begins with the last one. */
  readonly drawables: (Drawable | null)[] = []
  /** x, y and z of each */
  places = new Float32Array(3 * 1024)
  /** Whether its models do not show its conditions yet (m_isModelDirty) */
  dirty = new Uint8Array(1024)
  private holes = 0

  add(draw: Drawable): number {
    const row = this.drawables.push(draw) - 1
    if (row === this.dirty.length) {
      const { dirty, places } = this
      this.dirty = new Uint8Array(2 * row)
      this.dirty.set(dirty)
      this.places = new Float32Array(6 * row)
      this.places.set(places)
    }
    this.dirty[row] = 0
    return row
  }

  remove(row: number): void {
    this.drawables[row] = null
    this.dirty[row] = 0
    this.holes++
  }

  /** Nobody may be on his way through the rows. */
  closeHoles(): void {
    const { dirty, drawables, places } = this
    if (this.holes < 256 || this.holes < drawables.length / 4) return
    let to = 0
    for (let from = 0; from < drawables.length; from++) {
      const draw = drawables[from]
      if (!draw) continue
      drawables[to] = draw
      draw.m_row = to
      dirty[to] = dirty[from]!
      places.copyWithin(3 * to, 3 * from, 3 * from + 3)
      to++
    }
    drawables.length = to
    this.holes = 0
  }
}
