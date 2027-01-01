// Draws the name beside the logo, Generals Unlimited and Zero Hour Unlimited, into docs/pictures. The letters are our own: no typeface is in them, and none is loaded.
//
//   node tools/name.ts                   writes name-generals.svg and name-zerohour.svg, each in one line, in two (-two) and for 16 points (-small), for a dark ground and a light one (-light)
//   node tools/name.ts FOLDER '#000000'  writes them there in this one colour
//
// Each free end is cut slantwise like a piece of the logo. The last d goes past the line that all others keep to: on its stem, behind a gap like the logo's, stands the left half of the logo's tip, in gold. That is all that is said of "unlimited".
// For 16 points all of that stem is gold, without a gap: the piece past the line alone would be two points of gold there, and nobody would see it. Larger, a stem all in gold reads as a c with a bar behind it.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

type Point = readonly [number, number]
type Segment = { to: Point; a?: Point; b?: Point }
type Shape = { from: Point; way: Segment[] }

// A pen: straight lines, quarter bows, and free bows after Hobby, as Metafont has them. y goes upwards. Pieces of one letter may lie over each other, and are one shape.
const DEG = Math.PI / 180
/** How long the handle is, as part of the chord, for a bow that leaves it at `out` and comes in at `come` */
const reach = (out: number, come: number): number => (2 + Math.SQRT2 * (Math.sin(out) - Math.sin(come) / 16) * (Math.sin(come) - Math.sin(out) / 16) * (Math.cos(out) - Math.cos(come))) / (3 * (1 + 0.618 * Math.cos(out) + 0.382 * Math.cos(come)))

class Pen {
  readonly shapes: Shape[] = []
  private at: Point = [0, 0]
  /** How full a quarter bow is: .552 is a circle */
  full: number
  constructor(full = 0.57) { this.full = full }
  m(x: number, y: number): this { this.shapes.push({ from: [x, y], way: [] }); this.at = [x, y]; return this }
  private add(segment: Segment): this { this.shapes.at(-1)!.way.push(segment); this.at = segment.to; return this }
  l(...points: Point[]): this { for (const to of points) this.add({ to }); return this }
  /** A bow with its two handles */
  c(a: Point, b: Point, to: Point): this { return this.add({ a, b, to }) }
  /** A quarter that leaves level and comes in upright */
  lu(x: number, y: number, k = this.full): this { const [u, v] = this.at; return this.add({ a: [u + k * (x - u), v], b: [x, y - k * (y - v)], to: [x, y] }) }
  /** and one that leaves upright and comes in level */
  ul(x: number, y: number, k = this.full): this { const [u, v] = this.at; return this.add({ a: [u, v + k * (y - v)], b: [x - k * (x - u), y], to: [x, y] }) }
  /** A free bow: leaves in the direction `out` and comes in with `come`, in degrees */
  s(x: number, y: number, out: number, come: number, t0 = 1, t1 = t0): this {
    const [u, v] = this.at, chord = Math.hypot(x - u, y - v), lies = Math.atan2(y - v, x - u), o = out * DEG, c = come * DEG
    const r0 = chord * reach(o - lies, lies - c) / t0, r1 = chord * reach(lies - c, o - lies) / t1
    return this.add({ a: [u + r0 * Math.cos(o), v + r0 * Math.sin(o)], b: [x - r1 * Math.cos(c), y - r1 * Math.sin(c)], to: [x, y] })
  }
  /** Turns the last shape the other way round when it has to: a solid one runs to the left, a hole to the right */
  private turn(isHole: boolean): this {
    const shape = this.shapes.at(-1)!
    let area = 0, [u, v] = shape.from
    for (const { to, a = [u, v] as Point, b = to } of shape.way) for (const [x, y] of [a, b, to]) { area += u * y - x * v; [u, v] = [x, y] }
    area += u * shape.from[1] - shape.from[0] * v
    if (area > 0 === isHole) {
      const points = [shape.from, ...shape.way.map(({ to }) => to)]
      const way = shape.way.map(({ a, b }, k): Segment => ({ to: points[k]!, ...(a && { a: b!, b: a }) })).reverse()
      this.shapes[this.shapes.length - 1] = { from: points.at(-1)!, way }
    }
    return this
  }
  z(): this { return this.turn(false) }
  hole(): this { return this.turn(true) }
  poly(...points: Point[]): this { return this.m(...points[0]!).l(...points.slice(1)).z() }
}

/** Turned by half a circle around the middle of a box */
const turned = (shapes: Shape[], width: number, height: number): Shape[] => {
  const t = ([x, y]: Point): Point => [width - x, height - y]
  return shapes.map(({ from, way }) => ({ from: t(from), way: way.map(({ to, a, b }) => ({ to: t(to), ...(a && { a: t(a), b: t(b!) }) })) }))
}

/** As the path of an SVG, y downwards, with the start of the letter at x and its line at y */
function pathOf(shapes: Shape[], x: number, y: number, by: number): string {
  const number = (value: number): string => String(+value.toFixed(1)).replace(/^(-?)0\./, '$1.')
  const points = (...list: Point[]): string => list.flatMap(([u, v]) => [number(x + u * by), number(y - v * by)]).reduce((all, one) => all + (one.startsWith('-') ? '' : ' ') + one)
  return shapes.map(({ from, way }) => `M${points(from)}${way.map(({ to, a, b }) => (a ? `C${points(a, b!, to)}` : `L${points(to)}`)).join('')}Z`).join('')
}

/** v, h: how thick what stands and what lies is; x, cap: heights; n: how wide the n is; cut: how steep the free ends are cut; side: room beside a stem; tip, broad: how high the last d goes, and how broad its shoulder is, in stems; isWhole: its stem and what goes past the line are one piece, in gold */
interface Look { v: number; h: number; x: number; cap: number; n: number; cut: number; side: number; tip: number; broad: number; isWhole?: boolean }
interface Letter { shapes: Shape[]; gold?: Shape[]; wide: number; left: number; right: number }
const OVER = 11

function letters(look: Look): Record<string, () => Letter> {
  const { v, h, x, cap, n, cut, side, tip } = look, slope = Math.tan(cut * Math.PI / 180), rise = v * slope, thin = h * .55
  const round = side * .52, open = side * .3
  /** A stem with its top cut, rising to the right */
  const stem = (pen: Pen, at: number, top: number, from = 0): Pen => pen.poly([at, from], [at + v, from], [at + v, top], [at, top - rise])
  const out = (pen: Pen, wide: number, left: number, right: number, gold?: Shape[]): Letter => ({ shapes: pen.shapes, wide, left, right, gold })
  /** From a stem whose right edge is at `a`, over to one that ends at `b` */
  const arch = (pen: Pen, a: number, b: number): Pen => {
    const mid = a + (b - a) * .52, inner = a + (b - v - a) * .56
    return pen.m(a - v * .5, x - h * 2.05).s(mid, x + OVER, 62, 0, 1).lu(b, x - (b - a) * .44).l([b, 0], [b - v, 0], [b - v, x - (b - a) * .47]).ul(inner, x + OVER - h).s(a - v * .5, x - h * 2.05 - thin * 1.5, 180, 238, 1).z()
  }
  const ring = (pen: Pen, wide: number, high: number, k: number, vv = v, hh = h): Pen => {
    const c = wide / 2, m = high / 2
    pen.m(c, high + OVER).lu(wide, m, k).ul(c, -OVER, k).lu(0, m, k).ul(c, high + OVER, k).z()
    return pen.m(c, high + OVER - hh).lu(wide - vv, m, k).ul(c, hh - OVER, k).lu(vv, m, k).ul(c, high + OVER - hh, k).hole()
  }
  /** The bow of a d, whose stem begins at `a` */
  const bow = (pen: Pen, a: number): Pen => {
    const c = a * .53, join = h * 1.25
    pen.m(a + v * .5, x - join).s(c, x + OVER, 122, 180, 1.05).lu(0, x / 2).ul(c, -OVER).s(a + v * .5, join, 0, 58, 1.05).z()
    return pen.m(a, x - join - thin * 1.15).s(c + v * .14, x + OVER - h, 128, 180, 1.05).lu(v, x / 2).ul(c + v * .14, h - OVER).s(a, join + thin * 1.15, 0, 52, 1.05).hole()
  }
  const o = n * 1.06
  return {
    n: () => out(arch(stem(new Pen(), 0, x), v, n), n, side, side * .96),
    m: () => { const w = n * .93; return out(arch(arch(stem(new Pen(), 0, x), v, w), w, 2 * w - v), 2 * w - v, side, side * .96) },
    u: () => {
      const pen = new Pen()
      pen.shapes.push(...turned(arch(new Pen(), v, n).shapes, n, x))
      // Both tops cut like all the others
      const left = pen.shapes[0]!
      left.way = left.way.map(s => (Math.abs(s.to[1] - x) < .01 && s.to[0] < v * .5 ? { ...s, to: [s.to[0], x - rise] as const } : s))
      if (Math.abs(left.from[1] - x) < .01) left.from = [left.from[0], x - (left.from[0] < v * .5 ? rise : 0)]
      return out(stem(pen, n - v, x), n, side * .96, side)
    },
    r: () => {
      const pen = stem(new Pen(), 0, x), w = v + n * .36, e = x + OVER * .4
      pen.m(v * .5, x - h * 2.05).s(w, e, 60, 0, 1).l([w - h * .5, e - h * 1.16]).s(v * .5, x - h * 2.05 - thin * 1.8, 184, 244, 1).z()
      return out(pen, w, side, open * .2)
    },
    o: () => out(ring(new Pen(.58), o, x, .575), o, round, round),
    e: () => {
      const w = o * .97, c = w * .51, b = x * .445, t = b + h * .82
      const pen = new Pen(.575).m(w, b).l([w, x * .53]).ul(c, x + OVER).lu(0, x * .49).ul(c * 1.04, -OVER).s(w * .965, x * .165, 0, 50, 1).l([w * .965 - v * .62, x * .165 + h * .62]).s(c * 1.06, h - OVER, 222, 180, 1).lu(v * 1.01, b).z()
      pen.m(v * 1.02, t).l([w - v * .96, t]).ul(c, x + OVER - h).lu(v * 1.02, t).hole()
      return out(pen, w, round, round * .8)
    },
    a: () => {
      const w = n * .97, a = w - v, pen = new Pen(.56)
      pen.m(a, 0).l([w, 0], [w, x * .64]).ul(w * .52, x + OVER).s(w * .065, x * .83, 180, 222, 1).l([w * .065 + v * .5, x * .83 - h * .72]).s(w * .5, x + OVER - h, 40, 0, 1).lu(a, x * .635).z()
      pen.m(a + v * .4, x * .6).l([w * .43, x * .6]).lu(0, x * .285, .6).ul(w * .37, -OVER, .58).s(a + v * .4, h * 1.15, 0, 52, 1.05).z()
      pen.m(a, x * .6 - h * .78).l([w * .46, x * .6 - h * .78]).lu(v * .98, x * .285, .6).ul(w * .44, h * .9 - OVER, .58).s(a, h * 1.8, 0, 62, 1).hole()
      return out(pen, w, round * .85, side * .96)
    },
    s: () => {
      const w = n * .91, top = x + OVER, a = w * .045, hi = x * .722, lo = x * .282, long = x * .33, short = x * .6 - v * 2, c = w * .51
      // The spine is one bow on each side, from the outermost point of one half to the innermost of the other.
      const pen = new Pen(.56).m(w * .935, x * .855).s(c, top, 147, 180).lu(a, hi).c([a, hi - long], [w - v * 1.03, lo + short], [w - v * 1.03, lo]).ul(w * .47, h - OVER).s(w * .03 + h * .5, x * .14 + h * .84, 180, 150)
      pen.l([w * .03, x * .14]).s(w * .47, -OVER, -31, 0).lu(w, lo).c([w, lo + long], [a + v * 1.01, hi - short], [a + v * 1.01, hi]).ul(c, top - h).s(w * .935 - h * .5, x * .855 - h * .84, 0, -32).z()
      return out(pen, w, round * .8, round * .8)
    },
    l: () => out(stem(new Pen(), 0, cap + 22), v, side, side),
    i: () => { const d = v * 1.08, y = x + (cap + 22 - x) * .42, pen = stem(new Pen(), 0, x), e = (d - v) / 2; return out(pen.poly([-e, y - rise * .5], [v + e, y + rise * .5], [v + e, y + rise * .5 + d * .92], [-e, y - rise * .5 + d * .92]), v, side, side) },
    t: () => {
      const a = n * .2, w = a + v + n * .3, top = x + (cap - x) * .72, pen = new Pen()
      pen.m(a, top - rise).l([a + v, top], [a + v, h * 1.65]).ul(a + v + n * .18, h - OVER, .6).s(w - h * .08, h * 1.02, 0, 9).l([w + h * .14, h * .08]).s(a + v + n * .1, -OVER, 189, 180).lu(a, h * 1.75, .62).z()
      return out(pen.poly([0, x - h], [w - slope * h * .2, x - h], [w + slope * h * .3, x], [0, x]), w, open, open)
    },
    /** The last one of Unlimited */
    d: () => {
      const a = n * 1.07 - v, pen = bow(new Pen(.575), a), r = a + v, broad = v * look.broad, shoulder = tip - broad * 2.17
      if (look.isWhole) return out(pen, r, round, side, new Pen().poly([a + v * .04, 0], [r, 0], [r, tip], [r - broad, shoulder]).shapes)
      const top = cap * .93, gap = v * .4
      return out(stem(pen, a, top), r, round, side, new Pen().poly([a, top - rise + gap], [r, top + gap], [r, tip], [r - broad, shoulder]).shapes)
    },
    G: () => {
      const w = n * 1.4, c = w * .53, V = v * 1.08, k = .57, b = cap * .5, pen = new Pen(k)
      pen.m(w * .945, cap * .815).s(c, cap + OVER, 128, 180, 1).lu(0, cap / 2).ul(c, -OVER).s(w, cap * .115, 0, 30, 1).l([w, b], [w * .56, b], [w * .56, b - h], [w - V, b - h], [w - V, cap * .185]).s(c * 1.02, h - OVER, 205, 180, 1).lu(V, cap / 2).ul(c, cap + OVER - h).s(w * .945 - v * .72, cap * .815 - h * .62, 0, -50, 1).z()
      return out(pen, w, round * 1.05, side * .9)
    },
    U: () => {
      const w = n * 1.3, V = v * 1.06, r = cap * .37
      const pen = new Pen(.58).m(0, cap - rise).l([V, cap], [V, r]).ul(w / 2, h - OVER).lu(w - V, r).l([w - V, cap - rise], [w, cap], [w, r]).ul(w / 2, -OVER).lu(0, r).z()
      return out(pen, w, side * .95, side * .95)
    },
    Z: () => {
      const w = n * 1.2, H = h * 1.06, q = v * 1.28
      return out(new Pen().poly([w * .035, cap], [w * .97, cap], [w * .97, cap - H * .9], [q, H], [w, H], [w, 0], [0, 0], [0, H * .9], [w * .97 - q, cap - H], [w * .035, cap - H]), w, open * 1.4, open * 1.4)
    },
    H: () => {
      const w = n * 1.31, V = v * 1.06, b = cap * .47
      return out(new Pen().poly([0, 0], [V, 0], [V, cap], [0, cap - rise]).poly([w - V, 0], [w, 0], [w, cap], [w - V, cap - rise]).poly([V * .5, b], [w - V * .5, b], [w - V * .5, b + h * 1.02], [V * .5, b + h * 1.02]), w, side, side)
    },
  }
}

const OWN = { v: 124, h: 98, x: 508, cap: 700, n: 462, cut: 27, side: 68, tip: 0, broad: 1 }, LAST = { v: 82, h: 70, x: 508, cap: 700, n: 430, cut: 27, side: 74, tip: 1070, broad: 1.32 }
/** At 16 points high a point is 58.3 units: small letters are 9 points high, capitals 12, and one is left below the line. Thicker, with more room and blunter ends. */
const SMALL = { own: { ...OWN, v: 126, h: 92, x: 525, cut: 16, side: 84 }, last: { ...LAST, v: 108, h: 88, x: 525, n: 438, cut: 16, side: 92, tip: 875, broad: 1.3, isWhole: true } }
/** What stands closer or wider than the room beside both letters says */
const PAIRS: { [pair: string]: number } = { ra: -14, Ge: -6, Ze: -22, ro: -16, er: -2, te: -10, ed: 2, it: -4, ls: -6, al: 2, ou: 2 }

/** One line of letters. `stem`: where the stem of the last one begins */
function line(text: string, look: Look, space: number, { x = 0, y = 0, by = 1, apart = 0 } = {}): { path: string; gold: string; x: number; stem: number } {
  const all = letters(look)
  let path = '', gold = '', last = '', right = 0, stem = 0
  for (const sign of text) {
    if (sign === ' ') { x += (space + apart) * by; last = ''; continue }
    const letter = all[sign]!()
    if (last) x += (right + letter.left + apart + (PAIRS[last + sign] ?? 0)) * by
    stem = x + (letter.wide - look.v) * by
    path += pathOf(letter.shapes, x, y, by)
    if (letter.gold) gold += pathOf(letter.gold, x, y, by)
    x += letter.wide * by; right = letter.right; last = sign
  }
  return { path, gold, x, stem }
}

export type Kind = 'one' | 'two' | 'small'
/** The pieces of a name by what they are for, and the box around them. y goes downwards, and the first line stands at 0. */
export interface Name { own: string; last: string; gold: string; top: number; wide: number; bottom: number }
export function name(own: string, kind: Kind): Name {
  if (kind === 'two') {
    // The second line is as large as it has to be for its last stroke to pass the end of the first.
    const a = line(own, OWN, 245), by = (a.x + 150) / line('Unlimited', LAST, 0).stem, y = 172 + 722 * by, top = -890
    const b = line('Unlimited', { ...LAST, tip: (y - top) / by, broad: 1.66 }, 0, { y, by })
    return { own: a.path, last: b.path, gold: b.gold, top, wide: b.x, bottom: y + OVER * by }
  }
  const isSmall = kind === 'small', looks = isSmall ? SMALL : { own: OWN, last: LAST }, apart = isSmall ? 8 : 0
  const a = line(own, looks.own, isSmall ? 285 : 268, { apart }), b = line('Unlimited', looks.last, 0, { x: a.x + 300, apart })
  return { own: a.path, last: b.path, gold: b.gold, top: -looks.last.tip, wide: b.x, bottom: isSmall ? 58.3 : OVER }
}

/** The colours of the logo: of its light side, its dark side and its tip */
export interface Colors { own: string; last: string; gold: string }
export function svg(own: string, kind: Kind, colors: Colors): string {
  const { top, wide, bottom, ...paths } = name(own, kind), edge = kind === 'small' ? 0 : 6, n = (value: number): number => +value.toFixed(1)
  const drawn = (['own', 'last', 'gold'] as const).map(part => `<path fill="${colors[part]}" d="${paths[part]}"/>`).join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-edge} ${n(top - edge)} ${n(wide + 2 * edge)} ${n(bottom - top + 2 * edge)}">\n<title>${own} Unlimited</title>\n${drawn}\n</svg>\n`
}

const PICTURES = fileURLToPath(new URL('../docs/pictures', import.meta.url))
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [folder = PICTURES, ink] = process.argv.slice(2)
  const color = (logo: string, part: string): string => new RegExp(`--b-${part}:(#[0-9a-f]{6})`).exec(readFileSync(join(PICTURES, logo), 'utf8'))![1]!
  for (const ground of ink ? [''] : ['', '-light']) {
    const logo = `logo${ground}.svg`, colors = ink ? { own: ink, last: ink, gold: ink } : { own: color(logo, 'i'), last: color(logo, 's'), gold: color(logo, 'a') }
    for (const own of ['Generals', 'Zero Hour']) for (const kind of ['one', 'two', 'small'] as const)
      writeFileSync(join(folder, `name-${own.toLowerCase().replace(' ', '')}${kind === 'one' ? '' : `-${kind}`}${ground}.svg`), svg(own, kind, colors))
  }
}
