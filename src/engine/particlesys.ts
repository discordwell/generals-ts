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

// Translated to TypeScript and changed: ParticleSys.cpp and ParticleSys.h.
//
// All random numbers here are the client's. The reference moves particles with the picture's rate and changes when they fade and end; the original's rules are kept.
// ParticleSystemManagerDummy is the reference's: a game without a screen has the templates and never a system.

import {
  ACos, Coord2D, Coord3D, Cos, type Drawable, DrawableID, EmissionVelocityTypeNames, EmissionVolumeTypeNames, type FieldParse, G, GameClientRandomValue, GameClientRandomValueReal,
  GameClientRandomVariable, INI, INILoadType, INT_TO_REAL, MAX_KEYFRAMES, Matrix3D, OPTIMUM_VOLUME_PARTICLE_DEPTH, type Object, ObjectID, ObjectShroudStatus, PI,
  ParticlePriorityNames, ParticlePriorityType, ParticleShaderTypeNames, ParticleSystemID, ParticleSystemInfo_EmissionVelocityType, ParticleSystemInfo_EmissionVolumeType,
  ParticleSystemInfo_ParticleShaderType, ParticleSystemInfo_ParticleType, ParticleSystemInfo_WindMotion, ParticleTypeNames, REAL_TO_INT, REAL_TO_UNSIGNEDINT, RGBColor, type Ref,
  Sin, Snapshot, SubsystemInterface, TWO_PI, type TimeOfDay, Vector3, WindMotionNames, type Xfer, XferMode, XferType, ref, refTo,
} from './all.ts'

const fround = Math.fround
/** Not in the C++. The game has 1,000, and 5,000 on the whole map. */
const MOST_IN_A_BURST = 10_000

const MAX_SIZE_BONUS = 50

/** `xferUser( &variable, sizeof( GameClientRandomVariable ) )` */
const randomVariableMemory = new ArrayBuffer(12)
const randomVariableType = new Int32Array(randomVariableMemory, 0, 1)
const randomVariableRange = new Float32Array(randomVariableMemory, 4, 2)
function xferRandomVariable(xfer: Xfer, variable: GameClientRandomVariable): void {
  randomVariableType[0] = variable.m_type
  randomVariableRange[0] = variable.m_low
  randomVariableRange[1] = variable.m_high
  xfer.xferUser(randomVariableType, 12)
  if (xfer.getXferMode() === XferMode.XFER_LOAD) variable.setRange(randomVariableRange[0], randomVariableRange[1], randomVariableType[0] as GameClientRandomVariable['m_type'])
}

export class Keyframe {
  value: number = 0
  frame: number = 0
  set(that: Keyframe): void { this.value = that.value; this.frame = that.frame }
}

export class RGBColorKeyframe {
  color: RGBColor = new RGBColor()
  frame: number = 0
  set(that: RGBColorKeyframe): void { this.color.set(that.color); this.frame = that.frame }
}

const keyframes = <T>(make: () => T): T[] => Array.from({ length: MAX_KEYFRAMES }, make)
/** Struct by struct, as the C++ assigns them. */
function setKeyframes<T extends { set(that: T): void }>(to: T[], from: readonly T[]): void {
  for (let i = 0; i < MAX_KEYFRAMES; i++) to[i]!.set(from[i]!)
}

/** This structure is filled out and passed to the constructor of a Particle to initialize it */
export class ParticleInfo extends Snapshot {
  /** initial velocity */
  m_vel: Coord3D = new Coord3D()
  /** initial position */
  m_pos: Coord3D = new Coord3D()
  /** position of the emitter */
  m_emitterPos: Coord3D = new Coord3D()
  /** velocity damping coefficient */
  m_velDamping: number = 0
  /** initial angle around Z axis */
  m_angleZ: number = 0
  m_angularRateZ: number = 0
  /** angular velocity damping coefficient */
  m_angularDamping: number = 0
  /** lifetime of this particle */
  m_lifetime: number = 0
  /** size of the particle */
  m_size: number = 0
  /** rate of change of size */
  m_sizeRate: number = 0
  /** damping of size change rate */
  m_sizeRateDamping: number = 0
  m_alphaKey: Keyframe[] = keyframes(() => new Keyframe())
  m_colorKey: RGBColorKeyframe[] = keyframes(() => new RGBColorKeyframe())
  /** color "scaling" coefficient */
  m_colorScale: number = 0
  /** multiplier for wind randomness per particle */
  m_windRandomness: number = 0
  /** if this is true, then the 0.0 Z rotation should actually correspond to the direction of the emitter. */
  m_particleUpTowardsEmitter: boolean = false

  set(that: ParticleInfo): void {
    this.m_vel.set(that.m_vel)
    this.m_pos.set(that.m_pos)
    this.m_emitterPos.set(that.m_emitterPos)
    this.m_velDamping = that.m_velDamping
    this.m_angleZ = that.m_angleZ
    this.m_angularRateZ = that.m_angularRateZ
    this.m_angularDamping = that.m_angularDamping
    this.m_lifetime = that.m_lifetime
    this.m_size = that.m_size
    this.m_sizeRate = that.m_sizeRate
    this.m_sizeRateDamping = that.m_sizeRateDamping
    setKeyframes(this.m_alphaKey, that.m_alphaKey)
    setKeyframes(this.m_colorKey, that.m_colorKey)
    this.m_colorScale = that.m_colorScale
    this.m_windRandomness = that.m_windRandomness
    this.m_particleUpTowardsEmitter = that.m_particleUpTowardsEmitter
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferCoord3D(this.m_vel)
    xfer.xferCoord3D(this.m_pos)
    xfer.xferCoord3D(this.m_emitterPos)
    xfer.xferReal(refTo(this, 'm_velDamping'))

    // angle
    const tempAngle = ref(0) // temporary value to save out for backwards compatibility when we supported x,y
    xfer.xferReal(tempAngle)
    xfer.xferReal(tempAngle)
    xfer.xferReal(refTo(this, 'm_angleZ'))

    // angular rate
    xfer.xferReal(tempAngle)
    xfer.xferReal(tempAngle)
    xfer.xferReal(refTo(this, 'm_angularRateZ'))

    // m_angularDamping is forgotten in the C++.
    xfer.xferUnsignedInt(refTo(this, 'm_lifetime'))
    xfer.xferReal(refTo(this, 'm_size'))
    xfer.xferReal(refTo(this, 'm_sizeRate'))
    xfer.xferReal(refTo(this, 'm_sizeRateDamping'))

    // alpha keys
    for (let i = 0; i < MAX_KEYFRAMES; ++i) {
      xfer.xferReal(refTo(this.m_alphaKey[i]!, 'value'))
      xfer.xferUnsignedInt(refTo(this.m_alphaKey[i]!, 'frame'))
    }

    // color keys
    for (let i = 0; i < MAX_KEYFRAMES; ++i) {
      xfer.xferRGBColor(this.m_colorKey[i]!.color)
      xfer.xferUnsignedInt(refTo(this.m_colorKey[i]!, 'frame'))
    }

    xfer.xferReal(refTo(this, 'm_colorScale'))
    xfer.xferBool(refTo(this, 'm_particleUpTowardsEmitter'))
    xfer.xferReal(refTo(this, 'm_windRandomness'))
  }

  override loadPostProcess(): void {}
}

const upVec = new Coord2D(0, 1)
const emitterDir = new Coord2D()
const systemPos = new Coord3D()
const systemToParticle = new Coord3D()

// A picture reads and writes the numbers of thousands of particles. So they do not lie in the particles but in one array, a row for each particle; these are the places in a row.
const VEL = 0
const POS = 3
const ANGLE_Z = 6
const ANGULAR_RATE_Z = 7
const SIZE = 8
const SIZE_RATE = 9
const ALPHA = 10
const ALPHA_RATE = 11
const COLOR = 12
const COLOR_RATE = 15
const VEL_DAMPING = 18
const ANGULAR_DAMPING = 19
const SIZE_RATE_DAMPING = 20
const COLOR_SCALE = 21
const WIND_RANDOMNESS = 22
const EMITTER_POS = 23
/** The frame of the next key, 0 behind the last. So a picture seldom needs the keys, which lie farther away in memory. */
const ALPHA_FRAME = 26
const COLOR_FRAME = 27
/** Not in the C++: place and size when it was handed over for a picture the last time, or was born (src/browser/effectrows.ts) */
const SHOWN = 28
/** value and frame */
const ALPHA_KEY = 32
/** red, green, blue and frame */
const COLOR_KEY = ALPHA_KEY + 2 * MAX_KEYFRAMES
const ROW = COLOR_KEY + 4 * MAX_KEYFRAMES

/** The rows of all particles. Particle.m_row says where one begins. */
export const ParticleRows = { f32: new Float32Array(1024 * ROW), ROW, POS, ANGLE_Z, ANGULAR_RATE_Z, SIZE, ALPHA, COLOR, SHOWN, UNSEEN: -1, MOVED_ELSEWHERE: -2 }
const freeRows: number[] = []
let usedRows = 0
function takeRow(): number {
  const row = freeRows.pop() ?? usedRows++ * ROW
  if (row === ParticleRows.f32.length) {
    const more = new Float32Array(2 * row)
    more.set(ParticleRows.f32)
    ParticleRows.f32 = more
  }
  return row
}
function putCoord3D(at: number, { x, y, z }: Coord3D): void {
  const { f32 } = ParticleRows
  f32[at] = x
  f32[at + 1] = y
  f32[at + 2] = z
}
function getCoord3D(at: number, to: Coord3D): Coord3D {
  const { f32 } = ParticleRows
  to.x = f32[at]!
  to.y = f32[at + 1]!
  to.z = f32[at + 2]!
  return to
}
const particlePos = new Coord3D()
/** From ALPHA on: what of a row updateColors changes, but for the frames of the keys */
const SHADE = VEL_DAMPING - ALPHA
const shade = new Float32Array(SHADE)
/** Whoever is not gone after so many lives as long as it says. */
const MOST_UPDATES = 2000
const BY_ITSELF = -1

/** An individual particle created by a ParticleSystem. NOTE: Particles cannot exist without a parent particle system. */
export class Particle extends Snapshot {
  readonly m_row = takeRow()
  m_systemNext: Particle | null = null
  m_systemPrev: Particle | null = null
  m_overallNext: Particle | null = null
  m_overallPrev: Particle | null = null
  /** the particle system this particle belongs to */
  declare m_system: ParticleSystem
  /** each new particle assigned a number one higher than the previous */
  m_personality: number = 0
  /** lifetime of this particle */
  declare m_lifetime: number
  /** lifetime remaining, if zero -> destroy */
  declare m_lifetimeLeft: number
  /** frame this particle was created */
  declare m_createTimestamp: number
  /** next index into key array */
  m_alphaTargetKey: number = 1
  /** next index into key array */
  m_colorTargetKey: number = 1
  /** if this is true, then the 0.0 Z rotation should actually correspond to the direction of the emitter. */
  m_particleUpTowardsEmitter: boolean = false
  m_inSystemList: boolean = false
  /** Not in the C++: its colour when it was handed over for a picture the last time (src/browser/effectrows.ts). ParticleRows.UNSEEN: nobody has seen it yet. MOVED_ELSEWHERE: it was drawn meanwhile, and nobody knows here how */
  m_shownColor: number = ParticleRows.UNSEEN
  m_inOverallList: boolean = false
  /** the particle system attached to this particle (not the system that created us) */
  m_systemUnderControl: ParticleSystem | null = null
  // Not in the C++: somebody else moves it, who got all its numbers once (ParticleSystem.sendAway). Its numbers here stay as they were then.
  /** 0 while it is moved here */
  m_awayNumber = 0
  /** Which update was the last one here, and how old it was then */
  private m_awaySince = 0
  private m_awayAge = 0
  /** The update in which it dies by itself, 0 for never, or BY_ITSELF: it does so now. */
  m_diesAt = 0

  /** Compute alpha rate to get to next key on given frame */
  computeAlphaRate(): void {
    const { f32 } = ParticleRows
    const row = this.m_row
    const key = row + ALPHA_KEY + 2 * this.m_alphaTargetKey
    // Behind the last key the C++ reads the fields that follow, which gives a rate next to nothing.
    const frame = this.m_alphaTargetKey < MAX_KEYFRAMES ? f32[key + 1]! : 0
    f32[row + ALPHA_FRAME] = frame
    f32[row + ALPHA_RATE] = frame === 0 ? 0 : fround(f32[key]! - f32[key - 2]!) / ((frame - f32[key - 1]!) >>> 0)
  }

  /** Compute color rate to get to next key on given frame */
  computeColorRate(): void {
    const { f32 } = ParticleRows
    const row = this.m_row
    const key = row + COLOR_KEY + 4 * this.m_colorTargetKey
    const frame = this.m_colorTargetKey < MAX_KEYFRAMES ? f32[key + 3]! : 0
    f32[row + COLOR_FRAME] = frame
    const time = frame === 0 ? 0 : (frame - f32[key - 1]!) >>> 0
    for (let i = 0; i < 3; i++) f32[row + COLOR_RATE + i] = frame === 0 ? 0 : fround(f32[key + i]! - f32[key - 4 + i]!) / time
  }

  /** Construct a particle from a particle template */
  constructor(system: ParticleSystem, info: ParticleInfo) {
    super()
    this.m_system = system
    this.m_lifetime = info.m_lifetime
    this.setInfo(info)
    this.m_lifetimeLeft = info.m_lifetime
    this.m_createTimestamp = G.TheGameClient!.getFrame()

    const { f32 } = ParticleRows
    const row = this.m_row
    // set up alpha
    f32[row + ALPHA] = f32[row + ALPHA_KEY]!
    this.computeAlphaRate()

    // set up colors
    for (let i = 0; i < 3; i++) f32[row + COLOR + i] = f32[row + COLOR_KEY + i]!
    this.computeColorRate()

    // add this particle to the global list, retaining particle creation order
    G.TheParticleSystemManager!.addParticle(this, system.getPriority())

    // add this particle to the Particle System list, retaining local creation order
    this.m_system.addParticle(this)
  }
  /** The part of the C++'s base class, ParticleInfo */
  private setInfo(info: ParticleInfo): void {
    const { f32 } = ParticleRows
    const row = this.m_row
    putCoord3D(row + VEL, info.m_vel)
    putCoord3D(row + POS, info.m_pos)
    putCoord3D(row + EMITTER_POS, info.m_emitterPos)
    f32[row + VEL_DAMPING] = info.m_velDamping
    f32[row + ANGLE_Z] = info.m_angleZ
    f32[row + ANGULAR_RATE_Z] = info.m_angularRateZ
    f32[row + ANGULAR_DAMPING] = info.m_angularDamping
    f32[row + SIZE] = info.m_size
    f32[row + SIZE_RATE] = info.m_sizeRate
    f32[row + SIZE_RATE_DAMPING] = info.m_sizeRateDamping
    f32[row + COLOR_SCALE] = info.m_colorScale
    f32[row + WIND_RANDOMNESS] = info.m_windRandomness
    putCoord3D(row + SHOWN, info.m_pos)
    f32[row + SHOWN + 3] = info.m_size
    this.m_lifetime = info.m_lifetime
    this.m_particleUpTowardsEmitter = info.m_particleUpTowardsEmitter
    for (let i = 0, alpha = row + ALPHA_KEY, color = row + COLOR_KEY; i < MAX_KEYFRAMES; i++, alpha += 2, color += 4) {
      const alphaKey = info.m_alphaKey[i]!
      f32[alpha] = alphaKey.value
      f32[alpha + 1] = alphaKey.frame
      const colorKey = info.m_colorKey[i]!
      f32[color] = colorKey.color.red
      f32[color + 1] = colorKey.color.green
      f32[color + 2] = colorKey.color.blue
      f32[color + 3] = colorKey.frame
    }
  }
  private getInfo(info: ParticleInfo): void {
    const { f32 } = ParticleRows
    const row = this.m_row
    getCoord3D(row + VEL, info.m_vel)
    getCoord3D(row + POS, info.m_pos)
    getCoord3D(row + EMITTER_POS, info.m_emitterPos)
    info.m_velDamping = f32[row + VEL_DAMPING]!
    info.m_angleZ = f32[row + ANGLE_Z]!
    info.m_angularRateZ = f32[row + ANGULAR_RATE_Z]!
    info.m_angularDamping = f32[row + ANGULAR_DAMPING]!
    info.m_size = f32[row + SIZE]!
    info.m_sizeRate = f32[row + SIZE_RATE]!
    info.m_sizeRateDamping = f32[row + SIZE_RATE_DAMPING]!
    info.m_colorScale = f32[row + COLOR_SCALE]!
    info.m_windRandomness = f32[row + WIND_RANDOMNESS]!
    info.m_lifetime = this.m_lifetime
    info.m_particleUpTowardsEmitter = this.m_particleUpTowardsEmitter
    for (let i = 0, alpha = row + ALPHA_KEY, color = row + COLOR_KEY; i < MAX_KEYFRAMES; i++, alpha += 2, color += 4) {
      info.m_alphaKey[i]!.value = f32[alpha]!
      info.m_alphaKey[i]!.frame = f32[alpha + 1]!
      const colorKey = info.m_colorKey[i]!
      colorKey.color.red = f32[color]!
      colorKey.color.green = f32[color + 1]!
      colorKey.color.blue = f32[color + 2]!
      colorKey.frame = f32[color + 3]!
    }
  }

  override destroy(): void {
    if (this.m_awayNumber !== 0) G.TheParticleSystemManager!.friend_goneAway(this)
    // tell the particle system that this particle is gone
    this.m_system.removeParticle(this)

    // if this particle was controlling another particle system, destroy that system
    if (this.m_systemUnderControl) {
      this.m_systemUnderControl.detachControlParticle(this)
      this.m_systemUnderControl.destroy_ParticleSystem()
    }
    this.m_systemUnderControl = null

    // remove from the global list
    G.TheParticleSystemManager!.removeParticle(this)
    freeRows.push(this.m_row)
    super.destroy()
  }

  /** Update the behavior of an individual particle. Return false if dead. `gravity` is the only force that anybody applies, so there is no acceleration that is kept. */
  update(gravity: number, age = this.getAge()): boolean {
    const { f32 } = ParticleRows
    const row = this.m_row
    const system = this.m_system

    // integrate acceleration into velocity
    const damping = f32[row + VEL_DAMPING]!
    const velX = fround(f32[row + VEL]! * damping)
    const velY = fround(f32[row + VEL + 1]! * damping)
    const velZ = fround(fround(f32[row + VEL + 2]! + gravity) * damping)
    f32[row + VEL] = velX
    f32[row + VEL + 1] = velY
    f32[row + VEL + 2] = velZ

    // integrate velocity into position
    const driftVel = system.getDriftVelocity()
    f32[row + POS]! += fround(velX + driftVel.x)
    f32[row + POS + 1]! += fround(velY + driftVel.y)
    f32[row + POS + 2]! += fround(velZ + driftVel.z)

    // integrate the wind (if specified) into position
    if (system.getWindMotion() !== ParticleSystemInfo_WindMotion.WIND_MOTION_NOT_USED) this.doWindMotion()

    // update orientation
    f32[row + ANGLE_Z]! += f32[row + ANGULAR_RATE_Z]!
    f32[row + ANGULAR_RATE_Z]! *= f32[row + ANGULAR_DAMPING]!

    if (this.m_particleUpTowardsEmitter) {
      // adjust the up position back towards the particle
      emitterDir.x = fround(f32[row + POS]! - f32[row + EMITTER_POS]!)
      emitterDir.y = fround(f32[row + POS + 1]! - f32[row + EMITTER_POS + 1]!)
      f32[row + ANGLE_Z] = angleBetween(upVec, emitterDir) + PI
    }

    // update size
    f32[row + SIZE]! += f32[row + SIZE_RATE]!
    f32[row + SIZE_RATE]! *= f32[row + SIZE_RATE_DAMPING]!

    return this.updateColors(age)
  }
  getAge(): number { return (G.TheGameClient!.getFrame() - this.m_createTimestamp) >>> 0 }

  /** The second half of `update`. Return false if dead. */
  private updateColors(age: number): boolean {
    const { f32 } = ParticleRows
    const row = this.m_row

    //
    // Update alpha (if used)
    //
    if (this.m_system.getShaderType() !== ParticleSystemInfo_ParticleShaderType.ADDITIVE) {
      let alpha = fround(f32[row + ALPHA]! + f32[row + ALPHA_RATE]!)

      const alphaFrame = f32[row + ALPHA_FRAME]!
      if (alphaFrame) {
        if (age >= alphaFrame) {
          alpha = f32[row + ALPHA_KEY + 2 * this.m_alphaTargetKey]!
          this.m_alphaTargetKey++
          this.computeAlphaRate()
        }
      } else f32[row + ALPHA_RATE] = 0

      f32[row + ALPHA] = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha
    }

    //
    // Update color
    //
    let red = fround(f32[row + COLOR]! + f32[row + COLOR_RATE]!)
    let green = fround(f32[row + COLOR + 1]! + f32[row + COLOR_RATE + 1]!)
    let blue = fround(f32[row + COLOR + 2]! + f32[row + COLOR_RATE + 2]!)

    const colorFrame = f32[row + COLOR_FRAME]!
    if (colorFrame) {
      if (age >= colorFrame) {
        // can't set, because of colorscale
        this.m_colorTargetKey++
        this.computeColorRate()
      }
    } else f32[row + COLOR_RATE] = f32[row + COLOR_RATE + 1] = f32[row + COLOR_RATE + 2] = 0

    const scale = f32[row + COLOR_SCALE]!
    red = fround(red + scale)
    green = fround(green + scale)
    blue = fround(blue + scale)

    if (red < 0) red = 0
    else if (red > 1) red = 1

    // The C++ asks for red once more, so green can go below 0.
    if (green > 1) green = 1

    if (blue < 0) blue = 0
    else if (blue > 1) blue = 1

    f32[row + COLOR] = red
    f32[row + COLOR + 1] = green
    f32[row + COLOR + 2] = blue

    // monitor lifetime
    if (this.m_lifetimeLeft && --this.m_lifetimeLeft === 0) return false

    // if we've gone totally invisible, destroy ourselves
    if (this.isInvisible()) return false
    return true
  }

  /** In how many updates it dies by itself, 0 for never. Only its colours and its age decide that. */
  private getUpdatesLeft(age: number): number {
    const { f32 } = ParticleRows
    const row = this.m_row
    const { m_alphaTargetKey, m_colorTargetKey, m_lifetimeLeft } = this
    for (let i = 0; i < SHADE; i++) shade[i] = f32[row + ALPHA + i]!
    const alphaFrame = f32[row + ALPHA_FRAME]!
    const colorFrame = f32[row + COLOR_FRAME]!
    const hasNoAlpha = this.m_system.getShaderType() === ParticleSystemInfo_ParticleShaderType.ADDITIVE
    let count = 1
    while (this.updateColors(age + count)) {
      // Behind the last keys nothing changes any more.
      const isDone = (hasNoAlpha || (f32[row + ALPHA_FRAME] === 0 && f32[row + ALPHA_RATE] === 0)) && f32[row + COLOR_FRAME] === 0 && f32[row + COLOR_SCALE] === 0 &&
        f32[row + COLOR_RATE] === 0 && f32[row + COLOR_RATE + 1] === 0 && f32[row + COLOR_RATE + 2] === 0
      if (isDone || count === MOST_UPDATES) {
        count = this.m_lifetimeLeft === 0 ? 0 : count + this.m_lifetimeLeft
        break
      }
      count++
    }
    for (let i = 0; i < SHADE; i++) f32[row + ALPHA + i] = shade[i]!
    f32[row + ALPHA_FRAME] = alphaFrame
    f32[row + COLOR_FRAME] = colorFrame
    this.m_alphaTargetKey = m_alphaTargetKey
    this.m_colorTargetKey = m_colorTargetKey
    this.m_lifetimeLeft = m_lifetimeLeft
    return count
  }
  /** From now on nobody moves it here. The result is that of getUpdatesLeft. */
  sendAway(number: number): number {
    this.m_awayAge = this.getAge()
    this.m_awaySince = G.TheParticleSystemManager!.m_updates
    this.m_awayNumber = number
    const left = this.getUpdatesLeft(this.m_awayAge)
    this.m_diesAt = left === 0 ? 0 : this.m_awaySince + left
    return left
  }
  /** It is as if it had been moved here all the time. */
  comeBack(): void {
    if (this.m_awayNumber === 0) return
    G.TheParticleSystemManager!.friend_goneAway(this)
    this.m_awayNumber = this.m_diesAt = 0
    const missed = G.TheParticleSystemManager!.m_updates - this.m_awaySince
    for (let i = 1; i <= missed; i++) this.update(this.m_system.m_gravity, this.m_awayAge + i)
    this.m_createTimestamp = G.TheGameClient!.getFrame() - this.m_awayAge - missed
    putCoord3D(this.m_row + SHOWN, this.getPosition())
    ParticleRows.f32[this.m_row + SHOWN + 3] = ParticleRows.f32[this.m_row + SIZE]!
    this.m_shownColor = ParticleRows.MOVED_ELSEWHERE
  }

  /** Do wind motion as specified by the particle system template, if present */
  doWindMotion(): void {
    // get the angle of the wind
    const windAngle = this.m_system.getWindAngle()

    // get the system position
    this.m_system.getPosition(systemPos)

    // when we're attached objects and drawables we offset by that position as well
    const attachedObj = this.m_system.getAttachedObject()
    const attachedDraw = this.m_system.getAttachedDrawable()
    if (attachedObj) {
      const obj = G.TheGameLogic!.findObjectByID(attachedObj)
      if (obj) systemPos.add(obj.getPosition())
    } else if (attachedDraw) {
      const draw = G.TheGameClient!.findDrawableByID(attachedDraw)
      if (draw) systemPos.add(draw.getPosition())
    }

    //
    // compute a vector from the system position in the world to the particle ... we will use
    // this to compute how much force we apply
    //
    const v = systemToParticle
    const pos = this.getPosition()
    v.x = fround(pos.x - systemPos.x)
    v.y = fround(pos.y - systemPos.y)
    v.z = fround(pos.z - systemPos.z)

    // distance amounts for full force from wind and no force at all
    const fullForceDistance = 75
    const noForceDistance = 200

    //
    // given the distance from the wind position to the particle ... figure out how much
    // force we're going to apply to it.  When it's further away (outside of the full force
    // distance) we will apply only a fraction of the force
    //
    const distFromWind = v.length()
    if (distFromWind < noForceDistance) {
      let windForceStrength = fround(2 * ParticleRows.f32[this.m_row + WIND_RANDOMNESS]!)

      // only apply force if still within the circle of influence
      if (distFromWind > fullForceDistance) {
        windForceStrength = fround(windForceStrength * fround(1 - fround(fround(distFromWind - fullForceDistance) / fround(noForceDistance - fullForceDistance))))
      }

      // integate the wind motion into the position
      const { f32 } = ParticleRows
      f32[this.m_row + POS]! += fround(Cos(windAngle) * windForceStrength)
      f32[this.m_row + POS + 1]! += fround(Sin(windAngle) * windForceStrength)
    }
  }

  /** The same object each time. */
  getPosition(): Coord3D { return getCoord3D(this.m_row + POS, particlePos) }

  controlParticleSystem(sys: ParticleSystem | null): void { this.m_systemUnderControl = sys }
  detachControlledParticleSystem(): void { this.m_systemUnderControl = null }

  /** Get priority of a particle ... which is the priority of it's attached system */
  getPriority(): ParticlePriorityType { return this.m_system.getPriority() }

  getPersonality(): number { return this.m_personality }
  setPersonality(p: number): void { this.m_personality = p }

  /** Return true if this particle is invisible */
  isInvisible(): boolean {
    const { f32 } = ParticleRows
    const row = this.m_row
    const red = f32[row + COLOR]!
    const green = f32[row + COLOR + 1]!
    const blue = f32[row + COLOR + 2]!
    // check that we're not in the process of going to another color. The C++ also looks behind the last key; the reference repairs that.
    const lastColor = f32[row + COLOR_FRAME] === 0
    switch (this.m_system.getShaderType()) {
      case ParticleSystemInfo_ParticleShaderType.ADDITIVE:
        // if color is black, this particle is invisible
        return lastColor && fround(fround(red + green) + blue) <= fround(0.06)

      case ParticleSystemInfo_ParticleShaderType.ALPHA:
        // if alpha is zero, this particle is invisible
        return f32[row + ALPHA]! < fround(0.02)

      case ParticleSystemInfo_ParticleShaderType.ALPHA_TEST:
        // hmm... assume these particles are never invisible
        return false

      case ParticleSystemInfo_ParticleShaderType.MULTIPLY:
        // if color is white, this particle is invisible
        return lastColor && fround(fround(red * green) * blue) > fround(0.95)
    }

    // should never get here - if we do, data is incorrect
    return true
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // base class particle info
    const info = new ParticleInfo()
    this.getInfo(info)
    info.xfer(xfer)
    this.setInfo(info)

    const color = new RGBColor()
    const xferRGBColor = (at: number): void => {
      const { f32 } = ParticleRows
      color.red = f32[this.m_row + at]!
      color.green = f32[this.m_row + at + 1]!
      color.blue = f32[this.m_row + at + 2]!
      xfer.xferRGBColor(color)
      f32[this.m_row + at] = color.red
      f32[this.m_row + at + 1] = color.green
      f32[this.m_row + at + 2] = color.blue
    }
    xfer.xferUnsignedInt(refTo(this, 'm_personality'))
    xfer.xferCoord3D(new Coord3D()) // current acceleration
    xfer.xferCoord3D(new Coord3D()) // previous position, which nobody sets
    xfer.xferUnsignedInt(refTo(this, 'm_lifetimeLeft'))
    xfer.xferUnsignedInt(refTo(this, 'm_createTimestamp'))
    xfer.xferReal(refTo(ParticleRows.f32, this.m_row + ALPHA))
    xfer.xferReal(refTo(ParticleRows.f32, this.m_row + ALPHA_RATE))
    xfer.xferInt(refTo(this, 'm_alphaTargetKey'))
    xferRGBColor(COLOR)
    xferRGBColor(COLOR_RATE)
    xfer.xferInt(refTo(this, 'm_colorTargetKey'))
    const row = this.m_row
    ParticleRows.f32[row + ALPHA_FRAME] = this.m_alphaTargetKey < MAX_KEYFRAMES ? ParticleRows.f32[row + ALPHA_KEY + 2 * this.m_alphaTargetKey + 1]! : 0
    ParticleRows.f32[row + COLOR_FRAME] = this.m_colorTargetKey < MAX_KEYFRAMES ? ParticleRows.f32[row + COLOR_KEY + 4 * this.m_colorTargetKey + 3]! : 0

    // drawable
    const drawableID = ref<DrawableID>(DrawableID.INVALID_DRAWABLE_ID)
    xfer.xferDrawableID(drawableID) // saving for backwards compatibility when we supported drawables.

    // system under control as an id. The C++ reads it here and forgets it, so its loadPostProcess never finds one: after loading, such a system has no particle that moves it.
    const systemUnderControlID = ref(this.m_systemUnderControl ? this.m_systemUnderControl.getSystemID() : ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID)
    xfer.xferUser_Ref(systemUnderControlID, XferType.Enum)
  }

  override loadPostProcess(): void {}
}

/** of ParticleSystemInfo: the range of values at this keyframe */
export class ParticleSystemInfo_RandomKeyframe {
  var: GameClientRandomVariable = new GameClientRandomVariable()
  frame: number = 0
  set(that: ParticleSystemInfo_RandomKeyframe): void { this.var.set(that.var); this.frame = that.frame }
}

/** The union has no name in the C++. All its members begin at the same place, so they are the same objects here. */
export class ParticleSystemInfo_emissionVelocityUnion {
  /** initial speed of particle along each axis */
  readonly ortho = { x: new GameClientRandomVariable(), y: new GameClientRandomVariable(), z: new GameClientRandomVariable() }
  /** initial speed of particle along random radial direction */
  readonly spherical = { speed: this.ortho.x }
  readonly hemispherical = this.spherical
  /** initial speed of particle in the disk, and perpendicular to it */
  readonly cylindrical = { radial: this.ortho.x, normal: this.ortho.y }
  /** speed outward from emission volume, and along "other" axis, such as cylinder length */
  readonly outward = { speed: this.ortho.x, otherSpeed: this.ortho.y }

  set(that: ParticleSystemInfo_emissionVelocityUnion): void {
    this.ortho.x.set(that.ortho.x)
    this.ortho.y.set(that.ortho.y)
    this.ortho.z.set(that.ortho.z)
  }
}

/** The first two numbers of a Coord3D under other names. */
class RadiusAndLength {
  readonly #place: Coord3D
  constructor(place: Coord3D) { this.#place = place }
  get radius(): number { return this.#place.x }
  set radius(value: number) { this.#place.x = value }
  get length(): number { return this.#place.y }
  set length(value: number) { this.#place.y = value }
}

/** A union too. computeParticlePosition reads a box as a line. */
export class ParticleSystemInfo_emissionVolumeUnion {
  // point just uses system's position
  readonly line = { start: new Coord3D(), end: new Coord3D() }
  readonly box = { halfSize: this.line.start }
  readonly cylinder = new RadiusAndLength(this.line.start)
  readonly sphere: { radius: number } = this.cylinder

  set(that: ParticleSystemInfo_emissionVolumeUnion): void {
    this.line.start.set(that.line.start)
    this.line.end.set(that.line.end)
  }
}

const tint = new RGBColor()
/** The C++ does not give a system the delay of its template. */
const NO_DELAY = new GameClientRandomVariable()

/** All of the properties of a particle system, used by both ParticleSystemTemplates and ParticleSystem classes. */
export class ParticleSystemInfo extends Snapshot {
  /** if true, destroy system after one burst has occurred */
  m_isOneShot: boolean = false
  /** how this particle is rendered */
  m_shaderType: ParticleSystemInfo_ParticleShaderType = ParticleSystemInfo_ParticleShaderType.INVALID_SHADER
  /** is a particle a 2D-screen-facing particle, or a Drawable, or a Segment in a streak? */
  m_particleType: ParticleSystemInfo_ParticleType = ParticleSystemInfo_ParticleType.INVALID_TYPE
  /** if PARTICLE, texture filename, if DRAWABLE, Drawable name */
  m_particleTypeName: string = ''
  /** initial angle around Z axis */
  /** In the data of Generals only. These four turn particles that are drawables, which Zero Hour gave up and the port does not show. */
  readonly m_angleOfDrawable = new GameClientRandomVariable()
  declare m_angleZ: GameClientRandomVariable
  declare m_angularRateZ: GameClientRandomVariable
  /** angular velocity damping coefficient */
  declare m_angularDamping: GameClientRandomVariable
  /** velocity damping factor */
  declare m_velDamping: GameClientRandomVariable
  /** lifetime of emitted particles */
  declare m_lifetime: GameClientRandomVariable
  /** lifetime of the particle system */
  m_systemLifetime: number = 0
  /** initial size of emitted particles */
  declare m_startSize: GameClientRandomVariable
  /** change in start size of emitted particles */
  declare m_startSizeRate: GameClientRandomVariable
  /** rate of change of size */
  declare m_sizeRate: GameClientRandomVariable
  /** damping of size change */
  declare m_sizeRateDamping: GameClientRandomVariable
  declare m_alphaKey: ParticleSystemInfo_RandomKeyframe[]
  /** color of particle */
  declare m_colorKey: RGBColorKeyframe[]
  /** color coefficient */
  declare m_colorScale: GameClientRandomVariable
  /** time between particle emissions */
  declare m_burstDelay: GameClientRandomVariable
  /** number of particles emitted per burst */
  declare m_burstCount: GameClientRandomVariable
  /** delay before particles begin emitting */
  declare m_initialDelay: GameClientRandomVariable
  /** additional velocity added to all particles */
  declare m_driftVelocity: Coord3D
  /** gravity acceleration (global Z) for particles in this system */
  m_gravity: number = 0
  /** if non-empty, create a system whose particles track this system's */
  m_slaveSystemName: string = ''
  /** positional offset of slave particles relative to master's */
  declare m_slavePosOffset: Coord3D
  /** if non-empty, create a system attached to each particle of this system */
  m_attachedSystemName: string = ''
  /** The direction and speed at which particles are emitted */
  m_emissionVelocityType: ParticleSystemInfo_EmissionVelocityType = ParticleSystemInfo_EmissionVelocityType.INVALID_VELOCITY
  m_priority: ParticlePriorityType = ParticlePriorityType.PARTICLE_PRIORITY_LOWEST
  declare m_emissionVelocity: ParticleSystemInfo_emissionVelocityUnion
  /** the type of volume where particles are created. Note that the volume is relative to the system's position and orientation */
  m_emissionVolumeType: ParticleSystemInfo_EmissionVolumeType = ParticleSystemInfo_EmissionVolumeType.INVALID_VOLUME
  /** the dimensions of the emission volume */
  declare m_emissionVolume: ParticleSystemInfo_emissionVolumeUnion
  /** if true, only create particles at boundary of volume */
  m_isEmissionVolumeHollow: boolean = false
  /** if true, align with the ground. if false, then do the normal billboarding. */
  m_isGroundAligned: boolean = false
  /** if true, only emit particles when the system is above ground. */
  m_isEmitAboveGroundOnly: boolean = false
  /** if true, align the up direction to be towards the emitter. */
  m_isParticleUpTowardsEmitter: boolean = false
  /** motion of the wind angle updating */
  m_windMotion: ParticleSystemInfo_WindMotion = ParticleSystemInfo_WindMotion.WIND_MOTION_NOT_USED
  /** angle of the "wind" associated with this system */
  m_windAngle: number = 0
  /** current how fast the angle changes (higher=faster change) */
  m_windAngleChange: number = fround(0.15)
  m_windAngleChangeMin: number = fround(0.15)
  m_windAngleChangeMax: number = fround(0.45)
  /** (for ping pong) angle 1 of the ping pong */
  m_windMotionStartAngleMin: number = 0
  m_windMotionStartAngleMax: number = fround(PI / 4)
  m_windMotionStartAngle: number = this.m_windMotionStartAngleMin
  /** (for ping pong) angle 2 of the ping pong */
  m_windMotionEndAngleMin: number = fround(TWO_PI - fround(PI / 4))
  m_windMotionEndAngleMax: number = TWO_PI
  m_windMotionEndAngle: number = this.m_windMotionEndAngleMin
  /** (for ping pong) TRUE if we're moving "towards" the end angle. A Byte in the C++. */
  m_windMotionMovingToEndAngle: number = 1

  /** Whether other infos have the same parts. */
  private declare m_isShared: boolean

  /** With `like` it has the parts of that one until ownParts. */
  constructor(like: ParticleSystemInfo | null = null) {
    super()
    this.m_isShared = like !== null
    if (like) this.shareParts(like)
    else {
      this.m_alphaKey = keyframes(() => new ParticleSystemInfo_RandomKeyframe())
      this.m_colorKey = keyframes(() => new RGBColorKeyframe())
      this.m_driftVelocity = new Coord3D()
      this.m_slavePosOffset = new Coord3D()
      this.m_emissionVelocity = new ParticleSystemInfo_emissionVelocityUnion()
      this.m_emissionVolume = new ParticleSystemInfo_emissionVolumeUnion()
      this.m_angleZ = new GameClientRandomVariable()
      this.m_angularRateZ = new GameClientRandomVariable()
      this.m_angularDamping = new GameClientRandomVariable()
      this.m_velDamping = new GameClientRandomVariable()
      this.m_lifetime = new GameClientRandomVariable()
      this.m_startSize = new GameClientRandomVariable()
      this.m_startSizeRate = new GameClientRandomVariable()
      this.m_sizeRate = new GameClientRandomVariable()
      this.m_sizeRateDamping = new GameClientRandomVariable()
      this.m_colorScale = new GameClientRandomVariable()
      this.m_burstDelay = new GameClientRandomVariable()
      this.m_burstCount = new GameClientRandomVariable()
      this.m_initialDelay = new GameClientRandomVariable()
    }
  }

  private shareParts(that: ParticleSystemInfo): void {
    this.m_alphaKey = that.m_alphaKey
    this.m_colorKey = that.m_colorKey
    this.m_driftVelocity = that.m_driftVelocity
    this.m_slavePosOffset = that.m_slavePosOffset
    this.m_emissionVelocity = that.m_emissionVelocity
    this.m_emissionVolume = that.m_emissionVolume
    this.m_angleZ = that.m_angleZ
    this.m_angularRateZ = that.m_angularRateZ
    this.m_angularDamping = that.m_angularDamping
    this.m_velDamping = that.m_velDamping
    this.m_lifetime = that.m_lifetime
    this.m_startSize = that.m_startSize
    this.m_startSizeRate = that.m_startSizeRate
    this.m_sizeRate = that.m_sizeRate
    this.m_sizeRateDamping = that.m_sizeRateDamping
    this.m_colorScale = that.m_colorScale
    this.m_burstDelay = that.m_burstDelay
    this.m_burstCount = that.m_burstCount
    this.m_initialDelay = that.m_initialDelay
  }

  /** Not in the C++, where each info has a copy: to be called before one of the parts is changed. Hundreds of systems come and go in a fight, and next to none is changed. */
  ownParts(): void {
    if (!this.m_isShared) return
    const own = new ParticleSystemInfo()
    setKeyframes(own.m_alphaKey, this.m_alphaKey)
    setKeyframes(own.m_colorKey, this.m_colorKey)
    own.m_driftVelocity.set(this.m_driftVelocity)
    own.m_slavePosOffset.set(this.m_slavePosOffset)
    own.m_emissionVelocity.set(this.m_emissionVelocity)
    own.m_emissionVolume.set(this.m_emissionVolume)
    own.m_angleZ.set(this.m_angleZ)
    own.m_angularRateZ.set(this.m_angularRateZ)
    own.m_angularDamping.set(this.m_angularDamping)
    own.m_velDamping.set(this.m_velDamping)
    own.m_lifetime.set(this.m_lifetime)
    own.m_startSize.set(this.m_startSize)
    own.m_startSizeRate.set(this.m_startSizeRate)
    own.m_sizeRate.set(this.m_sizeRate)
    own.m_sizeRateDamping.set(this.m_sizeRateDamping)
    own.m_colorScale.set(this.m_colorScale)
    own.m_burstDelay.set(this.m_burstDelay)
    own.m_burstCount.set(this.m_burstCount)
    own.m_initialDelay.set(this.m_initialDelay)
    this.shareParts(own)
    this.m_isShared = false
  }

  /** This tints all but the first colorKey!!! setFromInt gives 0 to 1 already, and the C++ divides by 255 once more. */
  tintAllColors(tintColor: number): void {
    const rgb = tint
    rgb.setFromInt(tintColor)
    this.ownParts()

    for (let key = 1; key < MAX_KEYFRAMES; ++key) {
      const { color } = this.m_colorKey[key]!
      color.red = fround(color.red * fround(rgb.red / 255))
      color.green = fround(color.green * fround(rgb.green / 255))
      color.blue = fround(color.blue * fround(rgb.blue / 255))
    }
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (xfer.getXferMode() === XferMode.XFER_LOAD) this.ownParts()
    xfer.xferBool(refTo(this, 'm_isOneShot'))
    xfer.xferUser_Ref(refTo(this, 'm_shaderType') as Ref<number>, XferType.Enum)
    xfer.xferUser_Ref(refTo(this, 'm_particleType') as Ref<number>, XferType.Enum)
    xfer.xferAsciiString(refTo(this, 'm_particleTypeName'))

    // angles
    const tempRandom = new GameClientRandomVariable() // for backwards compatibility when we supported x,y
    xferRandomVariable(xfer, tempRandom)
    xferRandomVariable(xfer, tempRandom)
    xferRandomVariable(xfer, this.m_angleZ)

    // angular rate
    xferRandomVariable(xfer, tempRandom)
    xferRandomVariable(xfer, tempRandom)
    xferRandomVariable(xfer, this.m_angularRateZ)

    xferRandomVariable(xfer, this.m_angularDamping)
    xferRandomVariable(xfer, this.m_velDamping)
    xferRandomVariable(xfer, this.m_lifetime)
    xfer.xferUnsignedInt(refTo(this, 'm_systemLifetime'))
    xferRandomVariable(xfer, this.m_startSize)
    xferRandomVariable(xfer, this.m_startSizeRate)
    xferRandomVariable(xfer, this.m_sizeRate)
    xferRandomVariable(xfer, this.m_sizeRateDamping)

    // alpha keys
    for (let i = 0; i < MAX_KEYFRAMES; ++i) {
      xferRandomVariable(xfer, this.m_alphaKey[i]!.var)
      xfer.xferUnsignedInt(refTo(this.m_alphaKey[i]!, 'frame'))
    }

    // color keys
    for (let i = 0; i < MAX_KEYFRAMES; ++i) {
      xfer.xferRGBColor(this.m_colorKey[i]!.color)
      xfer.xferUnsignedInt(refTo(this.m_colorKey[i]!, 'frame'))
    }

    xferRandomVariable(xfer, this.m_colorScale)
    xferRandomVariable(xfer, this.m_burstDelay)
    xferRandomVariable(xfer, this.m_burstCount)
    xferRandomVariable(xfer, this.m_initialDelay)
    xfer.xferCoord3D(this.m_driftVelocity)
    xfer.xferReal(refTo(this, 'm_gravity'))
    xfer.xferAsciiString(refTo(this, 'm_slaveSystemName'))
    xfer.xferCoord3D(this.m_slavePosOffset)
    xfer.xferAsciiString(refTo(this, 'm_attachedSystemName'))

    // emission velocity type, this must come before m_emissionVelocity
    xfer.xferUser_Ref(refTo(this, 'm_emissionVelocityType') as Ref<number>, XferType.Enum)

    // particle priority
    xfer.xferUser_Ref(refTo(this, 'm_priority') as Ref<number>, XferType.Enum)

    // emission velocity
    switch (this.m_emissionVelocityType) {
      case ParticleSystemInfo_EmissionVelocityType.ORTHO:
        xferRandomVariable(xfer, this.m_emissionVelocity.ortho.x)
        xferRandomVariable(xfer, this.m_emissionVelocity.ortho.y)
        xferRandomVariable(xfer, this.m_emissionVelocity.ortho.z)
        break

      case ParticleSystemInfo_EmissionVelocityType.SPHERICAL:
        xferRandomVariable(xfer, this.m_emissionVelocity.spherical.speed)
        break

      case ParticleSystemInfo_EmissionVelocityType.HEMISPHERICAL:
        xferRandomVariable(xfer, this.m_emissionVelocity.hemispherical.speed)
        break

      case ParticleSystemInfo_EmissionVelocityType.CYLINDRICAL:
        xferRandomVariable(xfer, this.m_emissionVelocity.cylindrical.radial)
        xferRandomVariable(xfer, this.m_emissionVelocity.cylindrical.normal)
        break

      case ParticleSystemInfo_EmissionVelocityType.OUTWARD:
        xferRandomVariable(xfer, this.m_emissionVelocity.outward.speed)
        xferRandomVariable(xfer, this.m_emissionVelocity.outward.otherSpeed)
        break
    }

    // emission volume type
    xfer.xferUser_Ref(refTo(this, 'm_emissionVolumeType') as Ref<number>, XferType.Enum)

    // emission volume
    switch (this.m_emissionVolumeType) {
      case ParticleSystemInfo_EmissionVolumeType.POINT:
        // point has no data, it uses the systems position
        break

      case ParticleSystemInfo_EmissionVolumeType.LINE:
        xfer.xferCoord3D(this.m_emissionVolume.line.start)
        xfer.xferCoord3D(this.m_emissionVolume.line.end)
        break

      case ParticleSystemInfo_EmissionVolumeType.BOX:
        xfer.xferCoord3D(this.m_emissionVolume.box.halfSize)
        break

      case ParticleSystemInfo_EmissionVolumeType.SPHERE:
        xfer.xferReal(refTo(this.m_emissionVolume.sphere, 'radius'))
        break

      case ParticleSystemInfo_EmissionVolumeType.CYLINDER:
        xfer.xferReal(refTo(this.m_emissionVolume.cylinder, 'radius'))
        xfer.xferReal(refTo(this.m_emissionVolume.cylinder, 'length'))
        break
    }

    xfer.xferBool(refTo(this, 'm_isEmissionVolumeHollow'))
    xfer.xferBool(refTo(this, 'm_isGroundAligned'))
    xfer.xferBool(refTo(this, 'm_isEmitAboveGroundOnly'))
    xfer.xferBool(refTo(this, 'm_isParticleUpTowardsEmitter'))
    xfer.xferUser_Ref(refTo(this, 'm_windMotion') as Ref<number>, XferType.Enum)
    xfer.xferReal(refTo(this, 'm_windAngle'))
    xfer.xferReal(refTo(this, 'm_windAngleChange'))
    xfer.xferReal(refTo(this, 'm_windAngleChangeMin'))
    xfer.xferReal(refTo(this, 'm_windAngleChangeMax'))
    xfer.xferReal(refTo(this, 'm_windMotionStartAngle'))
    xfer.xferReal(refTo(this, 'm_windMotionStartAngleMin'))
    xfer.xferReal(refTo(this, 'm_windMotionStartAngleMax'))
    xfer.xferReal(refTo(this, 'm_windMotionEndAngle'))
    xfer.xferReal(refTo(this, 'm_windMotionEndAngleMin'))
    xfer.xferReal(refTo(this, 'm_windMotionEndAngleMax'))
    xfer.xferByte(refTo(this, 'm_windMotionMovingToEndAngle'))
  }

  override loadPostProcess(): void {}
}

/** A ParticleSystemTemplate, used by the ParticleSystemManager to instantiate ParticleSystems. */
export class ParticleSystemTemplate extends ParticleSystemInfo {
  /** the parse table for INI definition */
  static readonly m_fieldParseTable: readonly FieldParse<ParticleSystemTemplate>[] = [
    ['Priority', INI.parseIndexList, ParticlePriorityNames, 'm_priority'],
    ['IsOneShot', INI.parseBool, null, 'm_isOneShot'],
    ['Shader', INI.parseIndexList, ParticleShaderTypeNames, 'm_shaderType'],
    ['Type', INI.parseIndexList, ParticleTypeNames, 'm_particleType'],
    ['ParticleName', INI.parseAsciiString, null, 'm_particleTypeName'],
    ...['AngleX', 'AngleY', 'AngularRateX', 'AngularRateY'].map(name => [name, INI.parseGameClientRandomVariable, null, 'm_angleOfDrawable'] as const),
    ['AngleZ', INI.parseGameClientRandomVariable, null, 'm_angleZ'],
    ['AngularRateZ', INI.parseGameClientRandomVariable, null, 'm_angularRateZ'],
    ['AngularDamping', INI.parseGameClientRandomVariable, null, 'm_angularDamping'],
    ['VelocityDamping', INI.parseGameClientRandomVariable, null, 'm_velDamping'],
    ['Gravity', INI.parseReal, null, 'm_gravity'],
    ['SlaveSystem', INI.parseAsciiString, null, 'm_slaveSystemName'],
    ['SlavePosOffset', INI.parseCoord3D, null, 'm_slavePosOffset'],
    ['PerParticleAttachedSystem', INI.parseAsciiString, null, 'm_attachedSystemName'],
    ['Lifetime', INI.parseGameClientRandomVariable, null, 'm_lifetime'],
    ['SystemLifetime', INI.parseUnsignedInt, null, 'm_systemLifetime'],
    ['Size', INI.parseGameClientRandomVariable, null, 'm_startSize'],
    ['StartSizeRate', INI.parseGameClientRandomVariable, null, 'm_startSizeRate'],
    ['SizeRate', INI.parseGameClientRandomVariable, null, 'm_sizeRate'],
    ['SizeRateDamping', INI.parseGameClientRandomVariable, null, 'm_sizeRateDamping'],
    ['Alpha1', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.0'],
    ['Alpha2', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.1'],
    ['Alpha3', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.2'],
    ['Alpha4', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.3'],
    ['Alpha5', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.4'],
    ['Alpha6', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.5'],
    ['Alpha7', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.6'],
    ['Alpha8', ParticleSystemTemplate.parseRandomKeyframe, null, 'm_alphaKey.7'],
    ['Color1', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.0'],
    ['Color2', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.1'],
    ['Color3', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.2'],
    ['Color4', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.3'],
    ['Color5', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.4'],
    ['Color6', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.5'],
    ['Color7', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.6'],
    ['Color8', ParticleSystemTemplate.parseRGBColorKeyframe, null, 'm_colorKey.7'],
    ['ColorScale', INI.parseGameClientRandomVariable, null, 'm_colorScale'],
    ['BurstDelay', INI.parseGameClientRandomVariable, null, 'm_burstDelay'],
    ['BurstCount', INI.parseGameClientRandomVariable, null, 'm_burstCount'],
    ['InitialDelay', INI.parseGameClientRandomVariable, null, 'm_initialDelay'],
    ['DriftVelocity', INI.parseCoord3D, null, 'm_driftVelocity'],
    ['VelocityType', INI.parseIndexList, EmissionVelocityTypeNames, 'm_emissionVelocityType'],
    ['VelOrthoX', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.ortho.x'],
    ['VelOrthoY', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.ortho.y'],
    ['VelOrthoZ', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.ortho.z'],
    ['VelSpherical', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.spherical.speed'],
    ['VelHemispherical', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.hemispherical.speed'],
    ['VelCylindricalRadial', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.cylindrical.radial'],
    ['VelCylindricalNormal', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.cylindrical.normal'],
    ['VelOutward', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.outward.speed'],
    ['VelOutwardOther', INI.parseGameClientRandomVariable, null, 'm_emissionVelocity.outward.otherSpeed'],
    ['VolumeType', INI.parseIndexList, EmissionVolumeTypeNames, 'm_emissionVolumeType'],
    ['VolLineStart', INI.parseCoord3D, null, 'm_emissionVolume.line.start'],
    ['VolLineEnd', INI.parseCoord3D, null, 'm_emissionVolume.line.end'],
    ['VolBoxHalfSize', INI.parseCoord3D, null, 'm_emissionVolume.box.halfSize'],
    ['VolSphereRadius', INI.parseReal, null, 'm_emissionVolume.sphere.radius'],
    ['VolCylinderRadius', INI.parseReal, null, 'm_emissionVolume.cylinder.radius'],
    ['VolCylinderLength', INI.parseReal, null, 'm_emissionVolume.cylinder.length'],
    ['IsHollow', INI.parseBool, null, 'm_isEmissionVolumeHollow'],
    ['IsGroundAligned', INI.parseBool, null, 'm_isGroundAligned'],
    ['IsEmitAboveGroundOnly', INI.parseBool, null, 'm_isEmitAboveGroundOnly'],
    ['IsParticleUpTowardsEmitter', INI.parseBool, null, 'm_isParticleUpTowardsEmitter'],
    ['WindMotion', INI.parseIndexList, WindMotionNames, 'm_windMotion'],
    ['WindAngleChangeMin', INI.parseReal, null, 'm_windAngleChangeMin'],
    ['WindAngleChangeMax', INI.parseReal, null, 'm_windAngleChangeMax'],
    ['WindPingPongStartAngleMin', INI.parseReal, null, 'm_windMotionStartAngleMin'],
    ['WindPingPongStartAngleMax', INI.parseReal, null, 'm_windMotionStartAngleMax'],
    ['WindPingPongEndAngleMin', INI.parseReal, null, 'm_windMotionEndAngleMin'],
    ['WindPingPongEndAngleMax', INI.parseReal, null, 'm_windMotionEndAngleMax'],
    [null, null, null, 0],
  ]

  /** the name of this template */
  declare m_name: string
  /** if non-NULL, use this to create a slave system */
  m_slaveTemplate: ParticleSystemTemplate | null = null

  constructor(name: string) {
    super()
    this.m_name = name
  }

  getName(): string { return this.m_name }
  getFieldParse(): readonly FieldParse<ParticleSystemTemplate>[] { return ParticleSystemTemplate.m_fieldParseTable }

  /** Parse a "random keyframe". The format is "FIELD = low high frame". */
  static parseRandomKeyframe(ini: INI, _instance: unknown, store: Ref<ParticleSystemInfo_RandomKeyframe>, _userData: unknown): void {
    const key = store.value

    const low = INI.scanReal(ini.getNextToken())
    const high = INI.scanReal(ini.getNextToken())
    key.frame = INI.scanUnsignedInt(ini.getNextToken())

    // set the range of the random variable
    key.var.setRange(low, high)
  }

  /** Parse a "color keyframe". The format is "FIELD = R:r G:g B:b frame". */
  static parseRGBColorKeyframe(ini: INI, instance: unknown, store: Ref<RGBColorKeyframe>, _userData: unknown): void {
    const key = store.value

    INI.parseRGBColor(ini, instance, refTo(key, 'color'), null)
    INI.parseUnsignedInt(ini, instance, refTo(key, 'frame'), null)
  }

  /**
   * If returns non-NULL, it is a slave system for use ... the create slaves parameter
   * tells *this* slave system whether or not it should create any slaves itself
   * automatically during its own constructor
   */
  createSlaveSystem(createSlaves = true): ParticleSystem | null {
    if (this.m_slaveTemplate === null && this.m_slaveSystemName !== '') this.m_slaveTemplate = G.TheParticleSystemManager!.findTemplate(this.m_slaveSystemName)

    let slave: ParticleSystem | null = null
    if (this.m_slaveTemplate) slave = G.TheParticleSystemManager!.createParticleSystem(this.m_slaveTemplate, createSlaves)

    return slave
  }
}

/** The static variables of the functions below. */
const point = new Coord3D()
const newVel = new Coord3D()
const newPos = new Coord3D()
const info = new ParticleInfo()
/** What they compute with. */
const disk = new Coord2D()
const along = new Coord3D()
const perp = new Coord3D()
const up = new Coord3D()
const vel = new Coord3D()
const delta = new Coord3D()
const emissionAdjustment = new Coord3D()
const p = new Vector3()
const pr = new Vector3()
const v = new Vector3()
const vr = new Vector3()
const origin = new Vector3(0, 0, 0)
const emitter = new Vector3()
const translation = new Vector3()
const mergeInfo = new ParticleInfo()

/** Whether ParticleSystemManager::xfer writes it. */
const isSaved = (system: ParticleSystem): boolean => !system.isDestroyed() && system.isSaveable()

/** A system that does nothing looks after so many updates at the latest whether that is still there to which it is attached, and one in the shroud whether it is seen again. */
const LONGEST_REST = 32
const REST_IN_SHROUD = 4

/**
 * A particle system, responsible for creating Particles.
 * If a particle system has finished, but still has particles "in the air", it must wait
 * before destroying itself in order to ensure everything can be cleaned up if the system
 * is reset.
 */
export class ParticleSystem extends ParticleSystemInfo {
  m_systemParticlesHead: Particle | null = null
  m_systemParticlesTail: Particle | null = null
  /** Not in the C++: the first of those that are moved here. All behind it are, too. */
  m_firstHere: Particle | null = null
  /** current count of particles for this system */
  m_particleCount: number = 0
  /** unique id given to this system from the particle system manager */
  declare m_systemID: ParticleSystemID
  /** if non-zero, system is parented to this Drawable */
  m_attachedToDrawableID: DrawableID = DrawableID.INVALID_DRAWABLE_ID
  /** if non-zero, system is parented to this Object */
  m_attachedToObjectID: ObjectID = ObjectID.INVALID_ID
  /** local orientation & position of system */
  m_localTransform: Matrix3D = new Matrix3D(true)
  /** composite transform of parent Drawable and local */
  m_transform: Matrix3D = new Matrix3D(true)
  /** when zero, emit a particle burst */
  m_burstDelayLeft: number = 0
  /** decremented until zero */
  declare m_delayLeft: number
  /** timestamp when this particle system was (re)started */
  declare m_startTimestamp: number
  /** lifetime remaining for entire particle system */
  declare m_systemLifetimeLeft: number
  /** increments each time it is aggigned to each new particle so that each particle gets an ever greater number */
  m_personalityStore: number = 0
  /** For a system that wants to make particles start bigger and bigger.  StartSizeRate */
  m_accumulatedSizeBonus: number = 0
  /** scalar value multiplied by all velocity parameters */
  m_velCoeff: Coord3D = new Coord3D(1, 1, 1)
  /** scalar value multiplied by burst count */
  m_countCoeff: number = 1
  /** scalar value multiplied by burst delay */
  m_delayCoeff: number = 1
  /** scalar value multiplied by initial size */
  m_sizeCoeff: number = 1
  /** this is the position to emit at. */
  m_pos: Coord3D = new Coord3D()
  /** this is the previous position we emitted at. */
  m_lastPos: Coord3D = new Coord3D()
  /** if non-NULL, another system this one has control of */
  m_slaveSystem: ParticleSystem | null = null
  m_slaveSystemID: ParticleSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  /** if non-NULL, the system that controls this one */
  m_masterSystem: ParticleSystem | null = null
  m_masterSystemID: ParticleSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  /** the template this system was constructed from */
  declare m_template: ParticleSystemTemplate
  /** if non-NULL, this system is controlled by this particle */
  m_controlParticle: Particle | null = null
  /** if true, the matrix can be ignored */
  m_isLocalIdentity: boolean = true
  /** if true, the matrix can be ignored */
  m_isIdentity: boolean = true
  /** System has infinite lifetime */
  declare m_isForever: boolean
  /** if stopped, do not emit particles */
  m_isStopped: boolean = false
  /** are we destroyed and waiting for particles to die */
  m_isDestroyed: boolean = false
  /** true if this system hasn't been drawn before. */
  m_isFirstPos: boolean = true
  /** true if this system should be saved/loaded */
  m_isSaveable: boolean = true
  /** true if this system is already in world space. */
  m_skipParentXfrm: boolean = false
  /** Not in the C++: its place in the list of the manager. */
  m_slot = -1
  /** Not in the C++: the number of the last update before it fell asleep, or 0. ParticleSystemManager.update */
  private m_asleepSince = 0
  private m_isInShroud = false
  /** Of getRow, while it sleeps, and DrawableTable.closings at that time */
  private m_row = -1
  private m_rowsAreOf = 0

  /** Read particle system properties from given file */
  constructor(sysTemplate: ParticleSystemTemplate, id: ParticleSystemID, createSlaves: boolean) {
    super(sysTemplate)
    this.m_template = sysTemplate
    this.m_systemID = id

    this.m_gravity = sysTemplate.m_gravity

    const low = sysTemplate.m_colorScale.getMinimumValue()
    const hi = sysTemplate.m_colorScale.getMaximumValue()
    this.m_colorScale = new GameClientRandomVariable()
    this.m_colorScale.setRange(fround(low / 255), fround(hi / 255))
    this.m_initialDelay = NO_DELAY

    this.m_isOneShot = sysTemplate.m_isOneShot

    this.m_delayLeft = REAL_TO_UNSIGNEDINT(sysTemplate.m_initialDelay.getValue())

    this.m_startTimestamp = G.TheGameClient!.getFrame()
    this.m_systemLifetimeLeft = sysTemplate.m_systemLifetime
    this.m_isForever = !sysTemplate.m_systemLifetime

    this.m_priority = sysTemplate.m_priority

    this.m_emissionVelocityType = sysTemplate.m_emissionVelocityType

    this.m_emissionVolumeType = sysTemplate.m_emissionVolumeType

    this.m_isEmissionVolumeHollow = sysTemplate.m_isEmissionVolumeHollow
    this.m_isGroundAligned = sysTemplate.m_isGroundAligned
    this.m_isEmitAboveGroundOnly = sysTemplate.m_isEmitAboveGroundOnly
    this.m_isParticleUpTowardsEmitter = sysTemplate.m_isParticleUpTowardsEmitter

    this.m_windMotion = sysTemplate.m_windMotion
    this.m_windAngleChange = sysTemplate.m_windAngleChange
    this.m_windAngleChangeMin = sysTemplate.m_windAngleChangeMin
    this.m_windAngleChangeMax = sysTemplate.m_windAngleChangeMax
    this.m_windMotionStartAngleMin = sysTemplate.m_windMotionStartAngleMin
    this.m_windMotionStartAngleMax = sysTemplate.m_windMotionStartAngleMax
    this.m_windMotionEndAngleMin = sysTemplate.m_windMotionEndAngleMin
    this.m_windMotionEndAngleMax = sysTemplate.m_windMotionEndAngleMax
    this.m_windMotionMovingToEndAngle = sysTemplate.m_windMotionMovingToEndAngle
    this.m_windMotionStartAngle = GameClientRandomValueReal(this.m_windMotionStartAngleMin, this.m_windMotionStartAngleMax)
    this.m_windMotionEndAngle = GameClientRandomValueReal(this.m_windMotionEndAngleMin, this.m_windMotionEndAngleMax)
    this.m_windAngle = GameClientRandomValueReal(this.m_windMotionStartAngle, this.m_windMotionEndAngle)

    this.m_shaderType = sysTemplate.m_shaderType

    this.m_particleType = sysTemplate.m_particleType
    this.m_particleTypeName = sysTemplate.m_particleTypeName

    // set up slave particle system, if any
    if (createSlaves) {
      const slaveSystem = sysTemplate.createSlaveSystem()

      if (slaveSystem) {
        this.setSlave(slaveSystem)
        slaveSystem.setMaster(this)
      }
    }

    this.m_attachedSystemName = sysTemplate.m_attachedSystemName

    G.TheParticleSystemManager!.friend_addParticleSystem(this)
  }

  /** The destructor: destroy particle system and all of its particles. The C++'s function `destroy` is destroy_ParticleSystem. */
  override destroy(): void {
    // tell any of our slave systems that we are going away
    if (this.m_slaveSystem) {
      this.m_slaveSystem.setMaster(null)
      this.setSlave(null)
    }

    // tell any master system that *we* are going away
    if (this.m_masterSystem) {
      this.m_masterSystem.setSlave(null)
      this.setMaster(null)
    }

    // destroy all particles "in the air"
    while (this.m_systemParticlesHead) this.m_systemParticlesHead.destroy()

    this.m_attachedToDrawableID = DrawableID.INVALID_DRAWABLE_ID
    this.m_attachedToObjectID = ObjectID.INVALID_ID

    // if this system was controlled by a particle, detach
    if (this.m_controlParticle) this.m_controlParticle.detachControlledParticleSystem()

    this.m_controlParticle = null

    G.TheParticleSystemManager!.friend_removeParticleSystem(this)
    super.destroy()
  }

  /** get unique system ID */
  getSystemID(): ParticleSystemID { return this.m_systemID }

  /** make this a slave with a master */
  setMaster(master: ParticleSystem | null): void {
    this.wakeUp()
    this.m_masterSystem = master
    this.m_masterSystemID = master ? master.getSystemID() : ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  }

  /** set a slave system for us */
  setSlave(slave: ParticleSystem | null): void {
    this.m_slaveSystem = slave
    this.m_slaveSystemID = slave ? slave.getSystemID() : ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  }
  getSlavePositionOffset(): Coord3D { return this.m_slavePosOffset }

  setSaveable(b: boolean): void {
    this.m_isSaveable = b
    if (this.m_slaveSystem) this.m_slaveSystem.setSaveable(b)
  }
  isSaveable(): boolean { return this.m_isSaveable }

  /** (Re)start a stopped particle system */
  start(): void {
    if (this.m_isStopped) this.wakeUp()
    this.m_isStopped = false
  }

  /** Stop a particle system from emitting */
  stop(): void {
    if (!this.m_isStopped) this.wakeUp()
    this.m_isStopped = true
  }

  /** `destroy` of the C++: stop emitting, wait for all of our particles to die, then destroy self. */
  destroy_ParticleSystem(): void {
    this.wakeUp()
    this.m_isDestroyed = true
    if (this.m_slaveSystem) this.m_slaveSystem.destroy_ParticleSystem() // If we don't it will leak forever.  We are solely responsible for it.
  }
  isDestroyed(): boolean { return this.m_isDestroyed }

  /** So many updates would do nothing but count, and look where that is to which it is attached. */
  getRest(): number {
    if (this.m_firstHere !== null) return 0
    // It is over when the last one in the air dies, which wakes it (removeParticle).
    if (this.m_systemParticlesHead !== null && (this.m_isDestroyed || (!this.m_isForever && this.m_systemLifetimeLeft === 0 && this.m_delayLeft === 0))) return LONGEST_REST
    if (
      !this.m_isForever || this.m_isDestroyed || this.m_delayLeft !== 0 || this.m_masterSystem !== null || this.m_controlParticle !== null ||
      this.m_windMotion !== ParticleSystemInfo_WindMotion.WIND_MOTION_NOT_USED || this.getRow() < 0
    ) return 0
    return this.m_isStopped ? LONGEST_REST : this.m_isInShroud ? REST_IN_SHROUD : this.m_burstDelayLeft
  }
  fallAsleep(now: number): void {
    this.m_asleepSince = now
    this.m_row = this.getRow()
    this.m_rowsAreOf = G.TheGameClient!.m_table.closings
  }
  /** Everything is as if it had been updated all the time. */
  wakeUp(): void {
    if (this.m_asleepSince === 0) return
    // What it was attached to may be gone, and somebody attaches it to the wreck. The row still says where that stood last.
    const row = this.m_rowsAreOf === G.TheGameClient!.m_table.closings ? this.m_row : this.getRow()
    if (row >= 0) G.TheParticleSystemManager!.friend_getLastPlace(this, row, this.m_pos)
    const missed = G.TheParticleSystemManager!.friend_wake(this) - this.m_asleepSince - 1
    this.m_asleepSince = 0
    if (missed > 0 && !this.m_isStopped && !this.m_isInShroud) this.m_burstDelayLeft = Math.max(0, this.m_burstDelayLeft - missed)
  }
  /** In the table of the client, of the drawable that shows to what it is attached */
  private getRow(): number {
    if (this.m_attachedToDrawableID) return G.TheGameClient!.findDrawableByID(this.m_attachedToDrawableID)?.m_row ?? -1
    return (this.m_attachedToObjectID ? G.TheGameLogic!.findObjectByID(this.m_attachedToObjectID)?.getDrawable()?.m_row : null) ?? -1
  }

  /** Get the position of the particle system */
  getPosition(pos: Coord3D | null): void {
    const vec = this.m_localTransform.Get_Translation(translation)
    if (pos) {
      pos.x = vec.X
      pos.y = vec.Y
      pos.z = vec.Z
    }
  }

  /** Set the position of the particle system */
  setPosition(pos: Coord3D | null): void {
    this.m_localTransform.Set_X_Translation(pos!.x)
    this.m_localTransform.Set_Y_Translation(pos!.y)
    this.m_localTransform.Set_Z_Translation(pos!.z)
    this.m_isLocalIdentity = false
  }

  /** Set the system's local transform */
  setLocalTransform(matrix: Matrix3D): void {
    this.m_localTransform.set(matrix)
    this.m_isLocalIdentity = false
  }

  /** Rotate local transform matrix */
  rotateLocalTransformX(x: number): void {
    this.m_localTransform.Rotate_X(x)
    this.m_isLocalIdentity = false
  }
  rotateLocalTransformY(y: number): void {
    this.m_localTransform.Rotate_Y(y)
    this.m_isLocalIdentity = false
  }
  rotateLocalTransformZ(z: number): void {
    this.m_localTransform.Rotate_Z(z)
    this.m_isLocalIdentity = false
  }

  /** disable transforming particle system with parent matrix. */
  setSkipParentXfrm(enable: boolean): void { this.m_skipParentXfrm = enable }

  /** get the drift velocity of the system */
  getDriftVelocity(): Coord3D { return this.m_driftVelocity }

  /** Attach this particle system to a Drawable */
  attachToDrawable(draw: Drawable | null): void {
    this.wakeUp()
    if (draw) this.m_attachedToDrawableID = draw.getID()
    else this.m_attachedToDrawableID = DrawableID.INVALID_DRAWABLE_ID
  }
  getAttachedDrawable(): DrawableID { return this.m_attachedToDrawableID }

  /** Attach this particle system to an Object */
  attachToObject(obj: Object | null): void {
    this.wakeUp()
    if (obj) this.m_attachedToObjectID = obj.getID()
    else this.m_attachedToObjectID = ObjectID.INVALID_ID
  }
  getAttachedObject(): ObjectID { return this.m_attachedToObjectID }

  /** set the velocity multiplier coefficient */
  setVelocityMultiplier(value: Coord3D): void { this.m_velCoeff.set(value) }

  setBurstCountMultiplier(value: number): void { this.m_countCoeff = value }

  setSizeMultiplier(value: number): void { this.m_sizeCoeff = value }

  /** Force a burst of particles to be emitted immediately. */
  trigger(): void {
    this.wakeUp()
    this.m_burstDelayLeft = 0
    this.m_delayLeft = 0
  }

  setInitialDelay(delay: number): void {
    this.wakeUp()
    this.m_delayLeft = delay
  }

  /** return the name of the particles */
  getParticleTypeName(): string { return this.m_particleTypeName }
  isUsingDrawables(): boolean { return this.m_particleType === ParticleSystemInfo_ParticleType.DRAWABLE }
  isUsingStreak(): boolean { return this.m_particleType === ParticleSystemInfo_ParticleType.STREAK }
  getVolumeParticleDepth(): number { return this.m_particleType === ParticleSystemInfo_ParticleType.VOLUME_PARTICLE ? OPTIMUM_VOLUME_PARTICLE_DEPTH : 0 }

  shouldBillboard(): boolean { return !this.m_isGroundAligned }

  getShaderType(): ParticleSystemInfo_ParticleShaderType { return this.m_shaderType }

  /** not the particle life, the system!... Lorenzen */
  setSystemLifetime(frames: number): void {
    this.wakeUp()
    this.m_systemLifetimeLeft = frames
  }
  setLifetimeRange(min: number, max: number): void {
    this.ownParts()
    this.m_lifetime.setRange(min, max)
  }

  /** set control particle */
  setControlParticle(p: Particle | null): void {
    this.wakeUp()
    this.m_controlParticle = p
  }
  /** called when the particle this system is controlled by dies */
  detachControlParticle(_p: Particle): void { this.m_controlParticle = null }

  /** get the template used to create this system */
  getTemplate(): ParticleSystemTemplate { return this.m_template }

  getFirstParticle(): Particle | null { return this.m_systemParticlesHead }
  getParticleCount(): number { return this.m_particleCount }

  // Access to dynamically changing part of a particle system.
  setEmissionVolumeSphereRadius(newRadius: number): void {
    if (this.m_emissionVolumeType !== ParticleSystemInfo_EmissionVolumeType.SPHERE) return
    this.ownParts()
    this.m_emissionVolume.sphere.radius = newRadius
  }
  setEmissionVolumeCylinderRadius(newRadius: number): void {
    if (this.m_emissionVolumeType !== ParticleSystemInfo_EmissionVolumeType.CYLINDER) return
    this.ownParts()
    this.m_emissionVolume.cylinder.radius = newRadius
  }
  getEmisionVolumeType(): ParticleSystemInfo_EmissionVolumeType { return this.m_emissionVolumeType }
  getPriority(): ParticlePriorityType { return this.m_priority }

  // Access to wind motoin
  getWindAngle(): number { return this.m_windAngle }
  getWindMotion(): ParticleSystemInfo_WindMotion { return this.m_windMotion }

  /** Compute a random point on a unit sphere. The density of random points generated is not uniform within the sphere */
  computePointOnUnitSphere(): Coord3D {
    do {
      point.x = GameClientRandomValueReal(-1, 1)
      point.y = GameClientRandomValueReal(-1, 1)
      point.z = GameClientRandomValueReal(-1, 1)
    } while (point.x === 0 && point.y === 0 && point.z === 0)

    point.normalize()

    return point
  }

  /** Compute a velocity vector based on emission properties */
  computeParticleVelocity(pos: Coord3D): Coord3D {
    switch (this.m_emissionVelocityType) {
      case ParticleSystemInfo_EmissionVelocityType.ORTHO:
        newVel.x = this.m_emissionVelocity.ortho.x.getValue()
        newVel.y = this.m_emissionVelocity.ortho.y.getValue()
        newVel.z = this.m_emissionVelocity.ortho.z.getValue()
        break

      case ParticleSystemInfo_EmissionVelocityType.CYLINDRICAL: {
        const radialSpeed = this.m_emissionVelocity.cylindrical.radial.getValue()

        const angle = GameClientRandomValueReal(0, fround(2 * PI))
        newVel.x = fround(radialSpeed * Cos(angle))
        newVel.y = fround(radialSpeed * Sin(angle))

        newVel.z = this.m_emissionVelocity.cylindrical.normal.getValue()
        break
      }

      // "outward" velocity is directed along the surface normal of the emission volume
      case ParticleSystemInfo_EmissionVelocityType.OUTWARD: {
        const speed = this.m_emissionVelocity.outward.speed.getValue()
        const otherSpeed = this.m_emissionVelocity.outward.otherSpeed.getValue()
        // The C++ takes the system's position away from `pos` in the next cases, and has it at 0, 0, 0.

        switch (this.m_emissionVolumeType) {
          case ParticleSystemInfo_EmissionVolumeType.CYLINDER:
            disk.x = pos.x
            disk.y = pos.y
            disk.normalize()

            newVel.x = fround(speed * disk.x)
            newVel.y = fround(speed * disk.y)
            newVel.z = otherSpeed
            break

          case ParticleSystemInfo_EmissionVolumeType.BOX:
          case ParticleSystemInfo_EmissionVolumeType.SPHERE:
            newVel.set(pos)
            newVel.normalize()

            newVel.x = fround(newVel.x * speed)
            newVel.y = fround(newVel.y * speed)
            newVel.z = fround(newVel.z * speed)
            break

          case ParticleSystemInfo_EmissionVolumeType.LINE: {
            // unit vector along line direction
            const { start, end } = this.m_emissionVolume.line
            along.x = fround(end.x - start.x)
            along.y = fround(end.y - start.y)
            along.z = fround(end.z - start.z)
            along.normalize()

            // perp: unit vector perpendicular to the along/up plane, up: unit vector in the up direction (Z)
            up.x = 0
            up.y = 0
            up.z = 1
            Coord3D.crossProduct(up, along, perp)
            Coord3D.crossProduct(along, perp, up)

            // "speed" is in 'horizontal' plane, and "otherSpeed" is 'vertical'
            newVel.x = fround(fround(speed * perp.x) + fround(otherSpeed * up.x))
            newVel.y = fround(fround(speed * perp.y) + fround(otherSpeed * up.y))
            newVel.z = fround(fround(speed * perp.z) + fround(otherSpeed * up.z))
            break
          }

          case ParticleSystemInfo_EmissionVolumeType.POINT:
            vel.set(this.computePointOnUnitSphere())

            newVel.x = fround(speed * vel.x)
            newVel.y = fround(speed * vel.y)
            newVel.z = fround(speed * vel.z)
            break
        }

        break
      }

      case ParticleSystemInfo_EmissionVelocityType.SPHERICAL: {
        const speed = this.m_emissionVelocity.spherical.speed.getValue()
        vel.set(this.computePointOnUnitSphere())

        newVel.x = fround(speed * vel.x)
        newVel.y = fround(speed * vel.y)
        newVel.z = fround(speed * vel.z)
        break
      }

      case ParticleSystemInfo_EmissionVelocityType.HEMISPHERICAL: {
        const speed = this.m_emissionVelocity.spherical.speed.getValue()

        do {
          vel.x = GameClientRandomValueReal(-1, 1)
          vel.y = GameClientRandomValueReal(-1, 1)
          vel.z = GameClientRandomValueReal(0, 1)
        } while (vel.x === 0 && vel.y === 0 && vel.z === 0)

        vel.normalize()

        newVel.x = fround(speed * vel.x)
        newVel.y = fround(speed * vel.y)
        newVel.z = fround(speed * vel.z)
        break
      }

      default:
        newVel.x = 0
        newVel.y = 0
        newVel.z = 0
        break
    }

    // scale the velocity by the velocity multiplier
    newVel.x = fround(newVel.x * fround(this.m_velCoeff.x * fround(0.5 + fround(G.TheWritableGlobalData!.m_particleScale / 2))))
    newVel.y = fround(newVel.y * fround(this.m_velCoeff.y * fround(0.5 + fround(G.TheWritableGlobalData!.m_particleScale / 2))))
    newVel.z = fround(newVel.z * fround(this.m_velCoeff.z * fround(0.5 + fround(G.TheWritableGlobalData!.m_particleScale / 2))))

    return newVel
  }

  /** Compute a position based on emission properties */
  computeParticlePosition(): Coord3D {
    switch (this.m_emissionVolumeType) {
      case ParticleSystemInfo_EmissionVolumeType.CYLINDER: {
        const angle = GameClientRandomValueReal(0, fround(2 * PI))
        let radius: number

        if (this.m_isEmissionVolumeHollow) radius = this.m_emissionVolume.cylinder.radius
        else radius = GameClientRandomValueReal(0, this.m_emissionVolume.cylinder.radius)

        newPos.x = fround(radius * Cos(angle))
        newPos.y = fround(radius * Sin(angle))

        const halfLength = fround(this.m_emissionVolume.cylinder.length / 2)
        newPos.z = GameClientRandomValueReal(-halfLength, halfLength)

        break
      }

      case ParticleSystemInfo_EmissionVolumeType.SPHERE: {
        let radius: number

        if (this.m_isEmissionVolumeHollow) radius = this.m_emissionVolume.sphere.radius
        else radius = GameClientRandomValueReal(0, this.m_emissionVolume.sphere.radius)

        newPos.set(this.computePointOnUnitSphere())

        newPos.x = fround(newPos.x * radius)
        newPos.y = fround(newPos.y * radius)
        newPos.z = fround(newPos.z * radius)

        break
      }

      case ParticleSystemInfo_EmissionVolumeType.BOX: {
        const { halfSize } = this.m_emissionVolume.box
        if (this.m_isEmissionVolumeHollow) {
          // determine which side to generate on.
          // 0 is bottom, 3 is top,
          // 1 is left , 4 is right
          // 2 is front, 5 is right back
          const side = GameClientRandomValue(0, 6)
          if (side % 3 === 0) {
            // generate X, Y
            newPos.x = GameClientRandomValueReal(-halfSize.x, halfSize.x)
            newPos.y = GameClientRandomValueReal(-halfSize.y, halfSize.y)
            if (side === 0) newPos.z = -halfSize.z
            else newPos.z = halfSize.z
          } else if (side % 3 === 1) {
            // generate Y, Z
            newPos.y = GameClientRandomValueReal(-halfSize.y, halfSize.y)
            newPos.z = GameClientRandomValueReal(-halfSize.z, halfSize.z)
            if (side === 1) newPos.x = -halfSize.x
            else newPos.x = halfSize.y
          } else if (side % 3 === 2) {
            // generate X, Z
            newPos.x = GameClientRandomValueReal(-halfSize.x, halfSize.x)
            newPos.z = GameClientRandomValueReal(-halfSize.z, halfSize.z)
            if (side === 2) newPos.y = -halfSize.y
            else newPos.y = halfSize.y
          }
        } else {
          newPos.x = GameClientRandomValueReal(-halfSize.x, halfSize.x)
          newPos.y = GameClientRandomValueReal(-halfSize.y, halfSize.y)
          newPos.z = GameClientRandomValueReal(-halfSize.z, halfSize.z)
          break
        }
      }
      // The C++ has the `break` in the wrong place: a hollow box goes on here, and its particles stand on the line from its corner to its middle.

      case ParticleSystemInfo_EmissionVolumeType.LINE: {
        const { start, end } = this.m_emissionVolume.line

        delta.x = fround(end.x - start.x)
        delta.y = fround(end.y - start.y)
        delta.z = fround(end.z - start.z)

        const t = GameClientRandomValueReal(0, 1)

        newPos.x = fround(start.x + fround(t * delta.x))
        newPos.y = fround(start.y + fround(t * delta.y))
        newPos.z = fround(start.z + fround(t * delta.z))
        break
      }

      case ParticleSystemInfo_EmissionVolumeType.POINT:
      default:
        newPos.x = 0
        newPos.y = 0
        newPos.z = 0
        break
    }
    newPos.x = fround(newPos.x * fround(0.5 + fround(G.TheWritableGlobalData!.m_particleScale / 2)))
    newPos.y = fround(newPos.y * fround(0.5 + fround(G.TheWritableGlobalData!.m_particleScale / 2)))
    newPos.z = fround(newPos.z * fround(0.5 + fround(G.TheWritableGlobalData!.m_particleScale / 2)))
    return newPos
  }

  /** Factory method for particles. */
  createParticle(info: ParticleInfo, priority: ParticlePriorityType, forceCreate = false): Particle | null {
    //
    // if we aren't absolutely forcing this particle to be created (which is needed when
    // loading and creating particle systems from the save games) we need to check a few
    // restrictions before this particle can really be created
    //
    if (forceCreate === false) {
      if (G.TheWritableGlobalData!.m_useFX === false) return null

      //
      // Check if particle is below priorities we allow for this FPS or if it being skipped because
      // all particesl are being skipped (excluding special fps independent particles at
      // getMinDynamicParticleSkipPriority())
      //
      if (
        priority < G.TheGameLODManager!.getMinDynamicParticlePriority() ||
        (priority < G.TheGameLODManager!.getMinDynamicParticleSkipPriority() && G.TheGameLODManager!.isParticleSkipped())
      ) return null

      if (
        this.getParticleCount() > 0 && priority === ParticlePriorityType.AREA_EFFECT && this.m_isGroundAligned &&
        G.TheParticleSystemManager!.getFieldParticleCount() > G.TheWritableGlobalData!.m_maxFieldParticleCount >>> 0
      ) return null

      // ALWAYS_RENDER particles are exempt from all count limits, and are always created, regardless of LOD issues.
      if (priority !== ParticlePriorityType.ALWAYS_RENDER) {
        const numInExcess = (G.TheParticleSystemManager!.getParticleCount() - G.TheWritableGlobalData!.m_maxParticleCount) | 0
        if (numInExcess > 0) {
          if (G.TheParticleSystemManager!.removeOldestParticles(numInExcess, priority) !== numInExcess) return null // could not remove enough particles, don't create new stuff
        }

        if (G.TheWritableGlobalData!.m_maxParticleCount === 0) return null
      }
    }

    return new Particle(this, info)
  }

  /**
   * Generate a new, random set of ParticleInfo. It is the same object each time.
   * particleNum and particleCount are used to get 'tween frame particles emitted in the correct
   * place. (jkmcd)
   */
  generateParticleInfo(particleNum: number, particleCount: number): ParticleInfo {
    if (particleCount === 0) return info

    // NOTE: position MUST be computed before velocity, in case OUTWARD velocity is
    // specified, which must know where the particle is in space.
    info.m_pos.set(this.computeParticlePosition())
    info.m_vel.set(this.computeParticleVelocity(info.m_pos))

    // transform the position and velocity, if necessary
    if (this.m_isIdentity === false) {
      // transform particle position to world coordinates
      // emissionAdjustment is the adjustment for inter-frame emission
      if (this.m_isFirstPos) {
        this.m_lastPos.set(this.m_pos)
        this.m_isFirstPos = false
      }

      emissionAdjustment.x = fround(fround(1 - fround(INT_TO_REAL(particleNum) / fround(particleCount))) * fround(this.m_pos.x - this.m_lastPos.x))
      emissionAdjustment.y = fround(fround(1 - fround(INT_TO_REAL(particleNum) / fround(particleCount))) * fround(this.m_pos.y - this.m_lastPos.y))
      emissionAdjustment.z = fround(fround(1 - fround(INT_TO_REAL(particleNum) / fround(particleCount))) * fround(this.m_pos.z - this.m_lastPos.z))

      p.X = info.m_pos.x
      p.Y = info.m_pos.y
      p.Z = info.m_pos.z

      this.m_transform.mulVector3(p, pr)

      info.m_pos.x = fround(pr.X - emissionAdjustment.x)
      info.m_pos.y = fround(pr.Y - emissionAdjustment.y)
      info.m_pos.z = fround(pr.Z - emissionAdjustment.z)

      // transform particle velocity to world coordinates
      v.X = info.m_vel.x
      v.Y = info.m_vel.y
      v.Z = info.m_vel.z

      Matrix3D.Rotate_Vector(this.m_transform, v, vr)

      info.m_vel.x = vr.X
      info.m_vel.y = vr.Y
      info.m_vel.z = vr.Z
    }

    info.m_velDamping = this.m_velDamping.getValue()
    info.m_angularDamping = this.m_angularDamping.getValue()

    info.m_angleZ = this.m_angleZ.getValue()
    info.m_angularRateZ = this.m_angularRateZ.getValue()

    info.m_lifetime = REAL_TO_UNSIGNEDINT(this.m_lifetime.getValue())

    info.m_size = fround(fround(this.m_startSize.getValue() * this.m_sizeCoeff) * G.TheWritableGlobalData!.m_particleScale)
    info.m_sizeRate = fround(fround(this.m_sizeRate.getValue() * this.m_sizeCoeff) * G.TheWritableGlobalData!.m_particleScale)
    info.m_sizeRateDamping = this.m_sizeRateDamping.getValue()

    // Keeping a running tally makes each successive particle spawned start a bit bigger (or smaller).
    info.m_size = fround(info.m_size + this.m_accumulatedSizeBonus)
    this.m_accumulatedSizeBonus = fround(this.m_accumulatedSizeBonus + this.m_startSizeRate.getValue())
    if (this.m_accumulatedSizeBonus !== 0) this.m_accumulatedSizeBonus = this.m_accumulatedSizeBonus < MAX_SIZE_BONUS ? this.m_accumulatedSizeBonus : MAX_SIZE_BONUS

    for (let i = 0; i < MAX_KEYFRAMES; i++) {
      info.m_alphaKey[i]!.value = this.m_alphaKey[i]!.var.getValue()
      info.m_alphaKey[i]!.frame = this.m_alphaKey[i]!.frame
      info.m_colorKey[i]!.set(this.m_colorKey[i]!)
    }

    info.m_colorScale = this.m_colorScale.getValue()
    this.m_transform.mulVector3(origin, emitter)
    info.m_emitterPos.x = emitter.X
    info.m_emitterPos.y = emitter.Y
    info.m_emitterPos.z = emitter.Z
    info.m_particleUpTowardsEmitter = this.m_isParticleUpTowardsEmitter

    info.m_windRandomness = GameClientRandomValueReal(fround(0.7), fround(1.3))

    return info
  }

  /** Update this particle system, potentially generating new particles. Return false if dead. */
  update(localPlayerIndex: number): boolean {
    if (G.TheWritableGlobalData!.m_useFX === false) return false

    // do initial delay ... note, this currently delays the lifetime
    if (this.m_delayLeft) {
      --this.m_delayLeft

      // system actually "starts" once initial delay is over
      if (this.m_delayLeft === 0) this.m_startTimestamp = G.TheGameClient!.getFrame()

      return true
    }

    // update the wind motion
    if (this.m_windMotion !== ParticleSystemInfo_WindMotion.WIND_MOTION_NOT_USED) this.updateWindMotion()

    // if this system is attached to a Drawable/Object, update the current transform
    // matrix so generated particles' are relative to the parent Drawable's
    // position and orientation
    let parentXfrm: Matrix3D | null = null
    let isShrouded = false
    /** Whether this one is shrouded is asked when it counts: most systems emit nothing more. */
    let shroudedObject: Object | null = null

    if (this.m_attachedToDrawableID) {
      const attachedTo = G.TheGameClient!.findDrawableByID(this.m_attachedToDrawableID)

      if (attachedTo) {
        if (attachedTo.getFullyObscuredByShroud()) isShrouded = true

        parentXfrm = attachedTo.getTransformMatrix()

        this.m_lastPos.set(this.m_pos)
        this.m_pos.set(attachedTo.getPosition())
      } else {
        // Drawable has been destroyed - lose our attachment to it
        this.m_attachedToDrawableID = DrawableID.INVALID_DRAWABLE_ID

        // destroy ourselves
        this.destroy_ParticleSystem()
      }
    } else if (this.m_attachedToObjectID) {
      const objectAttachedTo = G.TheGameLogic!.findObjectByID(this.m_attachedToObjectID)

      if (objectAttachedTo) {
        shroudedObject = objectAttachedTo
        const draw = objectAttachedTo.getDrawable()
        if (draw) parentXfrm = draw.getTransformMatrix()
        else parentXfrm = objectAttachedTo.getTransformMatrix()

        this.m_lastPos.set(this.m_pos)
        this.m_pos.set(objectAttachedTo.getPosition())
      } else {
        // Drawable has been destroyed - lose our attachment to it
        this.m_attachedToObjectID = ObjectID.INVALID_ID

        // destroy ourselves
        this.destroy_ParticleSystem()
      }
    }

    // Only new particles ask for the matrix, those of this system or, if it is a slave, those of its master. Most systems wait for their next burst or have had their last one.
    const needsTransform = this.m_masterSystem !== null || (
      !this.m_isDestroyed && !this.m_isStopped && this.m_burstDelayLeft === 0 && (this.m_isForever || this.m_systemLifetimeLeft > 0))

    if (parentXfrm) {
      if (needsTransform) {
        // this particle system is already in world space so no need to apply parent xform.
        if (this.m_skipParentXfrm) this.m_transform.set(this.m_localTransform)
        // if system has its own local transform, concatenate them
        else if (this.m_isLocalIdentity === false) this.m_transform.mul(parentXfrm, this.m_localTransform)
        else this.m_transform.set(parentXfrm)
      }

      this.m_isIdentity = false
    } else if (this.m_isLocalIdentity === false) {
      if (needsTransform) this.m_transform.set(this.m_localTransform)
      this.m_isIdentity = false
    } else this.m_isIdentity = true

    // if we are controlled by a particle, its position is local origin
    if (this.m_controlParticle) {
      const controlPos = this.m_controlParticle.getPosition()
      this.m_transform.Set_X_Translation(controlPos.x)
      this.m_transform.Set_Y_Translation(controlPos.y)
      this.m_transform.Set_Z_Translation(controlPos.z)
      this.m_isIdentity = false
      this.m_lastPos.set(this.m_pos)
      this.m_pos.set(controlPos)
    }

    //
    // Generate new particles if the system hasn't been 'stopped' or 'destroyed'
    // If we are a slave system, do not generate particles ourselves - our master will force us to
    //
    this.m_isInShroud = isShrouded
    if (this.m_isDestroyed === false) {
      if (this.m_isForever || (this.m_isForever === false && this.m_systemLifetimeLeft > 0)) {
        if (this.m_isStopped === false && this.m_masterSystem === null && shroudedObject) {
          this.m_isInShroud = isShrouded = shroudedObject.getShroudedStatus(localPlayerIndex) >= ObjectShroudStatus.OBJECTSHROUD_FOGGED
        }
        if (!isShrouded && this.m_isStopped === false && this.m_masterSystem === null) {
          if (this.m_burstDelayLeft === 0) {
            const priority = this.getPriority()

            // emit a burst of particles
            let count = REAL_TO_INT(this.m_burstCount.getValue())

            count = Math.min(REAL_TO_INT(fround(fround(count) * this.m_countCoeff)), MOST_IN_A_BURST)

            for (let i = 0; i < count; i++) {
              // generate this particle's unique attributes
              const info = this.generateParticleInfo(i, count)
              if (!this.m_isEmitAboveGroundOnly || info.m_pos.z >= G.TheTerrainLogic!.getGroundHeight(info.m_pos.x, info.m_pos.y)) {
                // actually create a particle
                const p = this.createParticle(info, priority)
                if (p === null) continue

                if (this.m_attachedSystemName !== '') {
                  const tmp = G.TheParticleSystemManager!.findTemplate(this.m_attachedSystemName)
                  if (tmp) {
                    const sys = G.TheParticleSystemManager!.createParticleSystem(tmp, true)!
                    sys.setControlParticle(p)
                    p.controlParticleSystem(sys)
                  }
                }

                // create a slave particle, if necessary
                if (this.m_slaveSystem) {
                  const mergeInfo = ParticleSystem.mergeRelatedParticleSystems(this, this.m_slaveSystem, false)

                  // create slaved particle
                  this.m_slaveSystem.createParticle(mergeInfo, priority)
                }
              }
            }

            // compute next burst delay
            this.m_burstDelayLeft = REAL_TO_UNSIGNEDINT(this.m_burstDelay.getValue())
            this.m_burstDelayLeft = REAL_TO_UNSIGNEDINT(fround(fround(this.m_burstDelayLeft) * this.m_delayCoeff))
          } else this.m_burstDelayLeft--
        } // end if stopped check
      } // end if system lifetime check
    } // end if is destroyed

    //
    // Update all particles in the system
    //
    let p = this.m_firstHere
    while (p) {
      if (p.update(this.m_gravity) === false) {
        const oldParticle: Particle = p
        p = p.m_systemNext
        oldParticle.destroy()
      } else p = p.m_systemNext
    }

    //
    // If we have been "destroyed", wait for all of our particles to die off,
    // then destroy ourselves (return false).
    //
    if (this.m_isDestroyed && !this.m_systemParticlesHead) return false

    // monitor particle system lifetime
    if (this.m_isForever === false) {
      // decrement lifetime if not zero
      if (this.m_systemLifetimeLeft) this.m_systemLifetimeLeft--

      // if there are still particles "in the air", don't destroy yet
      if (this.getParticleCount()) return true

      // check if time is up
      if (this.m_systemLifetimeLeft === 0) return false
    }

    return true
  }

  /** Update the wind motion */
  updateWindMotion(): void {
    switch (this.m_windMotion) {
      case ParticleSystemInfo_WindMotion.WIND_MOTION_PING_PONG: {
        const startAngle = this.m_windMotionStartAngle
        const endAngle = this.m_windMotionEndAngle

        // how big is the total angle span. This only works when start angle is less than end angle
        const totalSpan = fround(endAngle - startAngle)
        const halfSpan = fround(totalSpan / 2)

        // given our current angle ... how far away from the "center" of the span are we
        const diffFromCenter = Math.abs(fround(fround(halfSpan - this.m_windAngle) + startAngle))

        //
        // given our distance from the center ... we need to compute how much we will change
        // the angle.  When we are closer to the center we change it faster (more), and when
        // we are near the edges we change is slower (less)
        //
        let change = fround(fround(1 - fround(diffFromCenter / halfSpan)) * this.m_windAngleChange)

        // we will always change a little bit
        const MINIMUM_CHANGE = fround(0.005) // lower #'s have softer swings at the edge angles
        if (change < MINIMUM_CHANGE) change = MINIMUM_CHANGE

        //
        // if we are moving toward the end angle we add the change, if we're moving away
        // from it we subtract it
        //
        if (this.m_windMotionMovingToEndAngle) {
          // add angle
          this.m_windAngle = fround(this.m_windAngle + change)

          // see if we're at the end and should switch directions
          if (this.m_windAngle >= endAngle) {
            // change directions
            this.m_windMotionMovingToEndAngle = 0

            // pick a new change delta
            this.m_windAngleChange = GameClientRandomValueReal(this.m_windAngleChangeMin, this.m_windAngleChangeMax)

            // pick new start and end angles
            this.m_windMotionStartAngle = GameClientRandomValueReal(this.m_windMotionStartAngleMin, this.m_windMotionStartAngleMax)
            this.m_windMotionEndAngle = GameClientRandomValueReal(this.m_windMotionEndAngleMin, this.m_windMotionEndAngleMax)
          }
        } else {
          // subtract angle
          this.m_windAngle = fround(this.m_windAngle - change)

          // see if we're at the end and should switch directions
          if (this.m_windAngle <= startAngle) {
            // change directions
            this.m_windMotionMovingToEndAngle = 1

            // pick a new change delta
            this.m_windAngleChange = GameClientRandomValueReal(this.m_windAngleChangeMin, this.m_windAngleChangeMax)

            // pick new start and end angles
            this.m_windMotionStartAngle = GameClientRandomValueReal(this.m_windMotionStartAngleMin, this.m_windMotionStartAngleMax)
            this.m_windMotionEndAngle = GameClientRandomValueReal(this.m_windMotionEndAngleMin, this.m_windMotionEndAngleMax)
          }
        }

        break
      }

      case ParticleSystemInfo_WindMotion.WIND_MOTION_CIRCULAR:
        // give us a wind angle change if one hasn't been specifed (this plays nice with the particle editor)
        if (this.m_windAngleChange === 0) this.m_windAngleChange = GameClientRandomValueReal(this.m_windAngleChangeMin, this.m_windAngleChangeMax)

        // add to our wind angle
        this.m_windAngle = fround(this.m_windAngle + this.m_windAngleChange)

        // keep in 0 to 2PI range just to keep the numbers safe and sane
        if (this.m_windAngle > TWO_PI) this.m_windAngle = fround(this.m_windAngle - TWO_PI)
        else if (this.m_windAngle < 0) this.m_windAngle = fround(this.m_windAngle + TWO_PI)

        break
    }
  }

  addParticle(particleToAdd: Particle): void {
    if (particleToAdd.m_inSystemList) return

    if (!this.m_systemParticlesHead) {
      this.m_systemParticlesHead = particleToAdd
      G.TheParticleSystemManager!.friend_hasParticles(this, true)
    }
    this.m_firstHere ??= particleToAdd

    if (this.m_systemParticlesTail) {
      this.m_systemParticlesTail.m_systemNext = particleToAdd
      particleToAdd.m_systemPrev = this.m_systemParticlesTail
    } else particleToAdd.m_systemPrev = null

    this.m_systemParticlesTail = particleToAdd
    particleToAdd.m_systemNext = null
    particleToAdd.m_inSystemList = true

    ++this.m_particleCount

    particleToAdd.setPersonality(this.m_personalityStore)
    this.m_personalityStore = (this.m_personalityStore + 1) >>> 0
  }

  /** Remove given particle from the list - ONLY FOR USE BY PARTICLE */
  removeParticle(particleToRemove: Particle): void {
    if (!particleToRemove.m_inSystemList) return

    // remove links from prev & next objs
    if (particleToRemove.m_systemNext) particleToRemove.m_systemNext.m_systemPrev = particleToRemove.m_systemPrev
    if (particleToRemove.m_systemPrev) particleToRemove.m_systemPrev.m_systemNext = particleToRemove.m_systemNext

    // update head & tail if neccessary
    if (particleToRemove === this.m_systemParticlesHead) this.m_systemParticlesHead = particleToRemove.m_systemNext
    if (particleToRemove === this.m_systemParticlesTail) this.m_systemParticlesTail = particleToRemove.m_systemPrev
    if (particleToRemove === this.m_firstHere) this.m_firstHere = particleToRemove.m_systemNext

    particleToRemove.m_systemNext = particleToRemove.m_systemPrev = null
    particleToRemove.m_inSystemList = false
    --this.m_particleCount
    if (!this.m_systemParticlesHead) {
      G.TheParticleSystemManager!.friend_hasParticles(this, false)
      this.wakeUp()
    }
  }

  /** Whether its particles need nobody here once they are born: no wind blows from it, and no system hangs on them. */
  canSendAway(): boolean { return this.m_windMotion === ParticleSystemInfo_WindMotion.WIND_MOTION_NOT_USED && this.m_attachedSystemName === '' }
  /** Gives those that are still moved here away: `each` gets their numbers for whoever moves them from now on. */
  sendAway(each: (particle: Particle, left: number) => void): void {
    const manager = G.TheParticleSystemManager!
    for (let p = this.m_firstHere; p; p = p.m_systemNext) each(p, manager.friend_sendAway(p))
    this.m_firstHere = null
  }
  /** All of its particles are moved here again. */
  takeBack(): void {
    if (this.m_firstHere === this.m_systemParticlesHead) return
    for (let p = this.m_systemParticlesHead; p; p = p.m_systemNext) p.comeBack()
    this.m_firstHere = this.m_systemParticlesHead
  }

  /**
   * called to merge two systems info. If slaveNeedsFullPromotion is true, then the slave needs to be aware of how many particles
   * to generate as well. What it returns is the same object each time.
   */
  static mergeRelatedParticleSystems(masterParticleSystem: ParticleSystem | null, slaveParticleSystem: ParticleSystem | null, slaveNeedsFullPromotion: boolean): ParticleInfo {
    if (!masterParticleSystem || !slaveParticleSystem) return new ParticleInfo()

    // copy info
    mergeInfo.set(masterParticleSystem.generateParticleInfo(1, 1))

    // generate one from the slave system
    const info = slaveParticleSystem.generateParticleInfo(1, 1)

    // override unique attributes of slave particle
    mergeInfo.m_lifetime = info.m_lifetime

    // size becomes a scale factor of master's particles
    mergeInfo.m_size = fround(mergeInfo.m_size * info.m_size)
    mergeInfo.m_sizeRate = fround(mergeInfo.m_sizeRate * info.m_sizeRate)
    mergeInfo.m_sizeRateDamping = fround(mergeInfo.m_sizeRateDamping * info.m_sizeRateDamping)

    mergeInfo.m_angleZ = info.m_angleZ
    mergeInfo.m_angularRateZ = info.m_angularRateZ
    mergeInfo.m_angularDamping = info.m_angularDamping

    setKeyframes(mergeInfo.m_alphaKey, info.m_alphaKey)
    setKeyframes(mergeInfo.m_colorKey, info.m_colorKey)

    mergeInfo.m_colorScale = info.m_colorScale

    // offset slave's position relative to master's
    const offset = slaveParticleSystem.getSlavePositionOffset()
    mergeInfo.m_pos.x = fround(mergeInfo.m_pos.x + offset.x)
    mergeInfo.m_pos.y = fround(mergeInfo.m_pos.y + offset.y)
    mergeInfo.m_pos.z = fround(mergeInfo.m_pos.z + offset.z)

    if (slaveNeedsFullPromotion) {
      slaveParticleSystem.ownParts()
      slaveParticleSystem.m_burstCount.set(masterParticleSystem.m_burstCount)
      slaveParticleSystem.m_burstDelay.set(masterParticleSystem.m_burstDelay)

      slaveParticleSystem.m_priority = masterParticleSystem.m_priority
      slaveParticleSystem.m_emissionVelocity.set(masterParticleSystem.m_emissionVelocity)
      slaveParticleSystem.m_emissionVelocityType = masterParticleSystem.m_emissionVelocityType
      slaveParticleSystem.m_emissionVolume.set(masterParticleSystem.m_emissionVolume)
      slaveParticleSystem.m_emissionVolumeType = masterParticleSystem.m_emissionVolumeType
      slaveParticleSystem.m_isEmissionVolumeHollow = masterParticleSystem.m_isEmissionVolumeHollow

      slaveParticleSystem.m_startSize.setRange(
        fround(masterParticleSystem.m_startSize.getMinimumValue() * slaveParticleSystem.m_startSize.getMinimumValue()),
        fround(masterParticleSystem.m_startSize.getMaximumValue() * slaveParticleSystem.m_startSize.getMaximumValue()),
        masterParticleSystem.m_startSize.getDistributionType())

      slaveParticleSystem.m_sizeRate.setRange(
        fround(masterParticleSystem.m_sizeRate.getMinimumValue() * slaveParticleSystem.m_sizeRate.getMinimumValue()),
        fround(masterParticleSystem.m_sizeRate.getMaximumValue() * slaveParticleSystem.m_sizeRate.getMaximumValue()),
        masterParticleSystem.m_sizeRate.getDistributionType())

      slaveParticleSystem.m_sizeRateDamping.setRange(
        fround(masterParticleSystem.m_sizeRateDamping.getMinimumValue() * slaveParticleSystem.m_sizeRateDamping.getMinimumValue()),
        fround(masterParticleSystem.m_sizeRateDamping.getMaximumValue() * slaveParticleSystem.m_sizeRateDamping.getMaximumValue()),
        masterParticleSystem.m_sizeRateDamping.getDistributionType())
    }

    return mergeInfo
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // base class info
    super.xfer(xfer)

    const numberBefore = this.m_systemID
    xfer.xferUser_Ref(refTo(this, 'm_systemID'), XferType.Enum)
    if (this.m_systemID !== numberBefore) G.TheParticleSystemManager!.friend_changeSystemID(this, numberBefore)
    xfer.xferDrawableID(refTo(this, 'm_attachedToDrawableID'))
    xfer.xferObjectID(refTo(this, 'm_attachedToObjectID'))
    xfer.xferBool(refTo(this, 'm_isLocalIdentity'))
    xfer.xferUser(this.m_localTransform.Row, 48)
    xfer.xferBool(refTo(this, 'm_isIdentity'))
    xfer.xferUser(this.m_transform.Row, 48)
    xfer.xferUnsignedInt(refTo(this, 'm_burstDelayLeft'))
    xfer.xferUnsignedInt(refTo(this, 'm_delayLeft'))
    xfer.xferUnsignedInt(refTo(this, 'm_startTimestamp'))

    // The reference's repair, here and in loadPostProcess: no saved system names a master or slave that is not saved. The original cannot load such a game.
    // A slave without its master makes no more particles.
    const saving = xfer.getXferMode() === XferMode.XFER_SAVE
    const loading = xfer.getXferMode() === XferMode.XFER_LOAD
    const detachedFromUnsavedMaster = saving && this.m_masterSystem !== null && !isSaved(this.m_masterSystem)

    // system lifetime left
    const systemLifetimeLeft = ref(detachedFromUnsavedMaster ? 0 : this.m_systemLifetimeLeft)
    xfer.xferUnsignedInt(systemLifetimeLeft)
    if (loading) this.m_systemLifetimeLeft = systemLifetimeLeft.value

    // personality store
    xfer.xferUnsignedInt(refTo(this, 'm_personalityStore'))

    // is forever
    const isForever = ref(detachedFromUnsavedMaster ? false : this.m_isForever)
    xfer.xferBool(isForever)
    if (loading) this.m_isForever = isForever.value

    // accumulated size bonus
    xfer.xferReal(refTo(this, 'm_accumulatedSizeBonus'))

    // is stopped
    const isStopped = ref(detachedFromUnsavedMaster ? true : this.m_isStopped)
    xfer.xferBool(isStopped)
    if (loading) this.m_isStopped = isStopped.value

    // we never save destroyed particle systems so there is no need to consider m_isDestroyed
    // m_isDestroyed <-- do nothing with me

    // ditto for m_isSaveable
    // m_isSaveable <-- do nothing with me

    xfer.xferCoord3D(this.m_velCoeff)
    xfer.xferReal(refTo(this, 'm_countCoeff'))
    xfer.xferReal(refTo(this, 'm_delayCoeff'))
    xfer.xferReal(refTo(this, 'm_sizeCoeff'))
    xfer.xferCoord3D(this.m_pos)
    xfer.xferCoord3D(this.m_lastPos)
    xfer.xferBool(refTo(this, 'm_isFirstPos'))

    // slave system id and master system id
    if (saving) {
      xfer.xferUser_Ref(ref(this.m_slaveSystem !== null && isSaved(this.m_slaveSystem) ? this.m_slaveSystemID : ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID), XferType.Enum)
      xfer.xferUser_Ref(ref(this.m_masterSystem !== null && isSaved(this.m_masterSystem) ? this.m_masterSystemID : ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID), XferType.Enum)
    } else {
      xfer.xferUser_Ref(refTo(this, 'm_slaveSystemID'), XferType.Enum)
      xfer.xferUser_Ref(refTo(this, 'm_masterSystemID'), XferType.Enum)
    }

    // particle count
    const particleCount = ref(this.m_particleCount)
    xfer.xferUnsignedInt(particleCount)

    // particles
    if (saving) {
      // go through all particles in this system
      for (let particle = this.m_systemParticlesHead; particle; particle = particle.m_systemNext) {
        // write particle information
        xfer.xferSnapshot(particle)
      }
    } else {
      const priority = this.getPriority()
      const info = this.generateParticleInfo(0, 1)

      // read each particle data block
      for (let i = 0; i < particleCount.value; ++i) {
        // create a new particle
        const particle = this.createParticle(info, priority, true)

        // read in the particle data
        xfer.xferSnapshot(particle)
      }
    }
  }

  override loadPostProcess(): void {
    // call base class post process
    super.loadPostProcess()

    // reconnect slave pointers if needed
    if (this.m_slaveSystemID !== ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) {
      if (this.m_slaveSystem !== null) throw new Error('SC_INVALID_DATA: ParticleSystem::loadPostProcess - m_slaveSystem is not NULL but should be')

      // assign system
      this.m_slaveSystem = G.TheParticleSystemManager!.findParticleSystem(this.m_slaveSystemID)

      if (this.m_slaveSystem === null || this.m_slaveSystem.isDestroyed()) {
        this.m_slaveSystem = null
        this.m_slaveSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
      }
    }

    // reconnect master pointers if needed
    if (this.m_masterSystemID !== ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) {
      if (this.m_masterSystem !== null) throw new Error('SC_INVALID_DATA: ParticleSystem::loadPostProcess - m_masterSystem is not NULL but should be')

      // assign system
      this.m_masterSystem = G.TheParticleSystemManager!.findParticleSystem(this.m_masterSystemID)

      if (this.m_masterSystem === null || this.m_masterSystem.isDestroyed()) {
        this.m_masterSystem = null
        this.m_masterSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
        this.destroy_ParticleSystem()
      }
    }
  }
}

/** The particle system manager, responsible for maintaining all ParticleSystems */
export abstract class ParticleSystemManager extends SubsystemInterface implements Snapshot {
  /** Not in the C++: those that are there, for src/rust/dying.ts. */
  getSystems(): ParticleSystem[] { return this.m_allParticleSystemList.filter(system => system !== null) }
  m_allParticlesHead: (Particle | null)[] = Array.from({ length: ParticlePriorityType.NUM_PARTICLE_PRIORITIES }, () => null)
  m_allParticlesTail: (Particle | null)[] = Array.from({ length: ParticlePriorityType.NUM_PARTICLE_PRIORITIES }, () => null)
  /** unique system ID to assign to each system created */
  m_uniqueSystemID: ParticleSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  /** A std::list. While update walks it, new systems come at its end. Null where one was taken out, until the next update. */
  private m_allParticleSystemList: (ParticleSystem | null)[] = []
  private m_holes = 0
  /** Of each in the list: in which update it has something to do again, and whether it has particles. */
  private m_wakesAt = new Int32Array(1024)
  private m_hasParticles = new Uint8Array(1024)
  /** Not in the C++: how many updates there were. The one that runs now counts already. */
  m_updates = 0
  /** The place in the list of the one at hand, or behind the end */
  private m_updating = Infinity
  private readonly m_drawn: ParticleSystem[] = []
  /** The same by their numbers: vehicles look for their dust and smoke in each picture. */
  private readonly m_systemsByID = new Map<ParticleSystemID, ParticleSystem>()
  m_particleCount: number = 0
  /** this does not need to be xfered, since it is evaluated every frame */
  m_fieldParticleCount: number = 0
  m_particleSystemCount: number = 0
  /** number of particles displayed on screen per frame */
  m_onScreenParticleCount: number = 0
  m_lastLogicFrameUpdate: number = 0
  /** used to tell particle systems which particles can be skipped due to player shroud status */
  m_localPlayerIndex: number = 0
  /** Not in the C++: how many particles are moved by somebody else, those that are gone before their time since he was told last, and in which update the others die. */
  m_awayCount = 0
  m_goneAway: number[] = []
  private m_awayNumber = 0
  private readonly m_deaths = new Map<number, Particle[]>()
  /** a hash map of all particle system templates */
  m_templateMap: Map<string, ParticleSystemTemplate> = new Map()

  /** Initialize the manager */
  override init(): void {
    // Read INI data and build templates
    const ini = new INI()
    ini.load('Data\\INI\\ParticleSystem.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    // sanity, our lists must be empty!!
    this.m_allParticlesHead.fill(null)
    this.m_allParticlesTail.fill(null)
  }

  /** Reset the manager and all particle systems */
  override reset(): void {
    while (this.getParticleSystemCount()) for (const system of this.getAllParticleSystems()) if (system.m_slot >= 0) system.destroy()
    this.m_allParticleSystemList = []
    this.m_holes = 0

    // sanity, our lists must be empty!!
    this.m_allParticlesHead.fill(null)
    this.m_allParticlesTail.fill(null)

    this.m_particleCount = 0
    this.m_fieldParticleCount = 0
    this.m_particleSystemCount = 0

    this.m_uniqueSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
    this.m_deaths.clear()

    this.m_lastLogicFrameUpdate = 0xffffffff
    // leave templates as-is
  }

  /** Update all particle systems */
  override update(): void {
    if (this.m_lastLogicFrameUpdate === G.TheGameLogic!.getFrame()) return

    // update the last logic frame.
    this.m_lastLogicFrameUpdate = G.TheGameLogic!.getFrame()

    this.closeHoles()
    const now = this.m_updates + 1
    for (const particle of this.m_deaths.get(now) ?? []) {
      if (particle.m_diesAt !== now) continue
      particle.m_diesAt = BY_ITSELF
      particle.destroy()
    }
    this.m_deaths.delete(now)
    this.m_updates = now
    for (let it = 0; it < this.m_allParticleSystemList.length; ++it) {
      if (this.m_wakesAt[it]! > now) continue
      const sys = this.m_allParticleSystemList[it]
      if (!sys) continue
      this.m_updating = it

      sys.wakeUp()
      if (sys.update(this.m_localPlayerIndex) === false) sys.destroy() // which takes it out of the list
      else {
        // In a battle thousands wait for their next burst, or for their tank to drive on.
        const rest = sys.getRest()
        if (rest < 2) continue
        sys.fallAsleep(now)
        this.m_wakesAt[it] = now + rest + 1
      }
    }
    this.m_updating = Infinity
    G.TheGameClient!.m_table.turn++
  }
  private closeHoles(): void {
    const { m_allParticleSystemList: list, m_hasParticles, m_wakesAt } = this
    if (this.m_holes < 256 || this.m_holes < list.length / 4) return
    let to = 0
    for (let from = 0; from < list.length; from++) {
      const system = list[from]
      if (!system) continue
      list[to] = system
      m_wakesAt[to] = m_wakesAt[from]!
      m_hasParticles[to] = m_hasParticles[from]!
      system.m_slot = to++
    }
    list.length = to
    this.m_holes = 0
  }
  /** Whether its turn in the update that runs now is over */
  private hasBeen(system: ParticleSystem): boolean { return this.m_updating !== Infinity && system.m_slot < this.m_updating }
  /** Where that stood to which it is attached when it was updated last, or would have been. */
  friend_getLastPlace(system: ParticleSystem, row: number, place: Coord3D): void {
    const { m_table } = G.TheGameClient!
    if (this.hasBeen(system)) m_table.getPlace(row, place)
    else m_table.getPlaceBefore(row, place)
  }
  /** It is awake again. The number of the next update that it takes part in. */
  friend_wake(system: ParticleSystem): number {
    this.m_wakesAt[system.m_slot] = 0
    return this.m_updating === Infinity || this.hasBeen(system) ? this.m_updates + 1 : this.m_updates
  }
  friend_hasParticles(system: ParticleSystem, has: boolean): void { if (system.m_slot >= 0) this.m_hasParticles[system.m_slot] = has ? 1 : 0 }

  /** returns the number of particles on screen */
  abstract getOnScreenParticleCount(): number

  /** Given a file containing particle system properties, create a new instance of it */
  createParticleSystem(sysTemplate: ParticleSystemTemplate | null, createSlaves = true): ParticleSystem | null {
    // sanity
    if (sysTemplate === null) return null

    this.m_uniqueSystemID = (this.m_uniqueSystemID + 1) | 0
    return new ParticleSystem(sysTemplate, this.m_uniqueSystemID, createSlaves)
  }

  /** given a template, instantiate a particle system attached to the given object, and return its ID, NOT its pointer */
  createAttachedParticleSystemID(sysTemplate: ParticleSystemTemplate | null, attachTo: Object | null, createSlaves = true): ParticleSystemID {
    const pSystem = G.TheParticleSystemManager!.createParticleSystem(sysTemplate, createSlaves)
    if (pSystem && attachTo) pSystem.attachToObject(attachTo)
    return pSystem ? pSystem.getSystemID() : ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  }

  /** Find a particle system with the matching system id */
  findParticleSystem(id: ParticleSystemID): ParticleSystem | null {
    if (id === ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) return null // my, that was easy

    return this.m_systemsByID.get(id) ?? null
  }
  /** A saved system gets its number back. */
  friend_changeSystemID(system: ParticleSystem, before: ParticleSystemID): void {
    if (this.m_systemsByID.get(before) === system) this.m_systemsByID.delete(before)
    this.m_systemsByID.set(system.getSystemID(), system)
  }

  /** destroy the particle system with the given id (if it still exists) */
  destroyParticleSystemByID(id: ParticleSystemID): void {
    const pSystem = this.findParticleSystem(id)
    if (pSystem) pSystem.destroy_ParticleSystem()
  }

  /** Locate an existing ParticleSystemTemplate */
  findTemplate(name: string): ParticleSystemTemplate | null {
    return this.m_templateMap.get(name) ?? null
  }

  /** Create a new ParticleSystemTemplate */
  newTemplate(name: string): ParticleSystemTemplate {
    let sysTemplate = this.findTemplate(name)
    if (sysTemplate === null) {
      sysTemplate = new ParticleSystemTemplate(name)
      this.m_templateMap.set(name, sysTemplate)
    }

    return sysTemplate
  }

  /** Destroy any particle systems that are attached to this object */
  destroyAttachedSystems(obj: Object | null): void {
    // sanity
    if (obj === null) return

    // iterate through all systems
    for (const system of this.m_allParticleSystemList) if (system?.getAttachedObject() === obj.getID()) system.destroy_ParticleSystem()
  }

  setLocalPlayerIndex(index: number): void { this.m_localPlayerIndex = index }

  /** Add a particle to the global particle list. */
  addParticle(particleToAdd: Particle, priority: ParticlePriorityType): void {
    if (particleToAdd.m_inOverallList) return

    if (!this.m_allParticlesHead[priority]) this.m_allParticlesHead[priority] = particleToAdd

    const tail = this.m_allParticlesTail[priority]!
    if (tail) {
      tail.m_overallNext = particleToAdd
      particleToAdd.m_overallPrev = tail
    } else particleToAdd.m_overallPrev = null

    this.m_allParticlesTail[priority] = particleToAdd
    particleToAdd.m_overallNext = null
    particleToAdd.m_inOverallList = true

    ++this.m_particleCount
  }

  friend_sendAway(particle: Particle): number {
    this.m_awayCount++
    const left = particle.sendAway(++this.m_awayNumber)
    const { m_diesAt } = particle
    const others = this.m_deaths.get(m_diesAt)
    if (others) others.push(particle)
    else if (m_diesAt !== 0) this.m_deaths.set(m_diesAt, [particle])
    return left
  }
  /** It has died, or is moved here again. */
  friend_goneAway(particle: Particle): void {
    this.m_awayCount--
    if (particle.m_diesAt !== BY_ITSELF) this.m_goneAway.push(particle.m_awayNumber)
    particle.m_diesAt = 0
  }

  /** Remove a particle from the global particle list. */
  removeParticle(particleToRemove: Particle): void {
    if (!particleToRemove.m_inOverallList) return

    // get priority of the particle we're removing
    const priority = particleToRemove.getPriority()

    // remove links from prev & next objs
    if (particleToRemove.m_overallNext) particleToRemove.m_overallNext.m_overallPrev = particleToRemove.m_overallPrev
    if (particleToRemove.m_overallPrev) particleToRemove.m_overallPrev.m_overallNext = particleToRemove.m_overallNext

    // update head & tail if neccessary
    if (particleToRemove === this.m_allParticlesHead[priority]) this.m_allParticlesHead[priority] = particleToRemove.m_overallNext
    if (particleToRemove === this.m_allParticlesTail[priority]) this.m_allParticlesTail[priority] = particleToRemove.m_overallPrev

    particleToRemove.m_overallNext = particleToRemove.m_overallPrev = null
    particleToRemove.m_inOverallList = false
    --this.m_particleCount
  }

  /** Add a particle system to the master particle system list. */
  friend_addParticleSystem(particleSystemToAdd: ParticleSystem): void {
    const slot = (particleSystemToAdd.m_slot = this.m_allParticleSystemList.push(particleSystemToAdd) - 1)
    if (slot === this.m_wakesAt.length) {
      const { m_hasParticles, m_wakesAt } = this
      this.m_wakesAt = new Int32Array(2 * slot)
      this.m_wakesAt.set(m_wakesAt)
      this.m_hasParticles = new Uint8Array(2 * slot)
      this.m_hasParticles.set(m_hasParticles)
    }
    this.m_wakesAt[slot] = 0
    this.m_hasParticles[slot] = 0
    this.m_systemsByID.set(particleSystemToAdd.getSystemID(), particleSystemToAdd)
    ++this.m_particleSystemCount
  }

  /** Remove a particle system from the master particle system list. */
  friend_removeParticleSystem(particleSystemToRemove: ParticleSystem): void {
    const { m_slot } = particleSystemToRemove
    if (m_slot !== -1) {
      this.m_allParticleSystemList[m_slot] = null
      this.m_wakesAt[m_slot] = this.m_hasParticles[m_slot] = 0
      this.m_holes++
      particleSystemToRemove.m_slot = -1
      const id = particleSystemToRemove.getSystemID()
      if (this.m_systemsByID.get(id) === particleSystemToRemove) this.m_systemsByID.delete(id)
      --this.m_particleSystemCount
    }
  }

  /**
   * Remove the oldest N number of particles from the lowest priority lists first.  We will
   * not remove particles from any priorities higher or equal to the priorityCap parameter.
   */
  removeOldestParticles(count: number, priorityCap: ParticlePriorityType): number {
    const countToRemove = count

    while (count-- && this.getParticleCount()) {
      for (let i: number = ParticlePriorityType.PARTICLE_PRIORITY_LOWEST; i < priorityCap; ++i) {
        const head = this.m_allParticlesHead[i]
        if (head) {
          head.destroy()
          break // exit for
        }
      }
    }

    // The number of particles actually removed, the C++ says. The last `count--` goes below 0, so it is one more, and createParticle makes no particle while there are too many.
    return countToRemove - count
  }

  getParticleCount(): number { return this.m_particleCount }
  getFieldParticleCount(): number { return this.m_fieldParticleCount }
  getParticleSystemCount(): number { return this.m_particleSystemCount }
  getAllParticleSystems(): ParticleSystem[] { return this.m_allParticleSystemList.filter(system => system !== null) }
  /** Those that have particles, in the order of the list. It is the same array each time. */
  protected getSystemsToDraw(): readonly ParticleSystem[] {
    const { m_allParticleSystemList: list, m_drawn, m_hasParticles } = this
    m_drawn.length = 0
    for (let i = 0; i < list.length; i++) if (m_hasParticles[i] === 1) m_drawn.push(list[i]!)
    return m_drawn
  }

  /** `rinfo` is the RenderInfoClass of whoever draws. */
  abstract doParticles(rinfo: unknown): void
  abstract queueParticleRender(): void

  /** Preload particle system textures */
  preloadAssets(_timeOfDay: TimeOfDay): void {
    for (const tmplate of this.m_templateMap.values()) {
      if (tmplate.m_particleType === ParticleSystemInfo_ParticleType.PARTICLE && tmplate.m_particleTypeName !== '') G.TheDisplay!.preloadTextureAssets(tmplate.m_particleTypeName)
    }
  }

  crc(_xfer: Xfer): void {}

  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // unique system ID counter
    xfer.xferUser_Ref(refTo(this, 'm_uniqueSystemID'), XferType.Enum)

    // count of particle systems in the world
    const systemCount = ref(this.m_particleSystemCount)
    xfer.xferUnsignedInt(systemCount)

    // particle systems data
    const systemName = ref('')
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // iterate each particle system
      for (const system of this.getAllParticleSystems()) {
        system.wakeUp()
        system.takeBack()
        // ignore destroyed systems and non-saveable systems
        if (!isSaved(system)) {
          xfer.xferAsciiString(ref('')) // write null string as key for destroyed system.
          continue
        }

        // write template name
        systemName.value = system.getTemplate().getName()
        xfer.xferAsciiString(systemName)

        // write system data
        xfer.xferSnapshot(system)
      }
    } else {
      // read each particle system
      for (let i = 0; i < systemCount.value; ++i) {
        // read system name and find template
        xfer.xferAsciiString(systemName)
        if (systemName.value === '') continue // destroyed particle system.
        const systemTemplate = this.findTemplate(systemName.value)

        // sanity
        if (systemTemplate === null) throw new Error(`SC_INVALID_DATA: ParticleSystemManager::xfer - Unknown particle system template '${systemName.value}'`)

        // create system
        const system = this.createParticleSystem(systemTemplate, false)
        if (system === null) throw new Error(`SC_INVALID_DATA: ParticleSystemManager::xfer - Unable to allocate particle system '${systemName.value}'`)

        // read system data
        xfer.xferSnapshot(system)
      }
    }
  }

  loadPostProcess(): void {}
}

/** Of the reference: the particle systems of a game without a screen. It reads the templates, and findTemplate finds them. */
export class ParticleSystemManagerDummy extends ParticleSystemManager {
  override createParticleSystem(_sysTemplate: ParticleSystemTemplate | null, _createSlaves = true): ParticleSystem | null { return null }
  override update(): void {}
  override draw(): void {}
  isXferEnabled(): boolean { return false }
  override getOnScreenParticleCount(): number { return 0 }
  override doParticles(_rinfo: unknown): void {}
  override queueParticleRender(): void {}
  override xfer(_xfer: Xfer): void {}
}

function angleBetween(vecA: Coord2D, vecB: Coord2D): number {
  const lengthA = vecA.length()
  const lengthB = vecB.length()
  if (lengthA === 0 || lengthB === 0) return 0

  const dotProduct = fround(fround(vecA.x * vecB.x) + fround(vecA.y * vecB.y))
  const cosTheta = fround(dotProduct / fround(lengthA * lengthB))

  // If the dotproduct is 0.0, then they are orthogonal
  if (dotProduct === 0) {
    if (vecB.x > 0) return PI

    return 0
  }

  const theta = ACos(cosTheta)

  if (vecB.x > 0) return theta

  return -theta
}
