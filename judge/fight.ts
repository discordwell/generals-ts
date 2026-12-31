/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// A small fight by rules like the game's, in both orders: the original's, one after the other, and the fast one of docs/fast-order.md. The crate rust/fight has the same rules, written apart, and gives the same
// checksums in each frame. So this file is also the example of how the fast order is done here.
// The heap of updates, the cells, the search and the random numbers are translated and changed from GameLogic.cpp, PartitionManager.cpp and RandomValue.cpp; units, numbers and everything else are made up.
//
//   node judge/fight.ts sums N FRAMES [fast]    the checksum of the start and of each frame, N against N
//   node judge/fight.ts dump N FRAME [fast]     the state after so many frames, a line for each object
//   node judge/fight.ts start N FILE            the start as words of 32 bits, for `rust/x run fight check`

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gm_atan2f, gm_cosf, gm_sinf } from '../src/engine/gamemath.ts'
import { UnitRandom, lots, mix } from '../src/engine/unitrandom.ts'

const F = Math.fround
const sqrtf = (x: number): number => F(Math.sqrt(x))
export const FOREVER = 0x3fffffff
const PI = F(3.14159265359), TWO_PI = F(6.28318530718)

// ---------------------------------------------------------------- numbers

export const TANK = 0, SOLDIER = 1, BUGGY = 2, SHELL = 3, ROCKET = 4, DEBRIS = 5, OBSTACLE = 6
export const D_SHELL = 0, D_BULLET = 1, D_BLAST = 2, D_FIRE = 3

export interface Kind {
  radius: number; height: number; mass: number; health: number; speed: number; accel: number; turnRate: number
  range: number; sight: number; damage: number; damageType: number; inner: number; outer: number; projectileSpeed: number
  reload: number; reloadVar: number; clip: number; clipReload: number; aimTolerance: number; turretRate: number
  heal: number; burn: number; debris: number; xp: number
}
const f32 = (k: Kind): Kind => { for (const n of Object.keys(k) as (keyof Kind)[]) k[n] = F(k[n]); return k }
/** Lengths in the map's units, times in frames, angles in radians. */
export const KINDS: Kind[] = [
  { radius: 9, height: 8, mass: 40, health: 480, speed: 1.6, accel: 0.12, turnRate: 0.05, range: 150, sight: 210, damage: 62, damageType: D_SHELL, inner: 0, outer: 0, projectileSpeed: 9,
    reload: 42, reloadVar: 8, clip: 1, clipReload: 42, aimTolerance: 0.06, turretRate: 0.07, heal: 6, burn: 120, debris: 4, xp: 50 },
  { radius: 4, height: 6, mass: 4, health: 110, speed: 1.1, accel: 0.3, turnRate: 0.2, range: 105, sight: 170, damage: 9, damageType: D_BULLET, inner: 0, outer: 0, projectileSpeed: 0,
    reload: 9, reloadVar: 3, clip: 6, clipReload: 45, aimTolerance: 0.15, turretRate: 0, heal: 2, burn: 60, debris: 1, xp: 15 },
  { radius: 7, height: 7, mass: 18, health: 230, speed: 2.3, accel: 0.18, turnRate: 0.06, range: 190, sight: 230, damage: 48, damageType: D_BLAST, inner: 12, outer: 28, projectileSpeed: 6,
    reload: 75, reloadVar: 15, clip: 2, clipReload: 110, aimTolerance: 0.1, turretRate: 0, heal: 3, burn: 90, debris: 3, xp: 35 },
  { radius: 1.5, height: 1.5, mass: 1, health: 1, speed: 0, accel: 0, turnRate: 0, range: 0, sight: 0, damage: 0, damageType: 0, inner: 0, outer: 0, projectileSpeed: 0, reload: 0, reloadVar: 0, clip: 0, clipReload: 0, aimTolerance: 0, turretRate: 0, heal: 0, burn: 0, debris: 0, xp: 0 },
  { radius: 2, height: 2, mass: 1, health: 1, speed: 0, accel: 0, turnRate: 0, range: 0, sight: 0, damage: 0, damageType: 0, inner: 0, outer: 0, projectileSpeed: 0, reload: 0, reloadVar: 0, clip: 0, clipReload: 0, aimTolerance: 0, turretRate: 0, heal: 0, burn: 0, debris: 0, xp: 0 },
  { radius: 1, height: 1, mass: 1, health: 1, speed: 0, accel: 0, turnRate: 0, range: 0, sight: 0, damage: 0, damageType: 0, inner: 0, outer: 0, projectileSpeed: 0, reload: 0, reloadVar: 0, clip: 0, clipReload: 0, aimTolerance: 0, turretRate: 0, heal: 0, burn: 0, debris: 0, xp: 0 },
  { radius: 0, height: 60, mass: 1000, health: 1, speed: 0, accel: 0, turnRate: 0, range: 0, sight: 0, damage: 0, damageType: 0, inner: 0, outer: 0, projectileSpeed: 0, reload: 0, reloadVar: 0, clip: 0, clipReload: 0, aimTolerance: 0, turretRate: 0, heal: 0, burn: 0, debris: 0, xp: 0 },
].map(f32)
/** Rows: tank, soldier, buggy. Columns: shell, bullet, blast, fire. */
export const ARMOR = [[1, 0.25, 0.6, 0.3], [0.5, 1, 1.1, 1], [1, 0.6, 0.8, 0.7]].map(row => row.map(F))
/** How gladly the row shoots at the column. Soldiers take whoever is closest. */
export const LIKES = [[1.5, 0.6, 1.2], [1, 1, 1], [0.8, 1.4, 1]].map(row => row.map(F))
export const LEVEL_XP = [0, 60, 160, 340], LEVEL_HEALTH = [1, 1.2, 1.3, 1.5].map(F), LEVEL_DAMAGE = [1, 1.1, 1.2, 1.3].map(F), LEVEL_RELOAD = [1, 0.95, 0.9, 0.8].map(F)
export const R = {
  cell: 32, gravity: F(0.09), steer: 18, steerAngle: F(0.9), brake: F(0.4), forwardFriction: F(0.04), lateralFriction: F(0.3), stopSpeed: F(0.02),
  seekEvery: 8, seekVar: 6, arrive: 40, fleeHealth: F(0.3), fleeChance: 20, fleeFor: 60, fleeVar: 60, fleeWay: 220,
  healDelay: 100, healEvery: 20, frenzy: F(1.25), frenzyFor: 60, frenzyVar: 60, burnEvery: 10, burnDamage: 5, burnRadius: 20, push: F(0.3), pushMost: F(1.2),
}

// ---------------------------------------------------------------- mathematics

export function normalizeAngle(a: number): number {
  while (a > PI) a = F(a - TWO_PI)
  while (a <= -PI) a = F(a + TWO_PI)
  return a
}
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x)

const theMultFactor = F(1 / 4294967296)

/** The original's generator, or, in the fast order, a stream for each unit, frame and occasion. */
export class Random {
  seed = new Uint32Array(6)
  fast: boolean
  /** The seed of the game */
  game: number
  /** Of whoever draws now, in the fast order */
  unit: UnitRandom
  draws = 0
  constructor(seed: number, fast: boolean) {
    this.fast = fast
    this.game = seed
    this.unit = new UnitRandom(seed, 0, 0, 0)
    let ax = seed
    ax += 0xf22d0e56; this.seed[0] = ax
    ax += 0x883126e9 - 0xf22d0e56; this.seed[1] = ax
    ax += 0xc624dd2f - 0x883126e9; this.seed[2] = ax
    ax += 0x0702c49c - 0xc624dd2f; this.seed[3] = ax
    ax += 0x9e353f7d - 0x0702c49c; this.seed[4] = ax
    ax += 0x6fdf3b64 - 0x9e353f7d; this.seed[5] = ax
  }
  /** In the exact order nothing happens here. */
  begin(id: number, frame: number, occasion: number): void {
    if (this.fast) this.unit = new UnitRandom(this.game, id, frame, occasion)
  }
  next(): number {
    ++this.draws
    if (this.fast) return this.unit.randomValue()
    const seed = this.seed
    let c = 0
    let ax = (seed[5]! + seed[4]!) >>> 0
    c = ax < seed[5]! || ax < seed[4]! ? 1 : 0
    seed[4] = ax
    for (let i = 3; i > 0; --i) {
      ax = (ax + seed[i]! + c) >>> 0
      c = ax < seed[i]! ? 1 : 0
      seed[i] = ax
    }
    ax = (ax + seed[0]! + c) >>> 0
    seed[0] = ax
    for (let i = 5; i >= 0; --i) {
      seed[i]!++
      if (seed[i]) break
      if (i === 1) ax = (ax + 1) >>> 0
    }
    return ax
  }
  int(lo: number, hi: number): number {
    const delta = (hi - lo + 1) >>> 0
    if (delta === 0) return hi
    return ((this.next() % delta) + lo) | 0
  }
  real(lo: number, hi: number): number {
    const delta = F(hi - lo)
    if (delta <= 0) return hi
    return F(F(F(F(this.next()) * theMultFactor) * delta) + lo)
  }
}

// ---------------------------------------------------------------- modules and objects

const PHASE_INITIAL = 0, PHASE_PHYSICS = 1, PHASE_NORMAL = 2, PHASE_FINAL = 3
/** The number of the first module's class in rust/fight, and of its rank for damage: in the fast order the occasions of random numbers. */
const FIRST_CLASS = 11, RANK_DAMAGE = 1

/** Which module it is. */
export const M_PHYSICS = 0, M_AI = 1, M_TURRET = 2, M_HEAL = 3, M_VETERAN = 4, M_DEATH = 5, M_PROJECTILE = 6, M_DEBRIS = 7

abstract class Module {
  obj: Obj
  /** its place in the heap, or -1 */
  index = -1
  next = 0
  abstract readonly tag: number
  abstract readonly phase: number
  constructor(obj: Obj) { this.obj = obj }
  /** Gives how many frames it sleeps. */
  abstract update(w: World): number
  priority(): number { return ((this.next << 2) | this.phase) >>> 0 }
}

/** An object in one cell. */
class Coi {
  cell = -1
  prev: Coi | null = null
  next: Coi | null = null
  obj: Obj
  constructor(obj: Obj) { this.obj = obj }
}

export class Obj {
  id = 0
  kind: number
  info: Kind
  team: number
  radius: number
  /** Three rows of four, the place in the last column. */
  m = new Float32Array(12)
  angle = F(0)
  health: number
  maxHealth: number
  dead = false
  destroyed = false
  vx = F(0.5); vy = F(0.5); vz = F(0.5)
  level = 0
  xp = 0
  lastDamage = 0
  lastAttacker = 0
  modules: Module[] = []
  physics: Physics | null = null
  ai: AI | null = null
  turret: Turret | null = null
  healer: Healer | null = null
  veteran: Veteran | null = null
  death: Death | null = null
  // of the partition manager
  cois: Coi[] = []
  coisUsed = 0
  done = 0
  foundBy = 0
  /** 0 clean, 1 look for collisions, 2 cells too */
  dirty = 0
  inDirty = false
  /** The cell from which it looks, or -1 */
  looksFrom = -1
  prevDirty: Obj | null = null
  nextDirty: Obj | null = null

  constructor(kind: number, team: number, radius = KINDS[kind]!.radius) {
    this.kind = kind
    this.info = KINDS[kind]!
    this.team = team
    this.radius = radius
    this.health = this.maxHealth = this.info.health
    this.m[10] = 1
    this.vx = this.vy = this.vz = 0
    this.setOrientation(0)
  }
  isUnit(): boolean { return this.kind <= BUGGY }
  isProjectile(): boolean { return this.kind === SHELL || this.kind === ROCKET }
  isImmobile(): boolean { return this.kind === OBSTACLE }
  /** Debris touches nobody. */
  noCollide(): boolean { return this.kind === DEBRIS }
  setPosition(x: number, y: number, z: number): void { this.m[3] = x; this.m[7] = y; this.m[11] = z }
  setOrientation(angle: number): void {
    const c = gm_cosf(angle), s = gm_sinf(angle), m = this.m
    this.angle = angle
    m[0] = c; m[1] = -s; m[2] = 0
    m[4] = s; m[5] = c; m[6] = 0
    m[8] = 0; m[9] = 0; m[10] = 1
  }
}

class Physics extends Module {
  readonly tag = M_PHYSICS
  readonly phase = PHASE_PHYSICS
  ax = F(0.5); ay = F(0.5)
  constructor(obj: Obj) { super(obj); this.ax = this.ay = 0 }

  applyForce(w: World, fx: number, fy: number): void {
    const inv = F(1 / this.obj.info.mass)
    this.ax = F(this.ax + F(fx * inv))
    this.ay = F(this.ay + F(fy * inv))
    w.awaken(this, w.frame + 1)
  }

  update(w: World): number {
    const o = this.obj, m = o.m
    const c = m[0]!, s = m[4]!
    const forward = F(F(o.vx * c) + F(o.vy * s))
    const lateral = F(F(o.vy * c) - F(o.vx * s))
    const ff = F(forward * R.forwardFriction), lf = F(lateral * R.lateralFriction)
    let vx = F(F(o.vx + this.ax) - F(F(c * ff) - F(s * lf)))
    let vy = F(F(o.vy + this.ay) - F(F(s * ff) + F(c * lf)))
    this.ax = this.ay = 0
    if (F(F(vx * vx) + F(vy * vy)) < F(R.stopSpeed * R.stopSpeed)) vx = vy = 0
    o.vx = vx
    o.vy = vy
    if (vx === 0 && vy === 0) return FOREVER
    m[3] = clamp(F(m[3]! + vx), o.radius, F(w.size - o.radius))
    m[7] = clamp(F(m[7]! + vy), o.radius, F(w.size - o.radius))
    w.makeDirty(o, true)
    return 1
  }
}

export const S_MARCH = 0, S_AIM = 1, S_FIRE = 2, S_FLEE = 3, S_WAIT = 4, S_DEAD = 5

class AI extends Module {
  readonly tag = M_AI
  readonly phase = PHASE_INITIAL
  state = S_MARCH
  target = 0
  goalX = F(0.5); goalY = F(0.5)
  fleeX = F(0.5); fleeY = F(0.5)
  nextSeek = 0
  until = 0
  side = F(0.5); slow = F(0.5)
  blocked = 0
  aimed = false
  ready = 0
  clip: number
  constructor(obj: Obj, gx: number, gy: number, w: World) {
    super(obj)
    this.goalX = gx; this.goalY = gy
    this.fleeX = this.fleeY = this.side = 0
    this.slow = 1
    this.clip = obj.info.clip
    this.nextSeek = 1 + w.random.int(0, R.seekEvery)
  }

  setTarget(w: World, id: number): void {
    this.target = id
    this.aimed = false
    if (this.obj.turret) w.awaken(this.obj.turret, w.frame + 1)
  }

  update(w: World): number {
    const o = this.obj
    if (o.dead) return FOREVER
    switch (this.state) {
      case S_WAIT: this.state = S_MARCH; return 1
      case S_MARCH: return this.march(w, o)
      case S_AIM: return this.aim(w, o)
      case S_FIRE: return this.fire(w, o)
      default: return this.flee(w, o)
    }
  }

  private march(w: World, o: Obj): number {
    if (w.frame >= this.nextSeek && this.seek(w, o)) return 1
    if ((w.frame + o.id) % 6 === 0) {
      const dx = F(this.goalX - o.m[3]!), dy = F(this.goalY - o.m[7]!)
      if (F(F(dx * dx) + F(dy * dy)) < R.arrive * R.arrive) {
        const edge = F(w.size * F(0.1))
        this.goalX = w.random.real(edge, F(w.size - edge))
        this.goalY = w.random.real(edge, F(w.size - edge))
      }
    }
    this.moveTo(w, o, this.goalX, this.goalY)
    return 1
  }

  /** Looks for somebody to shoot at. */
  private seek(w: World, o: Obj): boolean {
    this.nextSeek = w.frame + R.seekEvery + w.random.int(0, R.seekVar)
    const t = w.findEnemy(o)
    if (!t) return false
    if (t.id !== this.target) this.setTarget(w, t.id)
    this.state = S_AIM
    return true
  }

  /** The target, or null after it has been lost. */
  private getTarget(w: World): Obj | null {
    const t = w.find(this.target)
    if (t && !t.dead) return t
    this.target = 0
    this.aimed = false
    this.state = S_WAIT
    return null
  }

  private aim(w: World, o: Obj): number {
    const t = this.getTarget(w)
    if (!t) return w.random.int(3, 12)
    if (w.frame >= this.nextSeek) {
      this.seek(w, o)
      return 1
    }
    const dx = F(t.m[3]! - o.m[3]!), dy = F(t.m[7]! - o.m[7]!)
    const range = F(o.info.range + t.radius)
    if (F(F(dx * dx) + F(dy * dy)) > F(range * range)) {
      this.moveTo(w, o, t.m[3]!, t.m[7]!)
      return 1
    }
    this.stopAndTurn(w, o, t)
    if (this.aimed && w.frame >= this.ready) {
      if (w.isClear(o, t)) this.state = S_FIRE
      else {
        // go round whatever is in between
        this.moveTo(w, o, F(t.m[3]! - dy), F(t.m[7]! + dx))
        this.ready = w.frame + 5
      }
    }
    return 1
  }

  private fire(w: World, o: Obj): number {
    const t = this.getTarget(w)
    if (!t) return w.random.int(3, 12)
    const dx = F(t.m[3]! - o.m[3]!), dy = F(t.m[7]! - o.m[7]!)
    const d2 = F(F(dx * dx) + F(dy * dy))
    const range = F(F(o.info.range + t.radius) * F(1.1))
    if (d2 > F(range * range)) {
      this.state = S_AIM
      return 1
    }
    this.stopAndTurn(w, o, t)
    if (!this.aimed || w.frame < this.ready) return 1
    fireWeapon(w, o, t, sqrtf(d2))
    const reload = F(o.info.reload * LEVEL_RELOAD[o.level]!)
    this.ready = w.frame + (reload | 0) + w.random.int(0, o.info.reloadVar)
    if (--this.clip === 0) {
      this.clip = o.info.clip
      this.ready = w.frame + o.info.clipReload
      this.state = S_AIM
    }
    return 1
  }

  private flee(w: World, o: Obj): number {
    if (w.frame >= this.until) {
      this.state = S_MARCH
      this.nextSeek = w.frame + R.seekEvery
      return 1
    }
    this.moveTo(w, o, this.fleeX, this.fleeY)
    return 1
  }

  /** Of the damage. */
  startFlee(w: World, from: Obj | null): void {
    const o = this.obj
    this.state = S_FLEE
    if (this.target !== 0) this.setTarget(w, 0)
    this.until = w.frame + R.fleeFor + w.random.int(0, R.fleeVar)
    let dx = o.m[0]!, dy = o.m[4]!
    if (from) {
      dx = F(o.m[3]! - from.m[3]!)
      dy = F(o.m[7]! - from.m[7]!)
      const d = sqrtf(F(F(dx * dx) + F(dy * dy)))
      if (d > 0) { dx = F(dx / d); dy = F(dy / d) }
    }
    this.fleeX = clamp(F(o.m[3]! + F(dx * R.fleeWay)), 20, F(w.size - 20))
    this.fleeY = clamp(F(o.m[7]! + F(dy * R.fleeWay)), 20, F(w.size - 20))
    w.awaken(this, w.frame + 1)
  }

  private turnTo(o: Obj, desired: number, w: World): number {
    const rel = normalizeAngle(F(desired - o.angle))
    if (rel !== 0) {
      o.setOrientation(normalizeAngle(F(o.angle + clamp(rel, -o.info.turnRate, o.info.turnRate))))
      w.makeDirty(o, true)
    }
    return rel
  }

  /** So that the speed along the unit's own direction becomes `speed`. */
  private push(w: World, o: Obj, speed: number): void {
    const c = o.m[0]!, s = o.m[4]!
    const now = F(F(o.vx * c) + F(o.vy * s))
    const a = clamp(F(speed - now), -R.brake, o.info.accel)
    if (a === 0) return
    const force = F(a * o.info.mass)
    o.physics!.applyForce(w, F(force * c), F(force * s))
  }

  private stopAndTurn(w: World, o: Obj, t: Obj): void {
    if (!o.turret) {
      const rel = this.turnTo(o, gm_atan2f(F(t.m[7]! - o.m[7]!), F(t.m[3]! - o.m[3]!)), w)
      this.aimed = Math.abs(rel) < o.info.aimTolerance
    }
    this.push(w, o, 0)
  }

  private moveTo(w: World, o: Obj, x: number, y: number): void {
    this.lookAround(w, o)
    const desired = F(gm_atan2f(F(y - o.m[7]!), F(x - o.m[3]!)) + F(this.side * R.steerAngle))
    const rel = this.turnTo(o, desired, w)
    let speed = F(o.info.speed * this.slow)
    if (Math.abs(rel) > F(0.6)) speed = F(speed * F(0.3))
    if (w.frame - this.blocked < 3) speed = F(speed * F(0.6))
    this.push(w, o, speed)
  }

  /** Steers around who and what is near and ahead. */
  private lookAround(w: World, o: Obj): void {
    const x = o.m[3]!, y = o.m[7]!, c = o.m[0]!, s = o.m[4]!
    const now = F(F(o.vx * c) + F(o.vy * s))
    let side = 0, slow = 1
    for (const n of w.near(o)) {
      const dx = F(n.m[3]! - x), dy = F(n.m[7]! - y)
      const ahead = F(F(dx * c) + F(dy * s))
      if (ahead <= 0) continue
      const lateral = F(F(dy * c) - F(dx * s))
      const reach = F(F(o.radius + n.radius) + 4)
      if (Math.abs(lateral) >= reach) continue
      const d = sqrtf(F(F(dx * dx) + F(dy * dy)))
      const weight = F(1 - F(d / F(reach + R.steer)))
      if (weight <= 0) continue
      side = F(side + (lateral >= 0 ? -weight : weight))
      const other = F(F(n.vx * c) + F(n.vy * s))
      if (d < F(reach + 2) && other < now) slow = F(0.5)
    }
    this.side = clamp(side, -1, 1)
    this.slow = slow
  }
}

class Turret extends Module {
  readonly tag = M_TURRET
  readonly phase = PHASE_NORMAL
  angle = F(0.5)
  constructor(obj: Obj) { super(obj); this.angle = 0 }
  update(w: World): number {
    const o = this.obj, ai = o.ai!
    if (o.dead) return FOREVER
    const t = ai.target !== 0 ? w.find(ai.target) : null
    const want = t ? F(gm_atan2f(F(t.m[7]! - o.m[7]!), F(t.m[3]! - o.m[3]!)) - o.angle) : 0
    const rel = normalizeAngle(F(want - this.angle))
    this.angle = normalizeAngle(F(this.angle + clamp(rel, -o.info.turretRate, o.info.turretRate)))
    ai.aimed = t !== null && Math.abs(rel) < o.info.aimTolerance
    return t === null && this.angle === 0 ? FOREVER : 1
  }
}

class Healer extends Module {
  readonly tag = M_HEAL
  readonly phase = PHASE_NORMAL
  update(w: World): number {
    const o = this.obj
    if (o.dead || o.health >= o.maxHealth) return FOREVER
    const wait = o.lastDamage + R.healDelay - w.frame
    if (wait > 0) return wait
    o.health = Math.min(o.maxHealth, F(o.health + F(o.info.heal * F(1 + F(o.level * F(0.5))))))
    return R.healEvery
  }
}

/** A while after a promotion the unit does more damage. */
class Veteran extends Module {
  readonly tag = M_VETERAN
  readonly phase = PHASE_FINAL
  promoted = false
  bonus = F(0.5)
  until = 0
  constructor(obj: Obj) { super(obj); this.bonus = 1 }
  update(w: World): number {
    if (this.obj.dead) return FOREVER
    if (this.promoted) {
      this.promoted = false
      this.bonus = R.frenzy
      this.until = w.frame + R.frenzyFor + w.random.int(0, R.frenzyVar)
    }
    if (w.frame < this.until) return this.until - w.frame
    this.bonus = 1
    return FOREVER
  }
}

/** Sleeps for ever until the unit dies. Then the wreck burns for a while and vanishes. */
class Death extends Module {
  readonly tag = M_DEATH
  readonly phase = PHASE_NORMAL
  until = 0
  begin(w: World): void {
    const o = this.obj
    this.until = w.frame + o.info.burn + w.random.int(0, 30)
    w.awaken(this, w.frame + 1)
    for (let n = w.random.int(1, o.info.debris); n > 0; --n) throwDebris(w, o)
  }
  update(w: World): number {
    const o = this.obj
    if (!o.dead) return FOREVER
    if (w.frame >= this.until) {
      w.destroyObject(o)
      return FOREVER
    }
    if (o.kind === SOLDIER) return this.until - w.frame
    w.splash(o, o.m[3]!, o.m[7]!, 0, R.burnRadius, R.burnDamage, D_FIRE, 0)
    if (w.random.int(0, 3) === 0) throwDebris(w, o)
    return R.burnEvery
  }
}

class Projectile extends Module {
  readonly tag = M_PROJECTILE
  readonly phase = PHASE_NORMAL
  launcher = 0
  end = 0
  damage = F(0.5)
  damageType = 0
  inner = 0
  outer = 0
  update(w: World): number {
    const o = this.obj, m = o.m
    if (o.destroyed) return FOREVER
    m[3] = F(m[3]! + o.vx)
    m[7] = F(m[7]! + o.vy)
    m[11] = F(m[11]! + o.vz)
    if (o.kind === ROCKET) o.vz = F(o.vz - R.gravity)
    w.makeDirty(o, true)
    if (m[11]! <= 0 || w.frame >= this.end) {
      this.detonate(w, null)
      return FOREVER
    }
    return 1
  }
  detonate(w: World, hit: Obj | null): void {
    const o = this.obj
    if (this.outer > 0) w.splash(o, o.m[3]!, o.m[7]!, this.inner, this.outer, this.damage, this.damageType, this.launcher)
    else if (hit) w.damage(o, hit, this.damage, this.damageType, this.launcher)
    w.destroyObject(o)
  }
}

class Debris extends Module {
  readonly tag = M_DEBRIS
  readonly phase = PHASE_PHYSICS
  end = 0
  spin = F(0.5)
  update(w: World): number {
    const o = this.obj, m = o.m
    if (w.frame >= this.end) {
      w.destroyObject(o)
      return FOREVER
    }
    o.vz = F(o.vz - R.gravity)
    m[3] = F(m[3]! + o.vx)
    m[7] = F(m[7]! + o.vy)
    let z = F(m[11]! + o.vz)
    if (z <= 0) {
      z = 0
      o.vz = F(-o.vz * F(0.4))
      o.vx = F(o.vx * F(0.7))
      o.vy = F(o.vy * F(0.7))
    }
    m[11] = z
    o.setOrientation(normalizeAngle(F(o.angle + this.spin)))
    w.makeDirty(o, true)
    return 1
  }
}

function throwDebris(w: World, from: Obj): void {
  const angle = w.random.real(-PI, PI), speed = w.random.real(F(0.5), F(2.5)), up = w.random.real(1, 3), spin = w.random.real(F(-0.4), F(0.4)), life = w.random.int(25, 60)
  const d = new Obj(DEBRIS, 2)
  d.setPosition(from.m[3]!, from.m[7]!, from.info.height)
  d.vx = F(speed * gm_cosf(angle))
  d.vy = F(speed * gm_sinf(angle))
  d.vz = up
  const u = new Debris(d)
  u.end = w.frame + life
  u.spin = spin
  d.modules.push(u)
  w.addObject(d)
}

function fireWeapon(w: World, o: Obj, t: Obj, distance: number): void {
  const k = o.info
  const amount = F(F(k.damage * LEVEL_DAMAGE[o.level]!) * o.veteran!.bonus)
  if (o.kind === SOLDIER) {
    const chance = 85 - (F(distance * F(0.3)) | 0)
    if (w.random.int(0, 99) < chance) w.damage(o, t, amount, k.damageType, o.id)
    return
  }
  const time = F(distance / k.projectileSpeed)
  let x = F(t.m[3]! + F(t.vx * time)), y = F(t.m[7]! + F(t.vy * time))
  const scatter = o.kind === BUGGY ? 12 : 3
  x = F(x + w.random.real(-scatter, scatter))
  y = F(y + w.random.real(-scatter, scatter))
  const angle = o.turret ? normalizeAngle(F(o.angle + o.turret.angle)) : o.angle
  const muzzle = F(o.radius + 2)
  const p = new Obj(o.kind === BUGGY ? ROCKET : SHELL, o.team)
  p.setOrientation(angle)
  p.setPosition(F(o.m[3]! + F(muzzle * p.m[0]!)), F(o.m[7]! + F(muzzle * p.m[4]!)), k.height)
  p.vx = F(F(x - p.m[3]!) / time)
  p.vy = F(F(y - p.m[7]!) / time)
  p.vz = p.kind === ROCKET ? F(F(F(R.gravity * time) * F(0.5)) - F(k.height / time)) : F(F(F(t.info.height * F(0.5)) - k.height) / time)
  const u = new Projectile(p)
  u.launcher = o.id
  u.end = w.frame + (F(time * F(1.3)) | 0) + 2
  u.damage = amount
  u.damageType = k.damageType
  u.inner = k.inner
  u.outer = k.outer
  p.modules.push(u)
  w.addObject(p)
}

/** The rule of damage, one after the other for each victim. */
function attemptDamage(w: World, v: Obj, amount: number, type: number, source: number): void {
  if (v.dead) return
  v.health = F(v.health - F(amount * ARMOR[v.kind]![type]!))
  v.lastDamage = w.frame
  if (v.health <= 0) {
    v.health = 0
    v.dead = true
    if (!w.fast) w.updateLook(v)
    ++w.lost[v.team]!
    const ai = v.ai!
    ai.state = S_DEAD
    ai.target = 0
    ai.aimed = false
    if (source !== 0) w.giveExperience(source, (v.info.xp * (v.level + 1)) | 0)
    v.death!.begin(w)
    return
  }
  w.awaken(v.healer!, w.frame + R.healDelay)
  const ai = v.ai!
  if (source !== 0) v.lastAttacker = source
  if (ai.state === S_FLEE) return
  const from = source !== 0 ? w.find(source) : null
  if (v.level < 2 && v.health < F(v.maxHealth * R.fleeHealth) && w.random.int(0, 99) < R.fleeChance) ai.startFlee(w, from)
  else if (from && from.team !== v.team && (ai.state === S_MARCH || ai.state === S_WAIT)) {
    ai.setTarget(w, source)
    ai.state = S_AIM
    w.awaken(ai, w.frame + 1)
  }
}

function gainExperience(w: World, o: Obj, xp: number): void {
  if (o.dead) return
  o.xp += xp
  while (o.level < 3 && o.xp >= LEVEL_XP[o.level + 1]!) {
    ++o.level
    const most = F(o.info.health * LEVEL_HEALTH[o.level]!)
    o.health = F(F(o.health * most) / o.maxHealth)
    o.maxHealth = most
    o.veteran!.promoted = true
    w.awaken(o.veteran!, w.frame + 1)
  }
}

/** `o` touches `other`; the normal points from `o` to `other`. */
function onCollide(w: World, o: Obj, other: Obj, nx: number, ny: number, distance: number): void {
  if (o.isProjectile()) {
    if (canHit(o, other)) (o.modules[0] as Projectile).detonate(w, other.isUnit() ? other : null)
    return
  }
  if (!o.isUnit() || other.isProjectile()) return
  const overlap = F(F(o.radius + other.radius) - distance)
  const share = other.isImmobile() ? 2 : F(other.info.mass / F(other.info.mass + o.info.mass))
  const force = F(F(Math.min(F(overlap * R.push), R.pushMost) * share) * o.info.mass)
  o.physics!.applyForce(w, F(-nx * force), F(-ny * force))
  if (F(F(nx * o.m[0]!) + F(ny * o.m[4]!)) > F(0.7)) o.ai!.blocked = w.frame
}
const canHit = (p: Obj, other: Obj): boolean => !other.isProjectile() && other.team !== p.team

/** In the plane and in height. Gives the distance, or -1. */
function touch(a: Obj, b: Obj): number {
  const dx = F(b.m[3]! - a.m[3]!), dy = F(b.m[7]! - a.m[7]!)
  const d2 = F(F(dx * dx) + F(dy * dy)), r = F(a.radius + b.radius)
  if (d2 > F(r * r)) return -1
  if (a.m[11]! > F(b.m[11]! + b.info.height) || b.m[11]! > F(a.m[11]! + a.info.height)) return -1
  return sqrtf(d2)
}
/** The normal of two that touch, from `a` to `b`. */
const normal = [0, 0]
function setNormal(a: Obj, b: Obj, d: number): void {
  if (d > 0) {
    normal[0] = F(F(b.m[3]! - a.m[3]!) / d)
    normal[1] = F(F(b.m[7]! - a.m[7]!) / d)
  } else {
    normal[0] = a.id < b.id ? 1 : -1
    normal[1] = 0
  }
}

// ---------------------------------------------------------------- filters of searches

abstract class Filter { abstract allow(t: Obj): boolean }
class FilterAlive extends Filter { allow(t: Obj): boolean { return !t.dead && !t.destroyed } }
class FilterEnemy extends Filter { team = 0; allow(t: Obj): boolean { return t.team !== this.team } }
class FilterUnit extends Filter { allow(t: Obj): boolean { return t.isUnit() } }
class FilterInTheWay extends Filter { allow(t: Obj): boolean { return t.isUnit() || t.isImmobile() } }
class FilterSeen extends Filter { w: World | null = null; team = 0; allow(t: Obj): boolean { return this.w!.lookers[this.team]![this.w!.cellOf(t)]! > 0 } }
const seen = new FilterSeen()
const alive = new FilterAlive(), enemy = new FilterEnemy(), unit = new FilterUnit(), inTheWay = new FilterInTheWay()
const ENEMIES = [enemy, unit, alive, seen], WAY = [inTheWay, alive], VICTIMS = [unit, alive]

interface Damage { by: number; victim: Obj; amount: number; type: number; source: number }
interface Splash { by: number; x: number; y: number; inner: number; outer: number; amount: number; type: number; source: number }

/** The rings of cells around a cell, as PartitionManager::calcRadiusVec makes them. */
const RINGS = 8
const ringCells: number[] = [], ringEnd: number[] = []
for (let ring = 0; ring <= RINGS; ++ring) {
  for (let y = -RINGS - 1; y <= RINGS + 1; ++y) for (let x = -RINGS - 1; x <= RINGS + 1; ++x) {
    const dx = Math.max(0, Math.abs(x) - 1), dy = Math.max(0, Math.abs(y) - 1)
    if (Math.ceil(Math.sqrt(dx * dx + dy * dy)) === ring) ringCells.push(x, y)
  }
  ringEnd.push(ringCells.length / 2)
}

// ---------------------------------------------------------------- the world

export class World {
  fast: boolean
  /** Only for a test of the fast order: every batch is gone through from the last to the first. */
  backwards = false
  frame = 0
  size: number
  cells: number
  random: Random
  seed: number
  nextId = 1
  /** All that is there, by number. */
  objects: Obj[] = []
  byId: (Obj | null)[] = [null]
  toDestroy: Obj[] = []
  lost = [0, 0, 0]
  // the heap
  heap: Module[] = []
  priorities = new Uint32Array(1024)
  current: Module | null = null
  // the partition manager
  first: (Coi | null)[]
  dirtyHead: Obj | null = null
  /** For each team and cell, how many units see it. */
  lookers: Uint16Array[]
  iterFlag = 0
  addNumber = 0
  // what waits in the fast order
  private damages: Damage[] = []
  private splashes: Splash[] = []
  private births: { by: number; obj: Obj }[] = []
  private experience = new Map<number, number>()
  private lots = 0
  private acting = 0
  /** How many looked at in searches, for the report */
  met = 0

  constructor(data: Uint32Array, fast: boolean, seed = data[1]!) {
    const real = new Float32Array(data.buffer, data.byteOffset, data.length)
    this.fast = fast
    this.seed = seed
    this.random = new Random(seed, fast)
    this.cells = data[2]!
    this.size = this.cells * R.cell
    this.first = Array.from({ length: this.cells * this.cells }, () => null)
    this.lookers = [0, 1].map(() => new Uint16Array(this.cells * this.cells))
    let at = 6
    for (let i = 0; i < data[4]!; ++i, at += 3) {
      const o = new Obj(OBSTACLE, 2, real[at + 2]!)
      o.setPosition(real[at]!, real[at + 1]!, 0)
      this.register(o, 1)
    }
    for (let i = 0; i < data[5]!; ++i, at += 7) {
      const o = new Obj(data[at]!, data[at + 1]!)
      this.random.begin(this.nextId, 0, 0)
      o.setPosition(real[at + 2]!, real[at + 3]!, 0)
      o.setOrientation(real[at + 4]!)
      o.modules.push(o.physics = new Physics(o), o.ai = new AI(o, real[at + 5]!, real[at + 6]!, this))
      if (o.info.turretRate > 0) o.modules.push(o.turret = new Turret(o))
      o.modules.push(o.healer = new Healer(o), o.veteran = new Veteran(o), o.death = new Death(o))
      this.register(o, 1)
    }
    this.frame = 1
    this.updatePartition()
  }

  find(id: number): Obj | null { return this.byId[id] ?? null }

  /** Its modules have their first turn in frame `when`: a projectile in the frame of the shot, debris in the next one. */
  private register(o: Obj, when: number): void {
    o.id = this.nextId++
    this.byId[o.id] = o
    this.objects.push(o)
    this.makeDirty(o, true)
    for (const u of o.modules) {
      u.next = when
      if (!this.fast) this.pushHeap(u)
    }
  }

  // ---------------- effects: at once in the exact order, together after the batch in the fast one

  private firstTurn(o: Obj): number { return o.isProjectile() ? this.frame : this.frame + 1 }

  addObject(o: Obj): void {
    if (this.fast) this.births.push({ by: this.acting, obj: o })
    else this.register(o, this.firstTurn(o))
  }

  destroyObject(o: Obj): void {
    if (o.destroyed) return
    o.destroyed = true
    this.toDestroy.push(o)
  }

  damage(by: Obj, victim: Obj, amount: number, type: number, source: number): void {
    if (this.fast) this.damages.push({ by: by.id, victim, amount, type, source })
    else attemptDamage(this, victim, amount, type, source)
  }

  /** Damage to all who stand within `outer`, but not to `source`: whole within `inner`, half beyond. */
  splash(by: Obj, x: number, y: number, inner: number, outer: number, amount: number, type: number, source: number): void {
    const s = { by: by.id, x, y, inner, outer, amount, type, source }
    if (this.fast) this.splashes.push(s)
    else this.doSplash(s, (v, a) => attemptDamage(this, v, a, type, source))
  }

  private doSplash(s: Splash, hit: (v: Obj, amount: number) => void): void {
    const found: Obj[] = []
    this.search(null, s.x, s.y, s.outer, false, VICTIMS, found)
    for (const v of found) {
      if (v.id === s.source) continue
      const dx = F(v.m[3]! - s.x), dy = F(v.m[7]! - s.y)
      hit(v, F(F(dx * dx) + F(dy * dy)) <= F(s.inner * s.inner) ? s.amount : F(s.amount * F(0.5)))
    }
  }

  giveExperience(to: number, xp: number): void {
    if (this.fast) this.experience.set(to, (this.experience.get(to) ?? 0) + xp)
    else {
      const o = this.find(to)
      if (o) gainExperience(this, o, xp)
    }
  }

  // ---------------- the heap of updates

  /** GameLogic::friend_awakenUpdateModule */
  awaken(u: Module, when: number): void {
    if (u === this.current || when === u.next) return
    if (u.next === this.frame && when === this.frame + 1) return
    u.next = when
    if (u.index >= 0) {
      this.priorities[u.index] = u.priority()
      this.rebalance(u.index)
    }
  }
  private put(i: number, u: Module, priority: number): void {
    this.heap[i] = u
    this.priorities[i] = priority
    u.index = i
  }
  private pushHeap(u: Module): void {
    const i = this.heap.length
    if (i === this.priorities.length) {
      const longer = new Uint32Array(2 * i)
      longer.set(this.priorities)
      this.priorities = longer
    }
    this.put(i, u, u.priority())
    this.rebalanceParent(i)
  }
  private erase(i: number): void {
    this.heap[i]!.index = -1
    const final = this.heap.pop()!
    if (i < this.heap.length) {
      this.put(i, final, final.priority())
      this.rebalance(i)
    }
  }
  private rebalanceParent(i: number): number {
    const { heap, priorities } = this, u = heap[i]!, priority = priorities[i]!
    const from = i
    let parent = ((i + 1) >> 1) - 1
    while (parent >= 0 && priorities[parent]! > priority) {
      this.put(i, heap[parent]!, priorities[parent]!)
      i = parent
      parent = ((parent + 1) >> 1) - 1
    }
    if (i !== from) this.put(i, u, priority)
    return i
  }
  private rebalanceChild(i: number): void {
    const { heap, priorities } = this, u = heap[i]!, priority = priorities[i]!, size = heap.length
    const from = i
    let child = ((i + 1) << 1) - 1
    while (child < size) {
      if (child < size - 1 && priorities[child]! > priorities[child + 1]!) ++child
      if (priority <= priorities[child]!) break
      this.put(i, heap[child]!, priorities[child]!)
      i = child
      child = ((i + 1) << 1) - 1
    }
    if (i !== from) this.put(i, u, priority)
  }
  private rebalance(i: number): void { this.rebalanceChild(this.rebalanceParent(i)) }

  // ---------------- the partition manager

  makeDirty(o: Obj, cells: boolean): void {
    if (this.fast) return
    if (!o.inDirty) {
      if (cells) o.dirty = 2
      else if (o.dirty === 0) o.dirty = 1
      o.inDirty = true
      o.nextDirty = this.dirtyHead
      if (this.dirtyHead) this.dirtyHead.prevDirty = o
      this.dirtyHead = o
    } else if (cells) o.dirty = 2
  }
  private removeDirty(o: Obj): void {
    o.dirty = 0
    o.inDirty = false
    if (o.nextDirty) o.nextDirty.prevDirty = o.prevDirty
    if (o.prevDirty) o.prevDirty.nextDirty = o.nextDirty
    else this.dirtyHead = o.nextDirty
    o.prevDirty = o.nextDirty = null
  }

  private toCell(x: number): number { return Math.floor(F(x * F(1 / R.cell))) }

  /** `change` to the count of each cell that the unit sees from `cell`. */
  private look(o: Obj, cell: number, change: number): void {
    const { cells } = this, lookers = this.lookers[o.team]!, cx = cell % cells, cy = (cell - cx) / cells
    const r = Math.ceil(F(o.info.sight * F(1 / R.cell)))
    for (let dy = -r; dy <= r; ++dy) {
      const y = cy + dy
      if (y < 0 || y >= cells) continue
      const half = Math.floor(Math.sqrt(r * r - dy * dy))
      for (let x = Math.max(0, cx - half), last = Math.min(cells - 1, cx + half); x <= last; ++x) lookers[y * cells + x]! += change
    }
  }
  /** After it has moved, and when it dies: Object::look and unlook */
  updateLook(o: Obj): void {
    if (!o.isUnit()) return
    const cell = o.dead ? -1 : this.cellOf(o)
    if (cell === o.looksFrom) return
    if (o.looksFrom >= 0) this.look(o, o.looksFrom, -1)
    if (cell >= 0) this.look(o, cell, 1)
    o.looksFrom = cell
  }
  cellOf(o: Obj): number { return this.toCell(o.m[7]!) * this.cells + this.toCell(o.m[3]!) }

  private leaveCells(o: Obj): void {
    for (let i = 0; i < o.coisUsed; ++i) {
      const coi = o.cois[i]!
      if (coi.prev) coi.prev.next = coi.next
      else this.first[coi.cell] = coi.next
      if (coi.next) coi.next.prev = coi.prev
      coi.prev = coi.next = null
      coi.cell = -1
    }
    o.coisUsed = 0
  }
  private enterCell(o: Obj, x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.cells || y >= this.cells) return
    const cell = y * this.cells + x
    for (let i = 0; i < o.coisUsed; ++i) if (o.cois[i]!.cell === cell) return
    const coi = (o.cois[o.coisUsed++] ??= new Coi(o))
    coi.cell = cell
    coi.next = this.first[cell]!
    if (coi.next) coi.next.prev = coi
    this.first[cell] = coi
  }
  /** PartitionData::updateCellsTouched, with doSmallFill and doCircleFill */
  private enterCells(o: Obj): void {
    this.leaveCells(o)
    const px = o.m[3]!, py = o.m[7]!
    if (!o.isImmobile()) {
      const radius = Math.min(o.radius, R.cell * 0.5)
      const x2 = this.toCell(F(px + radius)), y2 = this.toCell(F(py + radius)), y1 = this.toCell(F(py - radius))
      for (let x = this.toCell(F(px - radius)); x <= x2; x++) for (let y = y1; y <= y2; y++) this.enterCell(o, x, y)
      return
    }
    const cx = this.toCell(px), cy = this.toCell(py)
    const cellRadius = Math.max(1, Math.ceil(F(o.radius * F(1 / R.cell))))
    const line = (x1: number, x2: number, y: number): void => { for (let x = x1; x <= x2; ++x) this.enterCell(o, x, y) }
    let y = cellRadius - 1, dec = 3 - 2 * cellRadius
    for (let x = 0; x < cellRadius; x++) {
      line(cx - x, cx + x, cy + y)
      line(cx - x, cx + x, cy - y)
      line(cx - y, cx + y, cy + x)
      line(cx - y, cx + y, cy - x)
      if (dec >= 0) {
        dec += (1 - y) << 2
        --y
      }
      dec += (x << 2) + 6
    }
  }

  /**
   * PartitionManager::getClosestObjects. With `into` all who are allowed go there. Otherwise it gives the closest, but the search ends with the ring in which it has found the first.
   * `outside`: the distance between the edges counts and not that of the centres.
   */
  search(o: Obj | null, x: number, y: number, most: number, outside: boolean, filters: Filter[], into: Obj[] | null): Obj | null {
    const cx = this.toCell(x), cy = this.toCell(y), cells = this.cells
    let end = ringEnd[Math.min(RINGS, Math.ceil(F(most * F(1 / R.cell))))]!
    let closest: Obj | null = null, best = F(most * most)
    const flag = ++this.iterFlag
    for (let it = 0; it < end; ++it) {
      const px = cx + ringCells[2 * it]!, py = cy + ringCells[2 * it + 1]!
      if (px < 0 || py < 0 || px >= cells || py >= cells) continue
      for (let coi: Coi | null = this.first[py * cells + px]!; coi; coi = coi.next) {
        const t = coi.obj
        if (t === o || t.done === flag) continue
        t.done = flag
        ++this.met
        const dx = F(t.m[3]! - x), dy = F(t.m[7]! - y)
        let d = F(F(dx * dx) + F(dy * dy))
        if (outside) {
          const between = F(F(sqrtf(d) - o!.radius) - t.radius)
          d = between <= 0 ? 0 : F(between * between)
        }
        if (d >= best && !(this.fast && d === best && closest && mix(t.id) < mix(closest.id))) continue
        let allowed = true
        for (const filter of filters) if (!filter.allow(t)) { allowed = false; break }
        if (!allowed) continue
        if (into) {
          into.push(t)
          continue
        }
        if (!closest) {
          let ring = 0
          while (ringEnd[ring]! <= it) ++ring
          end = ringEnd[ring]!
        }
        closest = t
        best = d
      }
    }
    return closest
  }

  private nearby: Obj[] = []
  /** Who could be in the way. */
  near(o: Obj): Obj[] {
    this.nearby.length = 0
    this.search(o, o.m[3]!, o.m[7]!, R.steer, true, WAY, this.nearby)
    return this.nearby
  }

  findEnemy(o: Obj): Obj | null {
    enemy.team = seen.team = o.team
    seen.w = this
    const x = o.m[3]!, y = o.m[7]!
    if (o.kind === SOLDIER) return this.search(o, x, y, o.info.sight, false, ENEMIES, null)
    const found: Obj[] = []
    this.search(o, x, y, o.info.sight, false, ENEMIES, found)
    let best: Obj | null = null, bestScore = 0
    for (const t of found) {
      const dx = F(t.m[3]! - x), dy = F(t.m[7]! - y)
      const score = F(F(sqrtf(F(F(dx * dx) + F(dy * dy))) * F(F(0.5) + F(F(0.5) * F(t.health / t.maxHealth)))) / LIKES[o.kind]![t.kind]!)
      if (best === null || score < bestScore || (this.fast && score === bestScore && mix(t.id) < mix(best.id))) {
        best = t
        bestScore = score
      }
    }
    return best
  }

  /** No obstacle on the line between the two. Goes through the cells of the line. */
  isClear(o: Obj, t: Obj): boolean {
    const ox = o.m[3]!, oy = o.m[7]!, tx = t.m[3]!, ty = t.m[7]!
    let x = this.toCell(ox), y = this.toCell(oy)
    const x2 = this.toCell(tx), y2 = this.toCell(ty)
    const dx = Math.abs(x2 - x), dy = Math.abs(y2 - y), sx = x < x2 ? 1 : -1, sy = y < y2 ? 1 : -1
    let error = dx - dy
    const lx = F(tx - ox), ly = F(ty - oy), l2 = F(F(lx * lx) + F(ly * ly))
    for (;;) {
      for (let coi: Coi | null = this.first[y * this.cells + x]!; coi; coi = coi.next) {
        const b = coi.obj
        if (!b.isImmobile()) continue
        const bx = F(b.m[3]! - ox), by = F(b.m[7]! - oy)
        const part = l2 > 0 ? clamp(F(F(F(bx * lx) + F(by * ly)) / l2), 0, 1) : 0
        const px = F(bx - F(lx * part)), py = F(by - F(ly * part))
        if (F(F(px * px) + F(py * py)) < F(b.radius * b.radius)) return false
      }
      if (x === x2 && y === y2) return true
      const twice = 2 * error
      if (twice > -dy) { error -= dy; x += sx }
      if (twice < dx) { error += dx; y += sy }
    }
  }

  /** PartitionManager::update. In the fast order all cells are filled anew, each with the lowest number first. */
  private updatePartition(): void {
    if (this.fast) {
      for (let i = this.objects.length - 1; i >= 0; --i) this.leaveCells(this.objects[i]!)
      for (let i = this.objects.length - 1; i >= 0; --i) this.enterCells(this.objects[i]!)
      for (const o of this.objects) this.updateLook(o)
      this.collideTogether()
      return
    }
    const pairs = new Set<number>(), list: [Obj, Obj][] = []
    while (this.dirtyHead) {
      const o = this.dirtyHead, moved = o.dirty === 2
      this.removeDirty(o)
      if (moved) {
        this.enterCells(o)
        this.updateLook(o)
      }
      if (o.isImmobile() || o.noCollide()) continue
      const number = ++this.addNumber
      o.foundBy = number
      for (let i = 0; i < o.coisUsed; ++i) {
        for (let coi: Coi | null = this.first[o.cois[i]!.cell]!; coi; coi = coi.next) {
          const that = coi.obj
          if (that.foundBy === number) continue
          that.foundBy = number
          if (that.noCollide()) continue
          const key = o.id < that.id ? o.id * 0x4000000 + that.id : that.id * 0x4000000 + o.id
          if (pairs.has(key)) continue
          pairs.add(key)
          list.push([o, that])
        }
      }
    }
    // the C++ puts each new pair before the others
    for (let i = list.length - 1; i >= 0; --i) {
      const [a, b] = list[i]!
      if (a.destroyed || b.destroyed || a.dead || b.dead) continue
      const d = touch(a, b)
      if (d < 0) continue
      setNormal(a, b, d)
      const nx = normal[0]!, ny = normal[1]!
      onCollide(this, a, b, nx, ny, d)
      if (!a.destroyed && !b.destroyed) onCollide(this, b, a, -nx, -ny, d)
      if (!a.destroyed && !a.isImmobile()) this.makeDirty(a, false)
      if (!b.destroyed && !b.isImmobile()) this.makeDirty(b, false)
    }
  }

  // ---------------- the fast order

  /** Each looks for himself at all who touch him: a unit is pushed by all of them, by the lowest number first; a projectile hits the one whose centre is closest. */
  private collideTogether(): void {
    this.eachObject(this.objects, o => {
      if (o.isImmobile() || o.noCollide() || o.dead || o.destroyed) return
      const touching: Obj[] = []
      const number = ++this.addNumber
      o.foundBy = number
      for (let i = 0; i < o.coisUsed; ++i) {
        for (let coi: Coi | null = this.first[o.cois[i]!.cell]!; coi; coi = coi.next) {
          const that: Obj = coi.obj
          if (that.foundBy === number) continue
          that.foundBy = number
          if (!that.noCollide() && !that.dead && !that.destroyed && touch(o, that) >= 0) touching.push(that)
        }
      }
      if (o.isProjectile()) {
        let hit: Obj | null = null, best = 0
        for (const that of touching) {
          if (!canHit(o, that)) continue
          const d = touch(o, that)
          if (hit === null || d < best || (d === best && mix(that.id) < mix(hit.id))) { hit = that; best = d }
        }
        if (hit) onCollide(this, o, hit, 0, 0, best)
        return
      }
      touching.sort((a, b) => a.id - b.id)
      for (const that of touching) {
        const d = touch(o, that)
        setNormal(o, that, d)
        onCollide(this, o, that, normal[0]!, normal[1]!, d)
      }
    })
    this.applyTogether(4)
  }

  /** One batch. What `run` writes to others waits in the lists. */
  private eachObject(list: Obj[], run: (o: Obj) => void): void {
    const n = list.length
    for (let i = 0; i < n; ++i) {
      const o = list[this.backwards ? n - 1 - i : i]!
      this.acting = o.id
      run(o)
    }
  }

  /** The effects of a batch: splashes find their victims, damage, experience, then what was made. */
  private applyTogether(phase: number): void {
    const { splashes, damages } = this
    for (const s of splashes) this.doSplash(s, (victim, amount) => damages.push({ by: s.by, victim, amount, type: s.type, source: s.source }))
    splashes.length = 0
    const born = this.births
    this.births = []
    if (damages.length > 0) {
      // For each victim the shots are drawn by lot, so that no shooter always comes first.
      this.lots = lots(this.random.game, this.frame, phase)
      const byVictim = new Map<Obj, Damage[]>()
      for (const d of damages) byVictim.get(d.victim)?.push(d) ?? byVictim.set(d.victim, [d])
      damages.length = 0
      const lot = (d: Damage): number => mix(this.lots ^ d.by)
      this.eachObject([...byVictim.keys()].sort((a, b) => a.id - b.id), v => {
        const list = byVictim.get(v)!.sort((a, b) => lot(a) - lot(b))
        this.random.begin(v.id, this.frame, 1 << 11 | phase << 8 | RANK_DAMAGE)
        for (const d of list) attemptDamage(this, v, d.amount, d.type, d.source)
      })
      for (const [id, xp] of [...this.experience].sort((a, b) => a[0] - b[0])) {
        const o = this.find(id)
        if (o) gainExperience(this, o, xp)
      }
      this.experience.clear()
    }
    for (const list of [born, this.births]) {
      list.sort((a, b) => a.by - b.by)
      for (const { obj } of list) this.register(obj, this.firstTurn(obj))
    }
    this.births = []
  }

  private updateTogether(): void {
    for (let phase = PHASE_INITIAL; phase <= PHASE_FINAL; ++phase) {
      this.eachObject(this.objects, o => {
        for (const u of o.modules) {
          if (u.phase !== phase || u.next > this.frame) continue
          this.random.begin(o.id, this.frame, FIRST_CLASS + u.tag)
          this.current = u
          const sleep = u.update(this)
          this.current = null
          u.next = Math.min(this.frame + sleep, FOREVER)
        }
      })
      this.applyTogether(phase)
    }
  }

  // ---------------- a frame

  update(): void {
    if (this.fast) this.updateTogether()
    else {
      while (this.heap.length > 0) {
        const u = this.heap[0]!
        if (u.next > this.frame) break
        this.current = u
        const sleep = u.update(this)
        this.current = null
        u.next = Math.min(this.frame + sleep, FOREVER)
        this.priorities[u.index] = u.priority()
        this.rebalance(0) // it is still the first: nothing that is made within a frame begins in an earlier phase of it
      }
    }
    this.updatePartition()
    this.processDestroyList()
    ++this.frame
  }

  private processDestroyList(): void {
    if (this.toDestroy.length === 0) return
    for (const o of this.toDestroy) {
      if (!this.fast) for (const u of [...o.modules].sort((a, b) => b.index - a.index)) this.erase(u.index)
      if (o.inDirty) this.removeDirty(o)
      this.leaveCells(o)
      this.byId[o.id] = null
    }
    this.toDestroy.length = 0
    this.objects = this.objects.filter(o => !o.destroyed)
  }

  // ---------------- the dump

  /** The whole state as words, the lowest number first. */
  dump(): Uint32Array {
    const words: number[] = []
    const float = new Float32Array(1), bits = new Uint32Array(float.buffer)
    const f = (x: number): void => { float[0] = x; words.push(bits[0]!) }
    const i = (x: number): void => { words.push(x >>> 0) }
    i(this.frame); i(this.nextId); i(this.objects.length); i(this.lost[0]!); i(this.lost[1]!)
    if (!this.fast) { i(this.heap.length); for (const s of this.random.seed) i(s) }
    for (const o of this.objects) {
      i(o.id); i(o.kind | (o.team << 8) | (o.dead ? 0x10000 : 0)); for (const x of o.m) f(x); f(o.angle); f(o.vx); f(o.vy); f(o.vz)
      for (const u of o.modules) i(u.next)
      if (o.isUnit()) {
        const ai = o.ai!, p = o.physics!, v = o.veteran!
        f(o.health); f(o.maxHealth); i(o.level); i(o.xp); i(o.lastDamage); i(o.lastAttacker); f(p.ax); f(p.ay)
        i(ai.state | (ai.aimed ? 0x100 : 0)); i(ai.target); f(ai.goalX); f(ai.goalY); f(ai.fleeX); f(ai.fleeY); i(ai.nextSeek); i(ai.until); f(ai.side); f(ai.slow); i(ai.blocked); i(ai.ready); i(ai.clip)
        f(o.turret ? o.turret.angle : 0); i(v.promoted ? 1 : 0); f(v.bonus); i(v.until); i(o.death!.until)
      } else if (o.isProjectile()) {
        const p = o.modules[0] as Projectile
        i(p.launcher); i(p.end); f(p.damage)
      } else if (o.kind === DEBRIS) {
        const d = o.modules[0] as Debris
        i(d.end); f(d.spin)
      }
    }
    for (const lookers of this.lookers) i(checksum(Uint32Array.from(lookers)))
    return Uint32Array.from(words)
  }
}

export function checksum(words: Uint32Array): number {
  let h = 0
  for (const w of words) h = Math.imul(((h << 5) | (h >>> 27)) ^ w, 0x9e3779b1)
  return h >>> 0
}

// ---------------------------------------------------------------- the start

/** In which order the units get their numbers: in turns, or one team before the other. */
export type Numbering = 'turns' | 'first' | 'last'
/** N against N: words of 32 bits. Magic number, seed, cells, 0, obstacles, units; for each obstacle x, y, radius; for each unit kind, team, x, y, angle, goal x, goal y. `mirrored`: both sides have the same. */
export function makeScene(n: number, seed: number, numbering: Numbering = 'turns', mirrored = false): Uint32Array {
  let state = mix(seed + 77)
  const random = (): number => (state = mix(state + 0x9e3779b9)) / 4294967296
  const cells = 32 * Math.max(2, Math.ceil(2 * Math.sqrt(n / 1000) - 0.01)), size = cells * R.cell
  const rows = Math.round(Math.sqrt(n * 1.6)), columns = Math.ceil(n / rows), step = 26
  const obstacles: number[][] = []
  while (obstacles.length < (n / 1000) * 14) {
    const r = 12 + random() * 26, x = size / 2 + (random() - 0.5) * 380, y = size * (0.08 + random() * 0.84)
    if (obstacles.every(([a, b, c]) => Math.hypot(a! - x, b! - y) > r + c! + 40)) obstacles.push([x, y, r])
  }
  const words = new Uint32Array(6 + obstacles.length * 3 + 2 * n * 7), real = new Float32Array(words.buffer)
  words.set([0x314c535a, seed, cells, 0, obstacles.length, 2 * n])
  let at = 6
  for (const o of obstacles) for (const x of o) real[at++] = x
  const start = at
  let before = state
  for (let i = 0; i < n; ++i) for (let team = 0; team < 2; ++team) {
    if (numbering !== 'turns') at = start + 7 * (i + ((team === 1) === (numbering === 'first') ? n : 0))
    if (team === 0) before = state
    else if (mirrored) state = before
    const row = i % rows, column = (i - row) / rows, dice = random(), side = team === 0 ? -1 : 1
    words[at++] = dice < 0.35 ? TANK : dice < 0.75 ? SOLDIER : BUGGY
    words[at++] = team
    real[at++] = size / 2 + side * (240 + column * step + random() * 6)
    const y = size / 2 + (row - rows / 2 + 0.5) * step + random() * 6
    real[at++] = y
    real[at++] = team === 0 ? 0 : PI
    real[at++] = size / 2 - side * (240 + (columns * step) / 2 + random() * 100)
    real[at++] = y
  }
  return words
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, n, last, order] = process.argv.slice(2)
  const start = makeScene(Number(n), 2026)
  const w = new World(start, order === 'fast')
  if (what === 'start') writeFileSync(last!, new Uint8Array(start.buffer))
  else if (what === 'sums') {
    const say = (): void => console.log(checksum(w.dump()).toString(16).padStart(8, '0'))
    say()
    for (let i = 0; i < Number(last); ++i) {
      w.update()
      say()
    }
  } else if (what === 'dump') {
    for (let i = 0; i < Number(last); ++i) w.update()
    const skip = new Set(['info', 'cois', 'coisUsed', 'done', 'foundBy', 'inDirty', 'prevDirty', 'nextDirty', 'obj', 'index', 'tag', 'phase'])
    const flat = (o: object): string => Object.entries(o).filter(([k]) => !skip.has(k)).map(([k, v]) =>
      Array.isArray(v) ? v.map(u => `${u.constructor.name}(${flat(u)})`).join(' ') : v instanceof Float32Array ? `${k}=[${[...v].join(',')}]` : typeof v === 'object' ? '' : `${k}=${v}`).filter(Boolean).join(' ')
    for (const o of w.objects) console.log(flat(o))
  } else throw new Error('usage: node judge/fight.ts sums | dump | start')
}
