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

// Translated to TypeScript and changed: HelicopterSlowDeathUpdate.cpp and HelicopterSlowDeathUpdate.h.

import {
  AudioEventRTS, Coord3D, Cos, type DamageInfo, DisabledType, EjectPilotDie, FXList, type FieldParse, G, GameLogicRandomValueReal, INI, INVALID_ANGLE, KindOfType, LOGICFRAMES_PER_SECOND, Matrix3D,
  ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, type ParticleSystemTemplate, Sin, SlowDeathBehavior, SlowDeathBehaviorModuleData,
  StaticNameKey, type Thing, UpdateSleepTime, VeterancyLevel, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('HelicopterSlowDeathBehavior')

/** Of update, which only GameLogic calls. */
const xfrm = new Matrix3D()
const force = new Coord3D()
const tmpPt = new Coord3D()

const dataFieldParse: readonly FieldParse<HelicopterSlowDeathBehaviorModuleData>[] = [
  ['SpiralOrbitTurnRate', INI.parseAngularVelocityReal, null, 'm_spiralOrbitTurnRate'],
  ['SpiralOrbitForwardSpeed', INI.parseVelocityReal, null, 'm_spiralOrbitForwardSpeed'],
  ['SpiralOrbitForwardSpeedDamping', INI.parseReal, null, 'm_spiralOrbitForwardSpeedDamping'],
  ['MinSelfSpin', INI.parseAngularVelocityReal, null, 'm_minSelfSpin'],
  ['MaxSelfSpin', INI.parseAngularVelocityReal, null, 'm_maxSelfSpin'],
  ['SelfSpinUpdateDelay', INI.parseDurationReal, null, 'm_selfSpinUpdateDelay'],
  ['SelfSpinUpdateAmount', INI.parseAngleReal, null, 'm_selfSpinUpdateAmount'],
  ['FallHowFast', INI.parsePercentToReal, null, 'm_fallHowFast'],
  ['MinBladeFlyOffDelay', INI.parseDurationReal, null, 'm_minBladeFlyOffDelay'],
  ['MaxBladeFlyOffDelay', INI.parseDurationReal, null, 'm_maxBladeFlyOffDelay'],
  ['AttachParticle', INI.parseParticleSystemTemplate, null, 'm_attachParticleSystem'],
  ['AttachParticleBone', INI.parseAsciiString, null, 'm_attachParticleBone'],
  ['AttachParticleLoc', INI.parseCoord3D, null, 'm_attachParticleLoc'],
  ['BladeObjectName', INI.parseAsciiString, null, 'm_bladeObjectName'],
  ['BladeBoneName', INI.parseAsciiString, null, 'm_bladeBone'],
  ['OCLEjectPilot', INI.parseObjectCreationList, null, 'm_oclEjectPilot'],
  ['FXBlade', INI.parseFXList, null, 'm_fxBlade'],
  ['OCLBlade', INI.parseObjectCreationList, null, 'm_oclBlade'],
  ['FXHitGround', INI.parseFXList, null, 'm_fxHitGround'],
  ['OCLHitGround', INI.parseObjectCreationList, null, 'm_oclHitGround'],
  ['FXFinalBlowUp', INI.parseFXList, null, 'm_fxFinalBlowUp'],
  ['OCLFinalBlowUp', INI.parseObjectCreationList, null, 'm_oclFinalBlowUp'],
  ['DelayFromGroundToFinalDeath', INI.parseDurationReal, null, 'm_delayFromGroundToFinalDeath'],
  ['FinalRubbleObject', INI.parseAsciiString, null, 'm_finalRubbleObject'],
  ['SoundDeathLoop', INI.parseAudioEventRTS, null, 'm_deathSound'],
  ['MaxBraking', INI.parseAccelerationReal, null, 'm_maxBraking'],
  [null, null, null, 0],
]

export class HelicopterSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  /** (rads per frame) rate at which we do big circles down toward the ground */
  m_spiralOrbitTurnRate = 0
  /** (dist per frame) speed at which we move "forward" in the downward spiral */
  m_spiralOrbitForwardSpeed = 0
  /** every frame our forward speed in the orbit is adjusted by this amount */
  m_spiralOrbitForwardSpeedDamping = 1 // no damping
  /** (rads per frame) min turning rate at which we spin around our center of gravity */
  m_minSelfSpin = 0
  /** (rads per frame) max turning rate at which we spin around our center of gravity */
  m_maxSelfSpin = 0
  /** (frames) every this many frames we will update the self spin angle, but we'll keep it inbetween the min and max self spin */
  m_selfSpinUpdateDelay = 0
  /** (radian) when we update the self spin every SelfSpinUpdateDelay frames, we change it this much, but keep it between min and max self spin */
  m_selfSpinUpdateAmount = 0
  /** a fraction of gravity we use to modify the helicopter's locomotor lift */
  m_fallHowFast = 0
  /** (frames) min and max frame that the blade will fly off at */
  m_minBladeFlyOffDelay = 0
  m_maxBladeFlyOffDelay = 0
  m_attachParticleSystem: ParticleSystemTemplate | null = null
  m_attachParticleBone = ''
  /** loc attach particle system to if bone not present */
  m_attachParticleLoc = new Coord3D()
  m_bladeObjectName = ''
  /** bone name of main propeller blade */
  m_bladeBone = ''
  m_oclEjectPilot: ObjectCreationList | null = null
  m_fxBlade: FXList | null = null
  m_oclBlade: ObjectCreationList | null = null
  m_fxHitGround: FXList | null = null
  m_oclHitGround: ObjectCreationList | null = null
  m_fxFinalBlowUp: FXList | null = null
  m_oclFinalBlowUp: ObjectCreationList | null = null
  /** (frames) delay from when we hit the ground to final BOOM! */
  m_delayFromGroundToFinalDeath = 0
  /** final rubble object to create after it's ALL over */
  m_finalRubbleObject = ''
  /** max braking we may use during death spiral */
  m_maxBraking = 99999
  /** Sound played during death sequence. */
  m_deathSound = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SlowDeathBehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

// we use these to guide the direction of the circular orbit, as well as the direction the object self spins
const ORBIT_DIRECTION_LEFT = 1

/** Helicopter slow deaths */
export class HelicopterSlowDeathBehavior extends SlowDeathBehavior {
  m_orbitDirection = ORBIT_DIRECTION_LEFT
  /** angle of the direction "forward" we want to move in our downspin which is independent of the actual direction angle of the object */
  m_forwardAngle = 0
  /** the speed we're travelling forward in our spiral orbit */
  m_forwardSpeed = 0
  /** rads per frame that we change our facing direction */
  m_selfSpin = 0
  /** TRUE when our self spin rate is increasing towards the MaxSelfSpin */
  m_selfSpinTowardsMax = false
  m_lastSelfSpinUpdateFrame = 0
  m_bladeFlyOffFrame = 0
  m_hitGroundFrame = 0
  m_deathSound = new AudioEventRTS()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HelicopterSlowDeathBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getHelicopterSlowDeathBehaviorModuleData(): HelicopterSlowDeathBehaviorModuleData { return this.getModuleData() as HelicopterSlowDeathBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HelicopterSlowDeathBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, HelicopterSlowDeathBehaviorModuleData.buildFieldParse)
    return data
  }

  override beginSlowDeath(damageInfo: DamageInfo | null): void {
    super.beginSlowDeath(damageInfo)

    // stop the current movement sound
    if (this.getObject()!.getDrawable()) this.getObject()!.getDrawable()!.stopAmbientSound()

    const modData = this.getHelicopterSlowDeathBehaviorModuleData()

    this.m_deathSound.set(modData.m_deathSound)

    if (this.m_deathSound.getEventName() !== '') {
      this.m_deathSound.setObjectID(this.getObject()!.getID())
      this.m_deathSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_deathSound))
    }

    // pick a frame we will fly the blade off at
    this.m_bladeFlyOffFrame = GameLogicRandomValueReal(modData.m_minBladeFlyOffDelay, modData.m_maxBladeFlyOffDelay) >>> 0

    // for now, make it always fall to the left
    this.m_orbitDirection = ORBIT_DIRECTION_LEFT

    // record the current forward angle of the object to be the start angle of our downward spin circle angle
    this.m_forwardAngle = this.getObject()!.getOrientation()

    // set our forward speed in the spiral orbit speed to that specified
    this.m_forwardSpeed = modData.m_spiralOrbitForwardSpeed

    // start our self spinning at the min self spin rate
    this.m_selfSpin = modData.m_minSelfSpin

    // we will start off changing the self spin towards the MaxSelfSpin
    this.m_selfSpinTowardsMax = true

    // the fall of the helicopter
    if (!this.getObject()!.getAIUpdateInterface()) return
    const locomotor = this.getObject()!.getAIUpdateInterface()!.getCurLocomotor()!
    locomotor.setMaxLift(fround(-G.TheWritableGlobalData!.m_gravity * fround(1 - modData.m_fallHowFast)))
    locomotor.setMaxBraking(modData.m_maxBraking)

    // attach particle system to bone if present
    if (modData.m_attachParticleSystem) {
      const pSys = G.TheParticleSystemManager!.createParticleSystem(modData.m_attachParticleSystem)
      if (pSys) {
        // where do the offset attachment to
        if (modData.m_attachParticleBone !== '') {
          const draw = this.getObject()!.getDrawable()

          if (draw) {
            const pos = new Coord3D()

            if (draw.getPristineBonePositions(modData.m_attachParticleBone, 0, [pos], null, 1)) pSys.setPosition(pos)
          }
        } else {
          // use location coord specified ... it will be zero if not given which is center of obj anyway
          pSys.setPosition(modData.m_attachParticleLoc)
        }

        pSys.attachToObject(this.getObject())
      }
    }
  }

  override update(): UpdateSleepTime {
    super.update()

    // get out of here if we're not activated yet
    if (this.isSlowDeathActivated() === false) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const modData = this.getHelicopterSlowDeathBehaviorModuleData()
    const copter = this.getObject()!

    // update self spin and orbit if we haven't hit the ground yet
    if (this.m_hitGroundFrame === 0) {
      // change the angle of the helicopter based on the spiral rate for the turning on the large downward spin circle
      xfrm.set(copter.getTransformMatrix()!)
      xfrm.In_Place_Pre_Rotate_Z(fround(this.m_selfSpin * this.m_orbitDirection))
      copter.setTransformMatrix(xfrm)

      // over time we change the rate at which we self spin around our center of gravity ... we
      // will ping pong back and forth between the MinSelfSpin and MaxSelfSpin defined in INI
      if (modData.m_selfSpinUpdateDelay && fround((G.TheGameLogic!.getFrame() - this.m_lastSelfSpinUpdateFrame) >>> 0) > modData.m_selfSpinUpdateDelay) {
        if (this.m_selfSpinTowardsMax === true) {
          // we're going towards the max self spin, increase it
          this.m_selfSpin = fround(this.m_selfSpin + fround(modData.m_selfSpinUpdateAmount / LOGICFRAMES_PER_SECOND))
          if (this.m_selfSpin > modData.m_maxSelfSpin) {
            this.m_selfSpin = modData.m_maxSelfSpin // cap at max
            this.m_selfSpinTowardsMax = false // now start changing spin towards min again
          }
        } else {
          // we're going towards the min self spin, decrease it
          this.m_selfSpin = fround(this.m_selfSpin - fround(modData.m_selfSpinUpdateAmount / LOGICFRAMES_PER_SECOND))
          if (this.m_selfSpin < modData.m_minSelfSpin) {
            this.m_selfSpin = modData.m_minSelfSpin // cap at min
            this.m_selfSpinTowardsMax = true // now start changing spin towards max again
          }
        }

        // we have made a change to the self spinning
        this.m_lastSelfSpinUpdateFrame = G.TheGameLogic!.getFrame()
      }

      const physics = copter.getPhysics()!

      // apply a force to the helicopter pushing it in a forward motion according to the
      // forward angle & speed we are keeping track of to make our downward circle (that forward angle
      // is *NOT* the angle the object is facing
      force.x = fround(Cos(this.m_forwardAngle) * this.m_forwardSpeed)
      force.y = fround(Sin(this.m_forwardAngle) * this.m_forwardSpeed)
      force.z = 0
      physics.applyMotiveForce(force)

      // update our forward angle for travelling along the large spiral downward circle
      this.m_forwardAngle = fround(this.m_forwardAngle + fround(modData.m_spiralOrbitTurnRate * this.m_orbitDirection))

      // adjust our forward spiral orbit by the damping factor specified
      this.m_forwardSpeed = fround(this.m_forwardSpeed * modData.m_spiralOrbitForwardSpeedDamping)

      // is it time to have the blade fly off
      if (this.m_bladeFlyOffFrame > 0) {
        this.m_bladeFlyOffFrame--
        if (this.m_bladeFlyOffFrame <= 0) {
          const bladePos = copter.getPosition()!.clone()

          // get the blade position from the bone in the model
          const draw = copter.getDrawable()
          if (draw) {
            // Without that bone the position in the world is taken for one of the model, as in the C++.
            draw.getPristineBonePositions(modData.m_bladeBone, 0, [bladePos], null, 1)
            draw.convertBonePosToWorldPos(bladePos, null, bladePos, null)
          }

          // run the fx at the blade position
          FXList.doFXPos(modData.m_fxBlade, bladePos)
          ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(modData.m_oclBlade, copter, bladePos, null, INVALID_ANGLE)

          // if we have (potentially) a pilot ejection, do it here.
          // note that we call EjectPilotDie::ejectPilot() rather than ObjectCreationList::create(),
          // because the former makes the right sounds, and also constrains to veteran-or-better status.
          if (modData.m_oclEjectPilot && copter.getVeterancyLevel() > VeterancyLevel.LEVEL_REGULAR) EjectPilotDie.ejectPilot(modData.m_oclEjectPilot, copter, null)
        }
      }
    }

    let hitATree = false
    // Here we want to make sure we crash if we collide with a tree on the way down
    const phys = copter.getPhysics()
    if (this.m_hitGroundFrame === 0 && phys) {
      const treeID = phys.getLastCollidee()
      const tree = G.TheGameLogic!.findObjectByID(treeID)
      if (tree) {
        if (tree.isKindOf(KindOfType.KINDOF_SHRUBBERY)) hitATree = true
      }
    }

    // when we hit the ground
    const pos = copter.getPosition()!
    if (this.m_hitGroundFrame === 0) {
      // srj sez: if we haven't yet hit the ground, adjust our layer properly so we crash on bridges
      tmpPt.set(pos)
      tmpPt.z = 99999
      const newLayer = G.TheTerrainLogic!.getHighestLayerForDestination(tmpPt)
      copter.setLayer(newLayer)

      const ground = G.TheTerrainLogic!.getLayerHeight(tmpPt.x, tmpPt.y, newLayer)

      if (pos.z <= fround(ground + 1) || hitATree) {
        // mark the frame we hit the ground on
        this.m_hitGroundFrame = G.TheGameLogic!.getFrame()

        // make hit ground effect
        FXList.doFXObj(modData.m_fxHitGround, copter)
        ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(modData.m_oclHitGround, copter, null)

        // hold the copter in place now
        copter.setDisabled(DisabledType.DISABLED_HELD)

        // special damage state ... has the blades no on anymore
        const draw = copter.getDrawable()
        if (draw) draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_SPECIAL_DAMAGED)

        // Stop the sound from playing.
        G.TheAudio!.removeAudioEvent(this.m_deathSound.getPlayingHandle())
      }
    }

    // if we're on the ground, see if it's time for our final boom
    if (this.m_hitGroundFrame && fround((G.TheGameLogic!.getFrame() - this.m_hitGroundFrame) >>> 0) > modData.m_delayFromGroundToFinalDeath) {
      // make effect
      FXList.doFXObj(modData.m_fxFinalBlowUp, copter)
      ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(modData.m_oclFinalBlowUp, copter, null)

      // we are now all done, destroy us and make a rubble shell copter
      const ttn = G.TheThingFactory!.findTemplate(modData.m_finalRubbleObject)
      const rubble = G.TheThingFactory!.newObject(ttn, copter.getTeam())
      if (rubble) rubble.setTransformMatrix(copter.getTransformMatrix())

      // destroy the copter finally
      G.TheGameLogic!.destroyObject(copter)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_orbitDirection'))
    xfer.xferReal(refTo(this, 'm_forwardAngle'))
    xfer.xferReal(refTo(this, 'm_forwardSpeed'))
    xfer.xferReal(refTo(this, 'm_selfSpin'))
    xfer.xferBool(refTo(this, 'm_selfSpinTowardsMax'))
    xfer.xferUnsignedInt(refTo(this, 'm_lastSelfSpinUpdateFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_bladeFlyOffFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_hitGroundFrame'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
