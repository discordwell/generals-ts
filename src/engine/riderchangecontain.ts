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

// Translated to TypeScript and changed: RiderChangeContain.cpp and RiderChangeContain.h.

import {
  CommandSourceType, DamageType, DeathType, type ExitDoorType, type FieldParse, G, GameMessage_Type, INI, LocomotorSetType, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, MAX_RIDERS,
  ModelConditionFlagType, ModelConditionFlags, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusMaskType, ObjectStatusTypes, type Player, type Ref,
  StaticNameKey, TheLocomotorSetNames, type Thing, type ThingTemplate, TransportContain, TransportContainModuleData, type UpdateSleepTime, WeaponSetFlags, WeaponSetType, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('RiderChangeContain')

export class RiderInfo {
  m_templateName = ''
  m_weaponSetFlag: WeaponSetType = WeaponSetType.WEAPONSET_VETERAN
  m_modelConditionFlagType: ModelConditionFlagType = 0 as ModelConditionFlagType
  m_objectStatusType: ObjectStatusTypes = ObjectStatusTypes.OBJECT_STATUS_NONE
  m_commandSet = ''
  m_locomotorSetType: LocomotorSetType = 0 as LocomotorSetType
}

export class RiderChangeContainModuleData extends TransportContainModuleData {
  m_riders = Array.from({ length: MAX_RIDERS }, () => new RiderInfo())
  m_scuttleFrames = 0
  m_scuttleState: ModelConditionFlagType = ModelConditionFlagType.MODELCONDITION_TOPPLED

  static override buildFieldParse(p: MultiIniFieldParse): void {
    TransportContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  static parseRiderInfo(ini: INI, instance: unknown, store: Ref<RiderInfo>): void {
    const rider = store.value

    //Template name
    rider.m_templateName = ini.getNextToken()

    //Model condition state
    INI.parseIndexList(ini, instance, refTo(rider, 'm_modelConditionFlagType'), ModelConditionFlags.getBitNames())

    //Weaponset
    INI.parseIndexList(ini, instance, refTo(rider, 'm_weaponSetFlag'), WeaponSetFlags.getBitNames())

    //Object status
    INI.parseIndexList(ini, instance, refTo(rider, 'm_objectStatusType'), ObjectStatusMaskType.getBitNames())

    //Command set override
    rider.m_commandSet = ini.getNextToken()

    //Locomotor set type
    rider.m_locomotorSetType = INI.scanIndexList(ini.getNextToken(), TheLocomotorSetNames) as LocomotorSetType
  }
}

const dataFieldParse: readonly FieldParse[] = [
  ['Rider1', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.0'],
  ['Rider2', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.1'],
  ['Rider3', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.2'],
  ['Rider4', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.3'],
  ['Rider5', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.4'],
  ['Rider6', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.5'],
  ['Rider7', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.6'],
  ['Rider8', RiderChangeContainModuleData.parseRiderInfo, null, 'm_riders.7'],
  ['ScuttleDelay', INI.parseDurationUnsignedInt, null, 'm_scuttleFrames'],
  ['ScuttleStatus', INI.parseIndexList, ModelConditionFlags.getBitNames(), 'm_scuttleState'],
  [null, null, null, 0],
]

export class RiderChangeContain extends TransportContain {
  m_extraSlotsInUse_RiderChangeContain = 0
  m_frameExitNotBusy_RiderChangeContain = 0
  m_scuttledOnFrame = 0
  m_containing = false //doesn't require xfer.

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new RiderChangeContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getRiderChangeContainModuleData(): RiderChangeContainModuleData | null { return this.getModuleData() as RiderChangeContainModuleData | null }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RiderChangeContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, RiderChangeContainModuleData.buildFieldParse)
    return data
  }

  override isRiderChangeContain(): boolean { return true }
  override getExtraSlotsInUse(): number { return this.m_extraSlotsInUse_RiderChangeContain } // Transports have the ability to carry guys how take up more than spot.
  override isDisplayedOnControlBar(): boolean { return true } // Does this container display its contents on the ControlBar?

  override getContainMax(): number {
    const data = this.getRiderChangeContainModuleData()
    return data ? data.m_slotCapacity : 0
  }

  /**
   * can this container contain this kind of object?
   * and, if checkCapacity is TRUE, does this container have enough space left to hold the given unit?
   */
  override isValidContainerFor(rider: Object | null, checkCapacity: boolean): boolean {
    //Don't check capacity because our rider will kick the other rider out!
    if (super.isValidContainerFor(rider, false)) {
      //Scuttled... too late!
      if (this.m_scuttledOnFrame !== 0) return false

      //We can enter this bike... but now we need to extend the base functionality by limiting
      //which infantry can enter.
      const data = this.getRiderChangeContainModuleData()!
      for (let i = 0; i < MAX_RIDERS; i++) {
        const thing = G.TheThingFactory!.findTemplate(data.m_riders[i]!.m_templateName)
        //We found a valid rider, so return success.
        if (thing && thing.isEquivalentTo(rider!.getTemplate())) return true
      }
    }
    return false
  }

  override onContaining(rider: Object | null, wasSelected: boolean): void {
    const obj = this.getObject()!
    this.m_containing = true
    //Remove our existing rider
    if (this.m_payloadCreated) obj.getAI()!.aiEvacuateInstantly(true, CommandSourceType.CMD_FROM_AI)

    //If the rider is currently selected, transfer selection to the container and preserve other units
    //that may be already selected. Note that containing the rider will automatically cause it to be
    //deselected, so all we have to do is select the container (if not already selected)!
    const containDraw = this.getObject()!.getDrawable()
    if (containDraw && wasSelected && !containDraw.isSelected()) {
      //Create the selection message
      const teamMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)!
      teamMsg.appendBooleanArgument(false) // not creating new team so pass false
      teamMsg.appendObjectIDArgument(this.getObject()!.getID())
      G.TheInGameUI!.selectDrawable(containDraw)
      G.TheInGameUI!.setDisplayedMaxWarning(false)
    }

    //Find the rider in the list and set the appropriate model condition
    const data = this.getRiderChangeContainModuleData()!
    for (let i = 0; i < MAX_RIDERS; i++) {
      const info = data.m_riders[i]!
      const thing = G.TheThingFactory!.findTemplate(info.m_templateName)
      if (thing && thing.isEquivalentTo(rider!.getTemplate())) {
        //This is our rider, so set the correct model condition.
        obj.setModelConditionState(info.m_modelConditionFlagType)

        //Also set the correct weaponset flag
        obj.setWeaponSetFlag(info.m_weaponSetFlag)

        //Also set the object status
        obj.setStatus(MAKE_OBJECT_STATUS_MASK(info.m_objectStatusType))

        //Set the new commandset override
        obj.setCommandSetStringOverride(info.m_commandSet)
        G.TheControlBar!.markUIDirty() // Refresh the UI in case we are selected

        //Change the locomotor.
        const ai = obj.getAI()
        if (ai) ai.chooseLocomotorSet(info.m_locomotorSetType)

        if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
          const stealth = obj.getStealth()
          if (stealth) stealth.markAsDetected()
        }

        //Transfer experience from the rider to the bike.
        const riderTracker = rider!.getExperienceTracker()!
        const bikeTracker = obj.getExperienceTracker()!
        bikeTracker.setVeterancyLevel(riderTracker.getVeterancyLevel(), false)
        riderTracker.setExperienceAndLevel(0, false)

        break
      }
    }

    //Extend base class
    super.onContaining(rider, wasSelected)

    this.m_containing = false
  }

  override onRemoving(rider: Object | null): void {
    const bike = this.getObject()!
    //Note if the bike dies, the rider dies too.
    if (bike.isEffectivelyDead()) {
      G.TheGameLogic!.destroyObject(rider)
      return
    }

    //Extend base class
    if (this.m_payloadCreated) super.onRemoving(rider)

    //Find the rider in the list and clear various data.
    const data = this.getRiderChangeContainModuleData()!
    for (let i = 0; i < MAX_RIDERS; i++) {
      const info = data.m_riders[i]!
      const thing = G.TheThingFactory!.findTemplate(info.m_templateName)
      if (thing && thing.isEquivalentTo(rider!.getTemplate())) {
        //This is our rider, so clear the current model condition.
        bike.clearModelConditionFlags(MAKE_MODELCONDITION_MASK(info.m_modelConditionFlagType, ModelConditionFlagType.MODELCONDITION_DOOR_1_CLOSING))

        //Also clear the current weaponset flag
        bike.clearWeaponSetFlag(info.m_weaponSetFlag)

        //Also clear the object status
        bike.clearStatus(MAKE_OBJECT_STATUS_MASK(info.m_objectStatusType))

        if (rider!.getControllingPlayer() !== null) {
          //Wow, completely unforseeable game teardown order crash.  SetVeterancyLevel results in a call to player
          //about upgrade masks.  So if we have a null player, it is game teardown, so don't worry about transfering exp.

          //Transfer experience from the bike to the rider.
          const riderTracker = rider!.getExperienceTracker()!
          const bikeTracker = bike.getExperienceTracker()!
          riderTracker.setVeterancyLevel(bikeTracker.getVeterancyLevel(), false)
          bikeTracker.setExperienceAndLevel(0, false)
        }

        break
      }
    }

    //If we're not replacing the rider, then if the cycle is selected, transfer selection
    //to the rider getting off (because the bike is gonna blow).
    if (!this.m_containing) {
      const containDraw = bike.getDrawable()
      const riderDraw = rider!.getDrawable()
      if (containDraw && riderDraw) {
        //Create the selection message for the rider if it's ours and SELECTED!
        if (bike.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer() && containDraw.isSelected()) {
          let teamMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)!
          teamMsg.appendBooleanArgument(false) // not creating new team so pass false
          teamMsg.appendObjectIDArgument(rider!.getID())
          G.TheInGameUI!.selectDrawable(riderDraw)
          G.TheInGameUI!.setDisplayedMaxWarning(false)

          //Create the de-selection message for the container
          teamMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_REMOVE_FROM_SELECTED_GROUP)!
          teamMsg.appendObjectIDArgument(bike.getID())
          G.TheInGameUI!.deselectDrawable(containDraw)
        }

        //Finally, scuttle the bike so nobody else can use it! <Design Spec>
        this.m_scuttledOnFrame = G.TheGameLogic!.getFrame()
        bike.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE))
        bike.setModelConditionState(data.m_scuttleState)
        if (!bike.getAI()!.isMoving()) bike.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IMMOBILE))
      }
    }
  }

  override createPayload(): void {
    // extend base class
    super.createPayload()
  }

  override update(): UpdateSleepTime {
    if (this.m_scuttledOnFrame !== 0) {
      //Bike in the process of getting scuttled.
      const data = this.getRiderChangeContainModuleData()!
      const now = G.TheGameLogic!.getFrame()
      if ((this.m_scuttledOnFrame + data.m_scuttleFrames) >>> 0 <= now) {
        //We have scuttled the bike (at least as far as tipping it over via scuttle animation. Now
        //kill the bike in a way that will cause it to sink into the ground without any real destruction.
        this.getObject()!.kill(DamageType.DAMAGE_UNRESISTABLE, DeathType.DEATH_TOPPLED) //Sneaky, eh? Toppled heheh.
      }
    }
    // extend base class
    return super.update() //extend
  }

  override unreserveDoorForExit(exitDoor: ExitDoorType): void {}

  override killRidersWhoAreNotFreeToExit(): void {
    // extend base class
    super.killRidersWhoAreNotFreeToExit()
  }

  override isSpecificRiderFreeToExit(specificObject: Object | null): boolean {
    // extend base class
    return super.isSpecificRiderFreeToExit(specificObject)
  }

  override reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType {
    // extend base class
    return super.reserveDoorForExit(objType, specificObject)
  }

  override isExitBusy(): boolean { return false }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    // extend base class
    super.onCapture(oldOwner, newOwner)
  }

  override getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean {
    //Don't show any pips for motorcycles as they always have one rider unless dead!
    numTotal.value = 0
    numFull.value = 0
    return false
  }

  override friend_getRider(): Object | null {
    // Yes, this does assume that infantry never ride double on the bike
    if (this.m_containListSize > 0) return this.m_containList[0]!

    return null
  }

  override crc(xfer: Xfer): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // payload created
    xfer.xferBool(refTo(this, 'm_payloadCreated'))

    // extra slots in use
    xfer.xferInt(refTo(this, 'm_extraSlotsInUse_RiderChangeContain'))

    // frame exit not busy
    xfer.xferUnsignedInt(refTo(this, 'm_frameExitNotBusy_RiderChangeContain'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
