// What the frames of the control bar are drawn with: shapes as paths, metal with grain and dents, lines of light along edges, and the dark glass behind buttons. All of it is a rule and no picture, so it is sharp at any size. Lengths
// are those of the original's screen of 800 by 600.

export type Paper = OffscreenCanvasRenderingContext2D
type Style = string | CanvasGradient | CanvasPattern
type Stop = readonly [at: number, color: string]

/** The same numbers on every machine. */
function numbers(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TILE = 512
/** Noise that goes on beyond its edges with its other side: values from 0 to 1, soft over so many points. */
function noise(seed: number, soft: number): Float32Array {
  const next = numbers(seed), cells = TILE / soft, corners = Float32Array.from({ length: cells * cells }, next), values = new Float32Array(TILE * TILE)
  const ease = (t: number): number => t * t * (3 - 2 * t)
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const left = Math.floor(x / soft), top = Math.floor(y / soft), u = ease(x / soft - left), v = ease(y / soft - top)
    const at = (i: number, j: number): number => corners[((top + j) % cells) * cells + ((left + i) % cells)]!
    values[y * TILE + x] = (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v
  }
  return values
}
/** A tile whose points are of one color or the other, as strong as the value is far from nothing (-1 to 1). */
function tile(value: (i: number) => number, light: readonly number[], dark: readonly number[]): OffscreenCanvas {
  const canvas = new OffscreenCanvas(TILE, TILE), paper = canvas.getContext('2d')!, image = paper.createImageData(TILE, TILE)
  for (let i = 0; i < TILE * TILE; i++) {
    const strong = value(i)
    image.data.set(strong > 0 ? light : dark, 4 * i)
    image.data[4 * i + 3] = Math.min(255, Math.abs(strong) * 255)
  }
  paper.putImageData(image, 0, 0)
  return canvas
}

/** Short thin lines, light and dark, as use leaves them. */
function scratches(): OffscreenCanvas {
  const canvas = new OffscreenCanvas(TILE, TILE), paper = canvas.getContext('2d')!, next = numbers(11)
  for (let i = 0; i < 260; i++) {
    const x = next() * TILE, y = next() * TILE, long = 6 + next() * next() * 70, turn = (next() - 0.5) * 1.2
    Object.assign(paper, { lineWidth: 0.6 + next() * 0.9, strokeStyle: next() < 0.55 ? '#ffffff' : '#000000', globalAlpha: 0.15 + next() * 0.45 })
    paper.beginPath()
    paper.moveTo(x, y)
    paper.lineTo(x + long * Math.cos(turn), y + long * Math.sin(turn))
    paper.stroke()
  }
  return canvas
}

export interface Metal {
  /** How strong the grain is, from 0 to 1 */
  grain?: number
  /** Clouds of dirt and light over several lengths */
  worn?: number
  /** Patches of another color, such as rust, and how much of it is covered */
  patches?: { color: readonly [number, number, number]; much: number }
}

export class Pen {
  readonly paper: Paper
  /** Points for each length */
  readonly fine: number
  private readonly tiles = new Map<string, CanvasPattern>()

  constructor(paper: Paper, fine: number) {
    this.paper = paper
    this.fine = fine
    paper.lineJoin = 'round'
  }

  /** From the first height to the last. */
  down(...stops: readonly Stop[]): CanvasGradient { return this.gradient(stops, (from, to) => this.paper.createLinearGradient(0, from, 0, to)) }
  across(...stops: readonly Stop[]): CanvasGradient { return this.gradient(stops, (from, to) => this.paper.createLinearGradient(from, 0, to, 0)) }
  /** Along a line, from 0 to 1 */
  along(x0: number, y0: number, x1: number, y1: number, ...stops: readonly Stop[]): CanvasGradient {
    return this.gradient([[0, stops[0]![1]], ...stops, [1, stops.at(-1)![1]]], () => this.paper.createLinearGradient(x0, y0, x1, y1))
  }
  ball(x: number, y: number, radius: number, lightX: number, lightY: number, ...stops: readonly Stop[]): CanvasGradient {
    return this.gradient([[0, stops[0]![1]], ...stops, [1, stops.at(-1)![1]]], () => this.paper.createRadialGradient(lightX, lightY, 0, x, y, radius))
  }
  private gradient(stops: readonly Stop[], make: (from: number, to: number) => CanvasGradient): CanvasGradient {
    const from = stops[0]![0], to = stops.at(-1)![0], gradient = make(from, to)
    for (const [at, color] of stops) gradient.addColorStop(Math.max(0, Math.min(1, (at - from) / (to - from || 1))), color)
    return gradient
  }

  fill(path: string, style: Style): void {
    this.paper.fillStyle = style
    this.paper.fill(new Path2D(path))
  }
  line(path: string, width: number, style: Style, cap: CanvasLineCap = 'butt'): void {
    Object.assign(this.paper, { lineWidth: width, strokeStyle: style, lineCap: cap })
    this.paper.stroke(new Path2D(path))
  }
  /** What is drawn within this shape alone. */
  within(path: string, draw: () => void): void {
    this.paper.save()
    this.paper.clip(new Path2D(path))
    draw()
    this.paper.restore()
  }

  /** Light or shade that comes in over the edge of a shape from one side: so it looks thick. */
  inner(path: string, x: number, y: number, soft: number, color: string): void {
    const { paper, fine } = this, FAR = 4000, around = new Path2D()
    around.rect(-FAR - 1000, -1000, 4000, 3000)
    around.addPath(new Path2D(path), new DOMMatrix([1, 0, 0, 1, -FAR, 0]))
    this.within(path, () => {
      Object.assign(paper, { shadowColor: color, shadowBlur: soft * fine, shadowOffsetX: (FAR + x) * fine, shadowOffsetY: y * fine, fillStyle: '#000' })
      paper.fill(around, 'evenodd')
    })
  }
  /** The shade that a shape throws on what lies below it. */
  shade(path: string, x: number, y: number, soft: number, color: string): void {
    const { paper, fine } = this, FAR = 4000, shape = new Path2D()
    shape.addPath(new Path2D(path), new DOMMatrix([1, 0, 0, 1, -FAR, 0]))
    paper.save()
    Object.assign(paper, { shadowColor: color, shadowBlur: soft * fine, shadowOffsetX: (FAR + x) * fine, shadowOffsetY: y * fine, fillStyle: '#000' })
    paper.fill(shape)
    paper.restore()
  }

  metal(path: string, style: Style, { grain = 0.3, worn = 0.25, patches }: Metal = {}): void {
    this.fill(path, style)
    this.within(path, () => {
      if (patches) this.cover(this.pattern(`patches ${patches.color} ${patches.much}`, () => {
        const large = noise(7, 32), small = noise(8, 8), tiny = noise(9, 2), edge = 1 - patches.much
        return tile(i => Math.max(0, Math.min(1, (large[i]! * 0.55 + small[i]! * 0.3 + tiny[i]! * 0.15 - edge * 0.5 - 0.2) * 7)), patches.color, patches.color)
      }), 1)
      this.cover(this.pattern('worn', () => {
        const large = noise(1, 64), small = noise(2, 16), fine = noise(3, 4)
        return tile(i => (large[i]! * 0.6 + small[i]! * 0.28 + fine[i]! * 0.12 - 0.5) * 1.1, [255, 255, 255], [0, 0, 0])
      }), worn)
      this.cover(this.pattern('scratches', scratches), worn)
      this.cover(this.pattern('grain', () => {
        const fine = noise(4, 2), point = noise(5, 1)
        return tile(i => fine[i]! * 0.5 + point[i]! * 0.5 - 0.5, [255, 255, 255], [0, 0, 0])
      }), grain)
    })
  }
  private cover(pattern: CanvasPattern, strong: number): void {
    const { paper } = this
    paper.save()
    paper.globalAlpha = strong
    paper.fillStyle = pattern
    paper.fillRect(-10, -10, 1044, 276)
    paper.restore()
  }
  private pattern(name: string, make: () => OffscreenCanvas): CanvasPattern {
    let made = this.tiles.get(name)
    if (!made) {
      made = this.paper.createPattern(make(), 'repeat')!
      // As coarse at any size as four points for each length make it.
      made.setTransform(new DOMMatrix([0.25, 0, 0, 0.25, 0, 0]))
      this.tiles.set(name, made)
    }
    return made
  }

  /** The dark glass of a screen: lines across it, and light that falls upon its upper edge. From `from` on, where buttons have a dark place of their own before it. */
  glass(left: number, top: number, right: number, bottom: number, radius: number, { lines, glow, from = left }: { lines: readonly Stop[]; glow: string; from?: number }): void {
    const shape = round(left, top, right, bottom, radius), isLow = bottom - top < 40
    this.fill(shape, '#000')
    this.within(shape, () => this.within(`M${from} ${top}H${right}V${bottom}H${from}z`, () => {
      const last = lines.at(-1)![1]
      this.fill(shape, this.down([top, `${last}00`], [top + (bottom - top) * 0.45, `${last}10`], [bottom, `${last}90`]))
      const color = this.down(...lines), STEPS = 10
      for (let y = Math.ceil(top / 2) * 2; y < bottom; y += 2) this.fill(`M${left} ${y}H${right}v1H${left}z`, color)
      // Soft by many thin ones, for browsers that cannot blur.
      if (!isLow) for (let i = 0; i < STEPS; i++) {
        this.paper.globalAlpha = 0.075
        this.line(round(from + 3.5, top + 5, right - 3.5, bottom + 12, radius), 5.5 * (1 - i / STEPS), this.down([top, glow], [top + 8, glow], [top + 22, `${glow}60`], [bottom, `${glow}30`]))
        this.line(`M${from + radius} ${top + 5}H${right - radius}`, 5 * (1 - i / STEPS), glow, 'round')
      }
      this.paper.globalAlpha = 0.45
      for (let y = Math.ceil(top / 2) * 2 + 1; y < top + 14; y += 2) this.fill(`M${left} ${y}H${right}v1H${left}z`, '#000')
      this.paper.globalAlpha = 1
    }))
    this.inner(shape, 0, 1.5, 4, '#000')
    this.inner(shape, 0, 0, 4, '#000')
  }

  /** A bar that is twisted, along x from the first to the last, as thick from `top` to `bottom`. */
  twist(from: number, to: number, top: number, bottom: number, every: number, colors: readonly [dark: string, color: string, light: string], lean = 0.8): void {
    const [dark, color, light] = colors, high = bottom - top, shape = `M${from} ${top}H${to}V${bottom}H${from}z`
    this.fill(shape, this.down([top, dark], [top + high * 0.3, color], [bottom, dark]))
    this.within(shape, () => {
      const round = this.down([top, dark], [top + high * 0.22, color], [top + high * 0.4, light], [top + high * 0.52, '#ffffff'], [top + high * 0.64, light], [top + high * 0.82, color], [bottom, dark]), off = high * lean
      for (let x = from - off; x < to + off; x += every) {
        const put = (at: number, wide: number): string => `M${x + at} ${top}h${wide}C${x + at + wide + off * 0.25} ${top + high * 0.35} ${x + at + wide + off * 0.75} ${top + high * 0.65} ${x + at + wide + off} ${bottom}h${-wide}C${x + at + off * 0.75} ${top + high * 0.65} ${x + at + off * 0.25} ${top + high * 0.35} ${x + at} ${top}z`
        this.fill(put(0, every * 0.68), round)
        this.fill(put(every * 0.68, every * 0.32), '#120c06')
        this.fill(put(every * 0.52, every * 0.16), '#00000070')
        this.fill(put(0, every * 0.1), '#ffffff30')
      }
    })
  }
  /** What is drawn after a turn around this place, by so many degrees. */
  turned(x: number, y: number, degrees: number, draw: () => void): void {
    const { paper } = this
    paper.save()
    paper.translate(x, y)
    paper.rotate((degrees * Math.PI) / 180)
    draw()
    paper.restore()
  }

  /** The head of a bolt. */
  bolt(x: number, y: number, radius: number, light: string, color: string, dark: string): void {
    const circle = `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0z`
    this.shade(circle, 0.4, 0.8, 1.6, '#000')
    this.fill(circle, this.ball(x, y, radius, x - radius * 0.3, y - radius * 0.45, [0, light], [0.45, color], [1, dark]))
  }
  /** What is round along its length: a pipe, a cable, a thread. */
  pipe(path: string, width: number, dark: string, color: string, light: string, up = 0.2): void {
    this.line(path, width, dark)
    this.line(path, width * 0.72, color)
    this.paper.save()
    this.paper.translate(-width * up * 0.4, -width * up)
    this.line(path, width * 0.3, light)
    this.line(path, width * 0.12, '#ffffffb0')
    this.paper.restore()
  }
}

export const round = (left: number, top: number, right: number, bottom: number, radius: number): string => `M${left + radius} ${top}H${right - radius}A${radius} ${radius} 0 0 1 ${right} ${top + radius}V${bottom - radius}A${radius} ${radius} 0 0 1 ${right - radius} ${bottom}H${left + radius}A${radius} ${radius} 0 0 1 ${left} ${bottom - radius}V${top + radius}A${radius} ${radius} 0 0 1 ${left + radius} ${top}z`
/** The upper edge of such a shape, from where the left side begins to where the right one does. */
export const over = (left: number, top: number, right: number, radius: number): string => `M${left} ${top + radius}A${radius} ${radius} 0 0 1 ${left + radius} ${top}H${right - radius}A${radius} ${radius} 0 0 1 ${right} ${top + radius}`
export const under = (left: number, right: number, bottom: number, radius: number): string => `M${left} ${bottom - radius}A${radius} ${radius} 0 0 0 ${left + radius} ${bottom}H${right - radius}A${radius} ${radius} 0 0 0 ${right} ${bottom - radius}`
/** The same on the other side of the middle of the screen: numbers stand as x y pairs, in commands M, L, C, Q and z alone. */
export const mirrored = (path: string): string => path.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, x: string, y: string) => `${800 - Number(x)} ${y}`)
