// Pictures that lie side by side in one file and are drawn each by itself, as those of the buttons do (Image in src/engine/image.ts). Made larger as they lie there each gets a little of its neighbour's colours at its edge, and its
// corners become round. So they are laid apart for the net, each with a rim of its own around it.

/** Left, top, width, height in points of the file */
export type Cut = [x: number, y: number, width: number, height: number]
/** Four bytes for each point */
export interface Sheet { width: number; height: number; points: Uint8Array }

/** Each once, and none when a picture is all of the file: then it is made larger as it is. */
export function cutsOf(all: readonly Cut[], width: number, height: number): Cut[] {
  if (all.some(([,, w, h]) => w === width && h === height)) return []
  const inside = all.filter(([x, y, w, h]) => w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= width && y + h <= height)
  return [...new Map(inside.map(cut => [cut.join(), cut])).values()]
}

/** As far as a net looks for what matters. */
const RIM = 8

export interface Apart {
  sheet: Sheet
  /** Where each cut lies now, without its rim */
  places: [x: number, y: number][]
}
/** All cuts in rows, each with itself mirrored around it. */
export function apart({ width, points }: Sheet, cuts: readonly Cut[]): Apart {
  const from = new Uint32Array(points.buffer, points.byteOffset, points.length / 4)
  const order = cuts.map((_, i) => i).sort((a, b) => cuts[b]![3] - cuts[a]![3]), places: [number, number][] = []
  const sizes = cuts.map(([,, w, h]) => [w + 2 * RIM, h + 2 * RIM] as const)
  const across = Math.max(...sizes.map(([w]) => w), 4 * Math.ceil(Math.sqrt(sizes.reduce((sum, [w, h]) => sum + w * h, 0)) / 4))
  let x = 0, y = 0, down = 0
  for (const i of order) {
    const [w, h] = sizes[i]!
    if (x + w > across) [x, y, down] = [0, y + down, 0]
    places[i] = [x + RIM, y + RIM]
    x += w
    down = Math.max(down, h)
  }
  const sheet = { width: across, height: 4 * Math.ceil((y + down) / 4), points: new Uint8Array(16 * across * Math.ceil((y + down) / 4)) }, to = new Uint32Array(sheet.points.buffer)
  const mirrored = (at: number, size: number): number => {
    const all = ((at % (2 * size)) + 2 * size) % (2 * size)
    return all < size ? all : 2 * size - 1 - all
  }
  cuts.forEach(([left, top, w, h], i) => {
    const [x, y] = places[i]!
    for (let down = -RIM; down < h + RIM; down++) {
      const row = (top + mirrored(down, h)) * width + left
      for (let along = -RIM; along < w + RIM; along++) to[(y + down) * across + x + along] = from[row + mirrored(along, w)]!
    }
  })
  return { sheet, places }
}

/** Back from `large`, which is `scale` times what `apart` has given, to where they lay in a sheet of `width` by `height`. Of its rim each keeps one point of the file, since the card mixes what lies beside a picture into its edge. */
export function together(large: Sheet, places: Apart['places'], cuts: readonly Cut[], scale: number, width: number, height: number): Sheet {
  const wide = scale * width, points = new Uint8Array(4 * wide * scale * height)
  const from = new Uint32Array(large.points.buffer, large.points.byteOffset, large.points.length / 4), to = new Uint32Array(points.buffer)
  // Where two lie closer than that, the picture itself counts.
  for (const rim of [1, 0]) cuts.forEach(([left, top, w, h], i) => {
    const [x, y] = places[i]!, first = Math.max(0, left - rim), last = Math.min(width, left + w + rim)
    for (let row = scale * Math.max(0, top - rim); row < scale * Math.min(height, top + h + rim); row++) {
      const start = (row + scale * (y - top)) * large.width + scale * (x - left)
      to.set(from.subarray(start + scale * first, start + scale * last), row * wide + scale * first)
    }
  })
  return { width: wide, height: scale * height, points }
}
