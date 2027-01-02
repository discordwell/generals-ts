// The fallback: people play these rules in rust/large/src/crowd.rs. Change them there. AGENTS.md beside this file says what may change here.
// This is ours and not translated: how the units of a large battle keep clear of each other. docs/large-battles.md has the whole.

import { AIStateType, type AIUpdateInterface, type Coord3D, G, KindOfType, MobMemberSlavedUpdate, type Object, ObjectID, OpenContain, PATHFIND_CELL_SIZE_F, PhysicsBehavior, Relationship, SquishCollide } from './all.ts'

/** The edge of a square of the grid */
const SQUARE = 40
/** So many frames ahead a unit looks where it is going. */
const AHEAD = 45
/** Neighbours farther away than this, beside the size of both, do not matter: so much and what it drives in AHEAD frames, but not more than the second number. */
const LOOK = 15
const LOOK_MOST = 55
/** What a unit keeps between itself and the others */
const MARGIN = 1.5

// What a unit is
const INFANTRY = 1
const SQUISHABLE = 2
/** Something happens when it touches another: it carries a bomb, it can take a vehicle. */
const TOUCHES = 4
const DEAD = 8
/** One of a mob, whose members swarm through each other */
const SWARMS = 16
/** So much of their size keeps two soldiers apart. In the original they walk through each other, and thousands would stand in one place. */
const SHOULDER = 0.6

// The directions that a unit thinks about: straight on its way, then 20, 40, 60, 80 and 105 degrees to the right and to the left of it
const TURN_COS = Float64Array.of(1, 0.9397, 0.9397, 0.766, 0.766, 0.5, 0.5, 0.1736, 0.1736, -0.2588, -0.2588)
const TURN_SIN = Float64Array.of(0, -0.342, 0.342, -0.6428, 0.6428, -0.866, 0.866, -0.9848, 0.9848, -0.9659, 0.9659)
/** What a direction costs, as a part of the time that is free in it */
const TURN_COST = Float64Array.of(0, 0.1, 0.12, 0.2, 0.22, 0.32, 0.34, 0.45, 0.47, 0.65, 0.67)
const FIELDS = 12
/** Hundreds can die in a second, and each leaves several pieces that fly and roll. So many may come at once, and so many more in each frame. */
const DEBRIS_AT_ONCE = 200
const DEBRIS_IN_A_FRAME = 3
/** No unit drives farther in a frame. */
const STEP = 8
/** Nothing touches a unit that stands so much lower or higher. */
const HIGH = 60

// What a unit without an order does
const STANDS = 0
const GOES = 1
const RETURNS = 2
/** For who has turned to one side already and goes on */
const SAME_SIDE = 0.15
/** Who is on his way and has come nearer within so many frames goes on, also when he has to turn or to wait for a moment: the others follow him and do not go around him. */
const GOING = 15
/**
 * Several can lock each other for ever where their ways meet. As in the original who is stuck goes through others then: whoever has not come nearer for so many frames goes for a moment through those of his side who are on
 * their way too and have farther to go than he, so one of them is always free.
 */
const LOCKED = 90
const THROUGH = 45
/** Who is so near to what he attacks waits behind those who shoot already, and has to. */
const SIEGE = 400
/** So near to what they want to get into soldiers go through each other. */
const AT_DOOR = 80
/** So near to its goal nobody goes around somebody any more. */
const AT_GOAL = 15

/** How far the middles of two such units have to be from each other, side by side or one behind the other */
export function roomFor(obj: Object): number {
  const long = 2 * obj.getGeometryInfo().getMajorRadius()
  return obj.isKindOf(KindOfType.KINDOF_INFANTRY) ? SHOULDER * long : long + 2 * MARGIN
}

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

/** What LargeCrowd.nearby has found. As a heap it gives the nearest first, and among equals the one with the lower place. */
export class Nearby {
  count = 0
  who = new Int32Array(64)
  private far = new Float64Array(64)

  add(j: number, far: number): void {
    if (this.count === this.who.length) {
      const who = new Int32Array(2 * this.count)
      who.set(this.who)
      this.who = who
      this.far = larger(this.far, 2 * this.count)
    }
    this.who[this.count] = j
    this.far[this.count++] = far
  }
  sort(): void { for (let i = (this.count >> 1) - 1; i >= 0; i--) this.sink(i, this.who[i]!, this.far[i]!) }
  /** The next one, unless it is farther away than `most`: then, and when there is none left, -1. */
  next(most: number): number {
    if (this.count === 0 || this.far[0]! > most) return -1
    const j = this.who[0]!, last = --this.count
    if (last > 0) this.sink(0, this.who[last]!, this.far[last]!)
    return j
  }
  private sink(i: number, j: number, distance: number): void {
    const { who, far, count } = this
    for (;;) {
      let child = 2 * i + 1
      if (child >= count) break
      if (child + 1 < count && (far[child + 1]! < far[child]! || (far[child + 1] === far[child] && who[child + 1]! < who[child]!))) child++
      if (far[child]! > distance || (far[child] === distance && who[child]! > j)) break
      who[i] = who[child]!
      far[i] = far[child]!
      i = child
    }
    who[i] = j
    far[i] = distance
  }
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
  /** The largest of these that there has been, or half a square: so far outside its square a unit can still be touched. */
  private farthest = SQUARE / 2
  /** The place in TURN_COS of the direction that it took last */
  private turn = new Uint8Array(0)

  // Who is on his way: when he was last, how near he has come, and since when he has not come nearer
  private onWay = new Float64Array(0)
  // Where it wants to go and how fast, and what the others think that it does: this, or if it does not get on what it has done in the last frame
  private wishX = new Float64Array(0)
  private wishY = new Float64Array(0)
  private goesX = new Float64Array(0)
  private goesY = new Float64Array(0)
  /** Until when it goes through others: LOCKED */
  private through = new Float64Array(0)
  /** `nearest` as it was at the end of the last frame */
  private farOff = new Float64Array(0)
  private nearest = new Float64Array(0)
  private nearestIn = new Float64Array(0)
  // Who stands and lets somebody pass: the place to which he moves aside or back again, the place where he stood, when he was asked last
  private aside = new Uint8Array(0)
  private asideX = new Float64Array(0)
  private asideY = new Float64Array(0)
  private homeX = new Float64Array(0)
  private homeY = new Float64Array(0)
  private askedIn = new Float64Array(0)

  private movers: number[] = []
  private moversBefore: number[] = []
  /** The number of the last frame in which it moved */
  private movedIn = new Float64Array(0)
  private frame = 0
  private debris = DEBRIS_AT_ONCE

  // What `steer` has said last: a direction and a speed, and until when it holds
  private aimX = new Float64Array(0)
  private aimY = new Float64Array(0)
  private aimSpeed = new Float64Array(0)
  private aimUntil = new Float64Array(0)
  /** The same for the last look: does somebody who has no way to go bar the straight way? */
  private behind = new Uint8Array(0)

  private readonly fromX: number
  private readonly fromY: number
  private readonly squaresX: number
  private readonly squaresY: number
  /** Where the units of a square begin in `sorted` */
  private readonly first: Int32Array
  private sorted = new Int32Array(0)
  private squares = new Int32Array(0)
  private near = new Int32Array(256)
  private readonly lists: Nearby[] = []
  /** What `steer` has to know of those in `near`: FIELDS numbers for each */
  private seen = new Float64Array(64 * FIELDS)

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
      // Whoever comes to get in has the vehicle for his target, and `touching` asks for that. A train has physics of its own.
      else if (module.onCollide !== PhysicsBehavior.prototype.onCollide && module.onCollide !== OpenContain.prototype.onCollide) kind |= TOUCHES
    }
    if (obj.getBehaviorModules().some(module => module instanceof MobMemberSlavedUpdate)) kind |= SWARMS
    if (obj.isEffectivelyDead()) kind |= DEAD
    this.objects[i] = obj
    this.kind[i] = kind
    this.player[i] = player
    this.crusher[i] = obj.getCrusherLevel()
    this.crushable[i] = obj.getCrushableLevel()
    this.turn[i] = 0
    this.put(i, obj)
    this.goneX[i] = this.goneY[i] = 0
    this.onWay[i] = this.askedIn[i] = -1000
    this.goesX[i] = this.goesY[i] = this.through[i] = 0
    this.aside[i] = STANDS
    this.aimUntil[i] = -1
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
    this.aside = largerBytes(this.aside, size)
    this.onWay = larger(this.onWay, size)
    this.wishX = larger(this.wishX, size)
    this.wishY = larger(this.wishY, size)
    this.goesX = larger(this.goesX, size)
    this.goesY = larger(this.goesY, size)
    this.through = larger(this.through, size)
    this.farOff = larger(this.farOff, size)
    this.nearest = larger(this.nearest, size)
    this.nearestIn = larger(this.nearestIn, size)
    this.asideX = larger(this.asideX, size)
    this.asideY = larger(this.asideY, size)
    this.homeX = larger(this.homeX, size)
    this.homeY = larger(this.homeY, size)
    this.askedIn = larger(this.askedIn, size)
    this.aimX = larger(this.aimX, size)
    this.aimY = larger(this.aimY, size)
    this.aimSpeed = larger(this.aimSpeed, size)
    this.aimUntil = larger(this.aimUntil, size)
    this.behind = largerBytes(this.behind, size)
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
    const sorted = new Int32Array(size)
    sorted.set(this.sorted) // Those who look in this frame still need it.
    this.sorted = sorted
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
    const reach = Math.max(shape.getBoundingCircleRadius(), shape.getMajorRadius())
    this.reach[i] = reach
    if (reach > this.farthest) this.farthest = reach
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

  hasRoomForDebris(): boolean { return this.debris > 0 && this.debris-- > 0 }

  /** At the end of each frame, when all have said where they are. */
  settle(): void {
    for (const i of this.moversBefore) if (this.movedIn[i] !== this.frame) this.goneX[i] = this.goneY[i] = 0
    // Here and not behind `touching`: a page that only shows what the engine in Rust plays never asks who touches whom.
    ;[this.movers, this.moversBefore] = [this.moversBefore, this.movers]
    this.movers.length = 0
    for (let i = 0; i < this.size; i++) {
      const goes = this.onWay[i] === this.frame && this.nearestIn[i]! > this.frame - GOING
      this.goesX[i] = goes ? this.wishX[i]! : this.goneX[i]!
      this.goesY[i] = goes ? this.wishY[i]! : this.goneY[i]!
      this.farOff[i] = this.nearest[i]!
    }
    this.frame++
    this.debris = Math.min(DEBRIS_AT_ONCE, this.debris + DEBRIS_IN_A_FRAME)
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
    const most = distance + this.farthest
    const x1 = Math.max(0, Math.floor((x - most - fromX) / SQUARE)), x2 = Math.min(squaresX - 1, Math.floor((x + most - fromX) / SQUARE))
    const y1 = Math.max(0, Math.floor((y - most - fromY) / SQUARE)), y2 = Math.min(squaresY - 1, Math.floor((y + most - fromY) / SQUARE))
    let count = 0
    for (let sx = x1; sx <= x2; sx++) {
      for (let at = first[sx * squaresY + y1]!, end = first[sx * squaresY + y2 + 1]!; at < end; at++) {
        const j = sorted[at]!, dx = this.x[j]! - x, dy = this.y[j]! - y, far = distance + reach[j]!
        if (dx * dx + dy * dy >= far * far || this.objects[j] === null) continue // null: it has gone since the end of the last frame.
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

  /** The same for a shot, a wreck or whatever else moves and is no unit on the ground: with all units that it could touch. */
  touchedBy(obj: Object, touch: (a: Object, b: Object) => void): void {
    const pos = obj.getPosition()!, shape = obj.getGeometryInfo()
    const count = this.look(pos.x, pos.y, Math.max(shape.getBoundingCircleRadius(), 1.5 * shape.getMajorRadius()) + 1)
    for (let n = 0; n < count; n++) {
      const j = this.near[n]!
      if (Math.abs(this.z[j]! - pos.z) < HIGH) touch(obj, this.objects[j]!)
    }
  }

  /** Of these players the units that stand so close to a place, beside their own size, or have been there a frame ago. With `isSorted` Nearby.next gives them by their distance. `depth` counts the searches that go on at once. */
  nearby(depth: number, x: number, y: number, distance: number, players: number, isSorted: boolean): Nearby {
    const near = this.lists[depth] ??= new Nearby()
    near.count = 0
    const { first, sorted, squaresX, squaresY, reach, player, objects } = this
    distance += STEP
    const isAll = distance > 40 * SQUARE, most = distance + this.farthest
    const x1 = isAll ? 0 : Math.max(0, Math.floor((x - most - this.fromX) / SQUARE)), x2 = isAll ? 0 : Math.min(squaresX - 1, Math.floor((x + most - this.fromX) / SQUARE))
    const y1 = Math.min(squaresY - 1, Math.max(0, Math.floor((y - most - this.fromY) / SQUARE))), y2 = Math.max(0, Math.min(squaresY - 1, Math.floor((y + most - this.fromY) / SQUARE)))
    for (let sx = x1; sx <= x2; sx++) {
      for (let at = isAll ? 0 : first[sx * squaresY + y1]!, end = isAll ? first[first.length - 1]! : first[sx * squaresY + y2 + 1]!; at < end; at++) {
        const j = sorted[at]!
        if ((players & (1 << player[j]!)) === 0 || objects[j] === null) continue
        const dx = this.x[j]! - x, dy = this.y[j]! - y, far = distance + reach[j]!, square = dx * dx + dy * dy
        if (square < far * far) near.add(j, Math.sqrt(square) - reach[j]! - STEP)
      }
    }
    if (isSorted) near.sort()
    return near
  }

  /** Calls `touch` for each two that touch and of which one can run over the other, or for whom a touch means something else. All others are kept apart by `steer`. */
  touching(touch: (a: Object, b: Object) => void): void {
    const { kind, player, crusher, crushable, reach, objects, movedIn, frame } = this
    for (const i of this.moversBefore) {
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
  }

  /**
   * On its way to `goal` a unit goes around whoever stands or drives there. `goal` becomes the point to drive to now, and the return value is how fast: `speed`, or less when somebody is in front of it.
   * `left` is how far it has to go.
   */
  steer(i: number, ai: AIUpdateInterface, goal: Coord3D, left: number, speed: number): number {
    if (this.onWay[i]! < this.frame - 1 || left < this.nearest[i]! - 4 || left > this.nearest[i]! + 60) {
      this.nearest[i] = left
      this.nearestIn[i] = this.frame
    }
    const isNew = this.onWay[i]! < this.frame - 1
    this.onWay[i] = this.frame
    this.aside[i] = STANDS
    const obj = this.objects[i]!, pos = obj.getPosition()!
    const x = pos.x, y = pos.y, z = pos.z
    if (this.aimUntil[i]! > this.frame && !isNew) {
      if (this.turn[i] !== 0) {
        goal.x = Math.fround(x + this.aimX[i]!)
        goal.y = Math.fround(y + this.aimY[i]!)
      }
      return Math.min(speed, this.aimSpeed[i]!)
    }
    this.behind[i] = 0
    let wayX = goal.x - x, wayY = goal.y - y
    const distance = Math.sqrt(wayX * wayX + wayY * wayY)
    if (distance < 0.5) return speed
    wayX /= distance
    wayY /= distance
    this.wishX[i] = wayX * speed
    this.wishY[i] = wayY * speed
    const all = this.look(x, y, this.reach[i]! + Math.min(LOOK_MOST, LOOK + speed * AHEAD / 2))
    const { near, kind, player, crusher, crushable, goneX, goneY, goesX, goesY, headX, headY, long, wide, turn } = this
    const isInfantry = (kind[i]! & INFANTRY) !== 0, myLong = long[i]!, myWide = wide[i]!
    const target = ai.getIgnoredObstacleID()
    if (this.nearestIn[i]! < this.frame - LOCKED && (left > SIEGE || !ai.m_isAttackPath)) this.through[i] = this.frame + THROUGH
    const isLocked = this.through[i]! > this.frame
    const goesThrough = ai.goesThroughOthers()
    const isAtDoor = isInfantry && left < AT_DOOR && target !== ObjectID.INVALID_ID && ai.getStateMachine()!.getCurrentStateID() === AIStateType.AI_ENTER
    let count = 0
    for (let n = 0; n < all; n++) {
      const j = near[n]!
      if (i === j || (kind[j]! & DEAD) !== 0 || Math.abs(this.z[j]! - z) > 20) continue
      if ((kind[i]! & kind[j]! & SWARMS) !== 0) continue
      if (isLocked && this.letsThrough(i, j)) continue
      if (goesThrough && this.onWay[j]! < this.frame - 1) continue
      // Whoever can be run over is no obstacle.
      if (player[i] !== player[j] && (crusher[i]! > crushable[j]! || (crusher[i]! > 0 && (kind[j]! & SQUISHABLE) !== 0)) && obj.canCrushOrSquish(this.objects[j]!)) continue
      if (target !== ObjectID.INVALID_ID) {
        if (this.objects[j]!.getID() === target) continue
        // Those who get into the same thing do not wait for each other at its door.
        if (isAtDoor && (kind[j]! & INFANTRY) !== 0 && this.objects[j]!.getAIUpdateInterface()!.getIgnoredObstacleID() === target) continue
      }
      // All that the loops below ask, side by side
      const size = isInfantry && (kind[j]! & INFANTRY) !== 0 ? SHOULDER : 1, at = count * FIELDS
      if (at === this.seen.length) this.seen = larger(this.seen, 2 * at)
      const seen = this.seen
      seen[at] = this.x[j]! - x
      seen[at + 1] = this.y[j]! - y
      seen[at + 2] = headX[j]!
      seen[at + 3] = headY[j]!
      seen[at + 4] = size * long[j]!
      seen[at + 5] = size * wide[j]!
      seen[at + 6] = size
      seen[at + 7] = goesX[j]!
      seen[at + 8] = goesY[j]!
      seen[at + 9] = goneX[j]!
      seen[at + 10] = goneY[j]!
      seen[at + 11] = this.onWay[j]! < this.frame - 1 ? 1 : 0
      near[count++] = j
    }
    if (count === 0) {
      turn[i] = 0
      return speed
    }
    const wanted = speed
    const seen = this.seen, end = count * FIELDS
    /** 1: whoever bars the straight way stands and has no way to go */
    let bar = 0

    // How long each direction stays free
    let best = 0, bestValue = -1, bestTime = 0
    const last = turn[i]!
    const side = last === 0 ? 0 : 2 - (last & 1)
    for (let k = 0; k < (left < AT_GOAL ? 1 : TURN_COS.length); k++) {
      const cos = TURN_COS[k]!, sin = TURN_SIN[k]!
      const x1 = wayX * cos - wayY * sin, y1 = wayX * sin + wayY * cos
      const extra = k > 0 && side !== 0 && 2 - (k & 1) === side ? SAME_SIDE : 0
      if (1 - TURN_COST[k]! + extra <= bestValue) continue
      let time = AHEAD
      for (let at = 0; at < end; at += FIELDS) {
        const dx = seen[at]!, dy = seen[at + 1]!
        const along = dx * x1 + dy * y1
        if (along <= 0) continue
        const across = Math.abs(dx * y1 - dy * x1)
        const theirX = seen[at + 2]!, theirY = seen[at + 3]!, theirLong = seen[at + 4]!, theirWide = seen[at + 5]!, size = seen[at + 6]!
        const facing = Math.abs(theirX * x1 + theirY * y1), aside = Math.abs(theirX * y1 - theirY * x1)
        if (across >= size * (myWide + MARGIN) + theirLong * aside + theirWide * facing) continue
        const closing = speed - seen[at + 7]! * x1 - seen[at + 8]! * y1
        if (closing <= 0.02) continue
        const gap = along - size * (myLong + MARGIN) - theirLong * facing - theirWide * aside
        if (gap >= left) continue // It stops before.
        const free = gap <= 0 ? 0 : gap / closing
        if (free < time) {
          time = free
          if (k === 0) bar = seen[at + 11]!
        }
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
      this.aimX[i] = (wayX * cos - wayY * sin) * far
      this.aimY[i] = (wayX * sin + wayY * cos) * far
      goal.x = Math.fround(x + this.aimX[i]!)
      goal.y = Math.fround(y + this.aimY[i]!)
    }

    // Who is in front of it now, wherever it wants to go
    const x1 = headX[i]!, y1 = headY[i]!
    for (let at = 0; at < end; at += FIELDS) {
      const dx = seen[at]!, dy = seen[at + 1]!
      const along = dx * x1 + dy * y1
      if (along <= 0) continue
      const theirX = seen[at + 2]!, theirY = seen[at + 3]!, theirLong = seen[at + 4]!, theirWide = seen[at + 5]!, size = seen[at + 6]!
      const facing = Math.abs(theirX * x1 + theirY * y1), aside = Math.abs(theirX * y1 - theirY * x1)
      if (Math.abs(dx * y1 - dy * x1) >= size * myWide + theirLong * aside + theirWide * facing) continue
      const gap = along - size * (myLong + MARGIN) - theirLong * facing - theirWide * aside
      if (gap >= left) continue
      // Whoever is behind falls back until they no longer touch.
      const ahead = Math.max(0, seen[at + 9]! * x1 + seen[at + 10]! * y1)
      const most = gap > 0 ? ahead + gap * 0.15 : ahead * Math.max(0.5, 1 + gap * 0.1)
      if (most < speed) speed = most
    }
    this.behind[i] = bar
    if (bestTime === 0 && speed > 0.1 && left >= AT_GOAL) speed = 0.1

    if (bestTime < 20 || best > 4 || (bar === 1 && this.nearestIn[i]! < this.frame - 30)) this.askToPass(i, count, wayX, wayY, left)
    // This holds for two frames, and for four when it stands and waits.
    this.aimSpeed[i] = speed < wanted ? speed : Infinity
    this.aimUntil[i] = this.frame + (speed === 0 ? 4 : 2) - (isNew ? i & 1 : 0) // not all in the same frame
    return speed
  }

  /** LOCKED: is unit `j` on its way, too, and is it `i` who goes first? */
  private letsThrough(i: number, j: number): boolean {
    const { farOff } = this
    if (this.onWay[j]! < this.frame - 1 || farOff[j]! < farOff[i]! || (farOff[j] === farOff[i] && j < i)) return false
    return this.player[i] === this.player[j] || this.objects[i]!.getRelationship(this.objects[j]!) === Relationship.ALLIES
  }

  /** Who stands in the way of `i` and has nothing to do shall let him pass. `near` has his neighbours. */
  private askToPass(i: number, count: number, wayX: number, wayY: number, left: number): void {
    const { near, x, y, frame } = this
    for (let n = 0; n < count; n++) {
      const j = near[n]!
      if (this.player[i] !== this.player[j] || this.onWay[j]! >= frame - 1 || this.askedIn[j]! > frame - 20) continue
      const dx = x[j]! - x[i]!, dy = y[j]! - y[i]!
      const along = dx * wayX + dy * wayY
      if (along <= 0) continue
      // A soldier goes around a tank, unless he has not got on for a while.
      if ((this.kind[i]! & INFANTRY) !== 0 && (this.kind[j]! & INFANTRY) === 0 && this.nearestIn[i]! > frame - 30) continue
      const across = dy * wayX - dx * wayY
      const facing = Math.abs(this.headX[j]! * wayX + this.headY[j]! * wayY), aside = Math.abs(this.headX[j]! * wayY - this.headY[j]! * wayX)
      // Only who really stands before the goal
      if (along - this.long[i]! - this.long[j]! * facing - this.wide[j]! * aside > Math.min(left - 2 * MARGIN, 45)) continue
      const need = this.wide[i]! + this.long[j]! * aside + this.wide[j]! * facing + 2 * MARGIN
      if (Math.abs(across) >= need) continue
      this.askedIn[j] = frame
      const ai = this.objects[j]!.getAIUpdateInterface()!
      if (!ai.isIdle()) continue
      // To the side on which he stands already, or else to the other one. When neighbours stand there, out of their row and to the side.
      const side = across > 0 || (across === 0 && (j & 1) === 0) ? 1 : -1, out = this.reach[i]! + 2 * this.reach[j]! + MARGIN
      for (let k = 0; k < 6; k++) {
        const to = (k & 1 ? -side : side) * need - across, on = k < 2 ? 0 : k < 4 ? out : -out
        const toX = x[j]! - wayY * to + wayX * on, toY = y[j]! + wayX * to + wayY * on
        if (!this.isFree(j, toX, toY)) continue
        if (this.aside[j] === STANDS) {
          this.homeX[j] = x[j]!
          this.homeY[j] = y[j]!
        }
        this.aside[j] = GOES
        this.asideX[j] = toX
        this.asideY[j] = toY
        ai.wakeUpNow()
        break
      }
    }
  }

  /** Can unit `j` stand there, beside all that do not move? */
  private isFree(j: number, toX: number, toY: number): boolean {
    const obj = this.objects[j]!
    return this.isOpen(obj, obj.getAIUpdateInterface()!, toX, toY) && this.isApart(j, toX, toY)
  }
  private isApart(j: number, toX: number, toY: number): boolean {
    const { first, sorted, squaresX, squaresY, wide, objects } = this
    const square = Math.min(squaresX - 1, Math.max(0, Math.floor((toX - this.fromX) / SQUARE))), row = Math.min(squaresY - 1, Math.max(0, Math.floor((toY - this.fromY) / SQUARE)))
    for (let sx = Math.max(0, square - 1); sx <= square + 1 && sx < squaresX; sx++) {
      for (let at = first[sx * squaresY + Math.max(0, row - 1)]!, end = first[sx * squaresY + Math.min(squaresY - 1, row + 1) + 1]!; at < end; at++) {
        const k = sorted[at]!
        if (k === j || objects[k] === null || (this.kind[k]! & DEAD) !== 0) continue
        const dx = this.x[k]! - toX, dy = this.y[k]! - toY, apart = wide[j]! + wide[k]! + MARGIN
        if (dx * dx + dy * dy < apart * apart) return false
        if (this.aside[k] === STANDS) continue
        // He goes there himself.
        const goesX = this.asideX[k]! - toX, goesY = this.asideY[k]! - toY
        if (goesX * goesX + goesY * goesY < apart * apart) return false
      }
    }
    return true
  }

  /** A soldier who has come to the end of his way and stands in somebody goes on to the next free place: those who leave a transport all have the same goal. Not so who builds or carries supplies: he has work where he is. */
  settleDown(i: number): void {
    const x = this.x[i]!, y = this.y[i]!, step = 2 * this.wide[i]! + 2 * MARGIN
    const obj = this.objects[i]!
    if ((this.kind[i]! & (INFANTRY | SWARMS)) !== INFANTRY || obj.isKindOf(KindOfType.KINDOF_DOZER) || obj.isKindOf(KindOfType.KINDOF_HARVESTER) || this.isApart(i, x, y)) return
    for (let ring = 1; ring <= 3; ring++) {
      for (let k = 0; k < 8 * ring; k++) {
        // Around the square, from its edge on, so that no angle has to be worked out
        const side = Math.floor(k / (2 * ring)), at = k % (2 * ring) - ring
        const toX = x + step * (side === 0 ? at : side === 1 ? ring : side === 2 ? -at : -ring), toY = y + step * (side === 0 ? -ring : side === 1 ? at : side === 2 ? ring : -at)
        if (!this.isFree(i, toX, toY)) continue
        this.aside[i] = GOES
        this.askedIn[i] = this.frame
        this.asideX[i] = this.homeX[i] = toX
        this.asideY[i] = this.homeY[i] = toY
        return
      }
    }
  }

  /** For a unit without an order: the place to which it should go now to let somebody pass, or back again. Null if it can stay where it is. */
  placeAside(i: number, to: Coord3D): Coord3D | null {
    const { aside, frame } = this
    if (aside[i] === STANDS) return null
    const dx = this.asideX[i]! - this.x[i]!, dy = this.asideY[i]! - this.y[i]!
    if (dx * dx + dy * dy < 9 || this.askedIn[i]! < frame - 150) {
      if (aside[i] === RETURNS) {
        aside[i] = STANDS
        return null
      }
      if (this.askedIn[i]! > frame - 60) return null
      if (!this.isFree(i, this.homeX[i]!, this.homeY[i]!)) {
        if (this.askedIn[i]! < frame - 600) aside[i] = STANDS
        return null
      }
      aside[i] = RETURNS
      this.askedIn[i] = frame
      this.asideX[i] = this.homeX[i]!
      this.asideY[i] = this.homeY[i]!
    }
    to.x = Math.fround(this.asideX[i]!)
    to.y = Math.fround(this.asideY[i]!)
    to.z = Math.fround(this.z[i]!)
    return to
  }
  isAside(i: number): boolean { return this.aside[i] !== STANDS }
  /** How fast a unit that moves aside may go without running into somebody in front of it, as at the end of `steer` */
  paceAside(i: number, speed: number): number {
    const x = this.x[i]!, y = this.y[i]!, x1 = this.headX[i]!, y1 = this.headY[i]!, count = this.look(x, y, this.reach[i]! + LOOK), { near, kind } = this
    for (let n = 0; n < count; n++) {
      const j = near[n]!
      if (i === j || (kind[j]! & DEAD) !== 0 || Math.abs(this.z[j]! - this.z[i]!) > 20) continue
      const dx = this.x[j]! - x, dy = this.y[j]! - y, along = dx * x1 + dy * y1
      if (along <= 0) continue
      const facing = Math.abs(this.headX[j]! * x1 + this.headY[j]! * y1), aside = Math.abs(this.headX[j]! * y1 - this.headY[j]! * x1), size = (kind[i]! & kind[j]! & INFANTRY) !== 0 ? SHOULDER : 1
      if (Math.abs(dx * y1 - dy * x1) >= size * (this.wide[i]! + this.long[j]! * aside + this.wide[j]! * facing)) continue
      const gap = along - size * (this.long[i]! + this.long[j]! * facing + this.wide[j]! * aside)
      speed = Math.min(speed, Math.max(0, this.goneX[j]! * x1 + this.goneY[j]! * y1) + Math.max(0, gap * 0.15))
    }
    return speed
  }
  /** It has not come nearer for two seconds, and that is not since it waits in a queue. */
  isBarred(i: number): boolean { return this.behind[i] === 1 && this.onWay[i]! >= this.frame - 1 && this.nearestIn[i]! < this.frame - 60 }

  /**
   * Shall a unit on its way stay where it is? The place is full: it has not come nearer for a while, and in front of it stands somebody of its own side who is not going anywhere. `within` is how far from its goal it may stay.
   */
  isPlaceFull(i: number, goal: Coord3D, within: number): boolean {
    const { frame } = this
    if (this.onWay[i]! < frame - 1 || this.nearestIn[i]! > frame - 45) return false
    const wayX = goal.x - this.x[i]!, wayY = goal.y - this.y[i]!, left = Math.sqrt(wayX * wayX + wayY * wayY)
    if (left > within) return false
    const count = this.look(this.x[i]!, this.y[i]!, this.reach[i]! + 12)
    for (let n = 0; n < count; n++) {
      const j = this.near[n]!
      if (j === i || this.player[i] !== this.player[j] || this.onWay[j]! >= frame - 1 || (this.kind[j]! & DEAD) !== 0) continue
      if ((this.x[j]! - this.x[i]!) * wayX + (this.y[j]! - this.y[i]!) * wayY > 0) return true
    }
    return false
  }

  private isOpen(obj: Object, ai: AIUpdateInterface, x: number, y: number): boolean {
    return G.TheAI!.pathfinder()!.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int(
      obj.getCrusherLevel() > 0, obj.getLayer(), ai.getLocomotorSet(), Math.floor(x / PATHFIND_CELL_SIZE_F), Math.floor(y / PATHFIND_CELL_SIZE_F))
  }
}
