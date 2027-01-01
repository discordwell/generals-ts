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

// Translated to TypeScript and changed: W3DTruckDraw.h and W3DTruckDraw.cpp.
//
// Taken over from the reference: the three particle systems are held by their numbers, since the manager may delete them. Not taken over is that it keeps the rotation of the
// wheels between -PI and PI, and that a hard landing asks for the dust and not for the dirt.

import {
  type PhysicsBehavior, type Object, AudioEventRTS, Coord3D, type Drawable, type FieldParse, G, INI, Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ParticleSystemID, PhysicsTurningType,
  type RenderObjClass, StaticNameKey, type Thing, W3DModelDraw, W3DModelDrawModuleData, type Xfer, ref, RTS, sum2,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('W3DTruckDraw')

const dataFieldParse: readonly FieldParse<W3DTruckDrawModuleData>[] = [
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
  ['MidLeftMidTireBone', INI.parseAsciiString, null, 'm_midMidLeftTireBoneName'],
  ['MidRightMidTireBone', INI.parseAsciiString, null, 'm_midMidRightTireBoneName'],
  ['TireRotationMultiplier', INI.parseReal, null, 'm_rotationSpeedMultiplier'],
  ['PowerslideRotationAddition', INI.parseReal, null, 'm_powerslideRotationAddition'],
  ['CabBone', INI.parseAsciiString, null, 'm_cabBoneName'],
  ['TrailerBone', INI.parseAsciiString, null, 'm_trailerBoneName'],
  ['CabRotationMultiplier', INI.parseReal, null, 'm_cabRotationFactor'],
  ['TrailerRotationMultiplier', INI.parseReal, null, 'm_trailerRotationFactor'],
  ['RotationDamping', INI.parseReal, null, 'm_rotationDampingFactor'],
  [null, null, null, 0],
]

export class W3DTruckDrawModuleData extends W3DModelDrawModuleData {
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
  // And some more
  m_midMidLeftTireBoneName = ''
  m_midMidRightTireBoneName = ''

  // Cab bone for a segmented truck.
  m_cabBoneName = ''
  m_trailerBoneName = ''
  m_cabRotationFactor = 0
  m_trailerRotationFactor = 0
  m_rotationDampingFactor = 0

  m_rotationSpeedMultiplier = 0
  m_powerslideRotationAddition = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    W3DModelDrawModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

// What W3DTankTruckDraw has word for word as well.

export const DustEffect = 0
export const DirtEffect = 1
export const PowerslideEffect = 2
/** The particle systems of the wheels: dust, dirt and powerslide. */
export type TruckEffectIDs = [ParticleSystemID, ParticleSystemID, ParticleSystemID]
export interface TruckEffectNames {
  m_dustEffectName: string
  m_dirtEffectName: string
  m_powerslideEffectName: string
}
export const noTruckEffects = (): TruckEffectIDs => [ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID, ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID, ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID]

export function tossTruckEffects(ids: TruckEffectIDs): void {
  for (let i = 0; i < ids.length; ++i) {
    const particleSys = G.TheParticleSystemManager!.findParticleSystem(ids[i]!)
    if (particleSys) {
      particleSys.attachToObject(null)
      particleSys.destroy_ParticleSystem()
    }
    ids[i] = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  }
}

export function createTruckEffects(ids: TruckEffectIDs, draw: Drawable, data: TruckEffectNames): void {
  if (draw.isDrawableEffectivelyHidden()) return
  for (let i = 0; i < ids.length; ++i) {
    if (ids[i] !== ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) continue
    const name = i === DustEffect ? data.m_dustEffectName : i === DirtEffect ? data.m_dirtEffectName : data.m_powerslideEffectName
    const sysTemplate = G.TheParticleSystemManager!.findTemplate(name)
    const particleSys = sysTemplate ? G.TheParticleSystemManager!.createParticleSystem(sysTemplate) : null
    if (particleSys) {
      particleSys.attachToObject(draw.getObject())
      // important: mark it as do-not-save, since we'll just re-create it when we reload.
      particleSys.setSaveable(false)
      ids[i] = particleSys.getSystemID()
    }
  }
}

/** Behind createEmitters: starts or stops the dust and the dirt, and only stops the powerslide. */
export function enableTruckEffects(ids: TruckEffectIDs, enable: boolean): void {
  const dustEffect = G.TheParticleSystemManager!.findParticleSystem(ids[DustEffect])
  if (dustEffect) {
    if (enable) dustEffect.start()
    else dustEffect.stop()
  }
  const dirtEffect = G.TheParticleSystemManager!.findParticleSystem(ids[DirtEffect])
  if (dirtEffect) {
    if (enable) dirtEffect.start()
    else dirtEffect.stop()
  }
  const powerslideEffect = G.TheParticleSystemManager!.findParticleSystem(ids[PowerslideEffect])
  if (powerslideEffect) {
    if (!enable) powerslideEffect.stop()
  }
}

/** The C++'s local wheelXfrm. W3DTankTruckDraw goes on with what the wheel before has left in it, at one place. */
export const wheelXfrm = new Matrix3D()

/** Turns a wheel that steers. */
export function setFrontWheel(robj: RenderObjClass, bone: number, heightOffset: number, wheelAngle: number, rotation: number): void {
  wheelXfrm.Adjust_Z_Translation(heightOffset)
  wheelXfrm.Rotate_Z(wheelAngle)
  wheelXfrm.Rotate_Y(rotation)
  robj.Capture_Bone(bone)
  robj.Control_Bone(bone, wheelXfrm)
}

export function setRearWheel(robj: RenderObjClass, bone: number, heightOffset: number, rotation: number): void {
  wheelXfrm.Make_Identity()
  wheelXfrm.Rotate_Y(rotation)
  wheelXfrm.Adjust_Z_Translation(heightOffset)
  robj.Capture_Bone(bone)
  robj.Control_Bone(bone, wheelXfrm)
}

/** scratch for doDrawModule */
const cabXfrm = new Matrix3D()
const pointOnPath = new Coord3D()
const accel = new Coord3D()

/** Draws a truck: wheels that turn and steer, a cab and a trailer that lag behind, dust and dirt. */
export class W3DTruckDraw extends W3DModelDraw {
  m_isPowersliding = false
  /** debris emitters for when tank is moving */
  m_truckEffectIDs: TruckEffectIDs = noTruckEffects()

  m_frontWheelRotation = 0
  m_rearWheelRotation = 0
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
  // And some more
  m_midMidLeftTireBone = 0
  m_midMidRightTireBone = 0

  m_cabBone = 0
  m_curCabRotation = 0
  m_trailerBone = 0
  m_curTrailerRotation = 0

  m_powerslideSound = new AudioEventRTS()
  m_landingSound = new AudioEventRTS()

  m_prevRenderObj: RenderObjClass | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    this.m_landingSound.set(thing!.getTemplate()!.getPerUnitSound('TruckLandingSound'))
    this.m_powerslideSound.set(thing!.getTemplate()!.getPerUnitSound('TruckPowerslideSound'))
  }

  override destroy(): void {
    this.tossEmitters()
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new W3DTruckDraw(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getW3DTruckDrawModuleData(): W3DTruckDrawModuleData { return this.getModuleData() as W3DTruckDrawModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new W3DTruckDrawModuleData()
    if (ini) ini.initFromINIMultiProc(data, W3DTruckDrawModuleData.buildFieldParse)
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
    createTruckEffects(this.m_truckEffectIDs, this.getDrawable()!, this.getW3DTruckDrawModuleData())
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
    const data = this.getW3DTruckDrawModuleData()
    const robj = this.getRenderObject()!

    // Front tires
    if (data.m_frontLeftTireBoneName !== '') this.m_frontLeftTireBone = robj.Get_Bone_Index(data.m_frontLeftTireBoneName)

    if (data.m_frontRightTireBoneName !== '') this.m_frontRightTireBone = robj.Get_Bone_Index(data.m_frontRightTireBoneName)
    if (RTS.GENERALS && !this.m_frontRightTireBone) this.m_frontLeftTireBone = 0

    // Rear tires
    if (data.m_rearLeftTireBoneName !== '') this.m_rearLeftTireBone = robj.Get_Bone_Index(data.m_rearLeftTireBoneName)

    if (data.m_rearRightTireBoneName !== '') this.m_rearRightTireBone = robj.Get_Bone_Index(data.m_rearRightTireBoneName)
    if (RTS.GENERALS && !this.m_rearRightTireBone) this.m_rearLeftTireBone = 0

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

    // midMid tires
    if (data.m_midMidLeftTireBoneName !== '') {
      this.m_midMidLeftTireBone = robj.Get_Bone_Index(data.m_midMidLeftTireBoneName)

      this.m_midMidRightTireBone = robj.Get_Bone_Index(data.m_midMidRightTireBoneName)

      if (!this.m_midMidRightTireBone) this.m_midMidLeftTireBone = 0
    }

    // Cab
    if (data.m_cabBoneName !== '') {
      this.m_cabBone = robj.Get_Bone_Index(data.m_cabBoneName)
      this.m_trailerBone = robj.Get_Bone_Index(data.m_trailerBoneName)
    }

    this.m_prevRenderObj = robj
  }

  override setHidden(h: boolean): void {
    super.setHidden(h)
    if (h) this.enableEmitters(false)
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
    this.m_midMidLeftTireBone = 0
    this.m_midMidRightTireBone = 0
    this.updateBones()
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
          this.m_landingSound.setObjectID(obj.getID())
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

  /** Rotate and position wheels and other truck parts. */
  override doDrawModule(transformMtx: Matrix3D | null): void {
    super.doDrawModule(transformMtx)

    if (!G.TheWritableGlobalData!.m_showClientPhysics) return
    const moduleData = this.getW3DTruckDrawModuleData()

    let frozen = G.TheTacticalView!.isTimeFrozen() && !G.TheTacticalView!.isCameraMovementFinished()
    frozen = frozen || G.TheScriptEngine!.isTimeFrozenScript()
    if (frozen) return

    // get object from logic
    const obj = this.getDrawable()!.getObject()
    if (obj === null) return

    const robj = this.getRenderObject()
    if (robj === null) return
    if (robj !== this.m_prevRenderObj) this.updateBones()

    // get object physics state
    const physics = obj.getPhysics()
    if (physics === null) return

    let speed = physics.getVelocityMagnitude()

    const wheelInfo = this.getDrawable()!.getWheelInfo() // note, can return null!
    const ai = obj.getAI()
    if (this.m_cabBone && wheelInfo) {
      let desiredAngle = fround(wheelInfo.m_wheelAngle * moduleData.m_cabRotationFactor)

      // Check goal angle.
      if (ai && ai.getPath()) {
        ai.getPath()!.peekCachedPointOnPath(pointOnPath)
        const angleToGoal = G.ThePartitionManager!.getRelativeAngle2D_Object_Coord3D(obj, pointOnPath)
        if (angleToGoal < 0) {
          if (desiredAngle < angleToGoal) desiredAngle = angleToGoal
          if (desiredAngle > 0) desiredAngle = 0
        } else {
          if (desiredAngle > angleToGoal) desiredAngle = angleToGoal
          if (desiredAngle < 0) desiredAngle = 0
        }
      }

      let deltaAngle = fround(desiredAngle - this.m_curCabRotation)
      deltaAngle = fround(deltaAngle * moduleData.m_rotationDampingFactor)
      this.m_curCabRotation = fround(this.m_curCabRotation + deltaAngle)
      cabXfrm.Make_Identity()
      cabXfrm.Rotate_Z(this.m_curCabRotation)
      robj.Capture_Bone(this.m_cabBone)
      robj.Control_Bone(this.m_cabBone, cabXfrm)
      if (this.m_trailerBone) {
        desiredAngle = fround(-wheelInfo.m_wheelAngle * moduleData.m_trailerRotationFactor)
        let deltaAngle = fround(desiredAngle - this.m_curTrailerRotation)
        deltaAngle = fround(deltaAngle * moduleData.m_rotationDampingFactor)
        this.m_curTrailerRotation = fround(this.m_curTrailerRotation + deltaAngle)
        cabXfrm.Make_Identity()
        cabXfrm.Rotate_Z(this.m_curTrailerRotation)
        robj.Capture_Bone(this.m_trailerBone)
        robj.Control_Bone(this.m_trailerBone, cabXfrm)
      }
    }

    if (this.m_frontLeftTireBone || this.m_rearLeftTireBone) {
      let powerslideRotationAddition = moduleData.m_powerslideRotationAddition
      if (ai) {
        const loco = ai.getCurLocomotor()
        if (loco) {
          if (loco.isMovingBackwards()) {
            speed = -speed // rotate wheels backwards.  jba.
            powerslideRotationAddition = -powerslideRotationAddition
          }
        }
      }
      const rotationFactor = moduleData.m_rotationSpeedMultiplier
      this.m_frontWheelRotation = fround(this.m_frontWheelRotation + fround(rotationFactor * speed))
      if (this.m_isPowersliding) this.m_rearWheelRotation = fround(this.m_rearWheelRotation + fround(rotationFactor * fround(speed + powerslideRotationAddition)))
      else this.m_rearWheelRotation = fround(this.m_rearWheelRotation + fround(rotationFactor * speed))

      // For now, just use the same values for mid wheels -- may want to do independent calcs later...
      this.m_midFrontWheelRotation = this.m_frontWheelRotation
      this.m_midRearWheelRotation = this.m_rearWheelRotation

      if (this.m_frontLeftTireBone && wheelInfo) {
        wheelXfrm.Make_Identity()
        setFrontWheel(robj, this.m_frontLeftTireBone, wheelInfo.m_frontLeftHeightOffset, wheelInfo.m_wheelAngle, this.m_frontWheelRotation)

        wheelXfrm.Make_Identity()
        setFrontWheel(robj, this.m_frontRightTireBone, wheelInfo.m_frontRightHeightOffset, wheelInfo.m_wheelAngle, this.m_frontWheelRotation)
      }
      if (this.m_rearLeftTireBone && wheelInfo) {
        setRearWheel(robj, this.m_rearLeftTireBone, wheelInfo.m_rearLeftHeightOffset, this.m_rearWheelRotation)
        setRearWheel(robj, this.m_rearRightTireBone, wheelInfo.m_rearRightHeightOffset, this.m_rearWheelRotation)
      }
      if (this.m_midFrontLeftTireBone && wheelInfo) {
        wheelXfrm.Make_Identity()
        setFrontWheel(robj, this.m_midFrontLeftTireBone, wheelInfo.m_frontLeftHeightOffset, wheelInfo.m_wheelAngle, this.m_midFrontWheelRotation)

        wheelXfrm.Make_Identity()
        setFrontWheel(robj, this.m_midFrontRightTireBone, wheelInfo.m_frontRightHeightOffset, wheelInfo.m_wheelAngle, this.m_midFrontWheelRotation)
      }
      if (this.m_midRearLeftTireBone && wheelInfo) {
        setRearWheel(robj, this.m_midRearLeftTireBone, wheelInfo.m_rearLeftHeightOffset, this.m_midRearWheelRotation)
        setRearWheel(robj, this.m_midRearRightTireBone, wheelInfo.m_rearRightHeightOffset, this.m_midRearWheelRotation)
      }
      if (this.m_midMidLeftTireBone && wheelInfo) {
        setRearWheel(robj, this.m_midMidLeftTireBone, wheelInfo.m_rearLeftHeightOffset, this.m_midRearWheelRotation)
        setRearWheel(robj, this.m_midMidRightTireBone, wheelInfo.m_rearRightHeightOffset, this.m_midRearWheelRotation)
      }
    }

    this.raiseDust(obj, physics, speed, wheelInfo?.m_framesAirborne ?? 0)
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
