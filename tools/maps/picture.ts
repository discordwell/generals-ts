// The small picture of a map: lit from the upper left, with its water and roads.

import type { Made } from './finish.ts'

export interface Picture { size: number; pixels: Uint8Array }

/** Looks straight down. North is up, and the first row is the northern one. Red, green, blue. */
export function draw({ file, maker }: Made, size: number): Picture {
  const { land, plan, water, hasWater } = maker, pixels = new Uint8Array(size * size * 3), { width, border } = land, { layers } = plan.look
  const pick = (value: number): number => Math.min(width - 2, Math.floor(((value + 0.5) / size) * plan.size) + border)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = pick(size - 1 - y) * width + pick(x), h = file.heights[k]!
      const slope = (file.heights[k + 1]! - file.heights[k - 1]!) - (file.heights[k + width]! - file.heights[k - width]!)
      const shade = Math.min(1.45, Math.max(0.45, 0.86 + slope * 0.02 + (h - (plan.ground ?? 48)) * 0.002))
      let colour: readonly number[] = layers[file.kinds[k]!]!.colour
      if (hasWater && h < water) colour = [52 + h, 82 + h, 104 + h]
      for (let c = 0; c < 3; c++) pixels[(y * size + x) * 3 + c] = Math.min(255, colour[c]! * shade)
    }
  }
  const dot = (x: number, y: number, [r, g, b]: readonly [number, number, number], half = 0): void => {
    const px = Math.floor((x / 10 / plan.size) * size), py = size - 1 - Math.floor((y / 10 / plan.size) * size)
    for (let j = py - half; j <= py + half; j++) for (let i = px - half; i <= px + half; i++) if (i >= 0 && j >= 0 && i < size && j < size) pixels.set([r, g, b], (j * size + i) * 3)
  }
  file.things.forEach((thing, i) => {
    const next = file.things[i + 1]
    if (next && thing.flags & 18) {
      const steps = Math.ceil(Math.hypot(next.x - thing.x, next.y - thing.y) / 10 / plan.size * size)
      for (let s = 0; s <= steps; s++) dot(thing.x + ((next.x - thing.x) * s) / steps, thing.y + ((next.y - thing.y) * s) / steps, thing.flags & 16 ? [214, 206, 190] : [160, 140, 112])
    }
  })
  if (size >= 256) {
    for (const { name, x, y } of file.things) {
      if (/^Tree/.test(name)) dot(x, y, [44, 66, 34])
      else if (/^Supply/.test(name)) dot(x, y, [250, 220, 60], 1)
      else if (/^Tech/.test(name)) dot(x, y, [230, 70, 200], 1)
      else if (/^Player_/.test(String(file.things.length)) || /^\*/.test(name)) continue
      else if (/House|Pub|Chalet|Stan|Mogad|Hall|Asian|Highrise|Shed|Cotage/.test(name)) dot(x, y, [200, 90, 60])
    }
    for (const { at } of maker.starts) dot((at[0] + plan.size / 2) * 10, (at[1] + plan.size / 2) * 10, [255, 40, 40], 3)
  }
  return { size, pixels }
}

/** As the game wants it beside the map: 24 bits, the lowest row first, blue before green and red. */
export function writeTga({ size, pixels }: Picture): Uint8Array {
  const file = new Uint8Array(18 + size * size * 3)
  file.set([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, size & 255, size >> 8, size & 255, size >> 8, 24, 0])
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const from = ((size - 1 - y) * size + x) * 3, to = 18 + (y * size + x) * 3
    file[to] = pixels[from + 2]!
    file[to + 1] = pixels[from + 1]!
    file[to + 2] = pixels[from]!
  }
  return file
}
