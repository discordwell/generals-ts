// Not in the C++, which has eight players: colours for up to 64, and who gets which. The first eight are the game's own, out of the player's files.
//
// In a room every machine works out for itself who has which, so nothing here may come out otherwise in another browser: only + - * / and Math.sqrt, which are the same everywhere. Math.cbrt and ** are not.

/** The n-th root, by Newton */
function root(value: number, n: number): number {
  if (value <= 0) return 0
  let it = 1
  for (let step = 0; step < 60; step++) {
    let power = 1
    for (let i = 1; i < n; i++) power *= it
    const next = ((n - 1) * it + value / power) / n
    if (next >= it && step > 0) break
    it = next
  }
  return it
}
/** How much light a part of a colour is, from 0 to 1 */
function light(part: number): number {
  const c = part / 255, above = (c + 0.055) / 1.055, fifth = root(above, 5)
  return c <= 0.04045 ? c / 12.92 : above * above * fifth * fifth
}
export type Seen = readonly [light: number, red: number, yellow: number]
/** As an eye sees it: OKLab of Bjoern Ottosson. What is as far apart there looks as far apart. */
export function inEye([red, green, blue]: readonly number[]): Seen {
  const r = light(red!), g = light(green!), b = light(blue!)
  const l = root(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 3), m = root(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 3), s = root(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b, 3)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const between = (a: Seen, b: Seen): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
/** From 0 to about 1. Below 0.05 one takes one for the other unless they stand side by side. */
export const apart = (one: readonly number[], other: readonly number[]): number => between(inEye(one), inEye(other))
export const partsOf = (colour: number): [number, number, number] => [(colour >> 16) & 255, (colour >> 8) & 255, colour & 255]

/** Those behind the game's own eight. Each next one is as far from all before it as it can be, so whoever needs fewer takes the first ones. tools/draw/choosecolours.ts has chosen them by what reaches the screen. */
export const MORE_COLOURS: readonly number[] = [
  0x000d66, 0x008000, 0x80001a, 0x005980, 0xbf5999, 0x1a8c99, 0x0000ff, 0x80991a, 0xbff2bf, 0xff9999, 0x660099, 0x734d99, 0x00a6ff, 0xb30080,
  0xff268c, 0x7300ff, 0xb366ff, 0x00cc99, 0x00ff00, 0xd90d59, 0x802666, 0x0d40b3, 0xffff80, 0xb3cc59, 0xff6673, 0xbf26bf, 0x6680d9, 0x9999ff,
  0xf200cc, 0xe66600, 0xe673bf, 0x66004d, 0xb30026, 0x8c4de6, 0x5926cc, 0x0073b3, 0x99b300, 0x000099, 0x33e68c, 0x009966, 0xffcc80, 0xe626ff,
  0x8cd9b3, 0x400073, 0x4dbfff, 0xcc5959, 0x66ffa6, 0xff66ff, 0x40b366, 0x0d59d9, 0x73fff2, 0xa64066, 0x00b3b3, 0x4d4080, 0x00a60d, 0x99ff59,
]
const ours = new Set(MORE_COLOURS)

/** All that there are, in the order in which they are given away */
export const allColours = (own: readonly number[]): number[] => [...own.map(colour => colour & 0xffffff), ...MORE_COLOURS]

/**
 * How bright a picture is that takes the colour. In the original it takes the hue alone, so that on soldiers dark green is the same as green. The game's own colours stay as they are; those of ours that are dark are dark there
 * too, as they are on vehicles and buildings.
 */
export const brightnessOf = (colour: number): number => (ours.has(colour & 0xffffff) ? Math.max(...partsOf(colour)) / 255 : 1)

/** So light has a text to be on a dark ground, from 0 to 255 */
const READABLE = 130
/** The same color with so much white in it that one can read it on a dark ground. */
export function readable(color: number): number {
  const parts = partsOf(color), light = 0.299 * parts[0] + 0.587 * parts[1] + 0.114 * parts[2], white = Math.max(0, (READABLE - light) / (255 - light))
  return color & 0xff000000 | parts.reduce((sum, it) => sum << 8 | Math.round(it + (255 - it) * white), 0)
}

interface Point { x: number; y: number }

/**
 * For each place on a map the number of its colour in the list, so that neighbours are as unlike as they can be: of any two who stand close the cost is the higher the more alike their colours are, and two change colours as long as
 * that makes all of it less. `given` has the numbers of those who have chosen one. So few as there are take the first of the list, which are the most unlike, and only when there are more than colours does one come twice, far away.
 */
export function colourEach(places: readonly Point[], colours: readonly number[], given: readonly (number | null)[] = []): number[] {
  const seen = colours.map(colour => inEye(partsOf(colour))), count = places.length
  // A unit is brighter on one side than on the other, so here the hue says more than the light. And it is the worst pair that counts.
  const alike = seen.map(one => seen.map(other => { const far = 0.25 * (one[0] - other[0]) ** 2 + (one[1] - other[1]) ** 2 + (one[2] - other[2]) ** 2; return 1 / (far * far * far + 1e-7) }))
  const far = places.map(one => places.map(other => Math.sqrt((one.x - other.x) ** 2 + (one.y - other.y) ** 2)))
  const nearest = far.map((row, at) => row.reduce((least, it, other) => (other === at ? least : Math.min(least, it)), Infinity)), usual = nearest.reduce((sum, it) => sum + it, 0) / count
  const close = far.map(row => row.map(it => { const times = usual / (it + 0.01 * usual), square = times * times; return square * square }))

  const fixed = places.map((_, at) => given[at] ?? null), left: number[] = []
  for (let round = 0; left.length < count; round++) left.push(...colours.map((_, colour) => colour).filter(colour => round > 0 || !fixed.includes(colour)))
  const free = [...places.keys()].filter(at => fixed[at] === null)
  let best: number[] = [], least = Infinity, chance = 1
  for (let start = 0; start < 12; start++) {
    const has = fixed.map(colour => colour ?? -1), rest = left.slice(0, free.length)
    for (const at of free) {
      chance = (chance * 48271) % 2147483647
      has[at] = rest.splice(start === 0 ? 0 : chance % rest.length, 1)[0]!
    }
    /** What a colour costs at a place, but for what it costs beside the other one */
    const cost = (at: number, colour: number, but: number): number => {
      const near = close[at]!, like = alike[colour]!
      let sum = 0
      for (let other = 0; other < count; other++) if (other !== at && other !== but) sum += near[other]! * like[has[other]!]!
      return sum
    }
    for (let isBetter = true, sweep = 0; isBetter && sweep < 100; sweep++) {
      isBetter = false
      for (const [i, a] of free.entries()) for (const b of free.slice(i + 1)) {
        const [one, other] = [has[a]!, has[b]!]
        if (cost(a, other, b) + cost(b, one, a) >= (cost(a, one, b) + cost(b, other, a)) * (1 - 1e-9)) continue
        ;[has[a], has[b]] = [other, one]
        isBetter = true
      }
    }
    const all = has.reduce((sum, colour, at) => sum + cost(at, colour, -1), 0)
    if (all < least) [best, least] = [has, all]
  }
  return best
}

/** An ARGB of a player, light enough to be read where the ground is dark: some of the 64 are nearly black. */
export function onDark(color: number): number {
  const parts = [color >> 16 & 255, color >> 8 & 255, color & 255], light = 0.299 * parts[0]! + 0.587 * parts[1]! + 0.114 * parts[2]!, part = light < 130 ? (130 - light) / (255 - light) : 0
  return parts.reduce((sum, it) => sum << 8 | Math.round(it + (255 - it) * part), 0) | color & 0xff000000
}
