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

// Translated to TypeScript and changed: OpenContain.cpp and OpenContain.h.

import {
  AudioEventRTS, type BodyDamageType, CONTAIN_MAX_UNKNOWN, type CollideModuleInterface, CommandSourceType, ContainModuleInterface, Coord3D, Cos, DamageInfo, type DamageModuleInterface, DamageType, DeathType,
  type DieModuleInterface, DieMuxData, DistanceCalculationType, type EvacDisposition, ExitDoorType, ExitInterface, type FieldParse, G, GameLogicRandomValueReal, INI, KindOfMaskType, KindOfType, LOGICFRAMES_PER_SECOND,
  Matrix3D, ModelConditionFlagType, ModelConditionFlags, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectEnterExitType, ObjectID, ObjectStatusTypes,
  OpenContain_MAX_FIRE_POINTS, PI, type Player, type Ref, Relationship, Sin, StaticNameKey, type Thing, type ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, type Weapon, WhichTurretType, type Xfer,
  XferMode, XferType, isNetworkGame, mixin, ref, refTo, RTS, isTruce, Pro, areTogether,
} from './all.ts'

const fround = Math.fround

const MAX_FIRE_POINTS = OpenContain_MAX_FIRE_POINTS
const { MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_CLOSING } = ModelConditionFlagType
const { CMD_FROM_AI } = CommandSourceType

const nk = new StaticNameKey('OpenContain')

export class OpenContainModuleData extends UpdateModuleData {
  m_dieMuxData = new DieMuxData()
  m_containMax: number = CONTAIN_MAX_UNKNOWN // how many things we can have inside (-1 = "I don't care")
  m_enterSound = new AudioEventRTS() // sound to play on entering
  m_exitSound = new AudioEventRTS() // sound to play on exiting
  m_passengersAllowedToFire = false // Can the passengers shoot out of us?
  m_passengersInTurret = false // The Firepoint bones are in our turret, not our chassis
  m_numberOfExitPaths = 1 // Will alternate through ExitStart/End paths as we exit people.
  m_damagePercentageToUnits = 0
  m_isBurnedDeathToUnits = true // Turn off the hardcoded burn death when killing guys in transport
  m_doorOpenTime = 1
  m_allowInsideKindOf = new KindOfMaskType() // objects must have at least one of these kind of bits set to be contained by us
  m_forbidInsideKindOf = new KindOfMaskType() // objects must have NONE of these kind of bits set to be contained by us
  m_weaponBonusPassedToPassengers = false // Do our passengers get to use our weapon bonuses?
  m_allowAlliesInside = true
  m_allowEnemiesInside = true
  m_allowNeutralInside = true

  constructor() {
    super()
    this.m_allowInsideKindOf.flip() // everything is allowed
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(DieMuxData.getFieldParse(), 'm_dieMuxData')
  }
}

const dataFieldParse: readonly FieldParse<OpenContainModuleData>[] = [
  ['ContainMax', INI.parseInt, null, 'm_containMax'],
  ['EnterSound', INI.parseAudioEventRTS, null, 'm_enterSound'],
  ['ExitSound', INI.parseAudioEventRTS, null, 'm_exitSound'],
  ['DamagePercentToUnits', INI.parsePercentToReal, null, 'm_damagePercentageToUnits'],
  ['BurnedDeathToUnits', INI.parseBool, null, 'm_isBurnedDeathToUnits'],
  ['AllowInsideKindOf', KindOfMaskType.parseFromINI, null, 'm_allowInsideKindOf'],
  ['ForbidInsideKindOf', KindOfMaskType.parseFromINI, null, 'm_forbidInsideKindOf'],
  ['PassengersAllowedToFire', INI.parseBool, null, 'm_passengersAllowedToFire'],
  ['PassengersInTurret', INI.parseBool, null, 'm_passengersInTurret'],
  ['NumberOfExitPaths', INI.parseInt, null, 'm_numberOfExitPaths'],
  ['DoorOpenTime', INI.parseDurationUnsignedInt, null, 'm_doorOpenTime'],
  ['WeaponBonusPassedToPassengers', INI.parseBool, null, 'm_weaponBonusPassedToPassengers'],
  ['AllowAlliesInside', INI.parseBool, null, 'm_allowAlliesInside'],
  ['AllowEnemiesInside', INI.parseBool, null, 'm_allowEnemiesInside'],
  ['AllowNeutralInside', INI.parseBool, null, 'm_allowNeutralInside'],
  [null, null, null, 0],
]

/**
 * Goes through a list as the C++ does with `++it` before each turn: whoever comes or goes meanwhile does not disturb it.
 * If the next one himself has gone, the walk ends. The C++ reads memory there that it has freed.
 * Backwards it asks after the turn who stands before the rider, since a reverse_iterator points behind the one that it gives.
 */
function forEachRider(list: readonly (Object | null)[], turn: (rider: Object, userData?: unknown) => void, userData?: unknown, reverse = false): void {
  const step = reverse ? -1 : 1
  let i = reverse ? list.length - 1 : 0
  while (i >= 0 && i < list.length) {
    const rider = list[i]!
    const next = list[i + step]
    turn(rider, userData)
    if (reverse && list.includes(rider)) i = list.indexOf(rider) - 1
    else i = next ? list.indexOf(next) : -1
  }
}

// Scratch objects. setPosition and setTransformMatrix copy theirs before a rider with riders of his own comes back here.
const currCondition = new ModelConditionFlags()
const turretMatrix = new Matrix3D()
const firePointPos = new Coord3D()
const wellIsHe = ref(false)

/** An open container can actually contain other objects */
export interface OpenContain extends ContainModuleInterface, ExitInterface {}
export class OpenContain extends UpdateModule implements ContainModuleInterface, CollideModuleInterface, DieModuleInterface, DamageModuleInterface, ExitInterface {
  m_containList: (Object | null)[] = [] // the list of contained objects. Others hold it too: change it in place
  m_containListSize = 0 // size of contained list
  m_objectEnterExitInfo: Map<ObjectID, ObjectEnterExitType> = new Map()
  m_stealthUnitsContained = 0 // number of stealth units that can't be seen by enemy players.
  m_whichExitPath = 1 // Cycles from 1 to n and is used only in modules whose data has numberOfExitPaths > 1.
  m_doorCloseCountdown = 0 // When should I shut my door.
  m_xferContainIDList: ObjectID[] = [] // for loading m_containList from a save game
  m_playerEnteredMask = 0 // Mask of player that entered last, if any.
  m_lastUnloadSoundFrame = 0 // last frame we did an un-loading sound
  m_lastLoadSoundFrame = 0 // last frame we did a loading sound
  m_conditionState = new ModelConditionFlags() // The Drawables current behavior state
  m_firePoints = Array.from({ length: MAX_FIRE_POINTS }, () => new Matrix3D(true))
  m_firePointStart = -1 // start firepoint index to use when building becomes occupied
  m_firePointNext = 0 // next index to place objects at
  m_firePointSize = 0 // how many entries in m_firePoint are valid
  m_noFirePointsInArt = false // TRUE when no fire point bones exist in the art
  m_rallyPoint = new Coord3D() // Where units should move to after they have reached the "natural" rally point
  m_rallyPointExists = false // Only move to the rally point if this is true
  m_loadSoundsEnabled = true // Don't serialize -- used for disabling sounds during payload creation.
  declare m_passengerAllowedToFire: boolean // promoted from the template data to the module for upgrade overriding access

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_passengerAllowedToFire = this.getOpenContainModuleData().m_passengersAllowedToFire
  }

  override destroy(): void {
    // as in the reference: whoever still holds us finds nobody in here
    this.m_containList.length = 0
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new OpenContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getOpenContainModuleData(): OpenContainModuleData { return this.getModuleData() as OpenContainModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new OpenContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, OpenContainModuleData.buildFieldParse)
    return data
  }

  override getContain(): ContainModuleInterface | null { return this }
  override getCollide(): CollideModuleInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }
  override getDamage(): DamageModuleInterface | null { return this }
  static override getInterfaceMask(): number {
    return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_CONTAIN | ModuleInterfaceType.MODULEINTERFACE_COLLIDE | ModuleInterfaceType.MODULEINTERFACE_DIE | ModuleInterfaceType.MODULEINTERFACE_DAMAGE
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {}

  // CollideModuleInterface
  wouldLikeToCollideWith(other: Object | null): boolean { return false }
  isCarBombCrateCollide(): boolean { return false }
  isHijackedVehicleCrateCollide(): boolean { return false }
  isRailroad(): boolean { return false }
  isSalvageCrateCollide(): boolean { return false }
  isSabotageBuildingCrateCollide(): boolean { return false }

  asOpenContain(): OpenContain | null { return this } // treat as open container

  // DamageModuleInterface
  onDamage(damageInfo: DamageInfo | null): void {}
  onHealing(damageInfo: DamageInfo | null): void {}
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}

  calcBestGarrisonPosition(sourcePos: Coord3D | null, targetPos: Coord3D | null): boolean { return false }
  attemptBestFirePointPosition(source: Object | null, weapon: Weapon | null, victim: Object | null): boolean { return false }
  attemptBestFirePointPosition_Object_Weapon_Coord3D(source: Object | null, weapon: Weapon | null, targetPos: Coord3D | null): boolean { return false }

  /** if my object gets selected, then my visible passengers should, too */
  clientVisibleContainedFlashAsSelected(): void {}

  getApparentControllingPlayer(observingPlayer: Player | null): Player | null { return null }
  recalcApparentControllingPlayer(): void {}
  showApparentControllingPlayer(): void {}

  setPassengerAllowedToFire(permission = true): void { this.m_passengerAllowedToFire = permission }

  setOverrideDestination(arg0: Coord3D | null): void {} // Instead of falling peacefully towards a clear spot, I will now aim here
  isDisplayedOnControlBar(): boolean { return false } // Does this container display its contents on the ControlBar?
  getExtraSlotsInUse(): number { return 0 }
  isKickOutOnCapture(): boolean { return true } // By default, yes, all contain modules kick passengers out on capture

  // contain list access
  getContainCount(): number { return this.m_containListSize }
  getContainedItemsList(): (Object | null)[] | null { return this.m_containList }
  friend_getRider(): Object | null { return null } // Damn. The draw order dependency bug for riders means that our draw module needs to cheat to get around it.
  getStealthUnitsContained(): number { return this.m_stealthUnitsContained }

  getPlayerWhoEntered(): number { return this.m_playerEnteredMask }

  // ExitInterface
  isExitBusy(): boolean { return false } // Contain style exiters are getting the ability to space out exits, so ask this before reserveDoor as a kind of no-commitment check.
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return ExitDoorType.DOOR_1 }
  unreserveDoorForExit(exitDoor: ExitDoorType): void {}
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void {}
  getExitPosition(exitPosition: Coord3D): boolean { return false } // access to the "Door" position of the production object
  getContainExitInterface(): ExitInterface | null { return this }

  isGarrisonable(): boolean { return false } // can this unit be Garrisoned? (ick)
  isBustable(): boolean { return false } // can this container get busted by a bunkerbuster
  isHealContain(): boolean { return false } // true when container only contains units while healing (not a transport!)
  isTunnelContain(): boolean { return false }
  isRiderChangeContain(): boolean { return false }
  isSpecialZeroSlotContainer(): boolean { return false }
  isImmuneToClearBuildingAttacks(): boolean { return true }
  isSpecialOverlordStyleContainer(): boolean { return false }

  enableLoadSounds(enable: boolean): void { this.m_loadSoundsEnabled = enable }
  setEvacDisposition(disp: EvacDisposition): void {}

  getContainList(): (Object | null)[] { return this.m_containList }
  positionContainedObjectsRelativeToContainer(): void {}
  killRidersWhoAreNotFreeToExit(): void {} // exists primarily for TransportContain to override

  getContainMax(): number {
    const modData = this.getOpenContainModuleData()

    return modData.m_containMax
  }

  /** our object changed position... react as appropriate. */
  containReactToTransformChange(): void {
    // Our transform changed, which means our bones moved, and we keep people positioned on bones.
    this.redeployOccupants()
  }

  /** called once per frame */
  override update(): UpdateSleepTime {
    this.m_playerEnteredMask = 0

    // we need to monitor changes in the art and position
    this.monitorConditionChanges()

    if (this.m_doorCloseCountdown) {
      /// @todo srj -- for now, OpenContain assumes at most one door
      --this.m_doorCloseCountdown
      if (this.m_doorCloseCountdown === 0) this.getObject()!.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_CLOSING)
    }

    if (this.m_objectEnterExitInfo.size !== 0) this.pruneDeadWanters()

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  addOrRemoveObjFromWorld(obj: Object | null, add: boolean): void {
    if (add) {
      G.ThePartitionManager!.registerObject(obj)

      if (obj!.getDrawable()) obj!.getDrawable()!.setDrawableHidden(false)

      // add object to pathfind map
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)
    } else {
      // remove object from its group (if any)
      obj!.leaveGroup()

      // remove rider from partition manager
      G.ThePartitionManager!.unRegisterObject(obj)

      // hide the drawable associated with rider
      if (obj!.getDrawable()) obj!.getDrawable()!.setDrawableHidden(true)

      // remove object from pathfind map
      G.TheAI!.pathfinder()!.removeObjectFromPathfindMap(obj)
    }

    // if we're a non-enclosing container (eg, parachute), and we're inside an
    // enclosing container (eg, b52), we need to be able to show/hide the contained riders...
    if (obj!.getContain()) {
      const items = obj!.getContain()!.getContainedItemsList()
      if (items) {
        for (const it of items) {
          if (!obj!.getContain()!.isEnclosingContainerFor(it)) this.addOrRemoveObjFromWorld(it, add)
        }
      }
    }
  }

  /**
   * Add 'rider' to the m_containList of objects in this module. This will trigger an onContaining event for the object that this module
   * is a part of and an onContainedBy event for the object being contained
   */
  addToContain(rider: Object | null): void {
    if (this.getObject()!.checkAndDetonateBoobyTrap(rider)) {
      // Whoops, I was mined.  Cancel if I (or they) am now dead.
      if (this.getObject()!.isEffectivelyDead() || rider!.isEffectivelyDead()) return
    }

    // sanity
    if (rider === null) return

    // A crash in the original, repaired in the reference: a rider who was destroyed in this frame would stay in the list.
    if (rider.isDestroyed()) return

    const riderDraw = rider.getDrawable()
    let wasSelected = false
    if (riderDraw && riderDraw.isSelected()) wasSelected = true

    // this object cannot be contained by this module if it is already contained in something
    if (rider.getContainedBy() !== null) return

    // Which list to physically add to needs to be overridable
    this.addToContainList(rider)

    this.m_playerEnteredMask = rider.getControllingPlayer()!.getPlayerMask()

    if (this.isEnclosingContainerFor(rider)) this.addOrRemoveObjFromWorld(rider, false)

    // ensure our contents are positions correctly.
    this.redeployOccupants()

    // trigger an onContaining event for the object that just "ate" something
    if (this.getObject()!.getContain()) this.getObject()!.getContain()!.onContaining(rider, wasSelected)

    // trigger an onContainedBy event for the object that just got "eaten" by us
    rider.onContainedBy(this.getObject())

    this.doLoadSound()
  }

  /** The part of AddToContain that inheritors can override (Can't do whole thing because of all the private stuff involved) */
  addToContainList(rider: Object | null): void {
    this.m_containList.push(rider)
    this.m_containListSize = (this.m_containListSize + 1) >>> 0
    if (rider!.isKindOf(KindOfType.KINDOF_STEALTH_GARRISON)) this.m_stealthUnitsContained = (this.m_stealthUnitsContained + 1) >>> 0
  }

  /**
   * Remove 'rider' from the m_containList of objects in this module. This will trigger an onRemoving event for the object that this module
   * is a part of and an onRemovedFrom event for the object being removed
   */
  removeFromContain(rider: Object | null, exposeStealthUnits = false): void {
    // sanity
    if (rider === null) return

    //
    // we can only remove this object from the contains list of this module if
    // it is actually contained by this module
    //
    const containedBy = rider.getContainedBy()
    if (containedBy !== this.getObject()) return

    const it = this.m_containList.indexOf(rider)
    if (it !== -1) this.removeFromContainViaIterator(it, exposeStealthUnits)
  }

  /** Remove all contained objects from the contained list */
  removeAllContained(exposeStealthUnits = false): void {
    while (this.m_containList.length !== 0) this.removeFromContainViaIterator(0, exposeStealthUnits)
  }

  /** Kill all contained objects in the contained list */
  killAllContained(): void {
    // The original goes on with the next rider, whom the death of this one may have taken out of the list. The reference begins again at the front.
    // m_stealthUnitsContained is not counted down, in both.
    while (this.m_containList.length !== 0) {
      const rider = this.m_containList.shift()!
      this.m_containListSize = (this.m_containListSize - 1) >>> 0

      this.onRemoving(rider)
      rider.onRemovedFrom(this.getObject())
      rider.kill()
    }
    this.m_containListSize = 0
  }

  /** Force all contained objects in the contained list to exit, and kick them in the pants on the way out */
  harmAndForceExitAllContained(info: DamageInfo | null): void {
    //Kris: Patch 1.03 -- Crash fix when neutral bunker on Alpine Assault is occupied with 10 demo general
    //infantry units with the suicide upgrade and US stealth fighters with bunker busters kill the guys inside.
    //Causes recursive damage where a bunker buster destroys an infantry, the infantry explodes and blows up
    //another missile which kills everyone inside while the first missile is killing everyone. And the game blows up.
    //Fix is to reset the list.
    while (this.m_containList.length !== 0) {
      const rider = this.m_containList[0]!
      this.removeFromContain(rider, true)
      rider.attemptDamage(info)
    }
  }

  /** play a sound for loading someone into a building */
  doLoadSound(): void {
    if (this.m_loadSoundsEnabled) {
      const now = G.TheGameLogic!.getFrame()
      if (now !== this.m_lastLoadSoundFrame) {
        if (this.getOpenContainModuleData()) {
          const enterSound = this.getOpenContainModuleData().m_enterSound.clone()
          enterSound.setObjectID(this.getObject()!.getID())
          G.TheAudio!.addAudioEvent(enterSound)
        }
        // save this frame as the last time we did this sound
        this.m_lastLoadSoundFrame = now
      }
    }
  }

  /** play a sound for unloading someone from a building ... but don't play more than one per frame (we can do meta unload all commands) */
  doUnloadSound(): void {
    const now = G.TheGameLogic!.getFrame()
    if (now !== this.m_lastUnloadSoundFrame) {
      if (this.getOpenContainModuleData()) {
        const exitSound = this.getOpenContainModuleData().m_exitSound.clone()
        exitSound.setObjectID(this.getObject()!.getID())

        G.TheAudio!.addAudioEvent(exitSound)
      }
      // save this frame as the last time we did this sound
      this.m_lastUnloadSoundFrame = now
    }
  }

  /** Iterate the contained list and call the callback on each of the objects */
  iterateContained(func: ((...args: any[]) => any) | null, userData: unknown, reverse: boolean): void {
    forEachRider(this.m_containList, func!, userData, reverse)
  }

  getClosestRider(pos: Coord3D | null): Object | null {
    let closest: Object | null = null
    let closestDistance = 0

    for (const rider of this.m_containList) {
      if (rider) {
        const distance = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(rider, pos, DistanceCalculationType.FROM_CENTER_2D)
        if (!closest || closestDistance > distance) {
          closest = rider
          closestDistance = distance
        }
      }
    }

    return closest //Could be null!
  }

  /** Remove an object from the containment of this module given the item to remove and trigger the proper callback events. `it` is his place in m_containList. */
  removeFromContainViaIterator(it: number, exposeStealthUnits = false): void {
    const rider = this.m_containList[it]!

    // remove item from list
    this.m_containList.splice(it, 1)
    this.m_containListSize = (this.m_containListSize - 1) >>> 0
    if (rider.isKindOf(KindOfType.KINDOF_STEALTH_GARRISON)) {
      this.m_stealthUnitsContained = (this.m_stealthUnitsContained - 1) >>> 0
      if (exposeStealthUnits) {
        const stealth = rider.getStealth()
        if (stealth) stealth.markAsDetected()
      }
    }

    if (this.isEnclosingContainerFor(rider)) {
      this.addOrRemoveObjFromWorld(rider, true)
      rider.setPosition(this.getObject()!.getPosition())
      // if we are not enclosed, then just walk away from where we "are."
    } else if (RTS.GENERALS) rider.setPosition(this.getObject()!.getPosition())

    /// place the object in the world at position of the container m_object
    rider.setLayer(this.getObject()!.getLayer())

    this.doUnloadSound()

    // trigger an onRemoving event for 'm_object' no longer containing 'itemToRemove->m_object'
    if (this.getObject()!.getContain()) this.getObject()!.getContain()!.onRemoving(rider)

    // trigger an onRemovedFrom event for 'remove'
    rider.onRemovedFrom(this.getObject())
  }

  scatterToNearbyPosition(rider: Object | null): void {
    const theContainer = this.getObject()!

    //
    // for now we will just set the position of the object that is being removed from us
    // at a random angle away from our center out some distance
    //
    const angle = GameLogicRandomValueReal(0, fround(2 * PI))

    const minRadius = theContainer.getGeometryInfo().getBoundingCircleRadius()
    const maxRadius = fround(minRadius + fround(minRadius / 2))
    const containerPos = theContainer.getPosition()!
    const dist = GameLogicRandomValueReal(minRadius, maxRadius)

    const pos = new Coord3D()
    pos.x = fround(fround(dist * Cos(angle)) + containerPos.x)
    pos.y = fround(fround(dist * Sin(angle)) + containerPos.y)
    pos.z = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, theContainer.getLayer())

    // set orientation
    rider!.setOrientation(angle)

    const ai = rider!.getAI()
    if (ai) {
      // set position of the object at center of building and move them toward pos
      rider!.setPosition(theContainer.getPosition())
      ai.ignoreObstacle(theContainer)
      if (Pro.repairs) ai.friend_setGoalObject(null)
      ai.aiMoveToPosition(pos, CMD_FROM_AI)
    } else {
      // no ai, just set position at the target pos
      rider!.setPosition(pos)
    }
  }

  /** object now contains 'rider' */
  onContaining(rider: Object | null, wasSelected: boolean): void {
    // Play audio
    if (this.m_loadSoundsEnabled) {
      const enterSound = this.getObject()!.getTemplate()!.getSoundEnter()!.clone()
      enterSound.setObjectID(this.getObject()!.getID())
      G.TheAudio!.addAudioEvent(enterSound)
    }
  }

  /** object no longer contains 'rider' */
  onRemoving(rider: Object | null): void {
    // Play audio
    const exitSound = this.getObject()!.getTemplate()!.getSoundExit()!.clone()
    exitSound.setObjectID(this.getObject()!.getID())
    G.TheAudio!.addAudioEvent(exitSound)

    if (rider) {
      // This is a misnomer, but it makes it clearer for the user.
      const fallingSound = rider.getTemplate()!.getSoundFalling()!.clone()
      fallingSound.setObjectID(rider.getID())
      G.TheAudio!.addAudioEvent(fallingSound)
    }
  }

  getContainedItemsMass(): number {
    /// @todo srj -- may want to cache this information.
    let mass = 0
    for (const it of this.m_containList) {
      const phys = it!.getPhysics()
      if (phys) mass = fround(mass + phys.getMass())
    }
    return mass
  }

  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    // colliding with nothing? we don't care.
    if (other === null) return

    // ok, step two: only contain stuff that wants us to contain it.
    // (it would suck to have accidental collisions contain things...)

    // must be an AI object....
    const ai = other.getAI()
    if (ai === null) return

    // ...and must be trying to enter our object.
    // (huh huh, he said "enter")
    if (ai.getEnterTarget() !== this.getObject()) return

    // last-minute change: don't allow units from multiple (different) players to occupy the same
    // unit. so eject everyone else if they aren't controlled by the same player. (srj)
    forEachRider(this.m_containList, rider => {
      if (!areTogether(rider.getControllingPlayer(), other.getControllingPlayer())) {
        if (rider.getAI()) {
          if (rider.isKindOf(KindOfType.KINDOF_STEALTH_GARRISON)) {
            // aiExit is needed to walk away from the building well, but it doesn't take the Unstealth flag
            const stealth = rider.getStealth()
            if (stealth) stealth.markAsDetected()
          }
          rider.getAI()!.aiExit(this.getObject(), CMD_FROM_AI)
        } else this.removeFromContain(rider, true)
      }
    })

    // finally, we must have space to contain it.
    if (!this.isValidContainerFor(other, true)) return

    // A closed fault: of two who touch each other the vehicle is asked first when he stands beside it already. Then a pilot sits in it before he can give it his rank.
    if (Pro.repairs >= 4 && other.getBehaviorModules().some(module => module.getCollide()?.wouldLikeToCollideWith(this.getObject()))) return

    this.addToContain(other)
  }

  /** Last possible moment cleanup */
  override onDelete(): void {
    // This uses my literal list, and not the gettor, because we don't want to get redirected some place fancy.
    forEachRider(this.m_containList, rider => G.TheGameLogic!.destroyObject(rider))
  }

  /** The die callback. */
  onDie(damageInfo: DamageInfo | null): void {
    if (!this.getOpenContainModuleData().m_dieMuxData.isDieApplicable(this.getObject(), damageInfo)) return

    // A closed fault: whoever sits in a car that burns with the helicopter around it is let out by the first damage, before anybody asks whether he can get out.
    if (Pro.repairs) this.killRidersWhoAreNotFreeToExit()

    //Check to see if we are going to inflict damage on contained units.
    if (this.getDamagePercentageToUnits() > 0) {
      //Cycle through the units and apply damage to them!
      this.processDamageToContained(this.getDamagePercentageToUnits())
    }

    if (!Pro.repairs) this.killRidersWhoAreNotFreeToExit()

    // Leaving this commented out to show it can't work.  We are about to die, so they will have zero
    // chance to hit an exitState::Update.  At least we would clean them up in onDelete.
    //	orderAllPassengersToExit( CMD_FROM_AI, FALSE );
    this.removeAllContained()
  }

  /** Check to see if we are a valid container for 'obj'. default OpenContain has unlimited capacity...! */
  isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean {
    const us = this.getObject()
    const modData = this.getOpenContainModuleData()

    // if we have any kind of masks set then we must make that check
    if (obj!.isAnyKindOf(modData.m_allowInsideKindOf) === false || obj!.isAnyKindOf(modData.m_forbidInsideKindOf) === true) return false

    //
    // check relationship, note that this behavior is defined as the relation between
    // 'obj' and the container 'us', and not the reverse
    //
    let relationshipRestricted = false
    const r = obj!.getRelationship(us)
    switch (r) {
      case Relationship.ALLIES:
        if (modData.m_allowAlliesInside === false) relationshipRestricted = true
        break

      case Relationship.ENEMIES:
        if (modData.m_allowEnemiesInside === false) relationshipRestricted = true
        break

      case Relationship.NEUTRAL:
        if (modData.m_allowNeutralInside === false) relationshipRestricted = true
        break

      default:
        return false
    }
    if (relationshipRestricted === true) return false
    if (isTruce(obj!.getControllingPlayer(), us!.getControllingPlayer())) return false

    // all is well
    return true
  }

  /** The bones ExitStart and ExitEnd that are next. exitObjectViaDoor and exitObjectInAHurry have this written out in the C++. */
  getNextExitBones(numberExits: number, startPosition: Coord3D, endPosition: Coord3D): void {
    const me = this.getObject()!

    // We have ExitStart/End specified in art to use when we kick people out.  If >1, then
    // we have many and we need to decide which one to use.
    let startBone = 'ExitStart'
    let endBone = 'ExitEnd'
    if (numberExits > 1) {
      const suffix = String(this.m_whichExitPath)
      if (this.m_whichExitPath < 10) {
        startBone += '0'
        endBone += '0'
      }

      this.m_whichExitPath = (this.m_whichExitPath % numberExits) + 1 // To cycle from 1 to n

      startBone += suffix
      endBone += suffix
    }
    me.getSingleLogicalBonePosition(startBone, startPosition, null)
    me.getSingleLogicalBonePosition(endBone, endPosition, null)
  }

  /**
   * This new call is going to replace all game callings of removeFromContain.
   * Consider rFC a 'system' call, while this is a 'game' call.  rFC will pull
   * from the contained list and just plop the guy in the world, this function
   * will then override that location with cool game stuff.
   *
   * Exit and Evacuate can fail, removeAllContain and removeFromContain cannot.
   */
  exitObjectViaDoor(exitObj: Object | null, exitDoor: ExitDoorType): void {
    this.removeFromContain(exitObj)

    const me = this.getObject()!

    this.m_doorCloseCountdown = this.getOpenContainModuleData().m_doorOpenTime
    if (this.m_doorCloseCountdown) {
      // srj sez: only diddle the doors if this countdown is nonzero.
      // this allows us to prevent this module from messing with the doors
      // at all, which is required for DeliverPayloadAIUpdate.
      /// @todo srj -- for now, OpenContain assumes at most one door
      me.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_CLOSING, MODELCONDITION_DOOR_1_OPENING)
    }

    const numberExits = this.getOpenContainModuleData().m_numberOfExitPaths
    if (numberExits > 0) {
      const startPosition = new Coord3D()
      const endPosition = new Coord3D()
      this.getNextExitBones(numberExits, startPosition, endPosition)

      const exitAngle = me.getOrientation()
      const physics = exitObj!.getPhysics()
      // Can fall problem - When units exit from planes, they are airborne for a while as they drop.
      // Airborne units dont' do pathfinding, and this is fine.
      // However, amphibious transports unload 3 feet off the ground.  This is enough to trigger the
      // airborne flag, and they don't pathfind.  So they all unload at the same exact point, and life
      // is ugly.  So temporarily, we turn off the allowToFall flag, so they aren't considered airborne,
      // and their final destination (adjustToPossibleDestination) considers them as pathfinding, so they
      // don't stack up.  Then we turn the flag back, so if they are parachuting, they can fly down
      //  on their parachute.  jba.
      let canFall = false
      if (physics) canFall = physics.getAllowToFall()
      exitObj!.setPosition(startPosition)
      exitObj!.setOrientation(exitAngle)

      // Per JohnA: We need to set our layer to match our transports layer, or we'll try to pick a spot
      // on the ground.
      exitObj!.setLayer(me.getLayer())
      // tell the AI about it
      const ai = exitObj!.getAI()
      const myAi = me.getAI()
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(exitObj)
      if (ai) {
        if (myAi && myAi.isIdle() && me.isKindOf(KindOfType.KINDOF_VEHICLE)) {
          G.TheAI!.pathfinder()!.removeUnitFromPathfindMap(me)
          G.TheAI!.pathfinder()!.updatePos(me, me.getPosition())
          G.TheAI!.pathfinder()!.updateGoal(me, me.getPosition(), G.TheTerrainLogic!.getLayerForDestination(me.getPosition()))
        }
        ai.ignoreObstacle(null)
        // The units often come out at the same position, and need to ignore collisions briefly
        // as they move out.  jba.
        ai.setIgnoreCollisionTime(LOGICFRAMES_PER_SECOND)
        G.TheAI!.pathfinder()!.adjustToPossibleDestination(exitObj, ai.getLocomotorSet(), endPosition)
      }
      const exitPath: Coord3D[] = []
      exitPath.push(endPosition.clone())
      exitPath.push(endPosition.clone()) // Do it twice, in case units stack up due to brief flying.  jba.
      const rallyPoint = this.getRallyPoint()
      if (rallyPoint) exitPath.push(rallyPoint.clone())

      if (ai) {
        if (physics) physics.setAllowToFall(false)

        ai.aiFollowPath(exitPath, me, CMD_FROM_AI)

        G.TheAI!.pathfinder()!.updateGoal(exitObj, endPosition, G.TheTerrainLogic!.getLayerForDestination(endPosition))
      }
      if (physics) physics.setAllowToFall(canFall)
    } else {
      // tell the AI about it
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(exitObj)
    }
  }

  /**
   * This call is used to evacuate units from a tunnel network via a persistent state (guard tunnel networ).
   * The main difference between this and exitObjectViaDoor is that this exit doesn't change the current
   * ai state, so the guard state doesn't get blown away. jba.
   */
  exitObjectInAHurry(exitObj: Object | null): void {
    this.removeFromContain(exitObj)

    const me = this.getObject()!

    this.m_doorCloseCountdown = this.getOpenContainModuleData().m_doorOpenTime
    if (this.m_doorCloseCountdown) {
      // srj sez: only diddle the doors if this countdown is nonzero, as above.
      me.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_CLOSING, MODELCONDITION_DOOR_1_OPENING)
    }

    const numberExits = this.getOpenContainModuleData().m_numberOfExitPaths
    if (numberExits > 0) {
      const startPosition = new Coord3D()
      const endPosition = new Coord3D()
      this.getNextExitBones(numberExits, startPosition, endPosition)

      const exitAngle = me.getOrientation()
      exitObj!.setPosition(startPosition)
      exitObj!.setOrientation(exitAngle)

      // Per JohnA: We need to set our layer to match our transports layer, or we'll try to pick a spot
      // on the ground.
      exitObj!.setLayer(me.getLayer())
      const exitPath: Coord3D[] = []
      exitPath.push(endPosition.clone()) // the bone itself, before it is adjusted
      const ai = exitObj!.getAI()
      const myAi = me.getAI()
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(exitObj)
      if (ai) {
        if (myAi && myAi.isIdle() && me.isKindOf(KindOfType.KINDOF_VEHICLE)) {
          G.TheAI!.pathfinder()!.removeUnitFromPathfindMap(me)
          G.TheAI!.pathfinder()!.updatePos(me, me.getPosition())
          G.TheAI!.pathfinder()!.updateGoal(me, me.getPosition(), G.TheTerrainLogic!.getLayerForDestination(me.getPosition()))
        }
        ai.ignoreObstacle(null)
        // The units often come out at the same position, and need to ignore collisions briefly
        // as they move out.  jba.
        ai.setIgnoreCollisionTime(LOGICFRAMES_PER_SECOND)
        G.TheAI!.pathfinder()!.adjustToPossibleDestination(exitObj, ai.getLocomotorSet(), endPosition)
      }
      exitPath.push(endPosition.clone())
      const rallyPoint = this.getRallyPoint()
      if (rallyPoint) exitPath.push(rallyPoint.clone())

      if (ai) {
        ai.doQuickExit(exitPath)

        G.TheAI!.pathfinder()!.updateGoal(exitObj, endPosition, G.TheTerrainLogic!.getLayerForDestination(endPosition))
      }
    } else {
      // tell the AI about it
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(exitObj)
    }
  }

  /** Hey, can I shoot out of this container? */
  isPassengerAllowedToFire(id: ObjectID = ObjectID.INVALID_ID): boolean {
    //this flag is owned by opencontain, now, so that the upgrade can override the template data
    //M Lorenzen, 5/6/03
    if (!this.m_passengerAllowedToFire) return false // Just no, no matter what.

    // If we are ourselves contained, our passengers need to check with them if they get past us
    if (this.getObject()!.getContainedBy() !== null) return this.getObject()!.getContainedBy()!.getContain()!.isPassengerAllowedToFire(ObjectID.INVALID_ID)

    return true // We say yes, and we are not inside something.
  }

  /**
   * Check to see if our internal knowledge of the artwork matches the current state of
   * the model being displayed.  When changes occur (from changing the time of day or going
   * to a new damage state, we will want to redeploy all our occupants to be at new fire
   * points that are reflected in the new artwork
   */
  monitorConditionChanges(): void {
    const draw = this.getObject()!.getDrawable()
    let stateChanged = false

    if (draw) {
      currCondition.assign(draw.getModelConditionFlags())
      // Whoever does not know that somebody hides in the building sees it empty, and the occupants moved in other frames on his machine.
      if (isNetworkGame() && this.isGarrisonable()) currCondition.set(ModelConditionFlagType.MODELCONDITION_GARRISONED, this.getContainCount() > 0)
      if (!currCondition.equals(this.m_conditionState)) stateChanged = true
    }

    // on a state change we should redeploy our occupants
    if (stateChanged) {
      // just yank all objects from the fire points and redeploy
      this.redeployOccupants()
      // record this as our current and up to date state
      this.m_conditionState.assign(currCondition)
    }
  }

  /** redeploy any objects at firepoints due to a model condition change */
  redeployOccupants(): void {
    //
    // because the state has changed, we will must give the deploy logic the opportunity
    // to look for a new set of bones in the art ... so if we had them flagged as not
    // having any before (for optimization reasons) we want to check at least one more
    // time again
    //
    this.m_noFirePointsInArt = false
    this.m_firePointStart = -1
    this.m_firePointNext = 0
    this.m_firePointSize = 0 // 0 here will cause a re-lookup in the new art

    //
    // redeploy the occupants, note that we're starting at the last occupant and going
    // backwards to the start ... that reflects the order in which they actually went
    // into the building since all list building constructs at the head
    //
    for (let it = this.getContainList().length - 1; it >= 0; --it) this.putObjAtNextFirePoint(this.getContainList()[it]!)
  }

  /** Place the object at the 3D position of the next fire point to use */
  putObjAtNextFirePoint(obj: Object | null): void {
    //
    // first, if we need to load the 3D point data from the art do so, if we've already
    // determined there is no firepoints in the current art we will avoid searching for
    // it all the time
    //
    if (this.m_firePointSize === 0 && this.m_noFirePointsInArt === false) {
      this.m_firePointSize = this.getObject()!.getMultiLogicalBonePosition('FIREPOINT', MAX_FIRE_POINTS, null, this.m_firePoints, true)

      //
      // if there is still no firepoints in the art, we'll set a flag so that we don't
      // ever go through the art stuff again
      //
      if (this.m_firePointSize === 0) this.m_noFirePointsInArt = true
    }

    //
    // if there are no fire points in the art we just put the object at the center
    // of the object
    //
    if (this.m_noFirePointsInArt === true) {
      const pos = this.getObject()!.getPosition()

      obj!.setPosition(pos)
      return
    }

    // get the position
    let matrix: Matrix3D
    if (this.getOpenContainModuleData().m_passengersInTurret) {
      // If our passengers are in our turret, we need to recompute the Matrix.
      let firepoint = 'FIREPOINT'
      const suffix = String(this.m_firePointNext + 1) //+1 from bone names starting at 1, not zero like my array
      // The tenth is FIREPOINT010, as in the C++: it compares the index and not the number.
      if (this.m_firePointNext < 10) firepoint += '0'
      firepoint += suffix

      matrix = turretMatrix
      matrix.Row.fill(0) // stays as it is if there is no such bone
      this.getObject()!.getSingleLogicalBonePositionOnTurret(WhichTurretType.TURRET_MAIN, firepoint, null, matrix)
    } else {
      matrix = this.m_firePoints[this.m_firePointNext]!
    }

    // set the object position
    if (this.isEnclosingContainerFor(obj)) {
      firePointPos.set_Real_Real_Real(matrix.Get_X_Translation(), matrix.Get_Y_Translation(), matrix.Get_Z_Translation())
      obj!.setPosition(firePointPos)
    } else obj!.setTransformMatrix(matrix) //Only do everything if it matters

    // increment the next firepoint to use ... make sure to wrap if we need to
    this.m_firePointNext++
    if (this.m_firePointNext >= this.m_firePointSize) this.m_firePointNext = 0
  }

  /**
   * this is used for containers that must do something to allow people to enter or exit...
   * eg, land (for Chinook), open door (whatever)... it's called with wants=WANTS_TO_ENTER
   * when something is in the enter state, and wants=WANTS_NOTHING when the unit has
   * either entered, or given up...
   */
  onObjectWantsToEnterOrExit(obj: Object | null, wants: ObjectEnterExitType): void {
    if (obj === null) return

    const id = obj.getID()
    if (wants === ObjectEnterExitType.WANTS_NEITHER) this.m_objectEnterExitInfo.delete(id)
    else this.m_objectEnterExitInfo.set(id, wants)
  }

  pruneDeadWanters(): void {
    for (const id of this.m_objectEnterExitInfo.keys()) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (obj === null || obj.isEffectivelyDead()) this.m_objectEnterExitInfo.delete(id)
    }
  }

  /** Cool game stuff got added to the system calls since this layer didn't exist, so this regains that functionality */
  markAllPassengersDetected(): void {
    forEachRider(this.m_containList, rider => {
      if (rider.isKindOf(KindOfType.KINDOF_STEALTH_GARRISON)) {
        const stealth = rider.getStealth()
        if (stealth) stealth.markAsDetected()
      }
    })
  }

  /** Container is being sold. Open responds by kicking people out */
  onSelling(): void {
    // An OpenContain tells everyone to leave.
    this.orderAllPassengersToExit(CMD_FROM_AI, false)
  }

  /** All of the smarts of exiting are in the passenger's AIExit. removeAllFrommContain is a last ditch system call, this is the game Evacuate */
  orderAllPassengersToExit(commandSource: CommandSourceType, instantly: boolean): void {
    forEachRider(this.getContainedItemsList()!, rider => {
      if (rider.getAI()) {
        if (instantly) rider.getAI()!.aiExitInstantly(this.getObject(), commandSource)
        else rider.getAI()!.aiExit(this.getObject(), commandSource)
      }
    })
  }

  orderAllPassengersToIdle(commandSource: CommandSourceType): void {
    forEachRider(this.getContainedItemsList()!, rider => {
      if (rider.getAI()) rider.getAI()!.aiIdle(commandSource)
    })
  }

  orderAllPassengersToHackInternet(commandSource: CommandSourceType): void {
    forEachRider(this.getContainedItemsList()!, rider => {
      if (rider.isKindOf(KindOfType.KINDOF_MONEY_HACKER)) {
        const ai = rider.getAI()
        if (ai) rider.getAI()!.aiHackInternet(commandSource)
      }
    })
  }

  /** Do our % damage to units now. */
  processDamageToContained(percentDamage: number): void {
    const data = this.getOpenContainModuleData()

    const items = this.getContainedItemsList()
    if (items) {
      // The death of one may take others out of the list, and the original walks through freed memory then. As in the reference all who were in here get their share.
      for (const object of [...items]) {
        //Calculate the damage to be inflicted on each unit.
        const damage = fround(object!.getBodyModule()!.getMaxHealth() * percentDamage)

        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
        damageInfo.in.m_deathType = data.m_isBurnedDeathToUnits ? DeathType.DEATH_BURNED : DeathType.DEATH_NORMAL
        damageInfo.in.m_sourceID = this.getObject()!.getID()
        damageInfo.in.m_amount = damage
        object!.attemptDamage(damageInfo)

        if (!object!.isEffectivelyDead() && percentDamage === 1) object!.kill() // in case we are carrying flame proof troops we have been asked to kill
      }
    }
  }

  isWeaponBonusPassedToPassengers(): boolean {
    return this.getOpenContainModuleData().m_weaponBonusPassedToPassengers
  }

  getWeaponBonusPassedToPassengers(): number {
    // Our entire weapon bonus flag set is passed on.  Maybe that could be limited in the future.
    return this.getObject()!.getWeaponBonusCondition()
  }

  getDamagePercentageToUnits(): number {
    return this.getOpenContainModuleData().m_damagePercentageToUnits
  }

  /** Does this type of Contain Visibly enclose its contents? */
  isEnclosingContainerFor(obj: Object | null): boolean {
    return true
  }

  /** returns true iff there are objects currently waiting to enter. */
  hasObjectsWantingToEnterOrExit(): boolean {
    return this.m_objectEnterExitInfo.size !== 0
  }

  /** define a "rally point" for units to move towards */
  setRallyPoint(pos: Coord3D | null): void {
    this.m_rallyPoint.set(pos!)
    this.m_rallyPointExists = true
  }

  getRallyPoint(): Coord3D | null {
    if (this.m_rallyPointExists) return this.m_rallyPoint

    return null
  }

  /** get the natural "rally point" for units to move towards */
  getNaturalRallyPoint(rallyPoint: Coord3D, offset = true): boolean {
    const numberExits = this.getOpenContainModuleData().m_numberOfExitPaths
    if (numberExits > 0) {
      let endBone = 'ExitEnd'
      if (numberExits > 1) endBone += '01'
      this.getObject()!.getSingleLogicalBonePosition(endBone, rallyPoint, null)
    } else {
      rallyPoint.set(this.getObject()!.getPosition()!)
    }
    return true
  }

  isAnyRiderAttacking(): boolean {
    wellIsHe.value = false

    this.iterateContained(testForAttackingProc, wellIsHe, false)

    return wellIsHe.value
  }

  /**
   * Version Info:
   * 1: Initial version
   * 2: m_passengerAllowedToFire
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = RTS.GENERALS ? 1 : 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // contain list data
    const objectID = ref<ObjectID>(ObjectID.INVALID_ID)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // contain list size
      xfer.xferUnsignedInt(refTo(this, 'm_containListSize'))

      for (const it of this.m_containList) {
        objectID.value = it!.getID()
        xfer.xferObjectID(objectID)
      }
    } else {
      // the containment list should be emtpy at this time
      if (this.m_containList.length !== 0) {
        // srj sez: yeah, it SHOULD be, but a few rogue things come into existence (via their ctor) preloaded
        // with stuff (eg, "CabooseFullOfTerrorists"). so just nuke 'em here. sigh...
        this.m_containListSize = 0
        while (this.m_containList.length !== 0) {
          // clear as go along, otherwise the obj will try to remove itself, munging things
          const tmp = this.m_containList.shift()!
          G.TheGameLogic!.destroyObject(tmp)
        }
      }

      // contain list size
      xfer.xferUnsignedInt(refTo(this, 'm_containListSize'))

      // read all contained items
      for (let i = 0; i < this.m_containListSize; ++i) {
        // read id
        xfer.xferObjectID(objectID)

        // put on list for later processing once objects are loaded
        this.m_xferContainIDList.push(objectID.value)
      }
    }

    // player entered mask
    xfer.xferPlayerMask(refTo(this, 'm_playerEnteredMask'))

    // last unload sound frame
    xfer.xferUnsignedInt(refTo(this, 'm_lastUnloadSoundFrame'))

    // last load sound frame
    xfer.xferUnsignedInt(refTo(this, 'm_lastLoadSoundFrame'))

    // stealth units contained
    xfer.xferUnsignedInt(refTo(this, 'm_stealthUnitsContained'))

    // door close countdown
    xfer.xferUnsignedInt(refTo(this, 'm_doorCloseCountdown'))

    // conditionstate
    this.m_conditionState.xfer(xfer)

    // fire points, all in one piece
    const firePoints = new Float32Array(12 * MAX_FIRE_POINTS)
    this.m_firePoints.forEach((firePoint, i) => firePoints.set(firePoint.Row, 12 * i))
    xfer.xferUser(firePoints, firePoints.byteLength)
    this.m_firePoints.forEach((firePoint, i) => firePoint.Row.set(firePoints.subarray(12 * i, 12 * i + 12)))

    // fire point start
    xfer.xferInt(refTo(this, 'm_firePointStart'))

    // fire point next
    xfer.xferInt(refTo(this, 'm_firePointNext'))

    // fire point size
    xfer.xferInt(refTo(this, 'm_firePointSize'))

    // no fire points in art
    xfer.xferBool(refTo(this, 'm_noFirePointsInArt'))

    // rally point
    xfer.xferCoord3D(this.m_rallyPoint)

    // rally point exists
    xfer.xferBool(refTo(this, 'm_rallyPointExists'))

    // enter exit map info
    const enterExitCount = ref(this.m_objectEnterExitInfo.size & 0xffff)
    xfer.xferUnsignedShort(enterExitCount)
    const enterExitType = ref<number>(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const [id, wants] of [...this.m_objectEnterExitInfo].sort((a, b) => a[0] - b[0])) {
        // object id
        objectID.value = id
        xfer.xferObjectID(objectID)

        // enter exit type
        enterExitType.value = wants
        xfer.xferUser_Ref(enterExitType, XferType.Enum)
      }
    } else {
      // the map should be emtpy now
      if (this.m_objectEnterExitInfo.size !== 0) throw new Error('SC_INVALID_DATA')

      // read all data items
      for (let i = 0; i < enterExitCount.value; ++i) {
        // object id
        xfer.xferObjectID(objectID)

        // enter exit type
        xfer.xferUser_Ref(enterExitType, XferType.Enum)

        // assign
        this.m_objectEnterExitInfo.set(objectID.value, enterExitType.value as ObjectEnterExitType)
      }
    }

    // which exit path
    xfer.xferInt(refTo(this, 'm_whichExitPath'))

    if (version.value >= 2) xfer.xferBool(refTo(this, 'm_passengerAllowedToFire'))
  }

  override loadPostProcess(): void {
    const us = this.getObject()

    // extend base class
    super.loadPostProcess()

    // the containment list should be emtpy at this time
    if (this.m_containList.length !== 0) throw new Error('SC_INVALID_DATA')

    // turn the contained id list into actual object pointers in the contain list
    for (const idIt of this.m_xferContainIDList) {
      // find this object
      const obj = G.TheGameLogic!.findObjectByID(idIt)

      // sanity
      if (obj === null) throw new Error('SC_INVALID_DATA')

      // put object on list
      this.m_containList.push(obj)

      // remove this object from the world if we need to
      if (this.isEnclosingContainerFor(obj)) this.addOrRemoveObjFromWorld(obj, false)

      // record in the object who we are contained by
      obj.friend_setContainedBy(us)
    }

    // clear the list as we don't need it anymore
    this.m_xferContainIDList.length = 0
  }
}
mixin(OpenContain, ContainModuleInterface)
mixin(OpenContain, ExitInterface)

function testForAttackingProc(obj: Object, info: Ref<boolean>): void {
  if (info.value === true) return

  info.value = obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)
}
