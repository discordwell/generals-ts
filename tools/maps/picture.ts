// The small picture of a map: lit from the upper left, with its water and roads.

import type { MapFile } from './mapfile.ts'
import { type Point, isInside } from './shape.ts'

/** Red, green, blue, the northern row first. */
export interface Picture { width: number; height: number; rgb: Uint8Array }

/** Looks straight down, north up. A map that is not square has black bars, as the game wants it. A large picture has the starts red, supplies yellow, oil and other tech buildings pink. */
export function draw(file: MapFile, size: number, isPlan = size > 200): Picture {
  const { width, border, heights, textures, areas, things, starts } = file, rgb = new Uint8Array(size * size * 3)
  const across = width - 2 * border, up = file.height - 2 * border, even = Math.max(across, up) / size
  // The game pulls the small picture over the whole map, whatever its shape, and the places that it marks would lie beside theirs if it had empty stripes.
  const [wide, high] = isPlan ? [even, even] : [across / size, up / size], left = (size - across / wide) / 2, low = (size - up / high) / 2
  const waters = areas.filter(({ isWater }) => isWater).map(({ points }) => ({ outline: points.map(([x, y]): Point => [x, y]), level: Math.max(...points.map(([, , z]) => z)) / 0.625 }))
  const mean = heights.reduce((sum, height) => sum + height, 0) / heights.length
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = Math.floor((x + 0.5 - left) * wide), j = Math.floor((size - y - 0.5 - low) * high)
      if (i < 0 || j < 0 || i >= across || j >= up) continue
      const k = (j + border) * width + i + border, h = heights[k]!, slope = heights[k + 1]! - heights[k - 1]! - heights[k + width]! + heights[k - width]!
      const shade = Math.min(1.45, Math.max(0.45, 0.88 + slope * 0.02 + (h - mean) * 0.002)), water = waters.find(({ outline, level }) => h < level && isInside(outline, [i * 10, j * 10]))
      const colour = water ? [70 - (water.level - h), 104 - (water.level - h), 124 - (water.level - h)] : (textures[file.kinds[k]!]!.colour ?? [128, 128, 128])
      for (let c = 0; c < 3; c++) rgb[(y * size + x) * 3 + c] = Math.min(255, Math.max(0, colour[c]! * (water ? 1 : shade)))
    }
  }
  const dot = (x: number, y: number, colour: readonly [number, number, number], half = 0): void => {
    const px = Math.floor(x / 10 / wide + left), py = size - 1 - Math.floor(y / 10 / high + low)
    for (let j = py - half; j <= py + half; j++) for (let i = px - half; i <= px + half; i++) if (i >= 0 && j >= 0 && i < size && j < size) rgb.set(colour, (j * size + i) * 3)
  }
  things.forEach((thing, i) => {
    const next = things[i + 1]
    if (!next || !(thing.flags & 18)) return
    const steps = Math.max(1, Math.ceil(Math.hypot(next.x - thing.x, next.y - thing.y) / 10 / Math.min(wide, high)))
    for (let s = 0; s <= steps; s++) dot(thing.x + ((next.x - thing.x) * s) / steps, thing.y + ((next.y - thing.y) * s) / steps, thing.flags & 16 ? [214, 206, 190] : [160, 140, 112])
  })
  if (isPlan) {
    for (const { name, x, y, flags, properties } of things) {
      if (/^(Tree|Bush)/.test(name)) dot(x, y, [44, 66, 34])
      else if (/^Supply/.test(name)) dot(x, y, [250, 220, 60], 1)
      else if (/^Tech/.test(name)) dot(x, y, [230, 70, 200], 1)
      else if (!flags && !name.startsWith('*') && !name.startsWith('Amb') && properties.originalOwner === 'teamPlyrCivilian') dot(x, y, [200, 90, 60])
    }
    for (const { at: [x, y] } of starts) dot(x, y, [255, 40, 40], 3)
  }
  return { width: size, height: size, rgb }
}

/** As the game wants it beside the map: 32 bits, the lowest row first, blue before green and red, and the end that the format has since 1989. */
export function writeTga({ width, height, rgb }: Picture): Uint8Array {
  const end = new TextEncoder().encode('\0\0\0\0\0\0\0\0TRUEVISION-XFILE.\0'), file = new Uint8Array(18 + width * height * 4 + end.length)
  file.set([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, width & 255, width >> 8, height & 255, height >> 8, 32, 0])
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = ((height - 1 - y) * width + x) * 3, to = 18 + (y * width + x) * 4
    for (let c = 0; c < 3; c++) file[to + c] = rgb[from + 2 - c]!
    file[to + 3] = 255
  }
  file.set(end, file.length - end.length)
  return file
}
