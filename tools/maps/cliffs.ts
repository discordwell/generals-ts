// The texture on cliffs. A tile lies flat on its cell, so on a steep one it is drawn out into stripes. The file may say for a cell where its corners lie in the picture instead (TCliffInfo). Here the
// picture hangs on the wall: across it goes with the wall, in one of eight directions, and up it goes with the height above the foot of the wall.

import type { Texture } from './tiles.ts'

/** Whether a cell is too steep to drive over: more than 9.8 between its corners, of which a step is 10 / 16 (WorldHeightMap::setCellCliffFlagFromHeights). */
export function isCliff(heights: Uint8Array, width: number, k: number): boolean {
  const a = heights[k]!, b = heights[k + 1]!, c = heights[k + width]!, d = heights[k + width + 1]!
  return (Math.max(a, b, c, d) - Math.min(a, b, c, d)) * 0.625 > 9.8
}

/** Where the corners of a cell lie in the picture of `kind`, in parts of the 2,048 points that all pictures together are wide, from its lower left corner: lower left, lower right, upper right, upper left. */
export interface Cliff { kind: number; corners: readonly (readonly [u: number, v: number])[] }

export interface Cliffs {
  /** For each cell the number of its cliff in the list, 0 for none. */
  cliffOf: Uint16Array
  cliffs: Cliff[]
}

/** Steps between the corners of a cell from which on it counts as steep. */
const STEEP = 11
/** The numbers in the file have 16 bits. The original has room for 32,384 (NUM_CLIFF_INFO), writes behind it when there are more, and ends. So only maps that are too large for it anyway get more. */
const MOST = 65000, MOST_OF_ORIGINAL = 32383, CELLS_OF_ORIGINAL = 1150 ** 2
/** 32 points of the picture lie on a cell. */
const CELL = 32 / 2048

/** The mean, or the least, of all corners up to `reach` away, first along the rows and then along the columns. */
function around(values: Float32Array, width: number, reach: number, isLeast: boolean): Float32Array {
  let from = values
  for (const step of [1, width]) {
    const to = new Float32Array(from.length), lines = step === 1 ? from.length / width : width, long = from.length / lines
    for (let line = 0; line < lines; line++) {
      const start = step === 1 ? line * width : line, at = (i: number): number => from[start + Math.min(long - 1, Math.max(0, i)) * step]!
      if (isLeast) {
        for (let i = 0; i < long; i++) {
          let least = Infinity
          for (let d = -reach; d <= reach; d++) least = Math.min(least, at(i + d))
          to[start + i * step] = least
        }
      } else {
        let sum = 0
        for (let d = -reach; d <= reach; d++) sum += at(d)
        for (let i = 0; i < long; i++) {
          to[start + i * step] = sum / (2 * reach + 1)
          sum += at(i + reach + 1) - at(i - reach)
        }
      }
    }
    from = to
  }
  return from
}

export function layCliffs(heights: Uint8Array, kinds: Uint8Array, width: number, border: number, textures: readonly Texture[], isTaken: (k: number) => boolean): Cliffs {
  const height = heights.length / width, cliffOf = new Uint16Array(heights.length), cliffs: Cliff[] = [{ kind: 0, corners: [[0, 0], [0, 0], [0, 0], [0, 0]] }]
  const steep = new Uint8Array(heights.length), counts = new Uint32Array(256)
  for (let j = 0; j < height - 1; j++) {
    for (let i = 0; i < width - 1; i++) {
      const k = j * width + i, a = heights[k]!, b = heights[k + 1]!, c = heights[k + width + 1]!, d = heights[k + width]!
      if (isTaken(k)) continue
      // What lies far outside is seen from afar at most.
      const outside = Math.max(border - i, border - j, i - width + border, j - height + border, 0)
      steep[k] = Math.max(0, Math.max(a, b, c, d) - Math.min(a, b, c, d) - (outside > 25 ? outside : 0))
      counts[steep[k]!]!++
    }
  }
  // When there are more of them than numbers, the steepest have them.
  let least = STEEP
  const most = (width - 2 * border) * (height - 2 * border) > CELLS_OF_ORIGINAL ? MOST : MOST_OF_ORIGINAL
  for (let sum = counts.subarray(STEEP).reduce((all, count) => all + count, 0); sum > most - 1; least++) sum -= counts[least]!

  const high = Float32Array.from(heights), soft = around(high, width, 3, false), foot = around(around(high, width, 9, true), width, 7, false)
  for (let j = 1; j < height - 2; j++) {
    for (let i = 1; i < width - 2; i++) {
      const k = j * width + i
      if (steep[k]! < least) continue
      const places = [k, k + 1, k + width + 1, k + width]
      // The texture that has the most corners, and the upper one of two.
      const kind = places.map(place => kinds[place]!).sort((p, q) => q - p).reduce((best, one, _, all) => all.filter(other => other === one).length > all.filter(other => other === best).length ? one : best)
      const wide = textures[kind]!.tiles * 2, slopeX = soft[k + 1]! + soft[k + width + 1]! - soft[k]! - soft[k + width]!, slopeY = soft[k + width]! + soft[k + width + 1]! - soft[k]! - soft[k + 1]!
      const eighth = Math.round((Math.atan2(slopeY, slopeX) / Math.PI) * 4), upX = Math.round(Math.cos((eighth * Math.PI) / 4)), upY = Math.round(Math.sin((eighth * Math.PI) / 4)), part = upX && upY ? 0.5 : 1
      // Seen from below the wall its left is where the picture begins.
      const across = places.map(place => part * ((place % width) * upY - Math.floor(place / width) * upX)), up = places.map(place => (heights[place]! - Math.round(foot[place]!)) / 16)
      /** Into the picture, which ends at its edge: the whole cell moves. */
      const into = (values: number[]): number[] => {
        const low = Math.min(...values), whole = Math.floor(low / wide + 1e-6) * wide, over = Math.max(0, Math.max(...values) - whole - wide)
        return values.map(value => Math.max(0, value - whole - over))
      }
      const us = into(across), vs = into(up)
      cliffOf[k] = cliffs.length
      cliffs.push({ kind, corners: us.map((u, n) => [u * CELL, -vs[n]! * CELL] as const) })
    }
  }
  return { cliffOf, cliffs }
}
