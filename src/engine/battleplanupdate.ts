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

// Translated to TypeScript and changed: BattlePlanUpdate.cpp and BattlePlanUpdate.h.

import {
  AudioEventRTS, BattlePlanStatus, type CommandButton, CommandOption, CommandSourceType, type Coord3D, DisabledType, type FieldParse, G, INI, KindOfMaskType, MaxHealthChangeType, ModelConditionFlagType, type Module, ModuleData,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, RadarEventType, type SpecialPowerModuleInterface, type SpecialPowerTemplate, type SpecialPowerUpdateInterface, SpecialPowerUpdateModule, StaticNameKey,
  type StealthDetectorUpdate, TheMaxHealthChangeTypeNames, type Thing, TransitionStatus, UpdateModule, UpdateSleepTime, type Waypoint, WeaponLockType, WeaponSetType, WeaponSlotType, WhichTurretType, type Xfer, XferType, ref,
  refTo, RTS, Pro, assignBonuses, type Player,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('BattlePlanUpdate')
const key_StealthDetectorUpdate = new StaticNameKey('StealthDetectorUpdate')

const { TRANSITIONSTATUS_IDLE, TRANSITIONSTATUS_UNPACKING, TRANSITIONSTATUS_ACTIVE, TRANSITIONSTATUS_PACKING } = TransitionStatus
const { PLANSTATUS_NONE, PLANSTATUS_BOMBARDMENT, PLANSTATUS_HOLDTHELINE, PLANSTATUS_SEARCHANDDESTROY } = BattlePlanStatus

const dataFieldParse: readonly FieldParse<BattlePlanUpdateModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  ['BombardmentPlanAnimationTime', INI.parseDurationUnsignedInt, null, 'm_bombardmentPlanAnimationFrames'],
  ['HoldTheLinePlanAnimationTime', INI.parseDurationUnsignedInt, null, 'm_holdTheLinePlanAnimationFrames'],
  ['SearchAndDestroyPlanAnimationTime', INI.parseDurationUnsignedInt, null, 'm_searchAndDestroyPlanAnimationFrames'],
  ['TransitionIdleTime', INI.parseDurationUnsignedInt, null, 'm_transitionIdleFrames'],
  ['BombardmentPlanUnpackSoundName', INI.parseAsciiString, null, 'm_bombardmentUnpackName'],
  ['BombardmentPlanPackSoundName', INI.parseAsciiString, null, 'm_bombardmentPackName'],
  ['BombardmentMessageLabel', INI.parseAsciiString, null, 'm_bombardmentMessageLabel'],
  ['BombardmentAnnouncementName', INI.parseAsciiString, null, 'm_bombardmentAnnouncementName'],
  ['SearchAndDestroyPlanUnpackSoundName', INI.parseAsciiString, null, 'm_searchAndDestroyUnpackName'],
  ['SearchAndDestroyPlanIdleLoopSoundName', INI.parseAsciiString, null, 'm_searchAndDestroyIdleName'],
  ['SearchAndDestroyPlanPackSoundName', INI.parseAsciiString, null, 'm_searchAndDestroyPackName'],
  ['SearchAndDestroyMessageLabel', INI.parseAsciiString, null, 'm_searchAndDestroyMessageLabel'],
  ['SearchAndDestroyAnnouncementName', INI.parseAsciiString, null, 'm_searchAndDestroyAnnouncementName'],
  ['HoldTheLinePlanUnpackSoundName', INI.parseAsciiString, null, 'm_holdTheLineUnpackName'],
  ['HoldTheLinePlanPackSoundName', INI.parseAsciiString, null, 'm_holdTheLinePackName'],
  ['HoldTheLineMessageLabel', INI.parseAsciiString, null, 'm_holdTheLineMessageLabel'],
  ['HoldTheLineAnnouncementName', INI.parseAsciiString, null, 'm_holdTheLineAnnouncementName'],
  ['ValidMemberKindOf', KindOfMaskType.parseFromINI, null, 'm_validMemberKindOf'],
  ['InvalidMemberKindOf', KindOfMaskType.parseFromINI, null, 'm_invalidMemberKindOf'],
  ['BattlePlanChangeParalyzeTime', INI.parseDurationUnsignedInt, null, 'm_battlePlanParalyzeFrames'],
  ['HoldTheLinePlanArmorDamageScalar', INI.parseReal, null, 'm_holdTheLineArmorDamageScalar'],
  ['SearchAndDestroyPlanSightRangeScalar', INI.parseReal, null, 'm_searchAndDestroySightRangeScalar'],
  ['StrategyCenterSearchAndDestroySightRangeScalar', INI.parseReal, null, 'm_strategyCenterSearchAndDestroySightRangeScalar'],
  ['StrategyCenterSearchAndDestroyDetectsStealth', INI.parseBool, null, 'm_strategyCenterSearchAndDestroyDetectsStealth'],
  ['StrategyCenterHoldTheLineMaxHealthScalar', INI.parseReal, null, 'm_strategyCenterHoldTheLineMaxHealthScalar'],
  ['StrategyCenterHoldTheLineMaxHealthChangeType', INI.parseIndexList, TheMaxHealthChangeTypeNames, 'm_strategyCenterHoldTheLineMaxHealthChangeType'],
  ['VisionObjectName', INI.parseAsciiString, null, 'm_visionObjectName'],
  [null, null, null, 0],
]

export class BattlePlanUpdateModuleData extends ModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null

  m_bombardmentPlanAnimationFrames = 0
  m_holdTheLinePlanAnimationFrames = 0
  m_searchAndDestroyPlanAnimationFrames = 0
  /** The constructor of the C++ forgets this one. */
  m_transitionIdleFrames = 0

  m_bombardmentUnpackName = ''
  m_bombardmentPackName = ''
  m_bombardmentMessageLabel = ''
  m_bombardmentAnnouncementName = ''
  m_searchAndDestroyUnpackName = ''
  m_searchAndDestroyIdleName = ''
  m_searchAndDestroyPackName = ''
  m_searchAndDestroyMessageLabel = ''
  m_searchAndDestroyAnnouncementName = ''
  m_holdTheLineUnpackName = ''
  m_holdTheLinePackName = ''
  m_holdTheLineMessageLabel = ''
  m_holdTheLineAnnouncementName = ''

  m_battlePlanParalyzeFrames = 0
  m_validMemberKindOf = new KindOfMaskType()
  m_invalidMemberKindOf = new KindOfMaskType()

  m_holdTheLineArmorDamageScalar = 1
  m_searchAndDestroySightRangeScalar = 1
  m_strategyCenterSearchAndDestroySightRangeScalar = 1
  m_strategyCenterSearchAndDestroyDetectsStealth = true
  m_strategyCenterHoldTheLineMaxHealthScalar = 1
  m_strategyCenterHoldTheLineMaxHealthChangeType: MaxHealthChangeType = MaxHealthChangeType.PRESERVE_RATIO

  /** name of object to create to reveal shroud to all players */
  m_visionObjectName = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class BattlePlanBonuses {
  m_armorScalar = 0
  /** Represents having weapon bonuses for bombardment plan */
  m_bombardment = 0
  /** Represents having weapon bonuses for searchAndDestroy plan */
  m_searchAndDestroy = 0
  /** Represents having weapon bonuses for holdTheLine plan */
  m_holdTheLine = 0
  m_sightRangeScalar = 0
  m_validKindOf = new KindOfMaskType()
  m_invalidKindOf = new KindOfMaskType()

  destroy(): void {}
}

function paralyzeTroop(obj: Object, data: BattlePlanUpdateModuleData): void {
  if (obj.isAnyKindOf(data.m_validMemberKindOf)) {
    if (!obj.isAnyKindOf(data.m_invalidMemberKindOf)) {
      obj.setDisabledUntil(DisabledType.DISABLED_PARALYZED, (G.TheGameLogic!.getFrame() + data.m_battlePlanParalyzeFrames) >>> 0)
    }
  }
}

/** Handles building states and battle plan execution & changes */
export class BattlePlanUpdate extends SpecialPowerUpdateModule {
  /** The current battle plan displayed by the building (includes packing & unpacking) */
  m_currentPlan: BattlePlanStatus = PLANSTATUS_NONE
  /** The user desired battle plan */
  m_desiredPlan: BattlePlanStatus = PLANSTATUS_NONE
  /** The current battle plan that is affecting troops! */
  m_planAffectingArmy: BattlePlanStatus = PLANSTATUS_NONE
  m_status: TransitionStatus = TRANSITIONSTATUS_IDLE

  m_nextReadyFrame = 0
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_invalidSettings = false
  m_centeringTurret = false
  m_bonuses = new BattlePlanBonuses()

  m_bombardmentUnpack = new AudioEventRTS()
  m_bombardmentPack = new AudioEventRTS()
  m_bombardmentAnnouncement = new AudioEventRTS()
  m_searchAndDestroyUnpack = new AudioEventRTS()
  m_searchAndDestroyIdle = new AudioEventRTS()
  m_searchAndDestroyPack = new AudioEventRTS()
  m_searchAndDestroyAnnouncement = new AudioEventRTS()
  m_holdTheLineUnpack = new AudioEventRTS()
  m_holdTheLinePack = new AudioEventRTS()
  m_holdTheLineAnnouncement = new AudioEventRTS()

  /** vision object - hang on to this so we can delete it on destruction */
  m_visionObjectID: ObjectID = ObjectID.INVALID_ID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const data = this.getBattlePlanUpdateModuleData()

    // Default the bonuses to no change.
    this.m_bonuses.m_armorScalar = 1
    this.m_bonuses.m_sightRangeScalar = 1
    this.m_bonuses.m_bombardment = 0
    this.m_bonuses.m_searchAndDestroy = 0
    this.m_bonuses.m_holdTheLine = 0
    this.m_bonuses.m_validKindOf.assign(data.m_validMemberKindOf)
    this.m_bonuses.m_invalidKindOf.assign(data.m_invalidMemberKindOf)
  }

  override destroy(): void {
    G.TheAudio!.removeAudioEvent(this.m_bombardmentUnpack.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_bombardmentPack.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_searchAndDestroyUnpack.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_searchAndDestroyIdle.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_searchAndDestroyPack.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_holdTheLineUnpack.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_holdTheLinePack.getPlayingHandle())
    this.m_bonuses.destroy()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new BattlePlanUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getBattlePlanUpdateModuleData(): BattlePlanUpdateModuleData {
    return this.getModuleData() as BattlePlanUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BattlePlanUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, BattlePlanUpdateModuleData.buildFieldParse)
    return data
  }

  override isSpecialAbility(): boolean { return false }
  override isActive(): boolean { return this.m_status !== TRANSITIONSTATUS_IDLE }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return this }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return false }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return false }
  override setSpecialPowerOverridableDestination(_loc: Coord3D | null): void {}

  override onDelete(): void {
    // extend base class
    super.onDelete()

    // delete our vision object, if it exists
    if (this.m_visionObjectID !== ObjectID.INVALID_ID) {
      const obj = G.TheGameLogic!.findObjectByID(this.m_visionObjectID)
      if (obj) G.TheGameLogic!.destroyObject(obj)
    }

    // If we get destroyed, then make sure we remove our bonus!
    // srj sez: we can't do this in the dtor because our team
    // (and thus controlling player) has already been nulled by then...
    const player = this.getObject()!.getControllingPlayer()
    // however, player CAN legitimately be null during game reset cycles
    // (and which point it doesn't really matter if we can remove the bonus or not)
    if (player && this.m_planAffectingArmy !== PLANSTATUS_NONE) player.changeBattlePlan(this.m_planAffectingArmy, -1, this.m_bonuses)
  }

  /** Not in the C++. A closed fault: whoever loses the building keeps its plan for ever, and who has it and loses it again is one plan short from then on. */
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    if (!Pro.faultsClosed || this.m_planAffectingArmy === PLANSTATUS_NONE) return
    const taken = new BattlePlanBonuses() // changeBattlePlan turns what it takes away into its opposite.
    assignBonuses(taken, this.m_bonuses)
    oldOwner?.changeBattlePlan(this.m_planAffectingArmy, -1, taken)
    newOwner?.changeBattlePlan(this.m_planAffectingArmy, 1, this.m_bonuses)
  }

  /** Validate that we have the necessary data from the ini file. */
  override onObjectCreated(): void {
    const data = this.getBattlePlanUpdateModuleData()
    const obj = this.getObject()!

    if (!data.m_specialPowerTemplate) {
      this.m_invalidSettings = true
      return
    }

    this.m_specialPowerModule = obj.getSpecialPowerModule(data.m_specialPowerTemplate)

    // Create instances of the sounds required.
    this.m_bombardmentUnpack.setEventName(data.m_bombardmentUnpackName)
    this.m_bombardmentPack.setEventName(data.m_bombardmentPackName)
    this.m_bombardmentAnnouncement.setEventName(data.m_bombardmentAnnouncementName)
    this.m_searchAndDestroyUnpack.setEventName(data.m_searchAndDestroyUnpackName)
    this.m_searchAndDestroyIdle.setEventName(data.m_searchAndDestroyIdleName)
    this.m_searchAndDestroyPack.setEventName(data.m_searchAndDestroyPackName)
    this.m_searchAndDestroyAnnouncement.setEventName(data.m_searchAndDestroyAnnouncementName)
    this.m_holdTheLineUnpack.setEventName(data.m_holdTheLineUnpackName)
    this.m_holdTheLinePack.setEventName(data.m_holdTheLinePackName)
    this.m_holdTheLineAnnouncement.setEventName(data.m_holdTheLineAnnouncementName)
    G.TheAudio!.getInfoForAudioEvent(this.m_bombardmentUnpack)
    G.TheAudio!.getInfoForAudioEvent(this.m_bombardmentPack)
    G.TheAudio!.getInfoForAudioEvent(this.m_bombardmentAnnouncement)
    G.TheAudio!.getInfoForAudioEvent(this.m_searchAndDestroyUnpack)
    G.TheAudio!.getInfoForAudioEvent(this.m_searchAndDestroyIdle)
    G.TheAudio!.getInfoForAudioEvent(this.m_searchAndDestroyPack)
    G.TheAudio!.getInfoForAudioEvent(this.m_searchAndDestroyAnnouncement)
    G.TheAudio!.getInfoForAudioEvent(this.m_holdTheLineUnpack)
    G.TheAudio!.getInfoForAudioEvent(this.m_holdTheLinePack)
    G.TheAudio!.getInfoForAudioEvent(this.m_holdTheLineAnnouncement)

    obj.setWeaponSetFlag(WeaponSetType.WEAPONSET_VETERAN)
    const ai = obj.getAI()
    if (ai) {
      // lock it just till the weapon is empty or the attack is "done"
      obj.setWeaponLock(WeaponSlotType.PRIMARY_WEAPON, WeaponLockType.LOCKED_TEMPORARILY)
    }
    this.enableTurret(false)
  }

  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, _targetObj: Object | null, _targetPos: Coord3D | null, _way: Waypoint | null, commandOptions: number): boolean {
    // Check to make sure our modules are connected.
    if (this.m_specialPowerModule!.getSpecialPowerTemplate() !== specialPowerTemplate) return false

    // Set the desired status based on the command button option!
    if (commandOptions & CommandOption.OPTION_ONE) this.m_desiredPlan = PLANSTATUS_BOMBARDMENT
    else if (commandOptions & CommandOption.OPTION_TWO) this.m_desiredPlan = PLANSTATUS_HOLDTHELINE
    else if (commandOptions & CommandOption.OPTION_THREE) this.m_desiredPlan = PLANSTATUS_SEARCHANDDESTROY
    else return false

    this.getObject()!.getControllingPlayer()!.getAcademyStats()!.recordBattlePlanSelected()
    return true
  }

  override isPowerCurrentlyInUse(_command: CommandButton | null = null): boolean {
    return false
  }

  override getCommandOption(): CommandOption {
    switch (this.m_desiredPlan) {
      case PLANSTATUS_BOMBARDMENT:
        return CommandOption.OPTION_ONE
      case PLANSTATUS_HOLDTHELINE:
        return CommandOption.OPTION_TWO
      case PLANSTATUS_SEARCHANDDESTROY:
        return CommandOption.OPTION_THREE
    }
    return 0 as CommandOption
  }

  override update(): UpdateSleepTime {
    if (this.m_invalidSettings) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const now = G.TheGameLogic!.getFrame()

    if (this.m_nextReadyFrame <= now) {
      switch (this.m_status) {
        case TRANSITIONSTATUS_IDLE:
          // There's only two cases where we are in an idle status -- upon initialization
          // when no plan has yet been selected. The other case is after we've finished
          // packing the previous plan up and are waiting to unpack the new state.
          if (this.m_desiredPlan !== PLANSTATUS_NONE) {
            this.m_currentPlan = this.m_desiredPlan
            this.setStatus(TRANSITIONSTATUS_UNPACKING)
          }
          break
        case TRANSITIONSTATUS_UNPACKING:
          // If we're unpacking, we are forcing the user to wait until the plan is unpacked
          // before allowing him to select a new plan. The plan doesn't become active until
          // we're finished unpacking.
          this.setStatus(TRANSITIONSTATUS_ACTIVE)
          if (this.m_currentPlan === PLANSTATUS_BOMBARDMENT) this.enableTurret(true)
          break
        case TRANSITIONSTATUS_ACTIVE:
          // If we're active and the user has selected a different plan, then we need to
          // pack up.
          if (this.m_currentPlan !== this.m_desiredPlan) {
            if (this.m_currentPlan === PLANSTATUS_BOMBARDMENT) {
              // Special case situation -- in bombardment status, we need to center
              // the turret prior to packing up, so handle it here.
              const ai = this.getObject()!.getAI()
              if (ai) {
                if (this.isTurretInNaturalPosition()) {
                  // It's centered, so pack
                  this.setStatus(TRANSITIONSTATUS_PACKING)
                  this.m_centeringTurret = false
                  this.enableTurret(false)
                } else if (!this.m_centeringTurret) {
                  // It's not centered, and not trying to center, so order it to center.
                  ai.aiIdle(CommandSourceType.CMD_FROM_AI)
                  this.recenterTurret()
                  this.m_centeringTurret = true
                }
              }
            } else {
              this.setStatus(TRANSITIONSTATUS_PACKING)
            }
          }
          break
        case TRANSITIONSTATUS_PACKING:
          // If we finished packing, then go idle until we can switch to our new plan.
          this.setStatus(TRANSITIONSTATUS_IDLE)
          break
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Creates a vision object that reveals this building to all. Nobody calls it any more: ShroudRevealToAllRange of the template does it. */
  createVisionObject(): void {
    if (this.m_visionObjectID !== ObjectID.INVALID_ID) return // don't want two.

    const data = this.getBattlePlanUpdateModuleData()
    const obj = this.getObject()!

    const tt = G.TheThingFactory!.findTemplate(data.m_visionObjectName)
    if (!tt) return

    const pPlayer = G.ThePlayerList!.getNeutralPlayer()
    if (!pPlayer) return

    const visionObject = G.TheThingFactory!.newObject(tt, pPlayer.getDefaultTeam())
    if (visionObject) {
      this.m_visionObjectID = visionObject.getID()
      visionObject.setPosition(obj.getPosition())
      visionObject.setShroudClearingRange(obj.getGeometryInfo().getBoundingSphereRadius())
    }
  }

  setStatus(newStatus: TransitionStatus): void {
    const data = this.getBattlePlanUpdateModuleData()
    const obj = this.getObject()!

    if (this.m_status === newStatus) return

    const oldStatus = this.m_status

    // Turn off old defining states and sounds
    switch (oldStatus) {
      case TRANSITIONSTATUS_IDLE:
        break

      case TRANSITIONSTATUS_UNPACKING:
        switch (this.m_currentPlan) {
          case PLANSTATUS_BOMBARDMENT:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_OPENING)
            G.TheAudio!.removeAudioEvent(this.m_bombardmentUnpack.getPlayingHandle())
            break
          case PLANSTATUS_HOLDTHELINE:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_2_OPENING)
            G.TheAudio!.removeAudioEvent(this.m_holdTheLineUnpack.getPlayingHandle())
            break
          case PLANSTATUS_SEARCHANDDESTROY:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_3_OPENING)
            G.TheAudio!.removeAudioEvent(this.m_searchAndDestroyUnpack.getPlayingHandle())
            break
        }
        break

      case TRANSITIONSTATUS_ACTIVE:
        switch (this.m_currentPlan) {
          case PLANSTATUS_BOMBARDMENT:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_WAITING_TO_CLOSE)
            break
          case PLANSTATUS_HOLDTHELINE:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_2_WAITING_TO_CLOSE)
            break
          case PLANSTATUS_SEARCHANDDESTROY:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_3_WAITING_TO_CLOSE)
            G.TheAudio!.removeAudioEvent(this.m_searchAndDestroyIdle.getPlayingHandle())
            break
        }
        break

      case TRANSITIONSTATUS_PACKING:
        switch (this.m_currentPlan) {
          case PLANSTATUS_BOMBARDMENT:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_CLOSING)
            G.TheAudio!.removeAudioEvent(this.m_bombardmentPack.getPlayingHandle())
            break
          case PLANSTATUS_HOLDTHELINE:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_2_CLOSING)
            G.TheAudio!.removeAudioEvent(this.m_holdTheLinePack.getPlayingHandle())
            break
          case PLANSTATUS_SEARCHANDDESTROY:
            obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_3_CLOSING)
            G.TheAudio!.removeAudioEvent(this.m_searchAndDestroyPack.getPlayingHandle())
            break
        }
        break
    }

    const now = G.TheGameLogic!.getFrame()

    // Handle entering new status
    switch (newStatus) {
      case TRANSITIONSTATUS_IDLE:
        this.m_currentPlan = PLANSTATUS_NONE
        this.m_nextReadyFrame = (now + data.m_transitionIdleFrames) >>> 0
        break

      case TRANSITIONSTATUS_UNPACKING:
        // play a radar blip showing the battle plan change
        G.TheRadar!.createPlayerEvent(obj.getControllingPlayer(), obj.getPosition(), RadarEventType.RADAR_EVENT_BATTLE_PLAN)
        if (RTS.GENERALS) this.createVisionObject()

        switch (this.m_currentPlan) {
          case PLANSTATUS_BOMBARDMENT:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_OPENING)
            obj.getDrawable()!.setAnimationLoopDuration(data.m_bombardmentPlanAnimationFrames)
            this.m_nextReadyFrame = (now + data.m_bombardmentPlanAnimationFrames) >>> 0
            if (this.m_bombardmentUnpack.getEventName() !== '') {
              this.m_bombardmentUnpack.setObjectID(obj.getID())
              this.m_bombardmentUnpack.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_bombardmentUnpack))
            }

            // display a message to *all* users
            G.TheInGameUI!.message(G.TheGameText!.fetch(data.m_bombardmentMessageLabel))
            if (this.m_bombardmentAnnouncement.getEventName() !== '') {
              this.m_bombardmentAnnouncement.setPosition(obj.getPosition())
              G.TheAudio!.addAudioEvent(this.m_bombardmentAnnouncement)
            }
            break

          case PLANSTATUS_HOLDTHELINE:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_2_OPENING)
            obj.getDrawable()!.setAnimationLoopDuration(data.m_holdTheLinePlanAnimationFrames)
            this.m_nextReadyFrame = (now + data.m_holdTheLinePlanAnimationFrames) >>> 0
            if (this.m_holdTheLineUnpack.getEventName() !== '') {
              this.m_holdTheLineUnpack.setObjectID(obj.getID())
              this.m_holdTheLineUnpack.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_holdTheLineUnpack))
            }

            // display a message to *all* users
            G.TheInGameUI!.message(G.TheGameText!.fetch(data.m_holdTheLineMessageLabel))
            if (this.m_holdTheLineAnnouncement.getEventName() !== '') {
              this.m_holdTheLineAnnouncement.setPosition(obj.getPosition())
              G.TheAudio!.addAudioEvent(this.m_holdTheLineAnnouncement)
            }
            break

          case PLANSTATUS_SEARCHANDDESTROY:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_3_OPENING)
            obj.getDrawable()!.setAnimationLoopDuration(data.m_searchAndDestroyPlanAnimationFrames)
            this.m_nextReadyFrame = (now + data.m_searchAndDestroyPlanAnimationFrames) >>> 0
            if (this.m_searchAndDestroyUnpack.getEventName() !== '') {
              this.m_searchAndDestroyUnpack.setObjectID(obj.getID())
              this.m_searchAndDestroyUnpack.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_searchAndDestroyUnpack))
            }

            // display a message to *all* users
            G.TheInGameUI!.message(G.TheGameText!.fetch(data.m_searchAndDestroyMessageLabel))
            if (this.m_searchAndDestroyAnnouncement.getEventName() !== '') {
              this.m_searchAndDestroyAnnouncement.setPosition(obj.getPosition())
              G.TheAudio!.addAudioEvent(this.m_searchAndDestroyAnnouncement)
            }
            break
        }
        break

      case TRANSITIONSTATUS_ACTIVE:
        this.setBattlePlan(this.m_currentPlan)

        switch (this.m_currentPlan) {
          case PLANSTATUS_BOMBARDMENT:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_WAITING_TO_CLOSE)
            break
          case PLANSTATUS_HOLDTHELINE:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_2_WAITING_TO_CLOSE)
            break
          case PLANSTATUS_SEARCHANDDESTROY:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_3_WAITING_TO_CLOSE)
            if (this.m_searchAndDestroyIdle.getEventName() !== '') {
              this.m_searchAndDestroyIdle.setObjectID(obj.getID())
              this.m_searchAndDestroyIdle.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_searchAndDestroyIdle))
            }
            break
        }
        break

      case TRANSITIONSTATUS_PACKING:
        this.setBattlePlan(PLANSTATUS_NONE)

        // Whether a sound of packing is played, the C++ asks the name of the sound of unpacking.
        switch (this.m_currentPlan) {
          case PLANSTATUS_BOMBARDMENT:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_CLOSING)
            obj.getDrawable()!.setAnimationLoopDuration(data.m_bombardmentPlanAnimationFrames)
            this.m_nextReadyFrame = (now + data.m_bombardmentPlanAnimationFrames) >>> 0
            if (this.m_bombardmentUnpack.getEventName() !== '') {
              this.m_bombardmentPack.setObjectID(obj.getID())
              this.m_bombardmentPack.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_bombardmentPack))
            }
            break
          case PLANSTATUS_HOLDTHELINE:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_2_CLOSING)
            obj.getDrawable()!.setAnimationLoopDuration(data.m_holdTheLinePlanAnimationFrames)
            this.m_nextReadyFrame = (now + data.m_holdTheLinePlanAnimationFrames) >>> 0
            if (this.m_holdTheLineUnpack.getEventName() !== '') {
              this.m_holdTheLinePack.setObjectID(obj.getID())
              this.m_holdTheLinePack.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_holdTheLinePack))
            }
            break
          case PLANSTATUS_SEARCHANDDESTROY:
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_3_CLOSING)
            obj.getDrawable()!.setAnimationLoopDuration(data.m_searchAndDestroyPlanAnimationFrames)
            this.m_nextReadyFrame = (now + data.m_searchAndDestroyPlanAnimationFrames) >>> 0
            if (this.m_searchAndDestroyUnpack.getEventName() !== '') {
              this.m_searchAndDestroyPack.setObjectID(obj.getID())
              this.m_searchAndDestroyPack.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_searchAndDestroyPack))
            }
            break
        }
        break
    }

    // Set new status.
    this.m_status = newStatus
  }

  enableTurret(enable: boolean): void {
    const ai = this.getObject()!.getAI()
    if (ai) {
      const tur = ai.getWhichTurretForCurWeapon()
      if (tur !== WhichTurretType.TURRET_INVALID) ai.setTurretEnabled(tur, enable)
    }
  }

  recenterTurret(): void {
    const ai = this.getObject()!.getAI()
    if (ai) {
      const tur = ai.getWhichTurretForCurWeapon()
      if (tur !== WhichTurretType.TURRET_INVALID) ai.recenterTurret(tur)
    }
  }

  isTurretInNaturalPosition(): boolean {
    const ai = this.getObject()!.getAI()
    if (ai) {
      const tur = ai.getWhichTurretForCurWeapon()
      if (tur !== WhichTurretType.TURRET_INVALID) return ai.isTurretInNaturalPosition(tur)
    }
    return false
  }

  setBattlePlan(plan: BattlePlanStatus): void {
    const data = this.getBattlePlanUpdateModuleData()
    const obj = this.getObject()!
    const player = obj.getControllingPlayer()
    if (player) {
      switch (this.m_planAffectingArmy) {
        case PLANSTATUS_BOMBARDMENT:
          // Remove the previous plan!
          player.changeBattlePlan(PLANSTATUS_BOMBARDMENT, -1, this.m_bonuses)

          // The only building bonus is actually the turret, and that's already handled!
          break
        case PLANSTATUS_HOLDTHELINE:
          // Remove the previous plan!
          player.changeBattlePlan(PLANSTATUS_HOLDTHELINE, -1, this.m_bonuses)

          // Remove building health bonuses
          if (data.m_strategyCenterHoldTheLineMaxHealthScalar !== 1) {
            const body = obj.getBodyModule()!
            body.setMaxHealth(fround(body.getMaxHealth() / data.m_strategyCenterHoldTheLineMaxHealthScalar), data.m_strategyCenterHoldTheLineMaxHealthChangeType)
          }
          break
        case PLANSTATUS_SEARCHANDDESTROY:
          // Remove the previous plan!
          player.changeBattlePlan(PLANSTATUS_SEARCHANDDESTROY, -1, this.m_bonuses)

          // Remove sight range bonus
          if (data.m_strategyCenterSearchAndDestroySightRangeScalar !== 1) {
            obj.setVisionRange(fround(obj.getVisionRange() / data.m_strategyCenterSearchAndDestroySightRangeScalar))
            obj.setShroudClearingRange(fround(obj.getShroudClearingRange() / data.m_strategyCenterSearchAndDestroySightRangeScalar))
          }

          // Remove stealth detection
          if (data.m_strategyCenterSearchAndDestroyDetectsStealth) {
            const update = obj.findUpdateModule(key_StealthDetectorUpdate.key()) as StealthDetectorUpdate | null
            if (update) update.setSDEnabled(false)
          }
          break
      }

      // Revert to default no-bonuses!
      this.m_bonuses.m_armorScalar = 1
      this.m_bonuses.m_sightRangeScalar = 1
      this.m_bonuses.m_bombardment = 0
      this.m_bonuses.m_searchAndDestroy = 0
      this.m_bonuses.m_holdTheLine = 0

      // Add new bonuses!
      switch (plan) {
        case PLANSTATUS_NONE:
          // Paralyze troops!
          player.iterateObjects(paralyzeTroop, data)
          break

        case PLANSTATUS_BOMBARDMENT:
          // Set the bombardment bonuses
          this.m_bonuses.m_bombardment = 1 // for weapon bonuses

          // Add the new plan!
          player.changeBattlePlan(PLANSTATUS_BOMBARDMENT, 1, this.m_bonuses)
          break

        case PLANSTATUS_HOLDTHELINE:
          // Add building health bonuses
          if (data.m_strategyCenterHoldTheLineMaxHealthScalar) {
            const body = obj.getBodyModule()!
            body.setMaxHealth(fround(body.getMaxHealth() * data.m_strategyCenterHoldTheLineMaxHealthScalar), data.m_strategyCenterHoldTheLineMaxHealthChangeType)
          }

          // Set the hold-the-line bonuses
          this.m_bonuses.m_armorScalar = data.m_holdTheLineArmorDamageScalar
          this.m_bonuses.m_holdTheLine = 1 // for weapon bonuses

          // Add the new plan!
          player.changeBattlePlan(PLANSTATUS_HOLDTHELINE, 1, this.m_bonuses)
          break

        case PLANSTATUS_SEARCHANDDESTROY:
          // Add sight range bonus
          if (data.m_strategyCenterSearchAndDestroySightRangeScalar !== 1) {
            obj.setVisionRange(fround(obj.getVisionRange() * data.m_strategyCenterSearchAndDestroySightRangeScalar))
            obj.setShroudClearingRange(fround(obj.getShroudClearingRange() * data.m_strategyCenterSearchAndDestroySightRangeScalar))
          }

          // Enable stealth detection
          if (data.m_strategyCenterSearchAndDestroyDetectsStealth) {
            const update = obj.findUpdateModule(key_StealthDetectorUpdate.key()) as StealthDetectorUpdate | null
            if (update) update.setSDEnabled(true)
          }

          // Set the search-and-destroy bonuses
          this.m_bonuses.m_searchAndDestroy = 1 // for weapon bonuses
          this.m_bonuses.m_sightRangeScalar = data.m_searchAndDestroySightRangeScalar

          // Add the new plan!
          player.changeBattlePlan(PLANSTATUS_SEARCHANDDESTROY, 1, this.m_bonuses)
          break
      }
      this.m_planAffectingArmy = plan
    }
  }

  /** The currently active battle plan -- unpacked and ready. PLANSTATUS_NONE if in transition! */
  getActiveBattlePlan(): BattlePlanStatus {
    if (this.m_status === TRANSITIONSTATUS_ACTIVE) return this.m_planAffectingArmy
    return PLANSTATUS_NONE
  }

  // These three pass over SpecialPowerUpdateModule, as in the C++.

  override crc(xfer: Xfer | null): void {
    UpdateModule.prototype.crc.call(this, xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    UpdateModule.prototype.xfer.call(this, xfer)

    xfer!.xferUser_Ref(refTo(this, 'm_currentPlan'), XferType.Enum)
    xfer!.xferUser_Ref(refTo(this, 'm_desiredPlan'), XferType.Enum)
    xfer!.xferUser_Ref(refTo(this, 'm_planAffectingArmy'), XferType.Enum)
    xfer!.xferUser_Ref(refTo(this, 'm_status'), XferType.Enum)
    xfer!.xferUnsignedInt(refTo(this, 'm_nextReadyFrame'))

    // don't need to save this interface, it's retrived on object creation
    // SpecialPowerModuleInterface *m_specialPowerModule;

    xfer!.xferBool(refTo(this, 'm_invalidSettings'))
    xfer!.xferBool(refTo(this, 'm_centeringTurret'))

    // bonuses
    xfer!.xferReal(refTo(this.m_bonuses, 'm_armorScalar'))
    xfer!.xferInt(refTo(this.m_bonuses, 'm_bombardment'))
    xfer!.xferInt(refTo(this.m_bonuses, 'm_searchAndDestroy'))
    xfer!.xferInt(refTo(this.m_bonuses, 'm_holdTheLine'))
    xfer!.xferReal(refTo(this.m_bonuses, 'm_sightRangeScalar'))
    this.m_bonuses.m_validKindOf.xfer(xfer!)
    this.m_bonuses.m_invalidKindOf.xfer(xfer!)

    // vision object data
    xfer!.xferObjectID(refTo(this, 'm_visionObjectID'))
  }

  override loadPostProcess(): void {
    UpdateModule.prototype.loadPostProcess.call(this)
  }
}
