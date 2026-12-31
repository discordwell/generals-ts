// This is ours and not translated: how the units of a large battle keep clear of each other. docs/large-battles.md has the whole.

import { type AIUpdateInterface, type Coord3D, G, KindOfType, type Object, ObjectID, PATHFIND_CELL_SIZE_F, PhysicsBehavior, SquishCollide } from './all.ts'

/** The edge of a square of the grid */
const SQUARE = 40
/** So many frames ahead a unit looks where it is going. */
const AHEAD = 45
/** Neighbours farther away than this, beside the size of both, do not matter. */
const LOOK = 55
/** What a unit keeps between itself and the others */
const MARGIN = 1.5

// What a unit is
const INFANTRY = 1
const SQUISHABLE = 2
/** Something happens when it touches another: it carries a bomb, it can take a vehicle. */
const TOUCHES = 4
const DEAD = 8

// The directions that a unit thinks about: straight on its way, then 20, 40, 60, 80 and 105 degrees to the right and to the left of it
const TURN_COS = Float64Array.of(1, 0.9397, 0.9397, 0.766, 0.766, 0.5, 0.5, 0.1736, 0.1736, -0.2588, -0.2588)
const TURN_SIN = Float64Array.of(0, -0.342, 0.342, -0.6428, 0.6428, -0.866, 0.866, -0.9848, 0.9848, -0.9659, 0.9659)
/** What a direction costs, as a part of the time that is free in it */
const TURN_COST = Float64Array.of(0, 0.1, 0.12, 0.2, 0.22, 0.32, 0.34, 0.45, 0.47, 0.65, 0.67)
/** For who has turned to one side already and goes on */
const SAME_SIDE = 0.15

function larger(old: Float64Array, size: number): Float64Array {
  const array = new Float64Array(size)
  array.set(old)
  return array
}
function largerBytes(old: Uint8Array, size: number): Uint8Array {
  const array = new Uint8Array(size)
  array.set(old)
  return array
}

/**
 * The places, sizes and speeds of all units on the ground, as they were at the end of the last frame, in arrays of numbers and sorted into squares. Whoever moves reads them and none of the others' objects,
 * and what he decides does not depend on whose turn it was first.
 */
export class LargeCrowd {
  private size = 0
  private readonly free: number[] = []
  readonly objects: (Object | null)[] = []
  private kind = new Uint8Array(0)
  private player = new Uint8Array(0)
  private crusher = new Uint8Array(0)
  private crushable = new Uint8Array(0)
  private x = new Float64Array(0)
  private y = new Float64Array(0)
  private z = new Float64Array(0)
  /** How far it has come in the last frame */
  private goneX = new Float64Array(0)
  private goneY = new Float64Array(0)
  /** Where it looks */
  private headX = new Float64Array(0)
  private headY = new Float64Array(0)
  /** Half its length and half its width */
  private long = new Float64Array(0)
  private wide = new Float64Array(0)
  private reach = new Float64Array(0)
  /** The place in TURN_COS of the direction that it took last */
  private turn = new Uint8Array(0)

  private movers: number[] = []
  private moversBefore: number[] = []
  /** The number of the last frame in which it moved */
  private movedIn = new Float64Array(0)
  private frame = 0

  private readonly fromX: number
  private readonly fromY: number
  private readonly squaresX: number
  private readonly squaresY: number
  /** Where the units of a square begin in `sorted` */
  private readonly first: Int32Array
  private sorted = new Int32Array(0)
  private squares = new Int32Array(0)
  private near = new Int32Array(256)

  constructor(fromX: number, fromY: number, toX: number, toY: number) {
    this.fromX = fromX
    this.fromY = fromY
    this.squaresX = Math.floor((toX - fromX) / SQUARE) + 1
    this.squaresY = Math.floor((toY - fromY) / SQUARE) + 1
    this.first = new Int32Array(this.squaresX * this.squaresY + 1)
  }

  static isMember(obj: Object): boolean {
    return obj.getAIUpdateInterface() !== null && obj.getPhysics() !== null && !obj.isKindOf(KindOfType.KINDOF_IMMOBILE) && !obj.isKindOf(KindOfType.KINDOF_PROJECTILE) &&
      !obj.isKindOf(KindOfType.KINDOF_AIRCRAFT) && !obj.isKindOf(KindOfType.KINDOF_NO_COLLIDE)
  }

  add(obj: Object, player: number): number {
    const i = this.free.pop() ?? this.size++
    if (i >= this.x.length) this.grow(Math.max(256, this.x.length * 2))
    let kind = 0
    if (obj.isKindOf(KindOfType.KINDOF_INFANTRY)) kind |= INFANTRY
    for (const module of obj.m_interfaces.m_collide) {
      if (module instanceof SquishCollide) kind |= SQUISHABLE
      else if (!(module instanceof PhysicsBehavior)) kind |= TOUCHES
    }
    if (obj.isEffectivelyDead()) kind |= DEAD
    this.objects[i] = obj
    this.kind[i] = kind
    this.player[i] = player
    this.crusher[i] = obj.getCrusherLevel()
    this.crushable[i] = obj.getCrushableLevel()
    this.turn[i] = 0
    this.put(i, obj)
    this.goneX[i] = this.goneY[i] = 0
    return i
  }
  remove(i: number): void {
    this.objects[i] = null
    this.goneX[i] = this.goneY[i] = 0
    this.free.push(i)
  }
  setPlayer(i: number, player: number): void { this.player[i] = player }
  setDead(i: number, isDead: boolean): void { this.kind[i] = isDead ? this.kind[i]! | DEAD : this.kind[i]! & ~DEAD }

  private grow(size: number): void {
    this.kind = largerBytes(this.kind, size)
    this.player = largerBytes(this.player, size)
    this.crusher = largerBytes(this.crusher, size)
    this.crushable = largerBytes(this.crushable, size)
    this.turn = largerBytes(this.turn, size)
    this.x = larger(this.x, size)
    this.y = larger(this.y, size)
    this.z = larger(this.z, size)
    this.goneX = larger(this.goneX, size)
    this.goneY = larger(this.goneY, size)
    this.headX = larger(this.headX, size)
    this.headY = larger(this.headY, size)
    this.long = larger(this.long, size)
    this.wide = larger(this.wide, size)
    this.reach = larger(this.reach, size)
    this.movedIn = larger(this.movedIn, size)
    this.sorted = new Int32Array(size)
    this.squares = new Int32Array(size)
  }

  private put(i: number, obj: Object): void {
    const pos = obj.getPosition()!, head = obj.getUnitDirectionVector2D()!, shape = obj.getGeometryInfo()
    this.x[i] = pos.x
    this.y[i] = pos.y
    this.z[i] = pos.z
    this.headX[i] = head.x
    this.headY[i] = head.y
    this.long[i] = shape.getMajorRadius()
    this.wide[i] = shape.getMinorRadius()
    this.reach[i] = Math.max(shape.getBoundingCircleRadius(), shape.getMajorRadius())
  }

  /** It stands or looks otherwise than in the last frame, or touches somebody. */
  moved(i: number): void {
    const x = this.x[i]!, y = this.y[i]!
    this.put(i, this.objects[i]!)
    this.goneX[i] = this.x[i]! - x
    this.goneY[i] = this.y[i]! - y
    if (this.movedIn[i] === this.frame) return
    this.movedIn[i] = this.frame
    this.movers.push(i)
  }

  /** At the end of each frame, when all have said where they are. */
  settle(): void {
    for (const i of this.moversBefore) if (this.movedIn[i] !== this.frame) this.goneX[i] = this.goneY[i] = 0
    this.frame++
    const { first, sorted, squares, objects, x, y, fromX, fromY, squaresX, squaresY, size } = this
    first.fill(0)
    for (let i = 0; i < size; i++) {
      if (objects[i] === null) continue
      const square = Math.min(squaresX - 1, Math.max(0, Math.floor((x[i]! - fromX) / SQUARE))) * squaresY + Math.min(squaresY - 1, Math.max(0, Math.floor((y[i]! - fromY) / SQUARE)))
      squares[i] = square
      first[square]!++
    }
    let sum = 0
    for (let square = 0; square < first.length; square++) first[square] = sum += first[square]!
    for (let i = size - 1; i >= 0; i--) if (objects[i] !== null) sorted[--first[squares[i]!]!] = i
  }

  /** Writes the units into `near` that stand so close to a place, beside their own size, and gives their number. */
  private look(x: number, y: number, distance: number): number {
    const { first, sorted, fromX, fromY, squaresX, squaresY, reach } = this
    // No unit reaches farther than half a square
    const x1 = Math.max(0, Math.floor((x - distance - fromX) / SQUARE - 0.5)), x2 = Math.min(squaresX - 1, Math.floor((x + distance - fromX) / SQUARE + 0.5))
    const y1 = Math.max(0, Math.floor((y - distance - fromY) / SQUARE - 0.5)), y2 = Math.min(squaresY - 1, Math.floor((y + distance - fromY) / SQUARE + 0.5))
    let count = 0
    for (let sx = x1; sx <= x2; sx++) {
      for (let at = first[sx * squaresY + y1]!, end = first[sx * squaresY + y2 + 1]!; at < end; at++) {
        const j = sorted[at]!, dx = this.x[j]! - x, dy = this.y[j]! - y, far = distance + reach[j]!
        if (dx * dx + dy * dy >= far * far) continue
        if (count === this.near.length) {
          const more = new Int32Array(count * 2)
          more.set(this.near)
          this.near = more
        }
        this.near[count++] = j
      }
    }
    return count
  }

  /** Calls `touch` for each two that touch and of which one can run over the other, or for whom a touch means something else. All others are kept apart by `steer`. */
  touching(touch: (a: Object, b: Object) => void): void {
    const { kind, player, crusher, crushable, reach, objects, movedIn, frame } = this
    for (const i of this.movers) {
      const obj = objects[i]
      if (!obj) continue
      const count = this.look(this.x[i]!, this.y[i]!, reach[i]! + 1)
      const target = obj.getAIUpdateInterface()!.getIgnoredObstacleID()
      for (let n = 0; n < count; n++) {
        const j = this.near[n]!
        // Two that have both moved meet once
        if (i === j || (j < i && movedIn[j] === frame - 1)) continue
        const runsOver = player[i] !== player[j] && (crusher[i]! > crushable[j]! || crusher[j]! > crushable[i]! || (crusher[i]! > 0 && (kind[j]! & SQUISHABLE) !== 0) || (crusher[j]! > 0 && (kind[i]! & SQUISHABLE) !== 0))
        if (runsOver || ((kind[i]! | kind[j]!) & TOUCHES) !== 0 || (target !== ObjectID.INVALID_ID && objects[j]!.getID() === target) || objects[j]!.getAIUpdateInterface()!.getIgnoredObstacleID() === obj.getID()) touch(obj, objects[j]!)
      }
    }
    const before = this.moversBefore
    this.moversBefore = this.movers
    this.movers = before
    before.length = 0
  }

  /**
   * On its way to `goal` a unit goes around whoever stands or drives there. `goal` becomes the point to drive to now, and the return value is how fast: `speed`, or less when somebody is in front of it.
   */
  steer(i: number, ai: AIUpdateInterface, goal: Coord3D, speed: number): number {
    const obj = this.objects[i]!, pos = obj.getPosition()!
    const x = pos.x, y = pos.y, z = pos.z
    let wayX = goal.x - x, wayY = goal.y - y
    const distance = Math.sqrt(wayX * wayX + wayY * wayY)
    if (distance < 0.5) return speed
    wayX /= distance
    wayY /= distance
    const all = this.look(x, y, this.reach[i]! + LOOK)
    const { near, kind, player, crusher, crushable, goneX, goneY, headX, headY, long, wide, turn } = this
    const isInfantry = (kind[i]! & INFANTRY) !== 0, myLong = long[i]!, myWide = wide[i]!
    const target = ai.getIgnoredObstacleID()
    let count = 0
    for (let n = 0; n < all; n++) {
      const j = near[n]!
      if (i === j || (kind[j]! & DEAD) !== 0 || Math.abs(this.z[j]! - z) > 20) continue
      // Infantry walks through infantry, as in the original, and whoever can be run over is no obstacle.
      if (isInfantry && (kind[j]! & INFANTRY) !== 0) continue
      if (player[i] !== player[j] && (crusher[i]! > crushable[j]! || (crusher[i]! > 0 && (kind[j]! & SQUISHABLE) !== 0)) && obj.canCrushOrSquish(this.objects[j]!)) continue
      if (target !== ObjectID.INVALID_ID && this.objects[j]!.getID() === target) continue
      near[count++] = j
    }
    if (count === 0) {
      turn[i] = 0
      return speed
    }

    // How long each direction stays free
    let best = 0, bestValue = -1, bestTime = 0
    const last = turn[i]!
    const side = last === 0 ? 0 : 2 - (last & 1)
    for (let k = 0; k < TURN_COS.length; k++) {
      const cos = TURN_COS[k]!, sin = TURN_SIN[k]!
      const x1 = wayX * cos - wayY * sin, y1 = wayX * sin + wayY * cos
      const extra = k > 0 && side !== 0 && 2 - (k & 1) === side ? SAME_SIDE : 0
      if (1 - TURN_COST[k]! + extra <= bestValue) continue
      let time = AHEAD
      for (let n = 0; n < count; n++) {
        const j = near[n]!
        const dx = this.x[j]! - x, dy = this.y[j]! - y
        const along = dx * x1 + dy * y1
        if (along <= 0) continue
        const across = Math.abs(dx * y1 - dy * x1)
        const facing = Math.abs(headX[j]! * x1 + headY[j]! * y1), aside = Math.abs(headX[j]! * y1 - headY[j]! * x1)
        if (across >= myWide + MARGIN + long[j]! * aside + wide[j]! * facing) continue
        const closing = speed - goneX[j]! * x1 - goneY[j]! * y1
        if (closing <= 0.02) continue
        const gap = along - myLong - MARGIN - long[j]! * facing - wide[j]! * aside
        const free = gap <= 0 ? 0 : gap / closing
        if (free < time) time = free
        if (time === 0) break
      }
      const value = time / AHEAD - TURN_COST[k]! + extra
      if (value <= bestValue) continue
      if (k > 0 && !this.isOpen(obj, ai, x + x1 * (myLong + 12), y + y1 * (myLong + 12))) continue
      best = k
      bestValue = value
      bestTime = time
      if (k === 0 && time === AHEAD) break
    }
    turn[i] = best
    if (best !== 0) {
      const cos = TURN_COS[best]!, sin = TURN_SIN[best]!, far = Math.max(40, Math.min(distance, 60))
      goal.x = Math.fround(x + (wayX * cos - wayY * sin) * far)
      goal.y = Math.fround(y + (wayX * sin + wayY * cos) * far)
    }

    // Who is in front of it now, wherever it wants to go
    const x1 = headX[i]!, y1 = headY[i]!
    for (let n = 0; n < count; n++) {
      const j = near[n]!
      const dx = this.x[j]! - x, dy = this.y[j]! - y
      const along = dx * x1 + dy * y1
      if (along <= 0) continue
      const facing = Math.abs(headX[j]! * x1 + headY[j]! * y1), aside = Math.abs(headX[j]! * y1 - headY[j]! * x1)
      if (Math.abs(dx * y1 - dy * x1) >= myWide + long[j]! * aside + wide[j]! * facing) continue
      const gap = along - myLong - long[j]! * facing - wide[j]! * aside
      const most = Math.max(0, goneX[j]! * x1 + goneY[j]! * y1) + (gap <= MARGIN ? 0 : (gap - MARGIN) * 0.15)
      if (most < speed) speed = most
    }
    if (bestTime === 0 && speed > 0.1) speed = 0.1
    return speed
  }

  private isOpen(obj: Object, ai: AIUpdateInterface, x: number, y: number): boolean {
    return G.TheAI!.pathfinder()!.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int(
      obj.getCrusherLevel() > 0, obj.getLayer(), ai.getLocomotorSet(), Math.floor(x / PATHFIND_CELL_SIZE_F), Math.floor(y / PATHFIND_CELL_SIZE_F))
  }
}
