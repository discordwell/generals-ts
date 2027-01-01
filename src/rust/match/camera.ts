// While somebody watches a match of computers the camera flies by itself to where most fight, and stays there for a while. Whoever scrolls, turns the wheel or clicks on the radar has it until he gives it back.

import { Comfort, Coord3D, G, Region3D } from '../../engine/all.ts'

/** Units of the world: about a sixth of what the picture shows. What happens is counted in squares of this size. */
const SQUARE = 160
/** After so many seconds half of what has happened is forgotten. */
const HALF = 4
/** Seconds. It sees a fight through: at least so long, and after so many it goes to another one that is not much smaller. */
const STAYS = 12, LEAVES = 45
/** At a base where nobody fights, and so long behind the last shot of a fight */
const VISITS = 9, RESTS = 4
/** Less than this many shots in the last seconds are no fight. */
const QUIET = 3
/** Somebody so far away has to be twice as lively to be worth the flight. */
const NEAR = 3500
/** So many shots in the last seconds are a fight of hundreds, and it goes as low as a player's camera. */
const DENSE = 120

const ease = (part: number): number => part * part * part * (part * (6 * part - 15) + 10)

interface Flight { fromX: number; fromY: number; toX: number; toY: number; begun: number; takes: number; rise: number }

export class Camera {
  /** The player has it. */
  isPlayers = false
  private readonly across: number
  private readonly down: number
  private readonly lively: Float32Array
  private readonly x0: number
  private readonly y0: number
  private flight: Flight | null = null
  private x: number
  private y: number
  private arrived: number
  /** When somebody fought here last */
  private foughtHere = 0
  /** How high it stands now above the ground, without what a flight adds */
  private high: number
  private looked: number
  private stepped: number
  /** Above the ground. A little higher than a player's, since whoever watches wants to see who meets whom. */
  private readonly height: number
  private readonly low: number
  private isSteering = false
  /** What the player has chosen */
  private scrollsAtEdge = false
  private readonly visit: () => { x: number; y: number } | null
  private readonly onTaken: () => void

  /** `visit`: a base to look at while nobody fights. */
  constructor(visit: () => { x: number; y: number } | null, onTaken: () => void) {
    this.visit = visit
    this.onTaken = onTaken
    const all = new Region3D(), view = G.TheTacticalView!
    G.TheTerrainLogic!.getExtent(all)
    this.x0 = all.lo.x
    this.y0 = all.lo.y
    this.across = Math.ceil((all.hi.x - all.lo.x) / SQUARE)
    this.down = Math.ceil((all.hi.y - all.lo.y) / SQUARE)
    this.lively = new Float32Array(this.across * this.down)
    // In flight it goes higher than a player's, and he may too.
    const usual = view.m_maxHeightAboveGround
    Comfort.m_cameraHeight = 1.5
    view.limitHeight()
    this.height = Math.min(1.3 * usual, view.m_maxHeightAboveGround)
    this.low = usual
    this.high = this.height
    ;({ x: this.x, y: this.y } = visit() ?? view.getPosition_void())
    this.arrived = this.looked = this.stepped = performance.now() / 1000
    const taken = <K extends 'scrollBy' | 'lookAt' | 'zoomBy' | 'setAngle' | 'setPitch' | 'setLocation'>(name: K, counts = (..._: unknown[]): boolean => true): void => {
      const own = (view[name] as (...words: unknown[]) => void).bind(view)
      Object.assign(view, { [name]: (...words: unknown[]) => {
        if (!this.isSteering && counts(...words)) this.take()
        own(...words)
      } })
    }
    taken('scrollBy', by => (by as Coord3D).x !== 0 || (by as Coord3D).y !== 0)
    for (const name of ['lookAt', 'zoomBy', 'setAngle', 'setPitch', 'setLocation'] as const) taken(name)
    this.step()
  }

  private take(): void {
    this.flight = null
    if (this.isPlayers) return
    this.isPlayers = true
    Comfort.m_edgeScroll = this.scrollsAtEdge
    this.onTaken()
  }
  /** The player gives it back. */
  follow(): void {
    this.isPlayers = false
    ;({ x: this.x, y: this.y } = G.TheTacticalView!.getPosition_void())
    this.arrived = this.looked = 0
  }
  /** To this place, where it stays. */
  show(x: number, y: number): void {
    this.take()
    ;({ x: this.x, y: this.y } = G.TheTacticalView!.getPosition_void())
    this.fly(x, y, performance.now() / 1000)
  }

  /** Something happens there, as lively as so many shots. */
  see(x: number, y: number, shots: number): void {
    const column = Math.floor((x - this.x0) / SQUARE), row = Math.floor((y - this.y0) / SQUARE)
    if (column >= 0 && row >= 0 && column < this.across && row < this.down) this.lively[row * this.across + column]! += shots
  }

  /** Before each picture */
  step(): void {
    const now = performance.now() / 1000, passed = Math.min(0.1, now - this.stepped)
    this.stepped = now
    if (now - this.looked > 0.5) {
      const left = 0.5 ** (Math.min(5, now - this.looked) / HALF)
      for (let i = 0; i < this.lively.length; i++) this.lively[i]! *= left
      this.looked = now
      if (!this.isPlayers && !this.flight) this.choose(now)
    }
    if (this.isPlayers && !this.flight) return
    // A mouse that lies at the edge of the picture does not mean anything while somebody only watches.
    if (!this.isPlayers && Comfort.m_edgeScroll) {
      this.scrollsAtEdge = true
      Comfort.m_edgeScroll = false
      if (G.TheLookAtTranslator!.m_isScrolling) G.TheLookAtTranslator!.stopScrolling()
    }
    const here = this.around(Math.floor((this.x - this.x0) / SQUARE), Math.floor((this.y - this.y0) / SQUARE))
    if (here >= QUIET) this.foughtHere = now
    this.high += (this.height + (this.low - this.height) * Math.min(1, here / DENSE) - this.high) * (1 - Math.exp(-passed / 3))
    let height = this.high
    if (this.flight) {
      const { fromX, fromY, toX, toY, begun, takes, rise } = this.flight, part = Math.min(1, (now - begun) / takes), way = ease(part)
      this.x = fromX + (toX - fromX) * way
      this.y = fromY + (toY - fromY) * way
      height += rise * Math.sin(Math.PI * way)
      if (part === 1) {
        this.flight = null
        this.arrived = now
      }
    } else {
      // The fight moves, and the camera with it.
      const middle = this.middleNear(this.x, this.y)
      if (middle) {
        const dx = middle.x - this.x, dy = middle.y - this.y, far = Math.hypot(dx, dy)
        if (far > SQUARE / 2) {
          const by = Math.min(1, 45 * passed * Math.min(2, far / SQUARE) / far)
          this.x += dx * by
          this.y += dy * by
        }
      }
    }
    this.look(height)
  }

  private look(height: number): void {
    const view = G.TheTacticalView!
    this.isSteering = true
    view.m_heightAboveGround = Math.fround(height)
    view.lookAt(new Coord3D(Math.fround(this.x), Math.fround(this.y), 0))
    this.isSteering = false
    // It stays within the map.
    const at = view.getPosition_void()
    if (!this.flight) {
      this.x = at.x
      this.y = at.y
    }
  }

  /** What has happened in the picture around this square */
  private around(column: number, row: number): number {
    let sum = 0
    for (let j = Math.max(0, row - 1); j <= Math.min(this.down - 1, row + 1); j++) {
      for (let i = Math.max(0, column - 1); i <= Math.min(this.across - 1, column + 1); i++) sum += this.lively[j * this.across + i]!
    }
    return sum
  }
  private middleNear(x: number, y: number): { x: number; y: number } | null {
    const column = Math.floor((x - this.x0) / SQUARE), row = Math.floor((y - this.y0) / SQUARE)
    let sum = 0, sumX = 0, sumY = 0
    for (let j = Math.max(0, row - 2); j <= Math.min(this.down - 1, row + 2); j++) {
      for (let i = Math.max(0, column - 2); i <= Math.min(this.across - 1, column + 2); i++) {
        const here = this.lively[j * this.across + i]!
        sum += here
        sumX += here * i
        sumY += here * j
      }
    }
    return sum < QUIET ? null : { x: this.x0 + (sumX / sum + 0.5) * SQUARE, y: this.y0 + (sumY / sum + 0.5) * SQUARE }
  }

  private choose(now: number): void {
    const stayed = now - this.arrived, here = this.around(Math.floor((this.x - this.x0) / SQUARE), Math.floor((this.y - this.y0) / SQUARE)), isOver = here < QUIET && now - this.foughtHere > RESTS
    if (stayed < (isOver ? RESTS : STAYS)) return
    let most = 0, bestX = 0, bestY = 0
    for (let row = 0; row < this.down; row++) {
      for (let column = 0; column < this.across; column++) {
        if (this.lively[row * this.across + column]! < 0.1) continue
        const sum = this.around(column, row)
        if (sum < QUIET) continue
        const x = this.x0 + (column + 0.5) * SQUARE, y = this.y0 + (row + 0.5) * SQUARE, far = Math.hypot(x - this.x, y - this.y)
        if (far < 4 * SQUARE) continue
        const worth = sum / (1 + far / NEAR)
        if (worth > most) [most, bestX, bestY] = [worth, x, y]
      }
    }
    if (most > (isOver ? 0 : stayed > LEAVES ? 0.5 : 2) * here) {
      const middle = this.middleNear(bestX, bestY)
      return this.fly(middle?.x ?? bestX, middle?.y ?? bestY, now)
    }
    if (!isOver || stayed < VISITS) return
    const base = this.visit()
    if (base) this.fly(base.x, base.y, now)
  }

  private fly(toX: number, toY: number, now: number): void {
    const { x: fromX, y: fromY } = this, far = Math.hypot(toX - fromX, toY - fromY)
    this.flight = { fromX, fromY, toX, toY, begun: now, takes: Math.min(9, 1.6 + far / 1000), rise: (G.TheTacticalView!.m_maxHeightAboveGround - this.height) * Math.min(1, far / 3000) }
  }
}
