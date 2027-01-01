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

// Translated to TypeScript and changed: SpecialAbilityUpdate.cpp and SpecialAbilityUpdate.h.

import {
  AudioEventRTS, type CommandButton, CommandOption, CommandSourceType, Coord3D, DisabledType, DistanceCalculationType, EvaMessage, type FieldParse, G, GameLogicRandomValueReal, GameMakeColor, INI, IterOrderType,
  KINDOFMASK_NONE, KindOfType, Large, type LaserUpdate, MAKE_KINDOF_MASK, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData, type MultiIniFieldParse, ModelConditionFlagType,
  NO_MAX_SHOTS_LIMIT, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, PATHFIND_CELL_SIZE_F, PI, PartitionFilterAcceptByKindOf, PartitionFilterLineOfSight, PartitionFilterSamePlayer,
  type ParticleSystemTemplate, RGBColor, Relationship, SPECIAL_ABILITY_HUGE_DISTANCE, SpecialAbilityUpdate_PackingState, type SpecialPowerModuleInterface, type SpecialPowerTemplate, SpecialPowerType, type SpecialPowerUpdateInterface,
  SpecialPowerUpdateModule, StaticNameKey, type StickyBombUpdate, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponLockType, WeaponSlotType, type Waypoint, type Xfer, XferType, format, ref, refTo,
  toInt, RTS,
  isTruce, Comfort,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SpecialAbilityUpdate')
const key_LaserUpdate = new StaticNameKey('LaserUpdate')
const key_StickyBombUpdate = new StaticNameKey('StickyBombUpdate')

const { MODELCONDITION_UNPACKING, MODELCONDITION_PACKING, MODELCONDITION_FIRING_A, MODELCONDITION_RAISING_FLAG } = ModelConditionFlagType
const ALL_CONDITIONS = MAKE_MODELCONDITION_MASK(MODELCONDITION_UNPACKING, MODELCONDITION_PACKING, MODELCONDITION_FIRING_A, MODELCONDITION_RAISING_FLAG)
const UNPACKING_OR_PACKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_UNPACKING, MODELCONDITION_PACKING)
const UNPACKING_OR_RAISING_FLAG = MAKE_MODELCONDITION_MASK(MODELCONDITION_UNPACKING, MODELCONDITION_RAISING_FLAG)
const UNPACKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_UNPACKING)
const PACKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_PACKING)
const FIRING_A = MAKE_MODELCONDITION_MASK(MODELCONDITION_FIRING_A)
const RAISING_FLAG = MAKE_MODELCONDITION_MASK(MODELCONDITION_RAISING_FLAG)
const IS_USING_ABILITY = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY)

const { STATE_NONE, STATE_PACKING, STATE_UNPACKING, STATE_PACKED, STATE_UNPACKED } = SpecialAbilityUpdate_PackingState

/** Of initLaser, which runs each frame. */
const startPos = new Coord3D()
const endPos = new Coord3D()

const dataFieldParse: readonly FieldParse<SpecialAbilityUpdateModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  ['StartAbilityRange', INI.parseReal, null, 'm_startAbilityRange'],
  ['AbilityAbortRange', INI.parseReal, null, 'm_abilityAbortRange'],
  ['PreparationTime', INI.parseDurationUnsignedInt, null, 'm_preparationFrames'],
  ['PersistentPrepTime', INI.parseDurationUnsignedInt, null, 'm_persistentPrepFrames'],
  ['PackTime', INI.parseDurationUnsignedInt, null, 'm_packTime'],
  ['UnpackTime', INI.parseDurationUnsignedInt, null, 'm_unpackTime'],
  ['PreTriggerUnstealthTime', INI.parseDurationUnsignedInt, null, 'm_preTriggerUnstealthFrames'],
  ['SkipPackingWithNoTarget', INI.parseBool, null, 'm_skipPackingWithNoTarget'],
  ['PackUnpackVariationFactor', INI.parseReal, null, 'm_packUnpackVariationFactor'],
  ['SpecialObject', INI.parseAsciiString, null, 'm_specialObjectName'],
  ['SpecialObjectAttachToBone', INI.parseAsciiString, null, 'm_specialObjectAttachToBoneName'],
  ['MaxSpecialObjects', INI.parseUnsignedInt, null, 'm_maxSpecialObjects'],
  ['SpecialObjectsPersistent', INI.parseBool, null, 'm_specialObjectsPersistent'],
  ['EffectDuration', INI.parseDurationUnsignedInt, null, 'm_effectDuration'],
  ['EffectValue', INI.parseInt, null, 'm_effectValue'],
  ['UniqueSpecialObjectTargets', INI.parseBool, null, 'm_uniqueSpecialObjectTargets'],
  ['SpecialObjectsPersistWhenOwnerDies', INI.parseBool, null, 'm_specialObjectsPersistWhenOwnerDies'],
  ['AlwaysValidateSpecialObjects', INI.parseBool, null, 'm_alwaysValidateSpecialObjects'],
  ['FlipOwnerAfterPacking', INI.parseBool, null, 'm_flipObjectAfterPacking'],
  ['FlipOwnerAfterUnpacking', INI.parseBool, null, 'm_flipObjectAfterUnpacking'],
  ['FleeRangeAfterCompletion', INI.parseReal, null, 'm_fleeRangeAfterCompletion'],
  ['DisableFXParticleSystem', INI.parseParticleSystemTemplate, null, 'm_disableFXParticleSystem'],
  ['DoCaptureFX', INI.parseBool, null, 'm_doCaptureFX'],
  ['PackSound', INI.parseAudioEventRTS, null, 'm_packSound'],
  ['UnpackSound', INI.parseAudioEventRTS, null, 'm_unpackSound'],
  ['PrepSoundLoop', INI.parseAudioEventRTS, null, 'm_prepSoundLoop'],
  ['TriggerSound', INI.parseAudioEventRTS, null, 'm_triggerSound'],
  ['LoseStealthOnTrigger', INI.parseBool, null, 'm_loseStealthOnTrigger'],
  ['AwardXPForTriggering', INI.parseInt, null, 'm_awardXPForTriggering'],
  ['SkillPointsForTriggering', INI.parseInt, null, 'm_skillPointsForTriggering'],
  ['ApproachRequiresLOS', INI.parseBool, null, 'm_approachRequiresLOS'],
  ['ApproachRequiresLOS', INI.parseBool, null, 'm_approachRequiresLOS'],
  ['NeedToFaceTarget', INI.parseBool, null, 'm_needToFaceTarget'],
  ['PersistenceRequiresRecharge', INI.parseBool, null, 'm_persistenceRequiresRecharge'],
  [null, null, null, 0],
]

export class SpecialAbilityUpdateModuleData extends UpdateModuleData {
  m_specialObjectName = ''
  m_specialObjectAttachToBoneName = ''
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_startAbilityRange = SPECIAL_ABILITY_HUGE_DISTANCE
  m_abilityAbortRange = SPECIAL_ABILITY_HUGE_DISTANCE
  m_packUnpackVariationFactor = 0
  m_fleeRangeAfterCompletion = 0
  m_effectValue = 1
  m_awardXPForTriggering = 0
  m_skillPointsForTriggering = -1
  m_preparationFrames = 0
  m_persistentPrepFrames = 0
  m_effectDuration = 0
  m_maxSpecialObjects = 1
  m_packTime = 0
  m_unpackTime = 0
  m_preTriggerUnstealthFrames = 0
  m_skipPackingWithNoTarget = false
  m_specialObjectsPersistent = false
  m_uniqueSpecialObjectTargets = false
  m_specialObjectsPersistWhenOwnerDies = false
  m_flipObjectAfterPacking = false
  m_flipObjectAfterUnpacking = false
  m_alwaysValidateSpecialObjects = false
  /** the house color flashing while a building is getting captured */
  m_doCaptureFX = false
  m_loseStealthOnTrigger = false
  m_approachRequiresLOS = true
  m_needToFaceTarget = true
  m_persistenceRequiresRecharge = false
  m_disableFXParticleSystem: ParticleSystemTemplate | null = null
  m_packSound = new AudioEventRTS()
  m_unpackSound = new AudioEventRTS()
  m_prepSoundLoop = new AudioEventRTS()
  m_triggerSound = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/**
 * The brains of all special abilities of units. One that has every step does them in this order:
 *
 *   1 APPROACH: go to the target.
 *   2 UNPACK: play the animation (model condition UNPACKING).
 *   3 PREPARE: do something for a time, for example aim a laser.
 *   4 TRIGGER: the effect itself. A persistent ability goes back to 3 from here, until something stops it.
 *   5 PACK
 *   6 FINISH: clean up and turn the update off.
 *
 * An ability without a target sets off what the same ability has placed before: Colonel Burton's remote charges.
 */
export class SpecialAbilityUpdate extends SpecialPowerUpdateModule {
  m_prepSoundLoop = new AudioEventRTS()
  m_prepFrames = 0
  /** Used for packing/unpacking unit before or after using ability. */
  m_animFrames = 0
  m_targetID: ObjectID = ObjectID.INVALID_ID
  m_targetPos = new Coord3D()
  m_locationCount = 0
  m_specialObjectIDList: ObjectID[] = []
  /** The size of m_specialObjectIDList */
  m_specialObjectEntries = 0
  /** used to track the accelerating flash of the capture FX */
  m_captureFlashPhase = 0
  m_packingState: SpecialAbilityUpdate_PackingState = STATE_NONE
  m_active = false
  m_noTargetCommand = false
  m_facingInitiated = false
  m_facingComplete = false
  m_withinStartAbilityRange = false
  /** smaller targets cause this flag to toggle, making the particle effect more sparse */
  m_doDisableFXParticles = true

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    this.onExit(true)
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new SpecialAbilityUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getSpecialAbilityUpdateModuleData(): SpecialAbilityUpdateModuleData {
    return this.getModuleData() as SpecialAbilityUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpecialAbilityUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpecialAbilityUpdateModuleData.buildFieldParse)
    return data
  }

  override isSpecialAbility(): boolean { return true }
  override isActive(): boolean { return this.m_active }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return false }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return false }
  override setSpecialPowerOverridableDestination(_loc: Coord3D | null): void {}
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return this }
  override getCommandOption(): CommandOption { return 0 as CommandOption }

  isPreparationComplete(): boolean { return !this.m_prepFrames }
  isPersistentAbility(): boolean { return this.getSpecialAbilityUpdateModuleData().m_persistentPrepFrames > 0 }
  resetPreparation(): void { this.m_prepFrames = this.getSpecialAbilityUpdateModuleData().m_persistentPrepFrames }
  /** Forces a recharge of the special power module between two drops of a persistent ability (napalm bombs). */
  getDoesPersistenceRequireRecharge(): boolean { return this.getSpecialAbilityUpdateModuleData().m_persistenceRequiresRecharge }

  calcSleepTime(): UpdateSleepTime {
    return this.m_active || this.getSpecialAbilityUpdateModuleData().m_alwaysValidateSpecialObjects ? UpdateSleepTime.UPDATE_SLEEP_NONE : UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  override update(): UpdateSleepTime {
    const data = this.getSpecialAbilityUpdateModuleData()

    // Special objects can be destroyed at any time, also while the ability is over. That frees places for new ones.
    this.validateSpecialObjects()

    if (this.getObject()!.isEffectivelyDead()) {
      this.onExit(true)
      return this.calcSleepTime()
    }

    if (!this.m_active) return this.calcSleepTime()

    const ai = this.getObject()!.getAIUpdateInterface()
    if (!ai) {
      this.onExit(false)
      return this.calcSleepTime()
    }
    // The player or a script has ordered something else.
    if (ai.getLastCommandSource() !== CommandSourceType.CMD_FROM_AI) {
      this.onExit(false)
      return this.calcSleepTime()
    }
    if (!RTS.GENERALS && ai.isMoving() && this.isPowerCurrentlyInUse() && !this.m_facingInitiated) {
      // Capture is broken by movement just as if we had been given a direct command (above check).
      // However, the time of Facing the target is considered isPowerCurrentlyInUse, but isMoving.  So let that slide.
      switch (data.m_specialPowerTemplate!.getSpecialPowerType()) {
        case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING:
        case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING:
          this.onExit(false)
          return this.calcSleepTime()
      }
    }

    // STEP 2 & 5(6) -- packing and unpacking in progress. The end of packing ends the special ability.
    if (this.handlePackingProcessing()) return this.calcSleepTime()

    let shouldAbort = false

    // A dead target will end our special (if we are using a target).
    if (this.m_targetID !== ObjectID.INVALID_ID) {
      const target = G.TheGameLogic!.findObjectByID(this.m_targetID)

      if (target !== null) {
        // Somebody else has taken a neutral building meanwhile: during a truce it is his.
        if (target.isEffectivelyDead() || isTruce(this.getObject()!.getControllingPlayer(), target.getControllingPlayer())) shouldAbort = true
        else {
          switch (data.m_specialPowerTemplate!.getSpecialPowerType()) {
            case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING:
            case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING:
            case SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING:
              // it's been captured by a colleague! we should stop.
              if (target.getTeam() === this.getObject()!.getTeam()) shouldAbort = true
              if (RTS.GENERALS) break // It asks nothing else in any case.
            // deliberately falling through...
            case SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK:
            case SpecialPowerType.SPECIAL_BOOBY_TRAP:
              if (!RTS.GENERALS && target.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && target.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) === false) {
                if (!this.isPreparationComplete()) shouldAbort = true
              }
              break
            case SpecialPowerType.SPECIAL_REMOTE_CHARGES:
            case SpecialPowerType.SPECIAL_TIMED_CHARGES:
              if (!RTS.GENERALS && !this.needToUnpack()) {
                if (target.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && target.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) === false) {
                  if (!this.isPreparationComplete()) shouldAbort = true
                }
              }
              break
            case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES:
              if (!RTS.GENERALS && target.isKindOf(KindOfType.KINDOF_STRUCTURE)) shouldAbort = true
            // deliberately falling through
            case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK:
              if (!RTS.GENERALS && target.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && target.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) === false) {
                // where'd my target go? 'Twas here just a second ago.
                shouldAbort = true
              }
              break
          }
        }
      }
    }

    const spm = this.getMySPM()

    if (shouldAbort || spm === null) {
      ai.aiIdle(CommandSourceType.CMD_FROM_AI)
      this.onExit(false)
      return this.calcSleepTime()
    }

    if (!this.isPreparationComplete()) {
      // The special ability has fired, now continue to process it until it expires

      let SPMReady = true // normally considered ready since this ability has just been initiated
      if (this.isPersistentAbility() && this.getDoesPersistenceRequireRecharge()) {
        SPMReady = spm.isReady() && spm.getReadyFrame() < G.TheGameLogic!.getFrame()
      }

      // if power requires recharging, lets freeze prep countdown until power is ready
      if (SPMReady) this.m_prepFrames--

      if (this.isPreparationComplete()) {
        // STEP 4 -- TRIGGER (with preparation)
        this.triggerAbilityEffect()
        if (this.isPersistentAbility()) {
          // VARIATION -- PERSISTENCE (repeats preparation)
          this.resetPreparation()

          // tell the special power module to restart the recharge timer
          if (this.getDoesPersistenceRequireRecharge()) spm.startPowerRecharge()
        } else {
          this.endPreparation()
          if (this.needToPack()) {
            // STEP 5 -- PACK. Its end is handled in handlePackingProcessing().
            this.startPacking(true)
          } else {
            // STEP 6 -- FINISH
            this.finishAbility()
          }
        }
      } else {
        // Process the preparation if it's still not complete.
        const continuePrep = this.continuePreparation()
        if (!continuePrep) {
          // We failed so abort!
          this.endPreparation()
          if (this.needToPack()) {
            // STEP 5 -- PACK
            this.startPacking(false)
          } else {
            // STEP 6 -- FINISH
            this.finishAbility()
          }
        }
      }
    } else if (this.isWithinStartAbilityRange()) {
      this.m_withinStartAbilityRange = true
      if (!this.isFacing() && this.needToFace()) {
        this.startFacing()
        return this.calcSleepTime()
      }

      if (this.needToUnpack()) {
        // STEP 2 -- UNPACK
        this.startUnpacking()
        return this.calcSleepTime()
      }

      if (this.m_packingState === STATE_UNPACKED) {
        // STEP 3 -- PREPARE
        this.startPreparation()

        if (this.isPreparationComplete()) {
          // STEP 4 -- TRIGGER (skipping preparation)
          this.triggerAbilityEffect()

          if (this.isPersistentAbility() && this.getDoesPersistenceRequireRecharge()) {
            // VARIATION -- PERSISTENCE (repeats preparation)
            this.resetPreparation()

            // tell the special power module to restart the recharge timer
            spm.startPowerRecharge()

            return this.calcSleepTime()
          } else this.endPreparation()

          if (this.needToPack()) {
            // STEP 5 -- PACK
            this.startPacking(true)
          } else {
            // STEP 6 -- FINISH
            this.finishAbility()
          }
        }
      }
    } else if (ai.isIdle()) {
      // STEP 1 -- APPROACH
      this.approachTarget()
    }
    return this.calcSleepTime()
  }

  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, _way: Waypoint | null, _commandOptions: number): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    const spTemplate = data.m_specialPowerTemplate

    // Check to make sure our modules are connected.
    if (spTemplate !== specialPowerTemplate) return false

    // Clear target values
    this.m_targetID = ObjectID.INVALID_ID
    this.m_targetPos.zero()
    this.m_locationCount = 0
    this.m_prepFrames = 0
    this.m_animFrames = 0
    this.m_packingState = STATE_PACKED
    this.m_facingInitiated = false
    this.m_facingComplete = false
    this.m_withinStartAbilityRange = false

    this.getObject()!.clearModelConditionFlags(ALL_CONDITIONS)

    if (targetObj) this.m_targetID = targetObj.getID()
    else if (targetPos) this.m_targetPos.set(targetPos)

    // Clear any old AI before starting this special ability.
    if (!this.getObject()!.getAIUpdateInterface()) return false
    this.getObject()!.getAIUpdateInterface()!.aiIdle(CommandSourceType.CMD_FROM_AI)

    // Determine whether we are triggering a command (rather than executing special at location or target)
    this.m_noTargetCommand = !targetObj && !targetPos

    if (data.m_unpackTime === 0 || (this.m_noTargetCommand && data.m_skipPackingWithNoTarget)) {
      // Only unpack if we need to -- setting it to unpacked will skip step 2 in the update
      this.m_packingState = STATE_UNPACKED
    }

    this.m_active = true

    // Prevent other mutually exclusive specials from running (kill them now if we're starting something else)
    this.disableOther(SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK)
    this.disableOther(SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK)
    this.disableOther(SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING)
    this.disableOther(SpecialPowerType.SPECIAL_REMOTE_CHARGES)
    this.disableOther(SpecialPowerType.SPECIAL_TIMED_CHARGES)
    if (!RTS.GENERALS) this.disableOther(SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING)
    this.disableOther(SpecialPowerType.SPECIAL_BOOBY_TRAP)

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)

    return true
  }

  /** Written out for each type in initiateIntentToDoSpecialPower of the C++. */
  private disableOther(type: SpecialPowerType): void {
    const disableSA = this.getObject()!.findSpecialAbilityUpdate(type)
    if (disableSA && disableSA !== this) disableSA.onExit(false)
  }

  override isPowerCurrentlyInUse(command: CommandButton | null = null): boolean {
    if (command) {
      if (command.getSpecialPowerTemplate() && command.getSpecialPowerTemplate()!.getSpecialPowerType() === SpecialPowerType.SPECIAL_REMOTE_CHARGES) {
        if ((command.getOptions() & CommandOption.CONTEXTMODE_COMMAND) === 0) {
          // This is the detonate charge button. Treat it backwards saying it's in use when we don't have any special objects (charges).
          // That way, the button will be grayed out.
          return this.getSpecialObjectCount() === 0
        }
      }
    }

    if (this.m_packingState !== STATE_NONE) {
      // exception for powers with zero reload time... they are ready to use immediately!
      if ((this.m_packingState === STATE_PACKING || this.m_packingState === STATE_PACKED) && command && command.getSpecialPowerTemplate()!.getReloadTime() === 0) return false

      if (this.m_withinStartAbilityRange) return true
    }

    return false
  }

  /** Does not put the update to sleep: update() does that itself by what it returns, and nearly always it is update() that comes here. */
  onExit(cleanup: boolean): void {
    const data = this.getSpecialAbilityUpdateModuleData()

    this.getObject()!.clearModelConditionFlags(ALL_CONDITIONS)
    this.getObject()!.clearStatus(IS_USING_ABILITY)

    G.TheAudio!.removeAudioEvent(this.m_prepSoundLoop.getPlayingHandle())
    this.endPreparation()

    if (!data.m_specialObjectsPersistent || (cleanup && !data.m_specialObjectsPersistWhenOwnerDies)) {
      // Delete special objects that aren't considered persistent whenever we turn off
      // leave the special ability update.
      this.killSpecialObjects()
    }

    this.m_active = false
    this.m_withinStartAbilityRange = false
    this.m_packingState = STATE_NONE
  }

  /** Counts down and clears the model state when finished. True while we are still packing or unpacking. */
  handlePackingProcessing(): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    if (this.m_animFrames > 0) {
      this.m_animFrames--
      if (this.m_animFrames === 0) {
        // We're done, so clear the states.
        this.getObject()!.clearModelConditionFlags(UNPACKING_OR_PACKING)

        if (this.m_packingState === STATE_UNPACKING) {
          if (data.m_flipObjectAfterUnpacking) this.getObject()!.setOrientation(fround(this.getObject()!.getOrientation() + PI))
          this.m_packingState = STATE_UNPACKED
        } else if (this.m_packingState === STATE_PACKING) {
          if (data.m_flipObjectAfterPacking) this.getObject()!.setOrientation(fround(this.getObject()!.getOrientation() + PI))
          // We just finished packing up, therefore we have completed our special ability.
          this.m_packingState = STATE_PACKED

          this.finishAbility()

          return true
        }

        return false
      }

      // the ability to disable stealth before triggering
      if (data.m_loseStealthOnTrigger && this.m_animFrames < data.m_preTriggerUnstealthFrames) {
        const stealth = this.getObject()!.getStealth()
        if (stealth) stealth.markAsDetected()
      }

      return true
    }
    return false
  }

  needToPack(): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    if (this.m_packingState === STATE_UNPACKED) {
      if (data.m_skipPackingWithNoTarget && this.m_noTargetCommand) return false
      if (data.m_packTime) return true
    }
    return false
  }

  needToUnpack(): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    if (this.m_packingState === STATE_PACKED) {
      if (data.m_skipPackingWithNoTarget && this.m_noTargetCommand) return false
      if (data.m_unpackTime) return true
    }
    return false
  }

  startPacking(success: boolean): void {
    const data = this.getSpecialAbilityUpdateModuleData()
    this.m_packingState = STATE_PACKING
    const variation = GameLogicRandomValueReal(fround(1 - data.m_packUnpackVariationFactor), fround(1 + data.m_packUnpackVariationFactor))
    this.m_animFrames = fround(fround(data.m_packTime) * variation) >>> 0

    // Set the animation state
    this.getObject()!.clearAndSetModelConditionFlags(UNPACKING_OR_RAISING_FLAG, PACKING)

    const sound = data.m_packSound.clone()
    sound.setObjectID(this.getObject()!.getID())
    G.TheAudio!.addAudioEvent(sound)

    // Sync the animation length to the time it'll take to pack.
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.setAnimationCompletionTime(this.m_animFrames)
    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) ai.aiBusy(CommandSourceType.CMD_FROM_AI)

    if (success) {
      const event = new AudioEventRTS()
      switch (data.m_specialPowerTemplate!.getSpecialPowerType()) {
        case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING:
          event.set(this.getObject()!.getTemplate()!.getPerUnitSound('VoiceCaptureBuildingComplete')!)
          break
        case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK:
          event.set(this.getObject()!.getTemplate()!.getPerUnitSound('VoiceDisableVehicleComplete')!)
          break
        case SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK:
          event.set(this.getObject()!.getTemplate()!.getPerUnitSound('VoiceStealCashComplete')!)
          break
        default:
          event.set(this.getObject()!.getTemplate()!.getVoiceTaskComplete()!)
          break
      }

      event.setObjectID(this.getObject()!.getID())
      G.TheAudio!.addAudioEvent(event)
    }
  }

  startUnpacking(): void {
    const data = this.getSpecialAbilityUpdateModuleData()
    this.m_packingState = STATE_UNPACKING
    const variation = GameLogicRandomValueReal(fround(1 - data.m_packUnpackVariationFactor), fround(1 + data.m_packUnpackVariationFactor))
    this.m_animFrames = fround(fround(data.m_unpackTime) * variation) >>> 0

    // Set the animation state
    this.getObject()!.clearAndSetModelConditionFlags(PACKING, UNPACKING)

    const sound = data.m_unpackSound.clone()
    sound.setObjectID(this.getObject()!.getID())
    G.TheAudio!.addAudioEvent(sound)

    // Sync the animation length to the time it'll take to unpack.
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.setAnimationCompletionTime(this.m_animFrames)
    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) ai.aiBusy(CommandSourceType.CMD_FROM_AI)
  }

  /** Is our object close enough to the target object or position? Also true if there is neither, so that the approach is left out. */
  isWithinStartAbilityRange(): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    const self = this.getObject()!

    // Quickly convert very short range approaches to "contact" class requiring collision before
    // stopping.
    let range = data.m_startAbilityRange
    const UNDERSIZE = fround(PATHFIND_CELL_SIZE_F * 0.25)
    range = Math.max(0, fround(range - UNDERSIZE))

    // Only get within range once.
    if (this.m_withinStartAbilityRange) return true

    let fDistSquared = 0
    let target: Object | null = null
    if (this.m_targetID !== ObjectID.INVALID_ID) {
      target = G.TheGameLogic!.findObjectByID(this.m_targetID)
      if (target) fDistSquared = G.ThePartitionManager!.getDistanceSquared(self, target, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    } else if (!this.m_targetPos.is(0)) {
      // It's zero if not used...
      fDistSquared = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(self, this.m_targetPos, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    } else {
      // No position, so this step is useless
      return true
    }

    // Check to see how far we are from the target!
    const fStartRangeSquared = fround(data.m_startAbilityRange * data.m_startAbilityRange)
    if (fDistSquared <= fStartRangeSquared) {
      if (range === 0 && this.m_targetID !== ObjectID.INVALID_ID) return this.hasCollidedWith(target)

      if (data.m_approachRequiresLOS) {
        // Make sure we can see the target!
        const filterLOS = new PartitionFilterLineOfSight(self)
        // The original looks 2.5 less far than he has come near, so whoever ends just there stands beside an oil derrick for ever and never captures it. In a large battle he begins.
        const iter = G.ThePartitionManager!.iterateObjectsInRange(self, Large.on ? data.m_startAbilityRange : range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, [filterLOS], IterOrderType.ITER_SORTED_NEAR_TO_FAR)!
        let isVisible = false
        for (let theTarget = iter.first(); theTarget; theTarget = iter.next()) {
          if (target === theTarget) {
            isVisible = true
            break
          }
        }
        iter.destroy()
        return isVisible
      } else return true
    }
    return false
  }

  /** Written out in isWithinStartAbilityRange and isWithinAbilityAbortRange of the C++. */
  private hasCollidedWith(target: Object | null): boolean {
    const self = this.getObject()!
    const iter = G.ThePartitionManager!.iteratePotentialCollisions(self.getPosition(), self.getGeometryInfo(), 0)!
    let hasCollided = false
    for (let them = iter.first(); them; them = iter.next()) {
      if (target === them) {
        hasCollided = true
        break
      }
    }
    iter.destroy()
    return hasCollided
  }

  /** If not, we abort the ability */
  isWithinAbilityAbortRange(): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    const self = this.getObject()!

    // Quickly convert very short range approaches to "contact" class requiring collision before
    // stopping.
    let range = data.m_startAbilityRange
    const UNDERSIZE = fround(PATHFIND_CELL_SIZE_F * 0.25)
    range = Math.max(0, fround(range - UNDERSIZE))

    let fDistSquared = 0
    let target: Object | null = null
    if (this.m_targetID !== ObjectID.INVALID_ID) {
      target = G.TheGameLogic!.findObjectByID(this.m_targetID)
      if (target) fDistSquared = G.ThePartitionManager!.getDistanceSquared(self, target, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    } else if (!this.m_targetPos.is(0)) {
      // It's zero if not used...
      fDistSquared = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(self, this.m_targetPos, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    } else {
      // No position, so this step is useless
      return true
    }

    // Check to see how far we are from the target!
    const fStartRangeSquared = fround(data.m_abilityAbortRange * data.m_abilityAbortRange)
    if (fDistSquared <= fStartRangeSquared) {
      if (range === 0 && this.m_targetID !== ObjectID.INVALID_ID) return this.hasCollidedWith(target)

      return true
    }
    return false
  }

  approachTarget(): boolean {
    const self = this.getObject()!
    if (this.m_targetID !== ObjectID.INVALID_ID) {
      const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
      if (target) {
        const ai = self.getAIUpdateInterface()
        if (ai) {
          ai.ignoreObstacle(target)
          ai.aiMoveToObject(target, CommandSourceType.CMD_FROM_AI)
          return true
        }
      }
    } else if (!this.m_targetPos.is(0)) {
      const ai = self.getAIUpdateInterface()
      if (ai) {
        ai.aiMoveToPosition(this.m_targetPos, CommandSourceType.CMD_FROM_AI)
        return true
      }
    }
    return false
  }

  /** Begins the preparation of ability -- like firing off a hacker attack, or laser tracer, etc. */
  startPreparation(): void {
    const data = this.getSpecialAbilityUpdateModuleData()
    const spTemplate = data.m_specialPowerTemplate!

    // Set the preparation timer
    this.m_prepFrames = data.m_preparationFrames

    switch (spTemplate.getSpecialPowerType()) {
      case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (target) {
          // Specialized code that specifically creates and looks up a laser update.
          const specialObject = this.createSpecialObject()
          if (specialObject) {
            if (!this.initLaser(specialObject, target)) return
          }
        }
        break
      }
      case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (target) {
          // it's been captured by a colleague! we should stop.
          if (target.getTeam() === this.getObject()!.getTeam()) return
          if (target.checkAndDetonateBoobyTrap(this.getObject())) {
            // Whoops, it was mined.  Cancel if it is now dead.
            if (target.isEffectivelyDead()) return
          }
        }

        this.getObject()!.clearAndSetModelConditionFlags(UNPACKING, RAISING_FLAG)
        const draw = this.getObject()!.getDrawable()
        if (draw) draw.setAnimationCompletionTime(data.m_preparationFrames)

        // Warn the victim so he might have a chance to react!
        if (target && target.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingBeingStolen)
        G.TheRadar!.tryInfiltrationEvent(target)

        break
      }

      case SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (target) {
          const r = this.getObject()!.getRelationship(target)
          if (r === Relationship.ALLIES) return

          // Specialized code that specifically creates and looks up a laser update.
          const specialObject = this.createSpecialObject()
          if (specialObject) {
            if (!this.initLaser(specialObject, target)) return

            // For the hacker this sets up the looping typing animation.
            this.getObject()!.clearAndSetModelConditionFlags(UNPACKING, FIRING_A)
          }

          // Warn the victim so he might have a chance to react!
          if (spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING && target && target.isLocallyControlled()) {
            G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingBeingStolen)
          }
          G.TheRadar!.tryInfiltrationEvent(target)
        }
        break
      }
    }

    // Trigger the reset timer on the special power because we're officially starting it now!
    const spmInterface = this.getMySPM()
    if (spmInterface) spmInterface.markSpecialPowerTriggered(null) // Null for not creating a view object

    if (this.getObject()!.getAI()) this.getObject()!.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI) // just in case.  jba.
    this.getObject()!.setStatus(IS_USING_ABILITY)

    if (Comfort.m_repairSounds && this.m_prepSoundLoop.getPlayingHandle()) G.TheAudio!.removeAudioEvent(this.m_prepSoundLoop.getPlayingHandle()) // Who begins anew has not ended the first one, and nobody else would.
    this.m_prepSoundLoop.set(data.m_prepSoundLoop)
    this.m_prepSoundLoop.setObjectID(this.getObject()!.getID())
    this.m_prepSoundLoop.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_prepSoundLoop))
  }

  getMySPM(): SpecialPowerModuleInterface | null {
    const d = this.getSpecialAbilityUpdateModuleData()
    return this.getObject()!.getSpecialPowerModule(d.m_specialPowerTemplate)
  }

  initLaser(specialObject: Object, target: Object | null): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    const key = key_LaserUpdate.key()
    const draw = specialObject.getDrawable()
    if (!draw) {
      this.killSpecialObjects()
      return false
    }
    const update = draw.findClientUpdateModule(key) as LaserUpdate | null
    if (!update) {
      this.killSpecialObjects()
      return false
    }

    if (!this.getObject()!.getSingleLogicalBonePosition(data.m_specialObjectAttachToBoneName, startPos, null)) {
      // If we can't find the bone, then set it to our current position.
      startPos.set(this.getObject()!.getPosition()!)
    }

    if (target) target.getGeometryInfo().getCenterPosition(target.getPosition()!, endPos)
    else endPos.set(startPos)
    update.initLaser(this.getObject(), target, startPos, endPos, data.m_specialObjectAttachToBoneName)
    return true
  }

  /** Updates the preparation of ability -- like recalculating tracer lines. */
  continuePreparation(): boolean {
    const data = this.getSpecialAbilityUpdateModuleData()
    const spTemplate = data.m_specialPowerTemplate!

    // Check if we are within the abort distance, otherwise abort!
    if (data.m_abilityAbortRange < SPECIAL_ABILITY_HUGE_DISTANCE) {
      if (!this.isWithinAbilityAbortRange()) return false
    }

    switch (spTemplate.getSpecialPowerType()) {
      case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)

        // Target is dead, stop.
        if (!target) return false

        // It's been captured by a colleague, so cancel!
        const r = this.getObject()!.getRelationship(target)
        if (r === Relationship.ALLIES) return false

        // Specialized code that specifically creates and looks up a laser update.
        for (let it = 0; it < this.m_specialObjectIDList.length; ++it) {
          const specialObject = G.TheGameLogic!.findObjectByID(this.m_specialObjectIDList[it]!)
          if (specialObject) {
            if (!this.initLaser(specialObject, target)) return false
          }
        }
        break
      }

      case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING: {
        // PROCESS THE FLASHING WHILE GETTING CAPTURED FX HERE
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)

        // Target is dead, stop.
        if (!target) return false

        // It's been captured by a colleague, so cancel!
        const r = this.getObject()!.getRelationship(target)
        if (r === Relationship.ALLIES) return false

        if (data.m_doCaptureFX) {
          const targetDraw = target.getDrawable()

          if (targetDraw) {
            const lastPhase = (toInt(this.m_captureFlashPhase) & 1) !== 0 // were we in a flashy phase last frame?

            const denominator = fround(Math.max(1, data.m_preparationFrames))
            const increment = fround(1 - fround(fround(this.m_prepFrames) / denominator))
            this.m_captureFlashPhase = fround(this.m_captureFlashPhase + fround(increment / 3))

            const thisPhase = (toInt(this.m_captureFlashPhase) & 1) !== 0 // are we in a flashy phase this frame?

            if (lastPhase && !thisPhase) {
              const myHouseColor = new RGBColor()
              myHouseColor.setFromInt(this.getObject()!.getIndicatorColor())

              const saturation = G.TheWritableGlobalData!.m_selectionFlashSaturationFactor
              targetDraw.saturateRGB(myHouseColor, saturation)

              targetDraw.flashAsSelected(myHouseColor) // In MY house color, not his!

              const defectorTimerSound = G.TheAudio!.getMiscAudio()!.m_defectorTimerTickSound.clone()
              defectorTimerSound.setObjectID(this.m_targetID)
              G.TheAudio!.addAudioEvent(defectorTimerSound)
            }
          }
        }

        const spmInterface = this.getMySPM()
        if (spmInterface && spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING) {
          // these keep resetting the recharge timer while in use. (srj) // only for infantry capture, not black lotus which resets in triggerAbilityEffect()
          spmInterface.startPowerRecharge()
        }
        break
      }
    }
    return true
  }

  /** After the preparation time has elapsed, this part actually triggers the desired effect of the special ability. */
  triggerAbilityEffect(): void {
    const data = this.getSpecialAbilityUpdateModuleData()
    const spTemplate = data.m_specialPowerTemplate!
    const object = this.getObject()!

    // Award experience to units for triggering the ability (optional and ini specified).
    // NOTE: Be aware of persistent abilities that call trigger over and over again!
    if (data.m_awardXPForTriggering) {
      const xpTracker = object.getExperienceTracker()
      if (xpTracker) xpTracker.addExperiencePoints(data.m_awardXPForTriggering)
    }
    // Also add skill points. If unspecified, it'll use the award experience to units for triggering value.
    const skillPoints = data.m_skillPointsForTriggering !== -1 ? data.m_skillPointsForTriggering : data.m_awardXPForTriggering
    if (skillPoints > 0) {
      const player = object.getControllingPlayer()
      if (player) player.addSkillPoints(skillPoints)
    }

    const sound = data.m_triggerSound.clone()
    sound.setObjectID(object.getID())
    G.TheAudio!.addAudioEvent(sound)

    let okToLoseStealth = true

    switch (spTemplate.getSpecialPowerType()) {
      case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (target) {
          const weapon = object.getWeaponInWeaponSlot(WeaponSlotType.SECONDARY_WEAPON)
          if (weapon) {
            // lock it just till the weapon is empty or the attack is "done"
            object.setWeaponLock(WeaponSlotType.SECONDARY_WEAPON, WeaponLockType.LOCKED_TEMPORARILY)
            const ai = object.getAIUpdateInterface()
            if (ai) ai.aiAttackObject(target, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
          }
        }
        break
      }
      case SpecialPowerType.SPECIAL_HELIX_NAPALM_BOMB:
        // Couldn't be simpler... the special object is the bomb
        this.createSpecialObject()
        break
      case SpecialPowerType.SPECIAL_TANKHUNTER_TNT_ATTACK:
      case SpecialPowerType.SPECIAL_TIMED_CHARGES:
      case SpecialPowerType.SPECIAL_BOOBY_TRAP: {
        // Place new tnt.
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (!target) return

        if (target.checkAndDetonateBoobyTrap(this.getObject())) {
          // Whoops, it was mined.  Cancel if it or us is now dead.
          if (target.isEffectivelyDead() || this.getObject()!.isEffectivelyDead()) return
        }

        if (spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_BOOBY_TRAP && target.testStatus(ObjectStatusTypes.OBJECT_STATUS_BOOBY_TRAPPED)) {
          // The only way it can be booby trapped after a detonate would be if it is an allied booby trap.
          // Regardless of why, we can't double booby trap something.
          return
        }

        const charge = this.createSpecialObject()
        if (charge) {
          const update = charge.findUpdateModule(key_StickyBombUpdate.key()) as StickyBombUpdate | null
          if (!update) {
            this.killSpecialObjects()
            return
          }
          // Setting the producer ID allows the sticky bomb update module to initialize
          // and setup timers, etc.
          update.initStickyBomb(target, object)
        }
        break
      }
      case SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK: {
        // Disable the target temporarily.
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (!target) return

        const r = object.getRelationship(target)
        if (r === Relationship.ALLIES) return

        // Disable the target for a specified amount of time.
        target.setDisabledUntil(DisabledType.DISABLED_HACKED, (G.TheGameLogic!.getFrame() + data.m_effectDuration) >>> 0)

        let durationInterleaveFactor = 1
        const targetFootprintArea = target.getGeometryInfo().getFootprintArea()

        if (targetFootprintArea < 300 && target.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          this.m_doDisableFXParticles = !this.m_doDisableFXParticles // toggle if small building
          durationInterleaveFactor = 2
        }

        if (this.m_doDisableFXParticles) {
          const tmp = data.m_disableFXParticleSystem
          if (tmp) {
            // Numbers of the simulation, although only the drawing uses them. As in the reference they are drawn first, so that they do not depend on the particles.
            const offs = new Coord3D()
            target.getGeometryInfo().makeRandomOffsetWithinFootprint(offs)

            const sys = G.TheParticleSystemManager!.createParticleSystem(tmp)
            if (sys) {
              sys.attachToObject(target)
              sys.setPosition(offs)
              sys.setSystemLifetime(Math.imul(data.m_effectDuration, durationInterleaveFactor) >>> 0) // lifetime of the system, not the particles
            }
          }
        }
        break
      }

      case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (!target) return

        if (target.checkAndDetonateBoobyTrap(this.getObject())) {
          // Whoops, it was mined.  Cancel if it or us is now dead.
          if (target.isEffectivelyDead() || this.getObject()!.isEffectivelyDead()) return
        }

        // it's been captured by a colleague! we should stop.
        if (target.getTeam() === object.getTeam()) return

        // Just in case we are capturing a building which is already garrisoned by other
        const contain = target.getContain()
        if (contain && contain.isGarrisonable()) {
          contain.removeAllContained(true)
          break // we do not want to set a neutral building to our team if we are not in it, that would be confusing!
        }

        // Play the "building stolen" EVA event if the local player is the victim!
        if (target && target.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingStolen)

        target.defect(object.getControllingPlayer()!.getDefaultTeam(), 1) // one frame of flash!

        const spmInterface = this.getMySPM()
        if (spmInterface && spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING) {
          // only for black lotus, not infantry capture which resets in continuePreparation()
          spmInterface.startPowerRecharge()
        }

        object.getControllingPlayer()!.getAcademyStats()!.recordBuildingCapture()
        break
      }
      case SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (!target) return

        // Steal a thousand cash from the other team!
        const targetMoney = target.getControllingPlayer()!.getMoney()
        const objectMoney = object.getControllingPlayer()!.getMoney()
        if (targetMoney && objectMoney) {
          let cash = targetMoney.countMoney()
          const desiredAmount = 1000
          // Check to see if they have 1000 cash, otherwise, take the remainder!
          cash = Math.min(desiredAmount, cash)
          if (cash > 0) {
            // Steal the cash
            targetMoney.withdraw(cash)
            objectMoney.deposit(cash)
            const controller = object.getControllingPlayer()
            if (controller) controller.getScoreKeeper()!.addMoneyEarned(cash)

            // Play the "cash stolen" EVA event if the local player is the victim!
            if (target && target.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_CashStolen)

            // Display cash income floating over the blacklotus
            const pos = new Coord3D()
            let moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), cash)
            pos.set(object.getPosition()!)
            pos.z = fround(pos.z + 20) // add a little z to make it show up above the unit.
            G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(0, 255, 0, 255))

            // Display cash lost floating over the target
            moneyString = format(G.TheGameText!.fetch('GUI:LoseCash'), cash)
            pos.set(target.getPosition()!)
            pos.z = fround(pos.z + 30) // add a little z to make it show up above the unit.
            G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(255, 0, 0, 255))
          }
        }
        break
      }

      case SpecialPowerType.SPECIAL_REMOTE_CHARGES: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)

        if (target && target.checkAndDetonateBoobyTrap(this.getObject())) {
          // Whoops, it was mined.  Cancel if it or us is now dead.
          if (target.isEffectivelyDead() || this.getObject()!.isEffectivelyDead()) return
        }

        const key = key_StickyBombUpdate.key()
        if (this.m_targetID === ObjectID.INVALID_ID && this.m_targetPos.is(0)) {
          // If there is no target object nor position, then we are detonating the existing charges.
          for (let i = 0; i < this.m_specialObjectIDList.length; ++i) {
            const specialObject = G.TheGameLogic!.findObjectByID(this.m_specialObjectIDList[i]!)
            if (specialObject) {
              const update = specialObject.findUpdateModule(key) as StickyBombUpdate | null
              if (update) {
                // Blow it up!!!
                update.detonate()
                okToLoseStealth = false
                // Note: while the objects are detonating, they will still exist in the game. validateSpecialObjects() removes them later.
              }
            }
          }
        } else {
          // Place a new charge.
          if (!target) return

          const charge = this.createSpecialObject()
          if (charge) {
            const update = charge.findUpdateModule(key) as StickyBombUpdate | null
            if (!update) {
              this.killSpecialObjects()
              return
            }
            // Setting the producer ID allows the sticky bomb update module to initialize
            // and setup timers, etc.
            update.initStickyBomb(target, object)
          }
        }
        break
      }

      case SpecialPowerType.SPECIAL_DISGUISE_AS_VEHICLE: {
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (target) {
          const update = this.getObject()!.getStealth()

          if (update) update.disguiseAsObject(target)
        }

        break
      }
    }

    if (data.m_loseStealthOnTrigger && okToLoseStealth) {
      const stealth = this.getObject()!.getStealth()
      if (stealth) stealth.markAsDetected()
    }
  }

  createSpecialObject(): Object | null {
    const data = this.getSpecialAbilityUpdateModuleData()
    let specialObject: Object | null = null

    if (this.m_specialObjectEntries === data.m_maxSpecialObjects) {
      if (data.m_specialObjectsPersistent) {
        // We have reached the limit of persistent objects, so don't allow any more to be created.
        // The logic that handles canDoSpecialPowerXXX should prevent this triggering.
        return null
      } else {
        // We've reached our limit with non-persistent object(s), so remove them.
        this.killSpecialObjects()
      }
    }

    // Get the template of the special object
    const thingTemplate = G.TheThingFactory!.findTemplate(data.m_specialObjectName)
    if (thingTemplate) {
      // Create a new special object
      specialObject = G.TheThingFactory!.newObject(thingTemplate, this.getObject()!.getTeam())
      if (specialObject) {
        this.m_specialObjectIDList.push(specialObject.getID())
        this.m_specialObjectEntries++
        specialObject.setPosition(this.getObject()!.getPosition())

        if (!RTS.GENERALS) specialObject.setOrientation(this.getObject()!.getOrientation())

        // So we can get experience from it when it blows up (if applicable). Making us its producer would cause it to be an enemy.
        const xpTracker = specialObject.getExperienceTracker()
        if (xpTracker) xpTracker.setExperienceSink(this.getObject()!.getID())

        const specialObjectPhysics = specialObject.getPhysics()
        if (specialObjectPhysics && !RTS.GENERALS) {
          const pitchRate = specialObjectPhysics.getCenterOfMassOffset()
          specialObjectPhysics.setPitchRate(pitchRate)
          specialObjectPhysics.setAllowAirborneFriction(false)
        }
      }
    }
    return specialObject
  }

  killSpecialObjects(): void {
    const data = this.getSpecialAbilityUpdateModuleData()
    const spTemplate = data.m_specialPowerTemplate!

    for (let i = 0; i < this.m_specialObjectIDList.length; ++i) {
      const specialObject = G.TheGameLogic!.findObjectByID(this.m_specialObjectIDList[i]!)
      if (specialObject) G.TheGameLogic!.destroyObject(specialObject)
    }

    // Reset the list
    this.m_specialObjectIDList.length = 0
    this.m_specialObjectEntries = 0

    switch (spTemplate.getSpecialPowerType()) {
      case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES: {
        // The instant we remove the laser, reset the weaponset!
        const object = this.getObject()!
        const weapon = object.getWeaponInWeaponSlot(WeaponSlotType.PRIMARY_WEAPON)
        if (weapon) {
          // lock it just till the weapon is empty or the attack is "done"
          object.setWeaponLock(WeaponSlotType.PRIMARY_WEAPON, WeaponLockType.LOCKED_TEMPORARILY)
        }
        break
      }
    }
  }

  getSpecialObjectCount(): number {
    return this.m_specialObjectEntries
  }

  getSpecialObjectMax(): number {
    const data = this.getSpecialAbilityUpdateModuleData()
    return data.m_maxSpecialObjects
  }

  /** Runs each frame. */
  validateSpecialObjects(): void {
    let i = 0
    while (i < this.m_specialObjectIDList.length) {
      const specialObject = G.TheGameLogic!.findObjectByID(this.m_specialObjectIDList[i]!)
      if (!specialObject) {
        // Remove it from the list, and decrement our counter.
        this.m_specialObjectIDList.splice(i, 1)
        this.m_specialObjectEntries = (this.m_specialObjectEntries - 1) >>> 0
      } else i++
    }
  }

  finishAbility(): void {
    const data = this.getSpecialAbilityUpdateModuleData()

    this.m_withinStartAbilityRange = false
    this.m_packingState = STATE_NONE

    // The flee range code is used only if the unit has completed a special ability against a target.
    // If we don't have a valid target, then we don't flee -- the specific example is when Colonel Burton
    // uses his remote charge special ability. With a target, he will plant the charge then flee. Without
    // a target, he simply detonates it without fleeing.
    const validTarget = !this.m_targetPos.is(0) || this.m_targetID !== ObjectID.INVALID_ID
    if (data.m_fleeRangeAfterCompletion !== 0 && validTarget) {
      const pos = this.getObject()!.getPosition()!.clone()

      const ai = this.getObject()!.getAIUpdateInterface()
      if (ai) {
        const dir = this.getObject()!.getUnitDirectionVector2D()!.clone()
        if (RTS.GENERALS) dir.normalize()
        dir.scale(data.m_fleeRangeAfterCompletion)

        if (data.m_flipObjectAfterUnpacking || data.m_flipObjectAfterPacking) pos.add(dir)
        else pos.sub(dir)
        // Now check for mines.  Normally we are fleeing from a bomb we just planted.
        // It is not good to run back towards the previous mine we just planted about
        // the time it explodes. jba.
        const obj = this.getObject()
        if (obj) {
          const contPlayer = obj.getControllingPlayer()
          if (contPlayer) {
            const filterPlayer = new PartitionFilterSamePlayer(contPlayer) // Look for our own mines.
            const filterKind = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_MINE), KINDOFMASK_NONE)
            const mine = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
              pos, data.m_fleeRangeAfterCompletion, DistanceCalculationType.FROM_CENTER_2D, [filterKind, filterPlayer])
            if (mine) {
              dir.set_Real_Real_Real(fround(pos.x - mine.getPosition()!.x), fround(pos.y - mine.getPosition()!.y), 0)
              dir.normalize()
              dir.scale(data.m_fleeRangeAfterCompletion)
              pos.set(mine.getPosition()!)
              pos.add(dir)
            }
          }
        }

        // this is just a trick: apply a motive force (even zero!) so that
        // AI will think we were already "moving". this causes us to go directly
        // to the moving anim rather than popping into idle for 1 frame (srj)
        const phys = this.getObject()!.getPhysics()
        if (phys) {
          const bogusForce = new Coord3D()
          phys.applyMotiveForce(bogusForce)
        }
        ai.aiMoveToPosition(pos, CommandSourceType.CMD_FROM_AI)
        const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
        if (target) ai.ignoreObstacle(target)
      }
    } else {
      // Clear any old AI before ending this special ability.
      const ai = this.getObject()!.getAIUpdateInterface()
      if (ai) ai.aiIdle(CommandSourceType.CMD_FROM_AI)
    }

    this.onExit(false)
  }

  isFacing(): boolean {
    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) {
      if (!this.m_facingComplete && this.m_facingInitiated) {
        if (ai.isIdle()) {
          // We finished facing the target
          this.m_facingComplete = true
          return false
        }
        // We are still in the process of facing the target
        return true
      }
    } else {
      // Something without AI always faces target...
      return true
    }

    // Either the facing hasn't initiated yet, or we are complete facing.
    return false
  }

  needToFace(): boolean {
    const ai = this.getObject()!.getAIUpdateInterface()
    // If we don't have AI, we can't face target!
    if (!ai) return false

    const data = this.getSpecialAbilityUpdateModuleData()

    if (!data.m_needToFaceTarget) return false

    // Return true if we haven't initiated facing or if we haven't completed it.
    return !this.m_facingInitiated || !this.m_facingComplete
  }

  startFacing(): void {
    const target = G.TheGameLogic!.findObjectByID(this.m_targetID)
    const ai = this.getObject()!.getAIUpdateInterface()
    if (!ai) return

    // First kill it's physics.
    ai.aiIdle(CommandSourceType.CMD_FROM_AI)
    if (this.getObject()!.getPhysics()) this.getObject()!.getPhysics()!.resetDynamicPhysics()

    this.m_facingInitiated = true
    if (target) ai.aiFaceObject(target, CommandSourceType.CMD_FROM_AI)
    else if (!this.m_targetPos.is(0)) ai.aiFacePosition(this.m_targetPos, CommandSourceType.CMD_FROM_AI)
  }

  getTemplate(): SpecialPowerTemplate | null {
    const data = this.getSpecialAbilityUpdateModuleData()
    return data.m_specialPowerTemplate
  }

  getSpecialPowerType(): SpecialPowerType {
    return this.getTemplate()!.getSpecialPowerType()
  }

  /** This looks for a special object with specified producer ID */
  findSpecialObjectWithProducerID(target: Object | null): Object | null {
    for (let i = 0; i < this.m_specialObjectIDList.length; ++i) {
      const specialObject = G.TheGameLogic!.findObjectByID(this.m_specialObjectIDList[i]!)
      if (specialObject) {
        if (specialObject.getProducerID() === target!.getID()) return specialObject
      }
    }
    return null
  }

  endPreparation(): void {
    this.getObject()!.clearStatus(IS_USING_ABILITY)
    G.TheAudio!.removeAudioEvent(this.m_prepSoundLoop.getPlayingHandle())

    // Based on the special that we just finished preparing (either by failure or success),
    // do we want to keep the "special objects" created? Some specials will -- others won't.
    // Note that persistent specials will not call this until preparation is complete (not
    // recycling).
    const data = this.getSpecialAbilityUpdateModuleData()
    const spTemplate = data.m_specialPowerTemplate!
    switch (spTemplate.getSpecialPowerType()) {
      case SpecialPowerType.SPECIAL_TANKHUNTER_TNT_ATTACK:
      case SpecialPowerType.SPECIAL_TIMED_CHARGES:
      case SpecialPowerType.SPECIAL_BOOBY_TRAP:
      case SpecialPowerType.SPECIAL_REMOTE_CHARGES:
      case SpecialPowerType.SPECIAL_DISGUISE_AS_VEHICLE:
      case SpecialPowerType.SPECIAL_HELIX_NAPALM_BOMB:
        // No, don't delete placed charges.
        // -OR- Not applicable (doesn't use special objects).
        break

      case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES:
      case SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING:
      case SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK:
      case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING:
        this.killSpecialObjects()
        break
    }
  }

  // As in the C++, these three pass over the base class SpecialPowerUpdateModule, which would add a version of its own.

  override crc(xfer: Xfer): void {
    UpdateModule.prototype.crc.call(this, xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    UpdateModule.prototype.xfer.call(this, xfer)

    xfer.xferBool(refTo(this, 'm_active'))
    xfer.xferUnsignedInt(refTo(this, 'm_prepFrames'))
    xfer.xferUnsignedInt(refTo(this, 'm_animFrames'))
    xfer.xferObjectID(refTo(this, 'm_targetID'))
    xfer.xferCoord3D(this.m_targetPos)
    xfer.xferInt(refTo(this, 'm_locationCount'))
    xfer.xferSTLObjectIDList(this.m_specialObjectIDList)
    xfer.xferUnsignedInt(refTo(this, 'm_specialObjectEntries'))
    xfer.xferBool(refTo(this, 'm_noTargetCommand'))
    xfer.xferUser_Ref(refTo(this, 'm_packingState'), XferType.Enum)
    xfer.xferBool(refTo(this, 'm_facingInitiated'))
    xfer.xferBool(refTo(this, 'm_facingComplete'))
    xfer.xferBool(refTo(this, 'm_withinStartAbilityRange'))
    xfer.xferBool(refTo(this, 'm_doDisableFXParticles'))
    xfer.xferReal(refTo(this, 'm_captureFlashPhase'))
  }

  override loadPostProcess(): void {
    UpdateModule.prototype.loadPostProcess.call(this)
  }
}
