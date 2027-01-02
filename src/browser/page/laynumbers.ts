// Where the numbers of 64 places stand in a picture of a few inches, so that one can read them all (places.ts). In the worker, which keeps it for each map: it takes up to a tenth of a second.

/** In parts of the picture, from the left and from above */
export interface Point { x: number; y: number }

/** A tile is so many times as wide and as high as its letters, in which two digits have room. Where there is much room letters need not be larger than so many hundredths of the picture's width, and below the smallest nobody reads them. */
const WIDE = 1.65, HIGH = 1.3, LARGEST = 5.5, SMALLEST = 2
/** So far beside its place a number may lie, in the same hundredths, when it would touch another one else. And so often they are pushed apart. */
const ASIDE = 2, PUSHES = 150

/** Where the numbers stand so that none touches another, in parts of the picture, and how large they can be for that, in hundredths of its width */
export function layNumbers(places: readonly Point[], ratio: number): { size: number; at: Point[] } {
  const own = places.map(({ x, y }) => ({ x: x * 100, y: y * 100 / ratio }))
  for (let size = LARGEST; ; size -= 0.2) {
    const wide = size * WIDE, high = size * HIGH, at = own.map(it => ({ ...it }))
    let isTouching = true
    for (let push = 0; isTouching && push < PUSHES; push++) {
      isTouching = false
      for (const [i, a] of at.entries()) for (const b of at.slice(0, i)) {
        const x = wide - Math.abs(a.x - b.x), y = high - Math.abs(a.y - b.y)
        if (x <= 1e-6 || y <= 1e-6) continue
        isTouching = true
        // Apart by the shorter way, each by half of it
        const way = x < y ? 'x' : 'y', half = Math.min(x, y) / 2 * (a[way] < b[way] ? -1 : 1)
        a[way] += half
        b[way] -= half
      }
    }
    if (size > SMALLEST && (isTouching || at.some((it, i) => Math.hypot(it.x - own[i]!.x, it.y - own[i]!.y) > ASIDE))) continue
    return { size, at: at.map(({ x, y }) => ({ x: x / 100, y: y * ratio / 100 })) }
  }
}
