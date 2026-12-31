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

// Translated to TypeScript and changed: MissileLauncherBuildingUpdate.cpp and MissileLauncherBuildingUpdate.h.

import {
  AudioEventRTS, type CommandButton, type CommandOption, type Coord3D, type FieldParse, FXList, G, INI, MissileLauncherBuildingUpdate_DoorStateType, ModelConditionFlags, ModelConditionFlagType, type Module,
  type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusTypes, type SpecialPowerModuleInterface, type SpecialPowerTemplate, type SpecialPowerUpdateInterface,
  SpecialPowerUpdateModule, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Waypoint, type Xfer, XferType, ref, refTo, RTS,
} from './all.ts'

type DoorStateType = MissileLauncherBuildingUpdate_DoorStateType
const { DOOR_CLOSED, DOOR_OPENING, DOOR_OPEN, DOOR_WAITING_TO_CLOSE, DOOR_CLOSING } = MissileLauncherBuildingUpdate_DoorStateType
const { MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_WAITING_OPEN, MODELCONDITION_DOOR_1_WAITING_TO_CLOSE, MODELCONDITION_DOOR_1_CLOSING } = ModelConditionFlagType

const nk = new StaticNameKey('MissileLauncherBuildingUpdate')

const dataFieldParse: readonly FieldParse<MissileLauncherBuildingUpdateModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  ['DoorOpenTime', INI.parseDurationUnsignedInt, null, 'm_doorOpenTime'],
  ['DoorWaitOpenTime', INI.parseDurationUnsignedInt, null, 'm_doorWaitOpenTime'],
  ['DoorCloseTime', INI.parseDurationUnsignedInt, null, 'm_doorClosingTime'],
  ['DoorOpeningFX', INI.parseFXList, null, 'm_openingFX'],
  ['DoorOpenFX', INI.parseFXList, null, 'm_openFX'],
  ['DoorWaitingToCloseFX', INI.parseFXList, null, 'm_waitingToCloseFX'],
  ['DoorClosingFX', INI.parseFXList, null, 'm_closingFX'],
  ['DoorClosedFX', INI.parseFXList, null, 'm_closedFX'],
  ['DoorOpenIdleAudio', INI.parseAudioEventRTS, null, 'm_openIdleAudio'],
  [null, null, null, 0],
]

export class MissileLauncherBuildingUpdateModuleData extends UpdateModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  /** in frames, time we should take to open the door */
  m_doorOpenTime = 0
  /** in frames, time we should leave the door open after firing the superweapon */
  m_doorWaitOpenTime = 0
  /** in frames, time it takes to close the door */
  m_doorClosingTime = 0
  m_openingFX: FXList | null = null
  m_openFX: FXList | null = null
  m_waitingToCloseFX: FXList | null = null
  m_closingFX: FXList | null = null
  m_closedFX: FXList | null = null
  m_openIdleAudio = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Changes the building's model conditions by the state of its special power. */
export class MissileLauncherBuildingUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_doorState: DoorStateType = DOOR_CLOSED
  m_timeoutState: DoorStateType = DOOR_CLOSED
  m_timeoutFrame = 0
  m_openIdleAudio = new AudioEventRTS()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_openIdleAudio.set(this.getMissileLauncherBuildingUpdateModuleData().m_openIdleAudio)
    this.m_openIdleAudio.setObjectID(this.getObject()!.getID())
  }

  override destroy(): void {
    if (this.m_openIdleAudio.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_openIdleAudio.getPlayingHandle())
    this.m_openIdleAudio.destroy()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new MissileLauncherBuildingUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getMissileLauncherBuildingUpdateModuleData(): MissileLauncherBuildingUpdateModuleData { return this.getModuleData() as MissileLauncherBuildingUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new MissileLauncherBuildingUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, MissileLauncherBuildingUpdateModuleData.buildFieldParse)
    return data
  }

  switchToState(dst: DoorStateType): void {
    if (this.m_doorState === dst) return

    const d = this.getMissileLauncherBuildingUpdateModuleData()
    const clr = new ModelConditionFlags()
    const set = new ModelConditionFlags()
    const now = G.TheGameLogic!.getFrame()
    switch (dst) {
      // for now, this assumes at most one door
      case DOOR_CLOSED:
        clr.set(MODELCONDITION_DOOR_1_WAITING_TO_CLOSE)
        clr.set(MODELCONDITION_DOOR_1_CLOSING)
        clr.set(MODELCONDITION_DOOR_1_OPENING)
        clr.set(MODELCONDITION_DOOR_1_WAITING_OPEN)
        this.m_timeoutFrame = 0
        this.m_timeoutState = DOOR_CLOSED
        if (d.m_closedFX) FXList.doFXPos(d.m_closedFX, this.getObject()!.getPosition())
        if (this.m_openIdleAudio.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_openIdleAudio.getPlayingHandle())
        break

      case DOOR_OPENING:
        clr.set(MODELCONDITION_DOOR_1_WAITING_TO_CLOSE)
        clr.set(MODELCONDITION_DOOR_1_CLOSING)
        clr.set(MODELCONDITION_DOOR_1_WAITING_OPEN)
        set.set(MODELCONDITION_DOOR_1_OPENING)
        // we want this to be done BEFORE the power is ready, so
        // end it one frame ahead.
        this.m_timeoutFrame = (this.m_specialPowerModule!.getReadyFrame() - 1) >>> 0
        this.m_timeoutState = DOOR_OPEN
        if (d.m_openingFX) FXList.doFXPos(d.m_openingFX, this.getObject()!.getPosition())
        if (this.m_openIdleAudio.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_openIdleAudio.getPlayingHandle())
        break

      case DOOR_OPEN:
        clr.set(MODELCONDITION_DOOR_1_WAITING_TO_CLOSE)
        clr.set(MODELCONDITION_DOOR_1_CLOSING)
        clr.set(MODELCONDITION_DOOR_1_OPENING)
        set.set(MODELCONDITION_DOOR_1_WAITING_OPEN)
        this.m_timeoutFrame = 0
        this.m_timeoutState = DOOR_OPEN
        if (d.m_openFX) FXList.doFXPos(d.m_openFX, this.getObject()!.getPosition())
        if (!this.m_openIdleAudio.isCurrentlyPlaying()) this.m_openIdleAudio.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_openIdleAudio))
        break

      case DOOR_WAITING_TO_CLOSE:
        clr.set(MODELCONDITION_DOOR_1_CLOSING)
        clr.set(MODELCONDITION_DOOR_1_OPENING)
        clr.set(MODELCONDITION_DOOR_1_WAITING_OPEN)
        set.set(MODELCONDITION_DOOR_1_WAITING_TO_CLOSE)
        this.m_timeoutFrame = (now + d.m_doorWaitOpenTime) >>> 0
        this.m_timeoutState = DOOR_CLOSING
        if (d.m_waitingToCloseFX) FXList.doFXPos(d.m_waitingToCloseFX, this.getObject()!.getPosition())
        if (this.m_openIdleAudio.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_openIdleAudio.getPlayingHandle())
        break

      case DOOR_CLOSING: {
        clr.set(MODELCONDITION_DOOR_1_WAITING_TO_CLOSE)
        clr.set(MODELCONDITION_DOOR_1_WAITING_OPEN)
        clr.set(MODELCONDITION_DOOR_1_OPENING)
        set.set(MODELCONDITION_DOOR_1_CLOSING)
        this.m_timeoutFrame = (now + d.m_doorClosingTime) >>> 0

        const delta = (this.m_specialPowerModule!.getReadyFrame() - now) | 0
        const half = (delta / 2) | 0
        if (this.m_timeoutFrame > (now + half) >>> 0) this.m_timeoutFrame = (now + half) >>> 0

        this.m_timeoutState = DOOR_CLOSED
        if (d.m_closingFX) FXList.doFXPos(d.m_closingFX, this.getObject()!.getPosition())
        if (this.m_openIdleAudio.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_openIdleAudio.getPlayingHandle())
        break
      }
    }
    this.m_doorState = dst
    this.getObject()!.clearAndSetModelConditionFlags(clr, set)

    if (this.m_timeoutFrame > 0) {
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.setAnimationLoopDuration((this.m_timeoutFrame - now) >>> 0)
    }
  }

  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean {
    // Told to launch before the first update: the original crashes here. This is what GeneralsX does.
    if (!this.m_specialPowerModule) {
      this.getObject()!.getSpecialPowerModule(specialPowerTemplate)!.setReadyFrame(0xffffffff)
      return false
    }

    if (!RTS.GENERALS && this.m_specialPowerModule.getSpecialPowerTemplate() !== specialPowerTemplate) return false

    this.switchToState(DOOR_WAITING_TO_CLOSE)
    return true
  }

  override isSpecialAbility(): boolean { return false }
  override isSpecialPower(): boolean { return true }
  override isActive(): boolean { return this.m_doorState !== this.m_timeoutState }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return false }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return false }
  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void {}
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return this }
  override getCommandOption(): CommandOption { return 0 as CommandOption }

  /** In legit mode, the game will never require this check to disable the cameo button. */
  override isPowerCurrentlyInUse(command: CommandButton | null = null): boolean { return false }

  override update(): UpdateSleepTime {
    const d = this.getMissileLauncherBuildingUpdateModuleData()

    const now = G.TheGameLogic!.getFrame()

    // If we are under construction, any decision we make about door status could be wrong.
    // Our special power module is randomly going to be initialized or not (which would result
    // in him reporting a 0 frame ready, which means we will start open).
    if (this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (!this.m_specialPowerModule) this.m_specialPowerModule = this.getObject()!.getSpecialPowerModule(d.m_specialPowerTemplate)

    if (this.m_specialPowerModule) {
      const readyFrame = this.m_specialPowerModule.getReadyFrame()
      const whenToStartOpening = readyFrame >= d.m_doorOpenTime ? readyFrame - d.m_doorOpenTime : 0

      if (this.m_timeoutFrame !== 0 && now > this.m_timeoutFrame) this.switchToState(this.m_timeoutState)

      if (this.m_doorState !== DOOR_OPEN && this.m_specialPowerModule.isReady()) {
        this.switchToState(DOOR_OPEN)
      } else if (this.m_doorState === DOOR_CLOSED && now >= whenToStartOpening) {
        this.switchToState(DOOR_OPENING)
      }
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  getTemplate(): SpecialPowerTemplate | null {
    const data = this.getMissileLauncherBuildingUpdateModuleData()
    return data.m_specialPowerTemplate
  }

  // These three pass over SpecialPowerUpdateModule, as in the C++.

  override crc(xfer: Xfer | null): void {
    UpdateModule.prototype.crc.call(this, xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    UpdateModule.prototype.xfer.call(this, xfer)

    xfer!.xferUser_Ref(refTo(this, 'm_doorState'), XferType.Enum)
    xfer!.xferUser_Ref(refTo(this, 'm_timeoutState'), XferType.Enum)
    xfer!.xferUnsignedInt(refTo(this, 'm_timeoutFrame'))
  }

  override loadPostProcess(): void {
    UpdateModule.prototype.loadPostProcess.call(this)
  }
}
