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

// Translated to TypeScript and changed: JetSlowDeathBehavior.cpp and JetSlowDeathBehavior.h.

import {
  AudioEventRTS, type DamageInfo, FXList, type FieldParse, G, INI, KindOfType, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList,
  ObjectStatusTypes, PathfindLayerEnum, SlowDeathBehavior, SlowDeathBehaviorModuleData, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('JetSlowDeathBehavior')

const DECK_HEIGHT_OFFSET = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_DECK_HEIGHT_OFFSET)

const dataFieldParse: readonly FieldParse<JetSlowDeathBehaviorModuleData>[] = [
  ['FXOnGroundDeath', INI.parseFXList, null, 'm_fxOnGroundDeath'],
  ['OCLOnGroundDeath', INI.parseObjectCreationList, null, 'm_oclOnGroundDeath'],
  ['FXInitialDeath', INI.parseFXList, null, 'm_fxInitialDeath'],
  ['OCLInitialDeath', INI.parseObjectCreationList, null, 'm_oclInitialDeath'],
  ['DelaySecondaryFromInitialDeath', INI.parseDurationUnsignedInt, null, 'm_delaySecondaryFromInitialDeath'],
  ['FXSecondary', INI.parseFXList, null, 'm_fxSecondary'],
  ['OCLSecondary', INI.parseObjectCreationList, null, 'm_oclSecondary'],
  ['FXHitGround', INI.parseFXList, null, 'm_fxHitGround'],
  ['OCLHitGround', INI.parseObjectCreationList, null, 'm_oclHitGround'],
  ['DelayFinalBlowUpFromHitGround', INI.parseDurationUnsignedInt, null, 'm_delayFinalBlowUpFromHitGround'],
  ['FXFinalBlowUp', INI.parseFXList, null, 'm_fxFinalBlowUp'],
  ['OCLFinalBlowUp', INI.parseObjectCreationList, null, 'm_oclFinalBlowUp'],
  ['DeathLoopSound', INI.parseAudioEventRTS, null, 'm_deathLoopSound'],
  ['RollRate', INI.parseReal, null, 'm_rollRate'],
  ['RollRateDelta', INI.parsePercentToReal, null, 'm_rollRateDelta'],
  ['PitchRate', INI.parseReal, null, 'm_pitchRate'],
  ['FallHowFast', INI.parsePercentToReal, null, 'm_fallHowFast'],
  [null, null, null, 0],
]

export class JetSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  /** fx list executed on death when destoyed on ground */
  m_fxOnGroundDeath: FXList | null = null
  /** ocl list executed on death when destroyed on ground */
  m_oclOnGroundDeath: ObjectCreationList | null = null
  m_fxInitialDeath: FXList | null = null
  m_oclInitialDeath: ObjectCreationList | null = null
  /** delay (in frames) from initial death, to the secondary event */
  m_delaySecondaryFromInitialDeath = 0
  m_fxSecondary: FXList | null = null
  m_oclSecondary: ObjectCreationList | null = null
  m_fxHitGround: FXList | null = null
  m_oclHitGround: ObjectCreationList | null = null
  /** delay (in frames) from hit ground, to final explosion */
  m_delayFinalBlowUpFromHitGround = 0
  m_fxFinalBlowUp: FXList | null = null
  m_oclFinalBlowUp: ObjectCreationList | null = null
  /** our initial roll rate */
  m_rollRate = 0
  /** how our roll rate changes over time */
  m_rollRateDelta = 1
  /** spin speed on another axis after hitting the ground */
  m_pitchRate = 0
  /** a fraction of gravity we use to modify the jet locmotor lift */
  m_fallHowFast = 0
  m_deathLoopSound = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SlowDeathBehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Death sequence for jets */
export class JetSlowDeathBehavior extends SlowDeathBehavior {
  /** fame we died on */
  m_timerDeathFrame = 0
  /** frame we landed on the ground on */
  m_timerOnGroundFrame = 0
  m_rollRate = 0
  m_deathLoopSound = new AudioEventRTS()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new JetSlowDeathBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getJetSlowDeathBehaviorModuleData(): JetSlowDeathBehaviorModuleData { return this.getModuleData() as JetSlowDeathBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new JetSlowDeathBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, JetSlowDeathBehaviorModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    const us = this.getObject()!

    // if the jet is on the ground we do just our ground fx death
    if (us.isSignificantlyAboveTerrain() === false || us.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
      const modData = this.getJetSlowDeathBehaviorModuleData()

      FXList.doFXObj(modData.m_fxOnGroundDeath, us)

      ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(modData.m_oclOnGroundDeath, us, null)

      G.TheGameLogic!.destroyObject(us)
    } else {
      // extend base class for slow death and begin the slow death behavior
      super.onDie(damageInfo)
    }

    this.getObject()!.clearStatus(DECK_HEIGHT_OFFSET)
  }

  override beginSlowDeath(damageInfo: DamageInfo | null): void {
    super.beginSlowDeath(damageInfo)

    const us = this.getObject()!
    const modData = this.getJetSlowDeathBehaviorModuleData()

    // record the frame we died on
    this.m_timerDeathFrame = G.TheGameLogic!.getFrame()

    // do some effects
    FXList.doFXObj(modData.m_fxInitialDeath, us)
    ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(modData.m_oclInitialDeath, us, null)

    // start audio loop playing
    this.m_deathLoopSound.set(modData.m_deathLoopSound)
    if (this.m_deathLoopSound.getEventName() !== '') {
      this.m_deathLoopSound.setObjectID(us.getID())
      this.m_deathLoopSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_deathLoopSound))
    }

    // initialize our roll rate to that defined as the initial value in the module data
    this.m_rollRate = modData.m_rollRate

    // set the locomotor so that the plane starts falling
    const locomotor = us.getAIUpdateInterface()!.getCurLocomotor()!
    locomotor.setMaxLift(fround(-G.TheWritableGlobalData!.m_gravity * fround(1 - modData.m_fallHowFast)))

    // do not allow the jet to turn anymore
    locomotor.setMaxTurnRate(0)
  }

  override update(): UpdateSleepTime {
    super.update()

    // if the death is not activated, do nothing else
    if (this.isSlowDeathActivated() === false) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const us = this.getObject()!
    const modData = this.getJetSlowDeathBehaviorModuleData()

    // roll us around in the air
    const physics = us.getPhysics()
    if (physics) physics.setRollRate(this.m_rollRate)

    // adjust the roll rate over time
    this.m_rollRate = fround(this.m_rollRate * modData.m_rollRateDelta)

    // do effects for death while in the air
    if (this.m_timerOnGroundFrame === 0) {
      const layer = G.TheTerrainLogic!.getLayerForDestination(us.getPosition())
      us.setLayer(layer)
      let height: number
      if (layer === PathfindLayerEnum.LAYER_GROUND) {
        // (this is more efficient than getGroundHeight because the info is cached)
        height = us.getHeightAboveTerrain()
      } else {
        const layerHeight = G.TheTerrainLogic!.getLayerHeight(us.getPosition()!.x, us.getPosition()!.y, layer)
        height = fround(us.getPosition()!.z - layerHeight)
        // slop a little bit for bridges, since we tend to end up fractionally
        // above 'em, and it's easier to just slop it here
        if (height >= 0 && height <= 1) height = 0
      }

      let hitATree = false
      // Here we want to make sure we crash if we collide with a tree on the way down
      const phys = us.getPhysics()
      if (this.m_timerOnGroundFrame === 0 && phys) {
        const treeID = phys.getLastCollidee()
        const tree = G.TheGameLogic!.findObjectByID(treeID)
        if (tree) {
          if (tree.isKindOf(KindOfType.KINDOF_SHRUBBERY)) hitATree = true
        }
      }

      // when we've hit the ground, we're totally done
      if (height <= 0 || hitATree) {
        // stop the death looping sound at the right time
        G.TheAudio!.removeAudioEvent(this.m_deathLoopSound.getPlayingHandle())

        // do some effects
        FXList.doFXObj(modData.m_fxHitGround, us)
        ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(modData.m_oclHitGround, us, null)

        // we are now on the ground
        this.m_timerOnGroundFrame = G.TheGameLogic!.getFrame()

        // start us rolling on another axis too
        if (physics) physics.setPitchRate(modData.m_pitchRate)
      }

      // timers for the secondary effect
      if (this.m_timerDeathFrame !== 0 && (G.TheGameLogic!.getFrame() - this.m_timerDeathFrame) >>> 0 >= modData.m_delaySecondaryFromInitialDeath) {
        // do some effects
        FXList.doFXObj(modData.m_fxSecondary, us)
        ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(modData.m_oclSecondary, us, null)

        // clear the death frame timer since we've already executed the event now
        this.m_timerDeathFrame = 0
      }
    } else {
      // we are on the ground, pay attention to the final explosion timers
      if ((G.TheGameLogic!.getFrame() - this.m_timerOnGroundFrame) >>> 0 >= modData.m_delayFinalBlowUpFromHitGround) {
        // do some effects
        FXList.doFXObj(modData.m_fxFinalBlowUp, us)
        ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(modData.m_oclFinalBlowUp, us, null)

        // we're all done now
        G.TheGameLogic!.destroyObject(us)
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    // timer death frame
    xfer!.xferUnsignedInt(refTo(this, 'm_timerDeathFrame'))

    // on ground frame
    xfer!.xferUnsignedInt(refTo(this, 'm_timerOnGroundFrame'))

    // roll rate
    xfer!.xferReal(refTo(this, 'm_rollRate'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
