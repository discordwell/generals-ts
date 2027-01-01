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

// Translated to TypeScript and changed: W3DTankTruckDraw.h and W3DTankTruckDraw.cpp.
//
// The emitters and the wheels are those of w3dtruckdraw.ts, the treads those of w3dtankdraw.ts, since the C++ repeats them word for word.
// Without SHOW_TANK_DEBRIS, which nobody defines, a tank truck has no dirt behind its treads: startMoveDebris and stopMoveDebris, which nobody calls then, are left out, and
// so is updateTreadPositions, which stands in a comment only. The reference shows this dirt when the data names it. That is not taken over.

import {
  type PhysicsBehavior, type Object, AudioEventRTS, Coord3D, DirtEffect, DustEffect, type FieldParse, G, INI, MAX_TREADS_PER_TANK, type Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType,
  PhysicsTurningType, PowerslideEffect, type RenderObjClass, StaticNameKey, type Thing, TreadObjectInfo, type TruckEffectIDs, W3DModelDraw, W3DModelDrawModuleData, type Xfer, createTruckEffects,
  enableTruckEffects, findTreads, noTruckEffects, ref, setFrontWheel, setRearWheel, setTreadOffset, sum2, tossTruckEffects, wheelXfrm,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DTankTruckDraw')

const dataFieldParse: readonly FieldParse<W3DTankTruckDrawModuleData>[] = [
  ['Dust', INI.parseAsciiString, null, 'm_dustEffectName'],
  ['DirtSpray', INI.parseAsciiString, null, 'm_dirtEffectName'],
  ['PowerslideSpray', INI.parseAsciiString, null, 'm_powerslideEffectName'],
  ['LeftFrontTireBone', INI.parseAsciiString, null, 'm_frontLeftTireBoneName'],
  ['RightFrontTireBone', INI.parseAsciiString, null, 'm_frontRightTireBoneName'],
  ['LeftRearTireBone', INI.parseAsciiString, null, 'm_rearLeftTireBoneName'],
  ['RightRearTireBone', INI.parseAsciiString, null, 'm_rearRightTireBoneName'],
  ['MidLeftFrontTireBone', INI.parseAsciiString, null, 'm_midFrontLeftTireBoneName'],
  ['MidRightFrontTireBone', INI.parseAsciiString, null, 'm_midFrontRightTireBoneName'],
  ['MidLeftRearTireBone', INI.parseAsciiString, null, 'm_midRearLeftTireBoneName'],
  ['MidRightRearTireBone', INI.parseAsciiString, null, 'm_midRearRightTireBoneName'],
  ['TireRotationMultiplier', INI.parseReal, null, 'm_rotationSpeedMultiplier'],
  ['PowerslideRotationAddition', INI.parseReal, null, 'm_powerslideRotationAddition'],
  ['TreadDebrisLeft', INI.parseAsciiString, null, 'm_treadDebrisNameLeft'],
  ['TreadDebrisRight', INI.parseAsciiString, null, 'm_treadDebrisNameRight'],
  ['TreadAnimationRate', INI.parseVelocityReal, null, 'm_treadAnimationRate'],
  ['TreadPivotSpeedFraction', INI.parseReal, null, 'm_treadPivotSpeedFraction'],
  ['TreadDriveSpeedFraction', INI.parseReal, null, 'm_treadDriveSpeedFraction'],
  [null, null, null, 0],
]

export class W3DTankTruckDrawModuleData extends W3DModelDrawModuleData {
  m_dustEffectName = ''
  m_dirtEffectName = ''
  m_powerslideEffectName = ''

  m_frontLeftTireBoneName = ''
  m_frontRightTireBoneName = ''
  m_rearLeftTireBoneName = ''
  m_rearRightTireBoneName = ''
  // 4 extra tires to support up to 8 tires.
  m_midFrontLeftTireBoneName = ''
  m_midFrontRightTireBoneName = ''
  m_midRearLeftTireBoneName = ''
  m_midRearRightTireBoneName = ''

  m_rotationSpeedMultiplier = 0
  m_powerslideRotationAddition = 0

  // Tank data
  m_treadDebrisNameLeft = 'TrackDebrisDirtLeft'
  m_treadDebrisNameRight = 'TrackDebrisDirtRight'
  /** amount of tread texture to scroll per sec.  1.0 == full width. */
  m_treadAnimationRate = 0
  /** fraction of locomotor speed below which we allow pivoting. */
  m_treadPivotSpeedFraction = fround(0.6)
  /** fraction of locomotor speed below which treads stop animating. */
  m_treadDriveSpeedFraction = fround(0.3)

  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DModelDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** scratch for doDrawModule */
const accel = new Coord3D()

/** Draws a vehicle with wheels in front and treads behind. */
export class W3DTankTruckDraw extends W3DModelDraw {
  m_isPowersliding = false
  /** debris emitters for when tank is moving */
  m_truckEffectIDs: TruckEffectIDs = noTruckEffects()

  m_frontWheelRotation = 0
  m_rearWheelRotation = 0
  // Nobody turns these two in the C++ either.
  m_midFrontWheelRotation = 0
  m_midRearWheelRotation = 0

  m_frontLeftTireBone = 0
  m_frontRightTireBone = 0
  m_rearLeftTireBone = 0
  m_rearRightTireBone = 0
  // 4 extra tires to support up to 8 tires
  m_midFrontLeftTireBone = 0
  m_midFrontRightTireBone = 0
  m_midRearLeftTireBone = 0
  m_midRearRightTireBone = 0

  m_powerslideSound = new AudioEventRTS()
  m_landingSound = new AudioEventRTS()

  // Tank Data
  m_treads = Array.from({ length: MAX_TREADS_PER_TANK }, () => new TreadObjectInfo())
  m_treadCount = 0

  m_prevRenderObj: RenderObjClass | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    // Truck Data
    this.m_landingSound.set(thing!.getTemplate()!.getPerUnitSound('TruckLandingSound'))
    this.m_powerslideSound.set(thing!.getTemplate()!.getPerUnitSound('TruckPowerslideSound'))
  }

  override destroy(): void {
    this.tossEmitters()
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DTankTruckDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DTankTruckDrawModuleData(): W3DTankTruckDrawModuleData { return this.getModuleData() as W3DTankTruckDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DTankTruckDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DTankTruckDrawModuleData.buildFieldParse)
    return data
  }

  override reactToGeometryChange(): void {}

  /** Not in the C++: how enableEmitters has left them, or null. */
  private m_areEmittersOn: boolean | null = null

  tossEmitters(): void {
    this.m_areEmittersOn = null
    tossTruckEffects(this.m_truckEffectIDs)
  }

  override setFullyObscuredByShroud(fullyObscured: boolean): void {
    if (fullyObscured !== this.getFullyObscuredByShroud()) {
      this.m_areEmittersOn = null
      if (fullyObscured) this.tossEmitters()
      else this.createEmitters()
    }
    super.setFullyObscuredByShroud(fullyObscured)
  }

  /** Create particle effects. */
  createEmitters(): void {
    createTruckEffects(this.m_truckEffectIDs, this.getDrawable()!, this.getW3DTankTruckDrawModuleData())
  }

  enableEmitters(enable: boolean): void {
    // don't check... if we are hidden the first time thru, then we'll never create the emitters.
    // eg, if we are loading a game and the unit is in a tunnel, he'll never get emitteres even when he exits.
    if (this.m_areEmittersOn === enable) return
    this.createEmitters()
    enableTruckEffects(this.m_truckEffectIDs, enable)
    this.m_areEmittersOn = this.getDrawable()!.isDrawableEffectivelyHidden() ? null : enable
  }
  override calm(): void {
    if (this.m_areEmittersOn === false) return
    enableTruckEffects(this.m_truckEffectIDs, false)
    this.m_areEmittersOn = false
  }

  updateBones(): void {
    const data = this.getW3DTankTruckDrawModuleData()
    const robj = this.getRenderObject()!

    // Front tires
    if (data.m_frontLeftTireBoneName !== '') {
      this.m_frontLeftTireBone = robj.Get_Bone_Index(data.m_frontLeftTireBoneName)

      this.m_frontRightTireBone = robj.Get_Bone_Index(data.m_frontRightTireBoneName)

      if (!this.m_frontRightTireBone) this.m_frontLeftTireBone = 0
    }
    // Rear tires
    if (data.m_rearLeftTireBoneName !== '') {
      this.m_rearLeftTireBone = robj.Get_Bone_Index(data.m_rearLeftTireBoneName)

      this.m_rearRightTireBone = robj.Get_Bone_Index(data.m_rearRightTireBoneName)

      if (!this.m_rearRightTireBone) this.m_rearLeftTireBone = 0
    }

    // midFront tires
    if (data.m_midFrontLeftTireBoneName !== '') {
      this.m_midFrontLeftTireBone = robj.Get_Bone_Index(data.m_midFrontLeftTireBoneName)

      this.m_midFrontRightTireBone = robj.Get_Bone_Index(data.m_midFrontRightTireBoneName)

      if (!this.m_midFrontRightTireBone) this.m_midFrontLeftTireBone = 0
    }

    // midRear tires
    if (data.m_midRearLeftTireBoneName !== '') {
      this.m_midRearLeftTireBone = robj.Get_Bone_Index(data.m_midRearLeftTireBoneName)

      this.m_midRearRightTireBone = robj.Get_Bone_Index(data.m_midRearRightTireBoneName)

      if (!this.m_midRearRightTireBone) this.m_midRearLeftTireBone = 0
    }

    this.m_prevRenderObj = robj
  }

  override setHidden(h: boolean): void {
    super.setHidden(h)
    if (h) this.enableEmitters(false)
  }

  /** Grab pointers to the sub-meshes for each tread */
  updateTreadObjects(): void {
    const robj = this.getRenderObject()

    this.m_treadCount = 0

    // Make sure this object has defined a speed for tread scrolling.
    // All treads are in the middle, since on vehicles with wheels, it makes no sense to turn with treads.
    if (this.getW3DTankTruckDrawModuleData().m_treadAnimationRate && robj) this.m_treadCount = findTreads(robj, this.m_treads, false)

    this.m_prevRenderObj = robj
  }

  override onRenderObjRecreated(): void {
    this.m_prevRenderObj = null
    this.m_frontLeftTireBone = 0
    this.m_frontRightTireBone = 0
    this.m_rearLeftTireBone = 0
    this.m_rearRightTireBone = 0
    this.m_midFrontLeftTireBone = 0
    this.m_midFrontRightTireBone = 0
    this.m_midRearLeftTireBone = 0
    this.m_midRearRightTireBone = 0
    this.updateBones()
    this.updateTreadObjects()
  }

  /** Dust, dirt and what one hears of it, and whether it slides. A part of doDrawModule, for whoever draws the truck itself elsewhere (src/rust/lent.ts). `framesAirborne`: how long it was in the air before it came down with this frame */
  raiseDust(obj: Object, physics: PhysicsBehavior, speed: number, framesAirborne: number): void {
    const ACCEL_THRESHOLD = fround(0.01)
    const SIZE_CAP = 2
    const vel = physics.getVelocity()
    const wasPowersliding = this.m_isPowersliding
    this.m_isPowersliding = false
    if (physics.isMotive() && !obj.isSignificantlyAboveTerrain()) {
      this.enableEmitters(true)
      accel.set(physics.getAcceleration())
      accel.z = 0 // ignore gravitational force.
      let accelerating = accel.length() > ACCEL_THRESHOLD
      if (accelerating) {
        const dot = sum2(accel.x, vel.x, accel.y, vel.y)
        if (dot < 0) accelerating = false // decelerating, actually.
      }
      const dustEffect = G.TheParticleSystemManager!.findParticleSystem(this.m_truckEffectIDs[DustEffect])
      const dirtEffect = G.TheParticleSystemManager!.findParticleSystem(this.m_truckEffectIDs[DirtEffect])
      const powerslideEffect = G.TheParticleSystemManager!.findParticleSystem(this.m_truckEffectIDs[PowerslideEffect])
      if (dustEffect) {
        // Need more dust the faster we go.
        if (speed > SIZE_CAP) speed = SIZE_CAP
        dustEffect.setSizeMultiplier(speed)
      }
      if (dirtEffect) {
        if (framesAirborne > 3) {
          let factor = 1 + Math.trunc(framesAirborne / 16)
          if (factor > 2) factor = 2
          // The C++ does not ask whether there is dust.
          if (dustEffect) {
            dustEffect.setSizeMultiplier(factor * SIZE_CAP)
            dustEffect.trigger()
          }
          this.m_landingSound.setPosition(obj.getPosition())
          G.TheAudio!.addAudioEvent(this.m_landingSound)
        }
      }
      if (powerslideEffect) {
        if (physics.getTurning() === PhysicsTurningType.TURN_NONE) {
          powerslideEffect.stop()
        } else {
          this.m_isPowersliding = true
          powerslideEffect.start()
        }
      }
      if (dirtEffect) {
        // The C++ starts it each time and stops it again.
        if (!accelerating || speed > 2) dirtEffect.stop()
        else dirtEffect.start()
      }
    } else {
      this.enableEmitters(false)
    }

    if (!wasPowersliding && this.m_isPowersliding) {
      // start sound
      this.m_powerslideSound.setObjectID(obj.getID())
      this.m_powerslideSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_powerslideSound))
    } else if (wasPowersliding && !this.m_isPowersliding) {
      G.TheAudio!.removeAudioEvent(this.m_powerslideSound.getPlayingHandle())
    }
  }
  /** Whether it can: with an effect for it, that is there by now */
  canSlide(): boolean { return G.TheParticleSystemManager!.findParticleSystem(this.m_truckEffectIDs[PowerslideEffect]) !== null }

  /** Map behavior states into W3D animations. */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    super.doDrawModule(transformMtx)

    if (!G.TheWritableGlobalData!.m_showClientPhysics) return

    let frozen = G.TheTacticalView!.isTimeFrozen() && !G.TheTacticalView!.isCameraMovementFinished()
    frozen = frozen || G.TheScriptEngine!.isTimeFrozenScript()
    if (frozen) return

    // get object from logic
    const obj = this.getDrawable()!.getObject()
    if (obj === null) return

    const robj = this.getRenderObject()
    if (robj === null) return
    if (robj !== this.m_prevRenderObj) {
      this.updateBones()
      this.updateTreadObjects()
    }
    // get object physics state
    const physics = obj.getPhysics()
    if (physics === null) return

    const speed = physics.getVelocityMagnitude()

    const wheelInfo = this.getDrawable()!.getWheelInfo() // note, can return null!
    if (wheelInfo && (this.m_frontLeftTireBone || this.m_rearLeftTireBone)) {
      const data = this.getW3DTankTruckDrawModuleData()
      const rotationFactor = data.m_rotationSpeedMultiplier
      this.m_frontWheelRotation = fround(this.m_frontWheelRotation + fround(rotationFactor * speed))
      if (this.m_isPowersliding) this.m_rearWheelRotation = fround(this.m_rearWheelRotation + fround(rotationFactor * fround(speed + data.m_powerslideRotationAddition)))
      else this.m_rearWheelRotation = fround(this.m_rearWheelRotation + fround(rotationFactor * speed))
      wheelXfrm.Make_Identity()
      if (this.m_frontLeftTireBone) {
        setFrontWheel(robj, this.m_frontLeftTireBone, wheelInfo.m_frontLeftHeightOffset, wheelInfo.m_wheelAngle, this.m_frontWheelRotation)

        wheelXfrm.Make_Identity()
        setFrontWheel(robj, this.m_frontRightTireBone, wheelInfo.m_frontRightHeightOffset, wheelInfo.m_wheelAngle, this.m_frontWheelRotation)
      }
      if (this.m_rearLeftTireBone) {
        setRearWheel(robj, this.m_rearLeftTireBone, wheelInfo.m_rearLeftHeightOffset, this.m_rearWheelRotation)
        setRearWheel(robj, this.m_rearRightTireBone, wheelInfo.m_rearRightHeightOffset, this.m_rearWheelRotation)
      }
      if (this.m_midFrontLeftTireBone) {
        // A fault of the C++: this wheel goes on from the matrix of the wheel before.
        setFrontWheel(robj, this.m_midFrontLeftTireBone, wheelInfo.m_frontLeftHeightOffset, wheelInfo.m_wheelAngle, this.m_midFrontWheelRotation)

        wheelXfrm.Make_Identity()
        setFrontWheel(robj, this.m_midFrontRightTireBone, wheelInfo.m_frontRightHeightOffset, wheelInfo.m_wheelAngle, this.m_midFrontWheelRotation)
      }
      if (this.m_midRearLeftTireBone) {
        setRearWheel(robj, this.m_midRearLeftTireBone, wheelInfo.m_rearLeftHeightOffset, this.m_midRearWheelRotation)
        setRearWheel(robj, this.m_midRearRightTireBone, wheelInfo.m_rearRightHeightOffset, this.m_midRearWheelRotation)
      }
    }

    this.raiseDust(obj, physics, speed, wheelInfo?.m_framesAirborne ?? 0)

    // Update movement of treads
    if (this.m_treadCount) {
      const treadScrollSpeed = this.getW3DTankTruckDrawModuleData().m_treadAnimationRate
      const maxSpeed = obj.getAIUpdateInterface()!.getCurLocomotorSpeed()
      if (physics.isMotive() && fround(physics.getVelocityMagnitude() / maxSpeed) >= this.getW3DTankTruckDrawModuleData().m_treadDriveSpeedFraction) {
        // do simple scrolling based only on speed when tank is moving straight at high speed.
        // we stop scrolling when tank slows down to reduce the appearance of sliding
        // tread scrolling speed was not directly tied into tank velocity because it looked odd
        // under certain situations when tank moved sideways.
        for (let i = 0; i < this.m_treadCount; i++) {
          const tread = this.m_treads[i]!
          setTreadOffset(tread, fround(tread.m_materialSettings.customUVOffset.X - treadScrollSpeed))
        }
      }
    }
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // John A and Mark W say there is no data to save here
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    // toss any existing ones (no need to re-create; we'll do that on demand)
    this.tossEmitters()
  }
}
