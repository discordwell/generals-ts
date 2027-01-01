// The frames of the control bar, drawn anew. The game's own are 800 points wide, and on a large screen each of them covers four or five of its. Ours have the same form to the point, so all that lies upon them lies where it did.
// With Graphics: Original the game's own stay, and so does the one of a mod, which looks otherwise.

import type { Sheet } from '../../cuts.ts'
import { drawChina } from './china.ts'
import { drawGla } from './gla.ts'
import { Pen } from './pen.ts'
import { drawUsa } from './usa.ts'

const DRAW = { usa: drawUsa, china: drawChina, gla: drawGla } as const
export type Side = keyof typeof DRAW
const SIDES = Object.keys(DRAW) as Side[]

/** The game's files, and where the frame lies in them: from the left edge on, and from this line on, which is the first that one of the three uses. */
const SHEET = { width: 1024, height: 256 } as const, TOP = 55, WIDE = 800, HIGH = SHEET.height - TOP

/** With so many points for each of the original's. */
export function drawBar(side: Side, fine: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(WIDE * fine, HIGH * fine), paper = canvas.getContext('2d', { willReadFrequently: true })!
  paper.scale(fine, fine)
  DRAW[side](new Pen(paper, fine))
  return canvas
}

const CELL = 8
/** The mean color of each square of 8 by 8 points, as far as it covers what is behind, and how much that is. */
function look(points: Uint8Array | Uint8ClampedArray, across: number, top: number): Float32Array {
  const wide = WIDE / CELL, high = Math.floor(HIGH / CELL), cells = new Float32Array(4 * wide * high)
  for (let y = 0; y < high * CELL; y++) for (let x = 0; x < WIDE; x++) {
    const from = 4 * ((top + y) * across + x), to = 4 * (Math.floor(y / CELL) * wide + Math.floor(x / CELL)), cover = points[from + 3]! / 255
    for (let part = 0; part < 3; part++) cells[to + part]! += (points[from + part]! * cover) / CELL ** 2
    cells[to + 3]! += (255 * cover) / CELL ** 2
  }
  return cells
}
/** So far may the colors and the outline be from ours, of 255. The game's own are at 5 to 7 and at 1 to 2, and those of another side from 15 and from 5 on. */
const COLORS = 10, OUTLINE = 3
export const isLike = (own: Float32Array, ours: Float32Array): boolean => {
  let colors = 0, outline = 0
  for (let i = 0; i < own.length; i++) i % 4 === 3 ? (outline += Math.abs(own[i]! - ours[i]!)) : (colors += Math.abs(own[i]! - ours[i]!))
  return colors / (own.length * 0.75) < COLORS && outline / (own.length / 4) < OUTLINE
}

const looks = new Map<Side, Float32Array>()
/** Whose frame lies in this picture of the game. Null: another picture, or that of a mod. */
export function sideOf({ width, height, points }: Sheet): Side | null {
  if (width !== SHEET.width || height !== SHEET.height) return null
  const own = look(points, width, TOP)
  return SIDES.find(side => {
    let ours = looks.get(side)
    if (!ours) looks.set(side, ours = look(drawBar(side, 1).getContext('2d')!.getImageData(0, 0, WIDE, HIGH).data, WIDE, 0))
    return isLike(own, ours)
  }) ?? null
}

/** The same picture with our frame in it, so many times as large. */
export function withBar(side: Side, scale: number): Uint8Array {
  const points = new Uint8Array(4 * SHEET.width * SHEET.height * scale * scale), { width, height } = { width: WIDE * scale, height: HIGH * scale }, { data } = drawBar(side, scale).getContext('2d')!.getImageData(0, 0, width, height)
  for (let y = 0; y < height; y++) points.set(data.subarray(4 * y * width, 4 * (y + 1) * width), 4 * (y + TOP * scale) * SHEET.width * scale)
  return points
}
