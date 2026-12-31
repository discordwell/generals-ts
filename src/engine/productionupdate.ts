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

// Translated to TypeScript and changed: ProductionUpdate.cpp and ProductionUpdate.h.

import {
  CanMakeType, type CommandButton, type DamageInfo, type DieModuleInterface, DisabledMaskType, DisabledType, EvaMessage, ExitDoorType, type FieldParse, G, INI, KindOfType, MAKE_DISABLED_MASK, MAX_UPGRADE_CAMEO_UPGRADES,
  ModelConditionFlagType, ModelConditionFlags, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusTypes, ProductionID, ProductionType,
  RadarEventType, type Ref, StaticNameKey, type Thing, type ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeStatusType, type UpgradeTemplate, UpgradeType, type Xfer, XferMode, XferType,
  format, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ProductionUpdate')

const { DOOR_1, DOOR_COUNT_MAX, DOOR_NONE_AVAILABLE } = ExitDoorType
const { PRODUCTION_INVALID, PRODUCTION_UNIT, PRODUCTION_UPGRADE } = ProductionType
const { MODELCONDITION_ACTIVELY_CONSTRUCTING, MODELCONDITION_CONSTRUCTION_COMPLETE } = ModelConditionFlagType

const theOpeningFlags: readonly ModelConditionFlagType[] = [
  ModelConditionFlagType.MODELCONDITION_DOOR_1_OPENING,
  ModelConditionFlagType.MODELCONDITION_DOOR_2_OPENING,
  ModelConditionFlagType.MODELCONDITION_DOOR_3_OPENING,
  ModelConditionFlagType.MODELCONDITION_DOOR_4_OPENING,
]

const theClosingFlags: readonly ModelConditionFlagType[] = [
  ModelConditionFlagType.MODELCONDITION_DOOR_1_CLOSING,
  ModelConditionFlagType.MODELCONDITION_DOOR_2_CLOSING,
  ModelConditionFlagType.MODELCONDITION_DOOR_3_CLOSING,
  ModelConditionFlagType.MODELCONDITION_DOOR_4_CLOSING,
]

const theWaitingOpenFlags: readonly ModelConditionFlagType[] = [
  ModelConditionFlagType.MODELCONDITION_DOOR_1_WAITING_OPEN,
  ModelConditionFlagType.MODELCONDITION_DOOR_2_WAITING_OPEN,
  ModelConditionFlagType.MODELCONDITION_DOOR_3_WAITING_OPEN,
  ModelConditionFlagType.MODELCONDITION_DOOR_4_WAITING_OPEN,
]

export class ProductionEntry {
  m_type: ProductionType = PRODUCTION_INVALID
  /**
   * m_objectToProduce and m_upgradeToResearch are a union in the C++, so a unit's entry also gives something that is not NULL for its upgrade. CommandButton::isValidToUseOn
   * asks for no more than that.
   */
  m_objectOrUpgrade: ThingTemplate | UpgradeTemplate | null = null
  /** our very own production ID! */
  m_productionID: ProductionID = 1
  /** percent our construction is complete */
  m_percentComplete = 0
  /** counter for how many frames we've been under construction (incremented once per update) */
  m_framesUnderConstruction = 0
  /** it is now possible to construct multiple units simultaneously. */
  m_productionQuantityTotal = 0
  /** And we need to allow pausing within an entry, so we keep track of number of sub-successes */
  m_productionQuantityProduced = 0
  /** The constructor does not set it: an upgrade keeps this 0. */
  m_exitDoor: ExitDoorType = DOOR_1
  m_next: ProductionEntry | null = null
  m_prev: ProductionEntry | null = null

  destroy(): void {}

  get m_objectToProduce(): ThingTemplate | null { return this.m_objectOrUpgrade as ThingTemplate | null }
  set m_objectToProduce(objectToProduce: ThingTemplate | null) { this.m_objectOrUpgrade = objectToProduce }
  get m_upgradeToResearch(): UpgradeTemplate | null { return this.m_objectOrUpgrade as UpgradeTemplate | null }
  set m_upgradeToResearch(upgradeToResearch: UpgradeTemplate | null) { this.m_objectOrUpgrade = upgradeToResearch }

  /** query what kind of thing is being produced by this entry */
  getProductionObject(): ThingTemplate | null { return this.m_objectToProduce }
  /** query what kind of upgrade is being produced by this entry */
  getProductionUpgrade(): UpgradeTemplate | null { return this.m_upgradeToResearch }
  getProductionType(): ProductionType { return this.m_type }
  /** how much progress is done on this entry */
  getPercentComplete(): number { return this.m_percentComplete }
  /** get the unique (to the producer object) production ID */
  getProductionID(): ProductionID { return this.m_productionID }

  /** How many I try to make */
  getProductionQuantity(): number { return this.m_productionQuantityTotal }
  /** How many are still to be made */
  getProductionQuantityRemaining(): number { return (this.m_productionQuantityTotal - this.m_productionQuantityProduced) | 0 }

  /** increment, and mark door to re-reserve */
  oneProductionSuccessful(): void {
    ++this.m_productionQuantityProduced
    this.m_exitDoor = DOOR_NONE_AVAILABLE
  }

  getExitDoor(): ExitDoorType { return this.m_exitDoor }
  setExitDoor(exitDoor: ExitDoorType): void { this.m_exitDoor = exitDoor }
}

export class QuantityModifier {
  m_templateName = ''
  m_quantity = 0
}

export class ProductionUpdateModuleData extends UpdateModuleData {
  /** has a door animation(s) upon unit built and exit */
  m_numDoorAnimations = 0
  // someday, might need separate times for each door. but not yet.
  /** in frames, time it takes the door to open */
  m_doorOpeningTime = 0
  /** in frames, time we should leave the door open */
  m_doorWaitOpenTime = 0
  /** in frames, time it takes to close the door */
  m_doorClosingTime = 0
  /** in frames, how long we state in "construction complete" condition after making something */
  m_constructionCompleteDuration = 0
  /** Quantity modifiers modify the number of specified object to created whenever produced. */
  m_quantityModifiers: QuantityModifier[] = []
  /** max things that can be queued at once. */
  m_maxQueueEntries = 9
  m_disabledTypesToProcess: DisabledMaskType = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD)

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
  static parseAppendQuantityModifier(ini: INI, instance: ProductionUpdateModuleData, _store: Ref<unknown>, _userData: unknown): void {
    const data = instance
    const name = ini.getNextToken()
    const countStr = ini.getNextTokenOrNull()
    const count = countStr !== null ? INI.scanInt(countStr) : 1

    const qm = new QuantityModifier()
    qm.m_quantity = count
    qm.m_templateName = name
    data.m_quantityModifiers.push(qm)
  }
}

const dataFieldParse: readonly FieldParse<ProductionUpdateModuleData>[] = [
  ['MaxQueueEntries', INI.parseInt, null, 'm_maxQueueEntries'],
  ['NumDoorAnimations', INI.parseInt, null, 'm_numDoorAnimations'],
  ['DoorOpeningTime', INI.parseDurationUnsignedInt, null, 'm_doorOpeningTime'],
  ['DoorWaitOpenTime', INI.parseDurationUnsignedInt, null, 'm_doorWaitOpenTime'],
  ['DoorCloseTime', INI.parseDurationUnsignedInt, null, 'm_doorClosingTime'],
  ['ConstructionCompleteDuration', INI.parseDurationUnsignedInt, null, 'm_constructionCompleteDuration'],
  ['QuantityModifier', ProductionUpdateModuleData.parseAppendQuantityModifier, null, 'm_quantityModifiers'],
  ['DisabledTypesToProcess', DisabledMaskType.parseFromINI, null, 'm_disabledTypesToProcess'],
  [null, null, null, 0],
]

export abstract class ProductionUpdateInterface {
  abstract canQueueCreateUnit(unitType: ThingTemplate | null): CanMakeType
  abstract canQueueUpgrade(upgrade: UpgradeTemplate | null): CanMakeType

  abstract requestUniqueUnitID(): ProductionID

  abstract queueUpgrade(upgrade: UpgradeTemplate | null): boolean
  abstract cancelUpgrade(upgrade: UpgradeTemplate | null): void
  abstract isUpgradeInQueue(upgrade: UpgradeTemplate | null): boolean
  abstract countUnitTypeInQueue(unitType: ThingTemplate | null): number

  abstract queueCreateUnit(unitType: ThingTemplate | null, productionID: ProductionID): boolean
  abstract cancelUnitCreate(productionID: ProductionID): void
  abstract cancelAllUnitsOfType(unitType: ThingTemplate | null): void

  abstract cancelAndRefundAllProduction(): void

  abstract getProductionCount(): number

  abstract firstProduction(): ProductionEntry | null
  abstract nextProduction(p: ProductionEntry | null): ProductionEntry | null

  abstract setHoldDoorOpen(exitDoor: ExitDoorType, holdIt: boolean): void

  // These functions keep track of the special power construction of a new building via a special power instead of standard production interface.
  // This was added for the sneak attack building functionality.
  abstract getSpecialPowerConstructionCommandButton(): CommandButton | null
  abstract setSpecialPowerConstructionCommandButton(commandButton: CommandButton | null): void
}

export class ProductionUpdate_DoorInfo {
  /** for producer objects that have a door open/close animation when they make something */
  m_doorOpenedFrame = 0
  /** frame we entered into wait open state */
  m_doorWaitOpenFrame = 0
  /** frame any door was closed on */
  m_doorClosedFrame = 0
  /** if T, don't allow door to close */
  m_holdOpen = false
}

/** Production modules do actual unit construction */
export class ProductionUpdate extends UpdateModule implements ProductionUpdateInterface, DieModuleInterface {
  /** In a mode to construct a specific building via a special power. (NO NEED TO SAVE DATA ON THIS FIELD) */
  m_specialPowerConstructionCommandButton: CommandButton | null = null
  /** queue of things we want to build */
  m_productionQueue: ProductionEntry | null = null
  /** tail pointer for m_productionQueue */
  m_productionQueueTail: ProductionEntry | null = null
  /** unique ID counter for producing units */
  m_uniqueID: ProductionID = 1
  /** # of things in the production queue */
  m_productionCount = 0
  /** frame construction was complete on */
  m_constructionCompleteFrame = 0
  m_doors: ProductionUpdate_DoorInfo[] = Array.from({ length: DOOR_COUNT_MAX }, () => new ProductionUpdate_DoorInfo())
  /** flags to clear from model */
  m_clearFlags = new ModelConditionFlags()
  /** flags to set in model */
  m_setFlags = new ModelConditionFlags()
  /** clearFlags/setFlags needs to be set into the model */
  m_flagsDirty = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }
  override destroy(): void {
    // destroy any queued productions
    while (this.m_productionQueue) {
      const production: ProductionEntry = this.m_productionQueue
      this.removeFromProductionQueue(production)
      production.destroy()
    }
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ProductionUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getProductionUpdateModuleData(): ProductionUpdateModuleData { return this.getModuleData() as ProductionUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ProductionUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, ProductionUpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  /** Disabled conditions to process (AI will still process held status). The C++ gives a copy: nobody may change this one. */
  override getDisabledTypesToProcess(): DisabledMaskType { return this.getProductionUpdateModuleData().m_disabledTypesToProcess }

  override getProductionUpdateInterface(): ProductionUpdateInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }

  /** Helper method to retrieve a production update interface from an object if one is present */
  static getProductionUpdateInterfaceFromObject(obj: Object | null): ProductionUpdateInterface | null {
    if (obj === null) return null

    for (const bmi of obj.getBehaviorModules()) {
      const pui = bmi.getProductionUpdateInterface()
      if (pui) return pui
    }

    // interface not found
    return null
  }

  /**
   * this method is used to request a unique ID to assign to the production of a single unit.  It is unique to all units that can be created from this source object,
   * but is not unique amoung multiple source objects
   */
  requestUniqueUnitID(): ProductionID {
    const tmp = this.m_uniqueID
    this.m_uniqueID = (this.m_uniqueID + 1) | 0
    return tmp
  }

  getProductionCount(): number { return this.m_productionCount }

  // walking the production list from outside
  firstProduction(): ProductionEntry | null { return this.m_productionQueue }
  nextProduction(p: ProductionEntry | null): ProductionEntry | null { return p ? p.m_next : null }

  getSpecialPowerConstructionCommandButton(): CommandButton | null { return this.m_specialPowerConstructionCommandButton }
  setSpecialPowerConstructionCommandButton(commandButton: CommandButton | null): void { this.m_specialPowerConstructionCommandButton = commandButton }

  canQueueUpgrade(_upgrade: UpgradeTemplate | null): CanMakeType {
    // The C++ compares an UnsignedInt with an Int, here and below.
    if (this.m_productionCount >= this.getProductionUpdateModuleData().m_maxQueueEntries >>> 0) return CanMakeType.CANMAKE_QUEUE_FULL

    return CanMakeType.CANMAKE_OK
  }

  canQueueCreateUnit(unitType: ThingTemplate | null): CanMakeType {
    for (const i of this.getObject()!.getBehaviorModules()) {
      const pp = i.getParkingPlaceBehaviorInterface()
      if (pp !== null) {
        if (pp.shouldReserveDoorWhenQueued(unitType) && !pp.hasAvailableSpaceFor(unitType)) return CanMakeType.CANMAKE_PARKING_PLACES_FULL
      }
    }

    if (this.m_productionCount >= this.getProductionUpdateModuleData().m_maxQueueEntries >>> 0) return CanMakeType.CANMAKE_QUEUE_FULL

    return CanMakeType.CANMAKE_OK
  }

  /** Queue an upgrade to be produced */
  queueUpgrade(upgrade: UpgradeTemplate | null): boolean {
    if (upgrade === null) return false

    // get the player
    const player = this.getObject()!.getControllingPlayer()!

    // sanity check to make sure we can build this upgrade
    if (upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER && !G.TheUpgradeCenter!.canAffordUpgrade(player, upgrade)) return false
    else if (upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_OBJECT && (this.getObject()!.hasUpgrade(upgrade) || !this.getObject()!.affectedByUpgrade(upgrade))) return false

    // you cannot queue the production of an upgrade twice in this queue
    if (this.isUpgradeInQueue(upgrade)) return false

    // STOP cheaters by making sure they can actually build this
    if (!this.getObject()!.canProduceUpgrade(upgrade)) return false

    //
    // you cannot queue a player upgrade production if you are producing one already somewhere else
    // (or that somewhere else could even possibly be here)
    //
    if (upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER && (player.hasUpgradeComplete(upgrade) || player.hasUpgradeInProduction(upgrade))) return false

    if (this.m_productionCount >= this.getProductionUpdateModuleData().m_maxQueueEntries >>> 0) return false

    // take the cost for the build away from the player
    const money = player.getMoney()!
    money.withdraw(upgrade.calcCostToBuild(player))

    // allocate a new production entry
    const production = new ProductionEntry()

    production.m_type = PRODUCTION_UPGRADE
    production.m_upgradeToResearch = upgrade
    production.m_productionID = ProductionID.PRODUCTIONID_INVALID // not needed for upgrades, you can only have one of this type in the queue

    // tie to the end of the production queue
    this.addToProductionQueue(production)

    // add this upgrade as in progress in the player
    player.addUpgrade(upgrade, UpgradeStatusType.UPGRADE_STATUS_IN_PRODUCTION)

    return true // queued
  }

  /** Cancel an upgrade being produced here */
  cancelUpgrade(upgrade: UpgradeTemplate | null): void {
    if (upgrade === null) return

    // get the player
    const player = this.getObject()!.getControllingPlayer()!

    // sanity, you can't cancel it if the player isn't actually building one
    if (upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER && !player.hasUpgradeInProduction(upgrade)) return

    //
    // find the production entry for this upgrade in the queue here, there can only be one
    // of this type in the queue
    //
    let production: ProductionEntry | null
    for (production = this.m_productionQueue; production; production = production.m_next) {
      if (production.m_type === PRODUCTION_UPGRADE && production.m_upgradeToResearch === upgrade) break
    }

    // sanity, entry not found
    if (production === null) return

    // refund money back to the player
    const money = player.getMoney()!
    money.deposit(production.m_upgradeToResearch!.calcCostToBuild(player))

    // remove this production from the queue
    this.removeFromProductionQueue(production)

    // delete production instance
    production.destroy()

    //
    // remove the IN_PRODUCTION status of this upgrade from the player, object upgrades don't
    // have any other IN_PRODUCTION status other than their existence in the build queue
    //
    if (upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER) player.removeUpgrade(upgrade)
  }

  /** Queue the prodcution of a unit.  Returns TRUE if unit was added to queue, FALSE if it was not */
  queueCreateUnit(unitType: ThingTemplate | null, productionID: ProductionID): boolean {
    const data = this.getProductionUpdateModuleData()

    // if we can't create the unit do nothing
    if (G.TheBuildAssistant!.canMakeUnit(this.getObject(), unitType) !== CanMakeType.CANMAKE_OK) return false

    let exitDoor: ExitDoorType = DOOR_NONE_AVAILABLE

    for (const i of this.getObject()!.getBehaviorModules()) {
      const pp = i.getParkingPlaceBehaviorInterface()
      if (pp !== null) {
        if (pp.shouldReserveDoorWhenQueued(unitType)) {
          const exitInterface = this.getObject()!.getObjectExitInterface()
          if (exitInterface) exitDoor = exitInterface.reserveDoorForExit(unitType, null)
          if (exitDoor === DOOR_NONE_AVAILABLE) return false
          break
        }
      }
    }

    if (this.m_productionCount >= this.getProductionUpdateModuleData().m_maxQueueEntries >>> 0) return false

    // take the cost for the build away from the player
    const player = this.getObject()!.getControllingPlayer()!
    const money = player.getMoney()!
    money.withdraw(unitType!.calcCostToBuild(player))

    // allocate a new production entry
    const production = new ProductionEntry()

    // Check to see if there is a quantity modifier entry. What this means is if we are building a particular unit
    // and it has a modifier, we build that number of objects instead of just one. A good example is the Chinese
    // barracks building redguards -- they are built 4 at a time, but the user or script only pays for one and
    // builds four for that price!
    production.m_productionQuantityTotal = 1
    production.m_productionQuantityProduced = 0
    for (const it of data.m_quantityModifiers) {
      const productionTemplate = G.TheThingFactory!.findTemplate(it.m_templateName)
      if (productionTemplate && productionTemplate.isEquivalentTo(unitType)) {
        production.m_productionQuantityTotal = it.m_quantity
        break
      }
    }

    production.m_type = PRODUCTION_UNIT
    production.m_objectToProduce = unitType
    production.m_productionID = productionID
    production.m_exitDoor = exitDoor

    // tie to the end of the production queue
    this.addToProductionQueue(production)

    return true // unit queued
  }

  /** Cancel the construction of the unit with the matching production ID */
  cancelUnitCreate(productionID: ProductionID): void {
    // search for the production entry in our queue
    for (let production = this.m_productionQueue; production; production = production.m_next) {
      // are we at the one we want get rid of it
      if (production.m_productionID === productionID) {
        // give the player the cost of the object back
        const player = this.getObject()!.getControllingPlayer()!
        const money = player.getMoney()!
        money.deposit(production.m_objectToProduce!.calcCostToBuild(player))

        // remove from queue list
        this.removeFromProductionQueue(production)

        // delete the production entry
        production.destroy()

        return
      }
    }
  }

  /** Cancel all production of type unitType */
  cancelAllUnitsOfType(unitType: ThingTemplate | null): void {
    // search for the production entry in our queue
    for (let production = this.m_productionQueue; production; ) {
      // are we at the one we want get rid of it
      if (production.getProductionType() === PRODUCTION_UNIT && production.getProductionObject() === unitType) {
        const temp: ProductionEntry | null = production.m_next

        // cancel the production
        this.cancelUnitCreate(production.getProductionID())

        // advance
        production = temp
      } else {
        // advance
        production = production.m_next
      }
    }
  }

  /** Update the door behavior */
  updateDoors(): void {
    const d = this.getProductionUpdateModuleData()

    const now = G.TheGameLogic!.getFrame()
    for (let i = 0; i < DOOR_COUNT_MAX; ++i) {
      const door = this.m_doors[i]!
      //
      // if we have an open door, see if enough time has passed for us to close it ... likewise
      // if we were closing a door we will clear the closing condition after an amount of time
      // has passed
      //
      if (door.m_doorOpenedFrame) {
        if ((now - door.m_doorOpenedFrame) >>> 0 > d.m_doorOpeningTime) {
          // set our frame markers for door states
          door.m_doorOpenedFrame = 0
          door.m_doorWaitOpenFrame = now

          // set the flags that will show the difference in the model
          this.m_clearFlags.set(theOpeningFlags[i]!, true)
          this.m_setFlags.set(theOpeningFlags[i]!, false)

          this.m_setFlags.set(theWaitingOpenFlags[i]!)
          this.m_flagsDirty = true
        }
      } else if (door.m_doorWaitOpenFrame) {
        if ((now - door.m_doorWaitOpenFrame) >>> 0 > d.m_doorWaitOpenTime && !door.m_holdOpen) {
          // set our frame marker for closing
          door.m_doorWaitOpenFrame = 0
          door.m_doorClosedFrame = now

          // set the flags that show the difference in the art
          this.m_clearFlags.set(theWaitingOpenFlags[i]!, true)
          this.m_setFlags.set(theWaitingOpenFlags[i]!, false)

          this.m_setFlags.set(theClosingFlags[i]!)
          this.m_flagsDirty = true
        }
      } else if (door.m_doorClosedFrame && !door.m_holdOpen) {
        if ((now - door.m_doorClosedFrame) >>> 0 > d.m_doorClosingTime) {
          // set our frame marker for the closed door frame
          door.m_doorClosedFrame = 0

          // set the flags that will show the difference in the model
          this.m_clearFlags.set(theClosingFlags[i]!, true)
          this.m_setFlags.set(theClosingFlags[i]!, false)
          this.m_flagsDirty = true
        }
      }
    }
  }

  override update(): UpdateSleepTime {
    const production = this.m_productionQueue
    const d = this.getProductionUpdateModuleData()
    const now = G.TheGameLogic!.getFrame()
    const us = this.getObject()!

    // update the door behaviors
    if (d.m_numDoorAnimations > 0) this.updateDoors()

    //
    // if we're in the construction complete state ... we need to check frame
    // we're in it and get out of it when the time is up
    //
    if (this.m_constructionCompleteFrame) {
      if ((now - this.m_constructionCompleteFrame) >>> 0 > d.m_constructionCompleteDuration) {
        // set our frame marker to be out of construction complete state
        this.m_constructionCompleteFrame = 0

        // set the flags that show the difference in the model
        this.m_clearFlags.set(MODELCONDITION_CONSTRUCTION_COMPLETE, true)
        this.m_setFlags.set(MODELCONDITION_CONSTRUCTION_COMPLETE, false)
        this.m_flagsDirty = true
      }
    }

    // if we have dirty bits that need to be set and cleared, do it here all at once
    if (this.m_flagsDirty) {
      const draw = us.getDrawable()

      if (draw) draw.clearAndSetModelConditionFlags(this.m_clearFlags, this.m_setFlags)

      // clear the things we just set and turn off our dirty flag
      this.m_clearFlags.clear()
      this.m_setFlags.clear()
      this.m_flagsDirty = false
    }

    // if nothing in the queue get outta here
    if (production === null) return UpdateSleepTime.UPDATE_SLEEP_NONE

    //
    // if we've become OBJECT_STATUS_SOLD, halt all production ... leave things in the
    // queue because if the sell process completes we get money back for them, for now we
    // will be just frozen in time
    // Actually, there will be nothing in the queue since everything gets cancel/refunded
    // at the start of sell, but we still don't want to do anything here.
    //
    if (us.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // get the player that is building this thing
    const player = us.getControllingPlayer()

    // sanity
    if (player === null) {
      // remove from queue list
      this.removeFromProductionQueue(production)

      // delete the production entry
      production.destroy()

      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    //
    // you can disallow types of units on the fly in scripts, so if there is something
    // in the queue that suddenly can't be build then get rid of it
    //
    if (production.getProductionType() === PRODUCTION_UNIT && !player.allowedToBuild(production.getProductionObject())) {
      // Don't cancel dozers in the queue.  jba.
      if (!production.getProductionObject()!.isKindOf(KindOfType.KINDOF_DOZER)) {
        this.cancelUnitCreate(production.getProductionID())
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }
    }

    // increase the frames we've been under production for
    production.m_framesUnderConstruction++

    // how many total logic frames does it take to produce this unit
    let totalProductionFrames: number
    if (production.m_type === PRODUCTION_UNIT) totalProductionFrames = production.m_objectToProduce!.calcTimeToBuild(player)
    else totalProductionFrames = production.m_upgradeToResearch!.calcTimeToBuild(player)

    // figure out our percent complete
    production.m_percentComplete = fround(fround(fround(production.m_framesUnderConstruction) / fround(totalProductionFrames)) * 100)

    // if we've reached 100% or more we're done, tada!
    if (production.m_percentComplete >= 100) {
      // handle unit production items
      if (production.m_type === PRODUCTION_UNIT) {
        const creationBuilding = us

        // create this unit

        // if I've got a ExitModule
        const exitInterface = creationBuilding.getObjectExitInterface()
        if (exitInterface) {
          //
          // only exit if the exit interface will let us ... if we can't we'll just keep this
          // unit in the production and keep "overbuilding" it, every frame we will check to see
          // if we can exit and then move onto production of the next one
          //
          const numberToTry = production.getProductionQuantityRemaining() // this will change midloop, so it can't be the For clause
          for (let i = 0; i < numberToTry; i++) {
            let exitDoor = production.getExitDoor()
            if (exitDoor === DOOR_NONE_AVAILABLE) {
              exitDoor = exitInterface.reserveDoorForExit(production.m_objectToProduce, null)
              production.setExitDoor(exitDoor)
            }

            if (exitDoor !== DOOR_NONE_AVAILABLE) {
              // note, could be DOOR_NONE_NEEDED! so door could be null. (srj)
              const door = exitDoor >= 0 && exitDoor < DOOR_COUNT_MAX ? this.m_doors[exitDoor]! : null

              //
              // if the producing structure has a door opening animation we will set the condition
              // bits to open the door (note that we must also take care to remove any condition
              // that had us previously closing a door)
              //
              if (d.m_numDoorAnimations > 0 && door !== null) {
                if (door.m_doorOpenedFrame === 0 && door.m_doorWaitOpenFrame === 0 && door.m_doorClosedFrame === 0) {
                  // if the door is closed, open it
                  door.m_doorOpenedFrame = now
                  this.m_setFlags.set(theOpeningFlags[exitDoor]!)
                  this.m_flagsDirty = true
                } else if (door.m_doorWaitOpenFrame !== 0) {
                  // if the door is waiting-open, keep it there
                  door.m_doorWaitOpenFrame = now
                } else if (door.m_doorClosedFrame !== 0) {
                  // if the door is closing, for now, pop it to waiting open
                  door.m_doorWaitOpenFrame = now

                  this.m_clearFlags.set(theOpeningFlags[exitDoor]!, true)
                  this.m_clearFlags.set(theClosingFlags[exitDoor]!, true)
                  this.m_setFlags.set(theOpeningFlags[exitDoor]!, false)
                  this.m_setFlags.set(theClosingFlags[exitDoor]!, false)

                  this.m_setFlags.set(theWaitingOpenFlags[exitDoor]!)
                  this.m_flagsDirty = true
                }
              }

              // we now go into the construction complete condition for a while
              if (this.m_constructionCompleteFrame === 0) {
                this.m_constructionCompleteFrame = now
                this.m_setFlags.set(MODELCONDITION_CONSTRUCTION_COMPLETE)
                this.m_flagsDirty = true
              }

              //
              // make a new object, note that for production buildings that have door
              // animations we will not make the object until the door has been totally
              // opened
              //
              if (d.m_numDoorAnimations === 0 || door === null || door.m_doorWaitOpenFrame !== 0) {
                const newObj = G.TheThingFactory!.newObject(production.m_objectToProduce, creationBuilding.getControllingPlayer()!.getDefaultTeam())!

                newObj.setProducer(creationBuilding)

                // call the exit interface to do the rally point and position stuff
                exitInterface.exitObjectViaDoor(newObj, exitDoor)

                // since we successfully exited via this door, we should NOT call unreserveDoorForExit
                // when we toss this production entry. so set it back to an innocuous value.
                production.setExitDoor(DOOR_NONE_AVAILABLE)

                // Now, play the sound associated with the new object's production.
                const voiceCreate = newObj.getTemplate()!.getVoiceCreated()!.clone()
                voiceCreate.setObjectID(newObj.getID())
                G.TheAudio!.addAudioEvent(voiceCreate)

                // call the onUnitCreated for the player
                creationBuilding.getControllingPlayer()!.onUnitCreated(creationBuilding, newObj)

                // onCreates have been called on newObj, and after that the owner was set,
                // so now is the time to call the game side of CreateModules
                for (const m of newObj.getBehaviorModules()) {
                  const create = m.getCreate()
                  if (!create) continue
                  create.onBuildComplete()
                }

                if (production.getProductionQuantity() === production.getProductionQuantityRemaining()) {
                  // Call the voice created for the 1st object -- because it's possible to create multiple objects like redguards!
                  const sound = newObj.getTemplate()!.getPerUnitSound('VoiceCreate')!.clone()
                  sound.setObjectID(newObj.getID())
                  G.TheAudio!.addAudioEvent(sound)
                }

                creationBuilding.getControllingPlayer()!.getAcademyStats()!.recordProduction(newObj, creationBuilding)

                // We created one guy, but we may want to do more so we should stay in this node of production.
                // This is last so the voice check can easily check for "first" guy
                production.oneProductionSuccessful()
              }
            }
          }

          if (production.getProductionQuantityRemaining() === 0) {
            // remove this production entry so we can go on to the next if we are totally finished
            this.removeFromProductionQueue(production)

            // delete the production entry
            production.destroy()
          }
        } else {
          // there is no exit interface, this is an error

          // remove this item from the production queue
          this.removeFromProductionQueue(production)

          // delete the production entry
          production.destroy()
        }
      } else if (production.m_type === PRODUCTION_UPGRADE) {
        const upgrade = production.m_upgradeToResearch!

        // we finished an upgrade, lets add that money spent on it to the scorekeeper
        player.getScoreKeeper()!.addMoneySpent(upgrade.calcCostToBuild(player))

        // notify the script engine
        G.TheScriptEngine!.notifyOfCompletedUpgrade(us.getControllingPlayer()!.getPlayerIndex(), upgrade.getUpgradeName(), us.getID())

        // print a message to the local player, if it wants one
        if (us.isLocallyControlled() && upgrade.getDisplayNameLabel() !== '') {
          const upgradeFormat = G.TheGameText!.fetch('UPGRADE:UpgradeComplete')
          const upgradeName = G.TheGameText!.fetch(upgrade.getDisplayNameLabel())

          const msg = format(upgradeFormat, upgradeName)
          G.TheInGameUI!.message(msg)

          // upgrades are a more rare event, play a nifty radar event thingie
          G.TheRadar!.createEvent(us.getPosition(), RadarEventType.RADAR_EVENT_UPGRADE)

          // Play the sound for the upgrade, because we just built it!
          const sound = upgrade.getResearchCompleteSound()!.clone()
          if (G.TheAudio!.isValidAudioEvent(sound)) {
            // We have a custom upgrade complete sound.
            sound.setObjectID(us.getID())
            G.TheAudio!.addAudioEvent(sound)
          } else {
            // Use a generic EVA event.
            G.TheEva!.setShouldPlay(EvaMessage.EVA_UpgradeComplete)
          }

          // Play any available unit specific sound for upgrade.
          sound.set(upgrade.getUnitSpecificSound()!)
          sound.setObjectID(us.getID())
          G.TheAudio!.addAudioEvent(sound)
        }

        // update the upgrade status in the player or give the upgrade to the object
        if (upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER) player.addUpgrade(upgrade, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
        else us.giveUpgrade(upgrade)

        player.getAcademyStats()!.recordUpgrade(upgrade, false)

        // Also mark the UI dirty -- incase object with upgrade cameo is selected.
        const draw = G.TheInGameUI!.getFirstSelectedDrawable()
        const selectedObject = draw ? draw.getObject() : null
        if (selectedObject) {
          const thing = selectedObject.getTemplate()!
          for (let i = 0; i < MAX_UPGRADE_CAMEO_UPGRADES; i++) {
            const upgradeName = thing.getUpgradeCameoName(i)
            const testUpgrade = G.TheUpgradeCenter!.findUpgrade(upgradeName)
            if (testUpgrade === upgrade) {
              // Our selected object has the upgrade
              G.TheControlBar!.markUIDirty()
              break
            }
          }
        }

        // remove this production entry so we can go on to the next
        this.removeFromProductionQueue(production)

        // delete the production entry
        production.destroy()
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Add the production entry to the *END* of the production queue list */
  addToProductionQueue(production: ProductionEntry): void {
    // check for empty list
    if (this.m_productionQueue === null) this.m_productionQueue = production

    // make any existing tail pointer now point to us, and we point back to them
    if (this.m_productionQueueTail) {
      this.m_productionQueueTail.m_next = production
      production.m_prev = this.m_productionQueueTail
    }

    // this production entry is now the new tail at the end of the list
    this.m_productionQueueTail = production

    // we now have one more production item
    this.m_productionCount = (this.m_productionCount + 1) >>> 0

    // when something is in the queue ... we are in the actively constructing state
    const draw = this.getObject()!.getDrawable()
    if (draw) {
      const condition = draw.getModelConditionFlags()

      if (!condition.test(MODELCONDITION_ACTIVELY_CONSTRUCTING)) {
        this.m_setFlags.set(MODELCONDITION_ACTIVELY_CONSTRUCTING)
        this.m_flagsDirty = true
      }
    }
  }

  /** Remove the production entry from the production queue list */
  removeFromProductionQueue(production: ProductionEntry): void {
    if (production.m_type === PRODUCTION_UNIT && production.m_exitDoor !== DOOR_NONE_AVAILABLE) {
      const exitInterface = this.getObject()!.getObjectExitInterface()
      if (exitInterface) exitInterface.unreserveDoorForExit(production.m_exitDoor)
    }

    // detach prev pointer, keep head pointer to the whole queue in tact
    if (production.m_prev) production.m_prev.m_next = production.m_next
    else this.m_productionQueue = production.m_next

    // detach next pointer, keep tail poitner to the whole queue in tact
    if (production.m_next) production.m_next.m_prev = production.m_prev
    else this.m_productionQueueTail = production.m_prev

    // we now have one less production item
    this.m_productionCount = (this.m_productionCount - 1) >>> 0

    // when we go back to zero things in our queue, we clear the constructing state
    const draw = this.getObject()!.getDrawable()
    if (draw) {
      const condition = draw.getModelConditionFlags()

      if (this.m_productionCount === 0 && condition.test(MODELCONDITION_ACTIVELY_CONSTRUCTING)) {
        this.m_clearFlags.set(MODELCONDITION_ACTIVELY_CONSTRUCTING, true)
        this.m_setFlags.set(MODELCONDITION_ACTIVELY_CONSTRUCTING, false)
        this.m_flagsDirty = true
      }
    }
  }

  /** Is the upgrade already in the production queue.  Note that you can only have one production entry for any given upgrade in the queue */
  isUpgradeInQueue(upgrade: UpgradeTemplate | null): boolean {
    for (let production = this.firstProduction(); production; production = this.nextProduction(production)) {
      if (production.getProductionType() === PRODUCTION_UPGRADE && production.getProductionUpgrade() === upgrade) return true
    }

    return false // not in queue
  }

  /** count number of units with matching unit type in the production queue */
  countUnitTypeInQueue(unitType: ThingTemplate | null): number {
    let count = 0

    for (let production = this.firstProduction(); production; production = this.nextProduction(production)) {
      if (production.getProductionType() === PRODUCTION_UNIT && production.getProductionObject() === unitType) count++
    }

    return count
  }

  onDie(_damageInfo: DamageInfo | null): void {
    // we need to cancel all of our production on death
    this.cancelAndRefundAllProduction()
  }

  /**
   * Cancel each of the production items in the queue.  By going through the actual cancel
   * methods, the cost of each of those items will be refunded to the player
   */
  cancelAndRefundAllProduction(): void {
    // Empirically, in release the code can loop forever.  So we limit to 100 passes. jba. [8/31/2003]
    const productionLimit = 100 // With luck, we never queue up 100 units. [8/31/2003]
    for (let i = 0; i < productionLimit; i++) {
      // iterate through our production queue
      if (this.m_productionQueue) {
        if (this.m_productionQueue.getProductionType() === PRODUCTION_UNIT) this.cancelUnitCreate(this.m_productionQueue.getProductionID())
        else if (this.m_productionQueue.getProductionType() === PRODUCTION_UPGRADE) this.cancelUpgrade(this.m_productionQueue.getProductionUpgrade())
        else return // unknown production type
      }
    }
  }

  setHoldDoorOpen(exitDoor: ExitDoorType, holdIt: boolean): void {
    if (exitDoor >= DOOR_1 && exitDoor < DOOR_COUNT_MAX) {
      const door = this.m_doors[exitDoor]!
      door.m_holdOpen = holdIt
      if (holdIt && door.m_doorOpenedFrame === 0 && door.m_doorWaitOpenFrame === 0 && door.m_doorClosedFrame === 0) {
        door.m_doorOpenedFrame = G.TheGameLogic!.getFrame()
        this.m_setFlags.set(theOpeningFlags[exitDoor]!)
        this.m_flagsDirty = true
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    // production queue count
    let production: ProductionEntry | null
    const productionCount = ref(0)
    for (production = this.m_productionQueue; production; production = production.m_next) productionCount.value = (productionCount.value + 1) & 0xffff
    xfer!.xferUnsignedShort(productionCount)

    // production queue data
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      const name = ref('')

      // write all queue data
      for (production = this.m_productionQueue; production; production = production.m_next) {
        // type
        xfer!.xferUser_Ref<number>(refTo(production, 'm_type'), XferType.Enum)

        // thing/upgrade template name
        if (production.m_type === PRODUCTION_UNIT) name.value = production.m_objectToProduce!.getName()
        else name.value = production.m_upgradeToResearch!.getUpgradeName()
        xfer!.xferAsciiString(name)

        this.xferProduction(xfer!, production)
      }
    } else {
      const name = ref('')

      // the queue should be emtpy now
      if (this.m_productionQueue !== null) throw new Error('SC_INVALID_DATA')

      // read each element
      for (let i = 0; i < productionCount.value; ++i) {
        // allocate new production entry
        production = new ProductionEntry()

        // tie to list at end
        if (this.m_productionQueue === null) this.m_productionQueue = production

        // make any existing tail pointer now point to us, and we point back to them
        if (this.m_productionQueueTail) {
          this.m_productionQueueTail.m_next = production
          production.m_prev = this.m_productionQueueTail
        }

        // this production entry is now the new tail at the end of the list
        this.m_productionQueueTail = production

        // type
        xfer!.xferUser_Ref<number>(refTo(production, 'm_type'), XferType.Enum)

        // thing/upgrade template name
        xfer!.xferAsciiString(name)
        if (production.m_type === PRODUCTION_UNIT) {
          production.m_objectToProduce = G.TheThingFactory!.findTemplate(name.value)
          if (production.m_objectToProduce === null) throw new Error('SC_INVALID_DATA')
        } else {
          production.m_upgradeToResearch = G.TheUpgradeCenter!.findUpgrade(name.value)
          if (production.m_upgradeToResearch === null) throw new Error('SC_INVALID_DATA')
        }

        this.xferProduction(xfer!, production)
      }
    }

    // unique id
    xfer!.xferUser_Ref(refTo(this, 'm_uniqueID'), XferType.Enum)

    // production count
    xfer!.xferUnsignedInt(refTo(this, 'm_productionCount'))

    // construction complete frame
    xfer!.xferUnsignedInt(refTo(this, 'm_constructionCompleteFrame'))

    // door info: 16 bytes each, of which the last 3 belong to no field
    const doors = new Uint32Array(4 * DOOR_COUNT_MAX)
    for (let i = 0; i < DOOR_COUNT_MAX; ++i) {
      const door = this.m_doors[i]!
      doors[4 * i] = door.m_doorOpenedFrame
      doors[4 * i + 1] = door.m_doorWaitOpenFrame
      doors[4 * i + 2] = door.m_doorClosedFrame
      doors[4 * i + 3] = door.m_holdOpen ? 1 : 0
    }
    xfer!.xferUser(doors, doors.byteLength)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      for (let i = 0; i < DOOR_COUNT_MAX; ++i) {
        const door = this.m_doors[i]!
        door.m_doorOpenedFrame = doors[4 * i]!
        door.m_doorWaitOpenFrame = doors[4 * i + 1]!
        door.m_doorClosedFrame = doors[4 * i + 2]!
        door.m_holdOpen = (doors[4 * i + 3]! & 0xff) !== 0
      }
    }

    // clear flags
    this.m_clearFlags.xfer(xfer!)

    // set flags
    this.m_setFlags.xfer(xfer!)

    // flags dirty
    xfer!.xferBool(refTo(this, 'm_flagsDirty'))
  }

  /** What the C++ has twice, for saving and for loading. */
  private xferProduction(xfer: Xfer, production: ProductionEntry): void {
    xfer.xferUser_Ref(refTo(production, 'm_productionID'), XferType.Enum)
    xfer.xferReal(refTo(production, 'm_percentComplete'))
    xfer.xferInt(refTo(production, 'm_framesUnderConstruction'))
    xfer.xferInt(refTo(production, 'm_productionQuantityTotal'))
    xfer.xferInt(refTo(production, 'm_productionQuantityProduced'))
    xfer.xferInt(refTo(production, 'm_exitDoor') as Ref<number>)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
