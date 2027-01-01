// Where somebody who watches a battle wants to look: at the largest fight, calmly, until it is over. Only numbers go in and come out, and the time with them, so a whole war can be tried without a picture (camera.ts has the picture).

/** Units of the world: about a third of what the picture shows from side to side. What happens is counted in squares of this size. */
const SQUARE = 160
/** After so many seconds half of what has happened is forgotten. */
const HALF = 4
/** Seconds. It sees a fight through: at least so long, and after so many it goes to another one that is not much smaller. */
const STAYS = 10, LEAVES = 45
/** At a base where nobody fights, and so long behind the last shot of a fight */
const VISITS = 10, RESTS = 4
/** Less than this has happened in the last seconds: no fight. Whoever shoots all the time makes 6 of it. */
const QUIET = 10
/** Somebody so far away has to be twice as lively to be worth the flight. */
const NEAR = 3500
/** A fight of some fifty, and it goes as low as a player's camera. */
const DENSE = 300
/** Seconds: so long it stays where a superweapon comes down, and so long it does not go to another one afterwards. With sixty-four there is one every few seconds at last. */
const STRIKES = 24, NEXT_STRIKE = 40
/** It glides to what is near. Farther than this nobody sees any more where a flight leads, and it is there at once. */
const CUT = 4000

/** Slowly, faster, slowly */
const ease = (part: number): number => part * part * part * (part * (6 * part - 15) + 10)

export interface Place { x: number; y: number }
export interface Stand extends Place {
  /** Above the ground */
  height: number
}
/** Somebody who stands there, and whose he is. A building counts less than a unit. */
export interface Stands extends Place { owner: number; counts: number }
/** One of the largest fights */
export interface Fight extends Place {
  /** The two who have the most there, by their numbers */
  between: readonly [number, number]
  /** How many stand there, units and buildings */
  count: number
}
/** So far apart are two of them at least, and so far may one have moved since the last look. */
const APART = 5 * SQUARE
const isNear = (a: Place, b: Place, far: number): boolean => Math.hypot(a.x - b.x, a.y - b.y) < far
/** Each keeps its row as long as it goes on, so that a click finds the one that it was meant for. */
export function steady(before: readonly Fight[], now: readonly Fight[]): Fight[] {
  const left = [...now], rows = before.map(old => {
    const at = left.findIndex(it => isNear(it, old, APART))
    return at < 0 ? null : left.splice(at, 1)[0]!
  })
  return [...rows.map(it => it ?? left.shift()), ...left].filter(it => it !== undefined)
}
interface Flight { from: Place; to: Place; begun: number; takes: number; rise: number }
/** How high it stands: over a base where nobody fights, over a great fight, over a small one, and in the middle of a long flight */
export interface Heights { near: number; low: number; usual: number; high: number }

export class Director {
  private readonly across: number
  private readonly down: number
  private readonly lively: Float32Array
  /** Of each square where somebody stands how much of whom */
  private crowds = new Map<number, Map<number, number>>()
  private readonly heights: Heights
  private readonly visit: () => Place | null
  private at: Place
  private height: number
  private flight: Flight | null = null
  private arrived = 0
  private looked = 0
  private stepped = 0
  /** When somebody fought here last */
  private foughtHere = -Infinity
  /** When it went to the last superweapon */
  private struck = -Infinity

  /** `visit`: a base to look at while nobody fights. The map begins at 0, 0. */
  constructor(width: number, height: number, heights: Heights, visit: () => Place | null, at: Place, now: number) {
    this.across = Math.ceil(width / SQUARE)
    this.down = Math.ceil(height / SQUARE)
    this.lively = new Float32Array(this.across * this.down)
    this.heights = heights
    this.height = heights.near
    this.visit = visit
    this.at = { ...at }
    this.arrived = this.looked = this.stepped = now
  }

  get isFlying(): boolean { return this.flight !== null }
  /** How often it has come to another place, by a flight or a cut */
  places = 0

  /** Somebody else has had the camera, and it stands there now. */
  comeFrom(at: Place): void {
    this.at = { ...at }
    this.flight = null
    this.arrived = this.looked = this.foughtHere = -Infinity
  }

  /** Something happens there: 1 for one who shoots. */
  see({ x, y }: Place, much: number): void {
    const column = Math.floor(x / SQUARE), row = Math.floor(y / SQUARE)
    if (column >= 0 && row >= 0 && column < this.across && row < this.down) this.lively[row * this.across + column]! += much
  }

  /** Once a second: everybody, wherever he stands */
  crowd(all: Iterable<Stands>): void {
    this.crowds = new Map()
    for (const { x, y, owner, counts } of all) {
      const square = Math.floor(y / SQUARE) * this.across + Math.floor(x / SQUARE)
      let here = this.crowds.get(square)
      if (!here) this.crowds.set(square, (here = new Map()))
      here.set(owner, (here.get(owner) ?? 0) + counts)
    }
  }
  /** Who has how much there */
  private sidesAt(at: Place): Map<number, number> {
    const here = new Map<number, number>(), column = Math.floor(at.x / SQUARE), row = Math.floor(at.y / SQUARE)
    for (let j = row - 1; j <= row + 1; j++) {
      for (let i = column - 1; i <= column + 1; i++) for (const [owner, counts] of this.crowds.get(j * this.across + i) ?? []) here.set(owner, (here.get(owner) ?? 0) + counts)
    }
    return here
  }
  /** How much there is to see: where two armies meet more than where one shoots at a wall. All but the strongest one there, times the root of how many shoot. */
  private worthOf(at: Place, shots: number): number {
    let all = 0, most = 0
    for (const counts of this.sidesAt(at).values()) {
      all += counts
      most = Math.max(most, counts)
    }
    return (1 + all - most) * Math.sqrt(shots)
  }

  /** Where most fight now: so many places at most, the largest fight first. */
  fights(most: number): Fight[] {
    const all: { at: Place; worth: number }[] = [], found: Fight[] = []
    for (const [i, much] of this.lively.entries()) {
      if (much < 1) continue
      const at = { x: (i % this.across + 0.5) * SQUARE, y: (Math.floor(i / this.across) + 0.5) * SQUARE }, shots = this.around(at)
      if (shots >= QUIET) all.push({ at, worth: this.worthOf(at, shots) })
    }
    for (const { at } of all.sort((a, b) => b.worth - a.worth)) {
      if (found.length === most) break
      const sides = [...this.sidesAt(at)].sort((a, b) => b[1] - a[1]), [one, other] = sides
      if (!one || !other || found.some(it => isNear(it, at, APART))) continue
      found.push({ ...(this.middle(at) ?? at), between: [one[0], other[0]], count: Math.round(sides.reduce((sum, [, counts]) => sum + counts, 0)) })
    }
    return found
  }

  /** A superweapon comes down there soon: it goes there now, unless it has just been at one. */
  launch(to: Place, now: number): void {
    if (now < this.struck + NEXT_STRIKE) return
    this.struck = this.foughtHere = now
    this.go(to, now, 1500)
  }
  private go(to: Place, now: number, speed = 1000): void {
    if (Math.hypot(to.x - this.at.x, to.y - this.at.y) <= CUT) return this.fly(to, now, speed)
    this.comeFrom(to)
    this.places++
    this.arrived = this.looked = now
    this.height = this.around(to) < QUIET && now !== this.struck ? this.heights.near : this.heights.usual
  }

  fly(to: Place, now: number, speed = 1000): void {
    const far = Math.hypot(to.x - this.at.x, to.y - this.at.y)
    this.flight = { from: this.at, to: { ...to }, begun: now, takes: Math.min(9, 1.6 + far / speed), rise: (this.heights.high - this.heights.usual) * Math.min(1, far / 3000) }
  }

  /** Where it stands at this moment */
  step(now: number): Stand {
    const passed = Math.min(0.1, now - this.stepped)
    this.stepped = now
    if (now - this.looked > 0.5) {
      const left = 0.5 ** (Math.min(5, now - this.looked) / HALF)
      for (let i = 0; i < this.lively.length; i++) this.lively[i]! *= left
      this.looked = now
      if (!this.flight) this.choose(now)
    }
    const here = this.around(this.at)
    if (here >= QUIET) this.foughtHere = now
    const { near, low, usual } = this.heights, wanted = now - this.foughtHere > RESTS && now > this.struck + STRIKES ? near : usual + (low - usual) * Math.min(1, here / DENSE)
    this.height += (wanted - this.height) * (1 - Math.exp(-passed / 3))
    if (this.flight) {
      const { from, to, begun, takes, rise } = this.flight, part = Math.min(1, (now - begun) / takes), way = ease(part)
      this.at = { x: from.x + (to.x - from.x) * way, y: from.y + (to.y - from.y) * way }
      if (part < 1) return { ...this.at, height: this.height + rise * Math.sin(Math.PI * way) }
      this.flight = null
      this.places++
      this.arrived = now
    } else if (now > this.struck + STRIKES) this.follow(passed)
    return { ...this.at, height: this.height }
  }

  /** The fight moves, and the camera with it. */
  private follow(passed: number): void {
    const middle = this.middle(this.at)
    if (!middle) return
    const dx = middle.x - this.at.x, dy = middle.y - this.at.y, far = Math.hypot(dx, dy)
    if (far <= SQUARE / 2) return
    const by = Math.min(1, 45 * passed * Math.min(2, far / SQUARE) / far)
    this.at = { x: this.at.x + dx * by, y: this.at.y + dy * by }
  }

  private sum(at: Place, reach: number, each: (much: number, column: number, row: number) => void): void {
    const column = Math.floor(at.x / SQUARE), row = Math.floor(at.y / SQUARE)
    for (let j = Math.max(0, row - reach); j <= Math.min(this.down - 1, row + reach); j++) {
      for (let i = Math.max(0, column - reach); i <= Math.min(this.across - 1, column + reach); i++) each(this.lively[j * this.across + i]!, i, j)
    }
  }
  /** What has happened in a picture with this place in its middle */
  around(at: Place): number {
    let all = 0
    this.sum(at, 1, much => (all += much))
    return all
  }
  /** The middle of what happens around it */
  private middle(at: Place): Place | null {
    let all = 0, x = 0, y = 0
    this.sum(at, 2, (much, column, row) => {
      all += much
      x += much * column
      y += much * row
    })
    return all < QUIET ? null : { x: (x / all + 0.5) * SQUARE, y: (y / all + 0.5) * SQUARE }
  }

  private choose(now: number): void {
    const stayed = now - this.arrived, here = this.around(this.at), isOver = here < QUIET && now - this.foughtHere > RESTS
    if (stayed < (isOver ? RESTS : STAYS) || now < this.struck + STRIKES) return
    let most = 0, best: Place | null = null
    for (let row = 0; row < this.down; row++) {
      for (let column = 0; column < this.across; column++) {
        if (this.lively[row * this.across + column]! < 1) continue
        const there = { x: (column + 0.5) * SQUARE, y: (row + 0.5) * SQUARE }, far = Math.hypot(there.x - this.at.x, there.y - this.at.y)
        if (far < 4 * SQUARE) continue
        const shots = this.around(there)
        if (shots < QUIET) continue
        const worth = this.worthOf(there, shots) / (1 + far / NEAR)
        if (worth > most) [most, best] = [worth, there]
      }
    }
    if (best && most > (isOver ? 0 : stayed > LEAVES ? 0.5 : 2) * this.worthOf(this.at, here)) return this.go(this.middle(best) ?? best, now)
    const base = isOver && stayed > VISITS ? this.visit() : null
    if (base) this.go(base, now)
  }
}
