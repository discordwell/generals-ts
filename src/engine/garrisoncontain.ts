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

// Translated to TypeScript and changed: GarrisonContain.cpp and GarrisonContain.h.

import {
  BodyDamageType, CommandSourceType, Coord2D, Coord3D, Cos, DamageInfo, DamageType, DeathType, DisabledType, type Drawable, DrawableID, EvacDisposition, type ExitDoorType, type FieldParse,
  FindPositionFlags, FindPositionOptions, G, GameLogicRandomValueReal, GarrisonContain_GARRISON_INDEX_INVALID, GarrisonContain_GARRISON_POINT_DAMAGED, GarrisonContain_GARRISON_POINT_PRISTINE,
  GarrisonContain_GARRISON_POINT_REALLY_DAMAGED, GarrisonContain_MAX_GARRISON_POINTS, GarrisonContain_MAX_GARRISON_POINT_CONDITIONS, GarrisonContain_SEARCH_FOR_REMOVE, INI, KindOfType,
  LOGICFRAMES_PER_SECOND, Large, MAKE_KINDOF_MASK, MAKE_OBJECT_STATUS_MASK, Matrix3D, ModelConditionFlagType, ModelConditionFlags, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType,
  type Object, ObjectID, ObjectStatusTypes, OpenContain, OpenContainModuleData, PathfindLayerEnum, type Player, Relationship, Sin, StaticNameKey, TEAM_ID_INVALID, type Team, type Thing, type ThingTemplate,
  TimeOfDay, UpdateSleepTime, Vector3, type Weapon, WeaponBonusConditionType, type Xfer, XferMode, XferType, ref, refTo, sqr, RTS, markStory, TOLD, areTogether,
} from './all.ts'

const fround = Math.fround

const MAX_GARRISON_POINTS = GarrisonContain_MAX_GARRISON_POINTS
const MAX_GARRISON_POINT_CONDITIONS = GarrisonContain_MAX_GARRISON_POINT_CONDITIONS
const GARRISON_INDEX_INVALID = GarrisonContain_GARRISON_INDEX_INVALID
const SEARCH_FOR_REMOVE = GarrisonContain_SEARCH_FOR_REMOVE

const {
  MODELCONDITION_DAMAGED, MODELCONDITION_REALLY_DAMAGED, MODELCONDITION_RUBBLE, MODELCONDITION_SPECIAL_DAMAGED, MODELCONDITION_GARRISONED, MODELCONDITION_FIRING_A,
} = ModelConditionFlagType

const MUZZLE_FLASH_LIFETIME = Math.trunc(LOGICFRAMES_PER_SECOND / 7)
const HUGE_FRAME_IN_FUTURE = LOGICFRAMES_PER_SECOND * 1000

const CAN_ATTACK = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_CAN_ATTACK)

const nk = new StaticNameKey('GarrisonContain')

/** The variables of the file. The template is undefined until an object is put at a garrison point for the first time. */
export const GarrisonContainFile = {
  muzzle: undefined as ThingTemplate | null | undefined,
}

/** Of functions that run each frame. */
const toVictim = new Coord2D()
const healInfo = new DamageInfo()

export class GarrisonContainModuleData extends OpenContainModuleData {
  m_doIHealObjects = false // if T, then I heal objects that are inside of me
  m_framesForFullHeal = 1 // the number of frames something inside of me takes to heal
  m_mobileGarrison = false
  m_immuneToClearBuildingAttacks = false
  m_isEnclosingContainer = true // a sensible default for a garrison container... few exceptions, firebase is one
  m_initialRoster = new GarrisonContainModuleData_InitialRoster()

  constructor() {
    super()
    //
    // by default we say that transports can have infantry inside them, this will be totally
    // overwritten by any data provided from the INI entry tho
    //
    this.m_allowInsideKindOf = MAKE_KINDOF_MASK(KindOfType.KINDOF_INFANTRY)
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    OpenContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }

  static parseInitialRoster(ini: INI, instance: GarrisonContainModuleData): void {
    const name = ini.getNextToken()
    const countStr = ini.getNextTokenOrNull()
    const count = countStr !== null ? INI.scanCount(countStr) : 1

    instance.m_initialRoster.templateName = name
    instance.m_initialRoster.count = count
  }
}

export class GarrisonContainModuleData_InitialRoster {
  templateName = ''
  count = 0
}

const dataFieldParse: readonly FieldParse[] = [
  ['MobileGarrison', INI.parseBool, null, 'm_mobileGarrison'],
  ['HealObjects', INI.parseBool, null, 'm_doIHealObjects'],
  ['TimeForFullHeal', INI.parseDurationReal, null, 'm_framesForFullHeal'],
  ['InitialRoster', GarrisonContainModuleData.parseInitialRoster, null, 0],
  ['ImmuneToClearBuildingAttacks', INI.parseBool, null, 'm_immuneToClearBuildingAttacks'],
  ['IsEnclosingContainer', INI.parseBool, null, 'm_isEnclosingContainer'],
  [null, null, null, 0],
]

function calcDistSqr(a: Coord3D, b: Coord3D): number {
  return fround(fround(sqr(fround(a.x - b.x)) + sqr(fround(a.y - b.y))) + sqr(fround(a.z - b.z)))
}

export class GarrisonContain_GarrisonPointData {
  object: Object | null = null // object at this garrison point
  objectID: ObjectID = ObjectID.INVALID_ID // for loading. In the C++ it shares its place with the pointer
  targetID: ObjectID = ObjectID.INVALID_ID // object ID that is our current target
  placeFrame = 0 // frame we were placed at this garrison point
  lastEffectFrame = 0 // last frame we fired our effects on
  effect: Drawable | null = null // effect object for showing gun barrels and muzzle flash fire
  effectID: DrawableID = DrawableID.INVALID_DRAWABLE_ID // for loading, as above

  clone(): GarrisonContain_GarrisonPointData {
    const that = new GarrisonContain_GarrisonPointData()
    that.object = this.object
    that.objectID = this.objectID
    that.targetID = this.targetID
    that.placeFrame = this.placeFrame
    that.lastEffectFrame = this.lastEffectFrame
    that.effect = this.effect
    that.effectID = this.effectID
    return that
  }
}

export class GarrisonContain_StationPointData {
  occupantID: ObjectID = ObjectID.INVALID_ID
  position = new Coord3D()
}

export class GarrisonContain extends OpenContain {
  m_originalTeam: Team['m_address'] | null = null // our original team before we were garrisoned
  m_garrisonPointData = Array.from({ length: MAX_GARRISON_POINTS }, () => new GarrisonContain_GarrisonPointData()) // the garrison point placement data
  m_garrisonPointsInUse = 0
  /** the garrison point positions (in world coords) for pristine, damaged, and really damaged */
  m_garrisonPoint = Array.from({ length: MAX_GARRISON_POINT_CONDITIONS }, () => Array.from({ length: MAX_GARRISON_POINTS }, () => new Coord3D()))
  m_exitRallyPoint = new Coord3D() // Point to rally at when exiting structure (if possible)
  m_stationPointList: GarrisonContain_StationPointData[] = []
  m_stationGarrisonPointsInitialized = false // DO NOT XFER THIS!!! TRUE once we have loaded the pre-assigned garrison point positions from the art
  m_garrisonPointsInitialized = false // TRUE once we have loaded the garrison point positions from the art
  m_hideGarrisonedStateFromNonallies = false // if T, don't appear to be garrisoned (all stealthy)
  m_rallyValid = false // TRUE when m_exitRallyPoint is valid
  m_evacDisposition: EvacDisposition = EvacDisposition.EVAC_BURST_FROM_CENTER
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new GarrisonContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getGarrisonContainModuleData(): GarrisonContainModuleData { return this.getModuleData() as GarrisonContainModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new GarrisonContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, GarrisonContainModuleData.buildFieldParse)
    return data
  }

  override isGarrisonable(): boolean { return true } // can this unit be Garrisoned? (ick)
  override isBustable(): boolean { return true } // can this container get busted by a bunkerbuster
  override isImmuneToClearBuildingAttacks(): boolean { return this.getGarrisonContainModuleData().m_immuneToClearBuildingAttacks }
  override isHealContain(): boolean { return false } // true when container only contains units while healing (not a transport!)
  override isTunnelContain(): boolean { return false }
  override isEnclosingContainerFor(obj: Object | null): boolean { return this.getGarrisonContainModuleData().m_isEnclosingContainer }
  override isSpecialOverlordStyleContainer(): boolean { return false }
  override exitObjectByBudding(newObj: Object | null, budHost: Object | null): void {}
  override isDisplayedOnControlBar(): boolean { return true } // Does this container display its contents on the ControlBar?
  override setEvacDisposition(disp: EvacDisposition): void { this.m_evacDisposition = disp }

  /** Given the target position, find the garrison point that is closest to it */
  findClosestFreeGarrisonPointIndex(conditionIndex: number, targetPos: Coord3D | null): number {
    // sanity
    if (targetPos === null || this.m_garrisonPointsInUse === MAX_GARRISON_POINTS) return GARRISON_INDEX_INVALID

    let closestIndex: number = GARRISON_INDEX_INVALID
    let closestDistSq = -1
    for (let i = 0; i < MAX_GARRISON_POINTS; ++i) {
      // only consider free garrison points
      if (this.m_garrisonPointData[i]!.object === null) {
        // compute the squared distance between these two points
        const distSq = calcDistSqr(targetPos, this.m_garrisonPoint[conditionIndex]![i]!)

        if (distSq < closestDistSq || closestDistSq === -1) {
          closestDistSq = distSq
          closestIndex = i
        }
      }
    }

    return closestIndex
  }

  /** Given the object, return the garrison point index the object is placed at ... if any */
  getObjectGarrisonPointIndex(obj: Object | null): number {
    // sanity
    if (obj === null) return GARRISON_INDEX_INVALID

    for (let i = 0; i < MAX_GARRISON_POINTS; ++i) if (this.m_garrisonPointData[i]!.object === obj) return i

    return GARRISON_INDEX_INVALID
  }

  /** Put the object at the specified garrison point by index */
  putObjectAtGarrisonPoint(obj: Object | null, targetID: ObjectID, conditionIndex: number, pointIndex: number): void {
    // sanity
    if (obj === null || pointIndex < 0 || pointIndex >= MAX_GARRISON_POINTS || conditionIndex < 0 || conditionIndex >= MAX_GARRISON_POINT_CONDITIONS) return

    // make sure this point is empty
    if (this.m_garrisonPointData[pointIndex]!.object !== null) return

    // get the position we're going to use
    const pos = this.m_garrisonPoint[conditionIndex]![pointIndex]!.clone()

    // set the object position
    obj.setPosition(pos)

    // save the data for being place at this point
    const data = this.m_garrisonPointData[pointIndex]!
    data.object = obj
    data.targetID = targetID
    data.placeFrame = G.TheGameLogic!.getFrame()
    ++this.m_garrisonPointsInUse

    //
    // create a drawable that has a gun barrel which will show there is an object at this
    // garrison point ready to shoot
    //
    if (GarrisonContainFile.muzzle === undefined) GarrisonContainFile.muzzle = G.TheThingFactory!.findTemplate('GarrisonGun')
    const muzzle = GarrisonContainFile.muzzle
    // If we are showing the contained, we need no gun barrel drawable added
    if (muzzle && this.isEnclosingContainerFor(obj)) {
      const draw = G.TheThingFactory!.newDrawable(muzzle)
      if (draw) {
        // set position of the drawable at the garrison fire point
        draw.setPosition(pos)

        // record the drawable in our data array
        data.effect = draw
        data.lastEffectFrame = 0

        // Copy shroud status from our container.
        const containerDrawable = this.getObject()!.getDrawable()
        if (containerDrawable) draw.setFullyObscuredByShroud(containerDrawable.getFullyObscuredByShroud())
      }
    }
  }

  /** Given the current state of the structure, return the condition index we are to use from the garrison point position arrays */
  findConditionIndex(): number {
    const body = this.getObject()!.getBodyModule()!
    const bodyDamage = body.getDamageState()
    let index: number = GARRISON_INDEX_INVALID

    switch (bodyDamage) {
      case BodyDamageType.BODY_PRISTINE:
        index = GarrisonContain_GARRISON_POINT_PRISTINE
        break

      case BodyDamageType.BODY_DAMAGED:
        index = GarrisonContain_GARRISON_POINT_DAMAGED
        break

      case BodyDamageType.BODY_REALLYDAMAGED:
      case BodyDamageType.BODY_RUBBLE:
        index = GarrisonContain_GARRISON_POINT_REALLY_DAMAGED
        break
    }

    return index
  }

  /**
   * The weapon system would like to perform a range check assuming the object is placed in the
   * best possible available garrison position. If found, we change sourcePos to that position.
   */
  override calcBestGarrisonPosition(sourcePos: Coord3D | null, targetPos: Coord3D | null): boolean {
    // sanity
    if (!sourcePos || !targetPos) return false

    // find which garrison point position array we will used based on body condition
    const conditionIndex = this.findConditionIndex()

    // get the index of the garrison point that is closest to the target position
    const placeIndex = this.findClosestFreeGarrisonPointIndex(conditionIndex, targetPos)
    if (placeIndex === GARRISON_INDEX_INVALID) return false

    sourcePos.set(this.m_garrisonPoint[conditionIndex]![placeIndex]!)
    return true
  }

  /**
   * The AI is entering the aim state and would like to move the unit to the best position, perform
   * a range check, and if it succeeds, leave him there -- otherwise, remove him immediately.
   */
  override attemptBestFirePointPosition(source: Object | null, weapon: Weapon | null, victim: Object | null): boolean {
    // Sanity
    if (!source || !victim || !weapon) return false

    // If this object is already at a garrison point, remove him.
    let existingIndex = this.getObjectGarrisonPointIndex(source)
    if (existingIndex !== GARRISON_INDEX_INVALID) this.removeObjectFromGarrisonPoint(source, existingIndex)

    this.putObjectAtBestGarrisonPoint(source, victim, null)

    // Okay, now we have positioned the object in the best position for the victim.
    // Now check if we are able to fire on our victim.
    if (weapon.isWithinAttackRange(source, victim)) return true

    // Crap, we failed... so remove the object from the garrison point.
    existingIndex = this.getObjectGarrisonPointIndex(source)
    if (existingIndex !== GARRISON_INDEX_INVALID) this.removeObjectFromGarrisonPoint(source, existingIndex)
    return false
  }

  override attemptBestFirePointPosition_Object_Weapon_Coord3D(source: Object | null, weapon: Weapon | null, targetPos: Coord3D | null): boolean {
    // Sanity
    if (!source || !targetPos || !weapon) return false

    // If this object is already at a garrison point, remove him.
    let existingIndex = this.getObjectGarrisonPointIndex(source)
    if (existingIndex !== GARRISON_INDEX_INVALID) this.removeObjectFromGarrisonPoint(source, existingIndex)

    this.putObjectAtBestGarrisonPoint(source, null, targetPos)

    // Okay, now we have positioned the object in the best position for the targetPos.
    // Now check if we are able to fire on our targetPos.
    if (weapon.isWithinAttackRange_Object_Coord3D(source, targetPos)) return true

    // Crap, we failed... so remove the object from the garrison point.
    existingIndex = this.getObjectGarrisonPointIndex(source)
    if (existingIndex !== GARRISON_INDEX_INVALID) this.removeObjectFromGarrisonPoint(source, existingIndex)
    return false
  }

  /** Place the object at the "best" garrison point position so it's on the same "side" of the structure that its target is */
  putObjectAtBestGarrisonPoint(obj: Object | null, target: Object | null, targetPos: Coord3D | null): void {
    // sanity
    if (obj === null || (target === null && targetPos === null)) return

    // if obj target, override pos
    if (target !== null) targetPos = target.getPosition()

    // if this object is already at a garrison point do nothing
    if (this.getObjectGarrisonPointIndex(obj) !== GARRISON_INDEX_INVALID) return

    // find which garrison point position array we will used based on body condition
    const conditionIndex = this.findConditionIndex()

    // get the index of the garrison point that is closest to the target position
    const placeIndex = this.findClosestFreeGarrisonPointIndex(conditionIndex, targetPos)

    // put it here
    this.putObjectAtGarrisonPoint(obj, target ? target.getID() : ObjectID.INVALID_ID, conditionIndex, placeIndex)
  }

  /** Remove the object from the garrison point position and replace at the center of the building */
  removeObjectFromGarrisonPoint(obj: Object | null, index: number = SEARCH_FOR_REMOVE): void {
    if (!this.isEnclosingContainerFor(obj)) return // since I am not enclosed, I am not at a garrison point!

    // sanity
    if (obj === null) return

    // search for the object in the garrison point data, if found, remove it
    let removeIndex = index
    if (removeIndex === SEARCH_FOR_REMOVE) {
      for (let i = 0; i < MAX_GARRISON_POINTS; ++i) {
        if (this.m_garrisonPointData[i]!.object === obj) {
          removeIndex = i
          break
        }
      }
    }

    //
    // validate the index slot to remove. this is not an error, if a search was ordered, we may very well not find the
    // object at a garrison point and therefore can't remove it
    //
    if (removeIndex < 0 || removeIndex >= MAX_GARRISON_POINTS) return

    // remove from this spot
    const data = this.m_garrisonPointData[removeIndex]!
    data.object = null
    data.targetID = ObjectID.INVALID_ID
    data.placeFrame = 0
    data.lastEffectFrame = 0
    --this.m_garrisonPointsInUse

    // destroy drawable for gun barrel and effects if present
    if (data.effect) G.TheGameClient!.destroyDrawable(data.effect)
    data.effect = null

    // set the position of the object to back to the center of the garrisoned building
    obj.setPosition(this.getObject()!.getPosition())
  }

  /**
   * can this container contain this kind of object?
   * and, if checkCapacity is TRUE, does this container have enough space
   * left to hold the given unit?
   */
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean {
    // extend functionality // this just tests kindof masks
    if (super.isValidContainerFor(obj, checkCapacity) === false) return false

    // zero-health buildings are not garrisonable.
    if (this.getObject()!.getBodyModule()!.getHealth() <= 0) return false

    // ReallyDamaged buildings are not garrisonable as well.
    if (this.getObject()!.getBodyModule()!.getDamageState() === BodyDamageType.BODY_REALLYDAMAGED && !this.getObject()!.isKindOf(KindOfType.KINDOF_GARRISONABLE_UNTIL_DESTROYED)) return false

    if (obj && !obj.isKindOf(KindOfType.KINDOF_NO_GARRISON)) {
      if (checkCapacity) {
        const garrisonMax = this.getContainMax()
        const containCount = this.getContainCount() | 0
        return containCount < garrisonMax
      } else {
        return true
      }
    }
    return false
  }

  /**
   * Any objects that are sitting at the garrison points which no longer have targets need
   * to be moved to the center of the building and taken off the garrison point
   */
  removeInvalidObjectsFromGarrisonPoints(): void {
    if (this.m_garrisonPointsInUse === 0) return // my, that was easy

    for (let i = 0; i < MAX_GARRISON_POINTS; ++i) {
      const obj = this.m_garrisonPointData[i]!.object
      if (obj) {
        const ai = obj.getAIUpdateInterface()!

        let targetIsValid = true // assume true for now...
        const goalObject = ai.getGoalObject()
        if (goalObject) {
          const weapon = obj.getCurrentWeapon()
          if (!weapon || !weapon.isWithinAttackRange(obj, goalObject)) {
            // As a garrisoned member, if our target is out of range,
            // then get out of the space, because someone else might
            // be able to shoot it.
            targetIsValid = false
          }
        }
        // note that we can be attacking a position, rather than an object...
        if (!obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING) || !targetIsValid) this.removeObjectFromGarrisonPoint(obj, i)
      }
    }
  }

  /** Are there any objects in the center that have now obtained targets and need to move to a garrison point */
  addValidObjectsToGarrisonPoints(): void {
    const containList = this.getContainList()

    if (containList.length === 0) return

    for (const obj of containList) {
      const ai = obj!.getAIUpdateInterface()
      if (ai) {
        const victim = ai.getCurrentVictim()
        const victimPos = ai.getCurrentVictimPos()

        //
        // add this object to the garrison point that is closest to its target if it's not
        // already in there
        //
        if (victim) this.putObjectAtBestGarrisonPoint(obj, victim, null)
        else if (victimPos) this.putObjectAtBestGarrisonPoint(obj, null, victimPos)
      }
    }
  }

  /**
   * Every frame this method is called.  It keeps any of the attacking units at any of the
   * fire points closest to their active target and shuffles them around to any open garrison
   * points that are available if they are closer.  We will also track our targets position
   * and orient any effect stuff we need to (gun barrel / muzzle flash)
   */
  trackTargets(): void {
    // since ina non-enclosing container, objects fire from their station points, instead of being juggled around between garrison firepoints
    if (!this.isEnclosingContainerFor(null)) return

    const conditionIndex = this.findConditionIndex()
    const containList = this.getContainList()

    for (const obj of containList) {
      // only consider objects that are actually at garrison points for re-shuffling
      const ourIndex = this.getObjectGarrisonPointIndex(obj)
      if (ourIndex !== GARRISON_INDEX_INVALID) {
        // does this object have a target?
        const ai = obj!.getAIUpdateInterface()
        if (ai) {
          const victim = ai.getCurrentVictim()
          // even though the target position can't change in some cases, still must do this code at least once.
          let victimPos = ai.getCurrentVictimPos()

          if (victim || victimPos) {
            if (victim) victimPos = victim.getPosition()
            const ourPos = obj!.getPosition()! // a pointer: it follows the object to the new point

            // find the closest free (of all remaining) garrison points to our target
            const newIndex = this.findClosestFreeGarrisonPointIndex(conditionIndex, victimPos)

            // if unable to find another garrison point, don't bother
            if (newIndex !== GARRISON_INDEX_INVALID) {
              // get the distance from our current index to the target
              const currentDistSq = calcDistSqr(victimPos!, ourPos)

              // get the distance from the newly chosen index
              const newDistSq = calcDistSqr(victimPos!, this.m_garrisonPoint[conditionIndex]![newIndex]!)

              // if the newly chosen index is closer than our current index, switch
              if (newDistSq < currentDistSq) {
                // remove from the old index
                this.removeObjectFromGarrisonPoint(obj, ourIndex)

                // place at the new index
                this.putObjectAtGarrisonPoint(obj, victim ? victim.getID() : ObjectID.INVALID_ID, conditionIndex, newIndex)
              }
            }

            //
            // Orient the effect drawable which shows the gun barrel and muzzle flash towards our target position.
            // An object that has just moved to another point has none at its old one; its new one turns in the next frame.
            //
            const effect = this.m_garrisonPointData[ourIndex]!.effect
            if (effect) {
              const v = toVictim
              v.x = fround(victimPos!.x - ourPos.x)
              v.y = fround(victimPos!.y - ourPos.y)

              // orient the effect object towards the victim position
              effect.setOrientation(v.toAngle())
            }
          }
        }
      }
    }
  }

  /**
   * Remove all the objects at garrison points back to the center and redeploy them among the
   * garrison points.  NOTE that we are preserving the frame in which the object was put
   * at the garrison point originally as this method is used when the model condition changes
   * which could shuffle the garrison point positions but that shouldn't logically change
   * when an object was placed at the point
   */
  override redeployOccupants(): void {
    // copy the current set of garrison point data sets
    const garrisonPointDataCopy = this.m_garrisonPointData.map(data => data.clone())

    // ATTENTION... setting this false allows each redeployOccupants() call to create fresh station points, based on the new transform
    // if anything wierd ever happens, like rotating buildings and such, we will need a way of transforming the points without clearing the
    // list (and thus forgetting where everyone contained was stationed)... just a handy reminder.
    this.m_stationGarrisonPointsInitialized = false

    this.matchObjectsToGarrisonPoints()

    // restore the frame markers that things were recorded as entering their point
    for (let i = 0; i < MAX_GARRISON_POINTS; ++i) {
      if (garrisonPointDataCopy[i]!.object) {
        // where was this object redeployed
        const index = this.getObjectGarrisonPointIndex(garrisonPointDataCopy[i]!.object)
        if (index !== GARRISON_INDEX_INVALID) this.m_garrisonPointData[index]!.placeFrame = garrisonPointDataCopy[i]!.placeFrame
      }
    }
  }

  /** Do any effects during an update cycle that we need to */
  updateEffects(): void {
    const currentFrame = G.TheGameLogic!.getFrame()
    const containList = this.getContainList()

    for (const obj of containList) {
      //
      // did the object fire last frame, if so make a muzzle flash if needed at the
      // garrison point
      //
      if (obj!.getLastShotFiredFrame() === (currentFrame - 1) >>> 0) {
        const garrisonIndex = this.getObjectGarrisonPointIndex(obj)

        // only consider doing muzzle flash logic if the object is actually at a garrison point
        if (garrisonIndex !== GARRISON_INDEX_INVALID) {
          // set the model condition for the effect object to show the muzzle flash
          const effect = this.m_garrisonPointData[garrisonIndex]!.effect
          if (effect) {
            const passengerWeapon = obj!.getCurrentWeapon()
            // No muzzle flash with poison weapon
            if (passengerWeapon && passengerWeapon.getDamageType() !== DamageType.DAMAGE_POISON) {
              // set the model condition
              effect.setModelConditionState(MODELCONDITION_FIRING_A)

              // mark this "fire frame" so we can turn it off in a little while
              this.m_garrisonPointData[garrisonIndex]!.lastEffectFrame = currentFrame
            }
          }
        }
      }
    }

    // remove any firing effects for time that has passed
    for (let i = 0; i < MAX_GARRISON_POINTS; ++i) {
      const data = this.m_garrisonPointData[i]!
      if (data.effect && data.lastEffectFrame !== 0 && (currentFrame - data.lastEffectFrame) >>> 0 > MUZZLE_FLASH_LIFETIME) {
        // clear the model condition
        data.effect.clearModelConditionState(MODELCONDITION_FIRING_A)

        // clear the last effect frame
        data.lastEffectFrame = 0
      }
    }
  }

  override update(): UpdateSleepTime {
    const modData = this.getGarrisonContainModuleData()

    // extend functionality
    super.update()

    // remove effectively dead objects from this garrison container
    const containList = this.getContainList()
    let next: Object | null | undefined
    for (let contained = containList[0]; contained; contained = next) {
      // the next one is known before, we may delete the object
      next = containList[containList.indexOf(contained) + 1]

      // remove if dead
      if (contained.isEffectivelyDead()) {
        // remove from container
        this.removeFromContain(contained)

        // set the safe occlusion frame to way way way in the future so we never see it during death
        contained.setSafeOcclusionFrame((G.TheGameLogic!.getFrame() + HUGE_FRAME_IN_FUTURE) >>> 0)
      }
    }

    this.matchObjectsToGarrisonPoints()

    this.healObjects()

    if (modData.m_mobileGarrison && this.getObject()!.isMobile()) this.moveObjectsWithMe()

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Every frame, and whenever anyone enters or leaves */
  matchObjectsToGarrisonPoints(): void {
    if (this.isEnclosingContainerFor(null) === false) {
      // enforce that everybody stays at their pre-assigned space
      this.positionObjectsAtStationGarrisonPoints()
    } else if (!Large.on || this.m_garrisonPointsInUse > 0 || this.getContainList().length > 0) { // the original looks at each empty house of a town as well, with the same result
      // are there any objects at the garrison points who now need to go back to the center of the structure
      this.removeInvalidObjectsFromGarrisonPoints()
      // are there any objects in the center that have now obtained targets and need to move to
      // a garrison point
      this.addValidObjectsToGarrisonPoints()
      // any units that have just fired need to have a muzzle flash display out of the fire point
      this.updateEffects()
      // given all the objects that are at the garrison points shooting at something, if their
      // target moves around the structure and closer to another open garrison point we want
      // to shuffle our object to the new closest garrison point.  We'll also track the target
      // here and set orientation for any effects we need to
      this.trackTargets()
    }
  }

  /** enforce that everybody stays at their pre-assigned space */
  positionObjectsAtStationGarrisonPoints(): void {
    if (!this.m_stationGarrisonPointsInitialized) this.loadStationGarrisonPoints()

    const containList = this.getContainList()
    for (const contained of containList) {
      let foundHisSpot = false

      // now lets find him in our station point list, and make sure he stays put there.
      for (const spd of this.m_stationPointList) {
        if (spd.occupantID === contained!.getID()) {
          contained!.setPosition(spd.position)
          foundHisSpot = true
          break
        }
      }

      if (!foundHisSpot) this.pickAStationForMe(contained)
    }
  }

  /** When a new guy enters a non-enclosing garrison container */
  pickAStationForMe(obj: Object | null): boolean {
    for (const spd of this.m_stationPointList) {
      // found a vacancy
      if (spd.occupantID === ObjectID.INVALID_ID) {
        spd.occupantID = obj!.getID()
        return true
      }
    }

    return false
  }

  removeObjectFromStationPoint(obj: Object | null): void {
    // sanity
    if (obj === null) return

    for (const spd of this.m_stationPointList) {
      // found him sitting there
      if (spd.occupantID === obj.getID()) {
        spd.occupantID = ObjectID.INVALID_ID // give up your space
        return
      }
    }
  }

  /** When I become damaged */
  override onDamage(info: DamageInfo | null): void {}

  healObjects(): void {
    const modData = this.getGarrisonContainModuleData()

    if (!modData.m_doIHealObjects) return

    const containList = this.getContainList()
    for (const obj of containList) this.healSingleObject(obj, modData.m_framesForFullHeal)
  }

  healSingleObject(obj: Object | null, framesForFullHeal: number): void {
    // setup the healing damageInfo structure with all but the amount
    healInfo.in.m_damageType = DamageType.DAMAGE_HEALING
    healInfo.in.m_deathType = DeathType.DEATH_NONE
    healInfo.out.m_actualDamageDealt = 0
    healInfo.out.m_actualDamageClipped = 0
    healInfo.out.m_noEffect = false

    // get body module of the thing to heal
    const body = obj!.getBodyModule()!

    // if we've been in here long enough ... set our health to max
    if (fround((G.TheGameLogic!.getFrame() - obj!.getContainedByFrame()) >>> 0) >= framesForFullHeal) {
      // set the amount to max just to be sure we're at the top
      healInfo.in.m_amount = body.getMaxHealth()

      // set max health
      body.attemptHealing(healInfo)
    } else {
      //
      // given the *whole* time it would take to heal this object, lets pretend that the
      // object is at zero health ... and give it a sliver of health as if it were at 0 health
      // and would be fully healed at 'framesForFullHeal'
      //
      healInfo.in.m_amount = fround(body.getMaxHealth() / framesForFullHeal)

      // do the healing
      body.attemptHealing(healInfo)
    }
  }

  /** return the player that *appears* to control this unit. if null, use getObject()->getControllingPlayer() instead. */
  override getApparentControllingPlayer(observingPlayer: Player | null): Player | null {
    const myPlayer = this.getObject()!.getControllingPlayer()

    if (this.m_hideGarrisonedStateFromNonallies && this.m_originalTeam && myPlayer && observingPlayer) {
      const r = myPlayer.getRelationship(observingPlayer.getDefaultTeam())
      if (r !== Relationship.ALLIES) return this.m_originalTeam.m_team!.getControllingPlayer()
    }
    return myPlayer
  }

  override recalcApparentControllingPlayer(): void {
    // Record original team first time through.
    if (this.m_originalTeam === null) this.m_originalTeam = this.getObject()!.getTeam()?.m_address ?? null

    // (hokey trick: if our team is null, nuke originalTeam -- this
    // usually means we are being called during game-teardown and
    // the teams are no longer valid...)
    if (this.getObject()!.getTeam() === null) this.m_originalTeam = null
    // Check to see if we have any units contained in our object
    if (this.getContainCount() > 0) {
      const rider = this.getContainList()[0]!

      // Check to see if all the contained units are stealthy.  Need to set this flag before the capture,
      // since the Radar refresh in setTeam will want to use it to decide our color.
      const detected = rider.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DETECTED)
      this.m_hideGarrisonedStateFromNonallies = !detected && this.getStealthUnitsContained() === this.getContainCount()

      const controller = rider.getControllingPlayer(), original = this.m_originalTeam?.m_team ?? null, his = original ? original.getControllingPlayer() : null
      // Who play a mission together sit in each other's palaces and bunkers, and what one of them has built stays his.
      const team = his !== controller && areTogether(his, controller) ? original : controller ? controller.getDefaultTeam() : null
      if (team) this.getObject()!.setTeam(team)
    } else {
      // Nothing in object, so set team to original team.
      this.getObject()!.setTeam(this.m_originalTeam?.m_team ?? null)
      this.m_hideGarrisonedStateFromNonallies = false
    }

    this.showApparentControllingPlayer()
  }

  /** One of those who play a mission together leaves it to another with whoever is in it: it is his also when they have come out. */
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    super.onCapture(oldOwner, newOwner)
    const original = this.m_originalTeam?.m_team
    if (oldOwner !== newOwner && original && original === oldOwner?.getDefaultTeam() && areTogether(oldOwner, newOwner)) this.m_originalTeam = newOwner!.getDefaultTeam()?.m_address ?? null
  }

  override showApparentControllingPlayer(): void {
    // Only allow the garrison state to be set if the client team knows that it is garrisoned.
    const draw = this.getObject()!.getDrawable()
    if (draw) {
      let setModelGarrisoned = false
      if (this.getContainCount() > 0) {
        const occupant = this.getContainList()[0]!
        const detected = occupant.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DETECTED)

        if (detected || this.getApparentControllingPlayer(G.ThePlayerList!.getLocalPlayer()) === this.getObject()!.getControllingPlayer()) setModelGarrisoned = true
      }

      if (setModelGarrisoned) draw.setModelConditionState(MODELCONDITION_GARRISONED)
      else draw.clearModelConditionState(MODELCONDITION_GARRISONED)

      // Handle the team color that is rendered
      const controller = this.getApparentControllingPlayer(G.ThePlayerList!.getLocalPlayer())
      if (controller) {
        if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(controller.getPlayerNightColor())
        else draw.setIndicatorColor(controller.getPlayerColor())
      }

      // now that we have an object inside us, we need to get all the garrison point positions
      // if we don't already have them.
      if (this.getContainCount() > 0) {
        if (this.isEnclosingContainerFor(null)) {
          if (this.m_garrisonPointsInitialized === false) this.loadGarrisonPoints()
        } else {
          // must need station points instead
          if (this.m_stationGarrisonPointsInitialized === false) this.loadStationGarrisonPoints()
        }
      }
    }
  }

  /** Load the garrison point position data and save for use later */
  loadGarrisonPoints(): void {
    const structure = this.getObject()!

    //
    // initialize all the garrison points to the center of the object, this assumes that we
    // will never move (these points are cached)
    //
    for (let i = 0; i < MAX_GARRISON_POINT_CONDITIONS; ++i) for (let j = 0; j < MAX_GARRISON_POINTS; ++j) this.m_garrisonPoint[i]![j]!.set(structure.getPosition()!)

    //
    // in order to get all the garrison point positions we will actually switch the model
    // condition through the garrisoned pristine, damaged, and really damaged states.  This
    // is especially important because at the time or "garrisoning" a model condition may
    // not actually switch to a garrisoned state because of units that garrison things
    // all stealthy.  By caching all the bone positions once we will have access to
    // any of the points for any condition state at any time
    //

    // save the original paramters for the model condition
    const draw = structure.getDrawable()!
    const originalFlags = draw.getModelConditionFlags().clone()
    const clearFlags = new ModelConditionFlags()
    const setFlags = new ModelConditionFlags()

    // pristine garrisoned
    clearFlags.clear()
    setFlags.clear()
    clearFlags.set(MODELCONDITION_REALLY_DAMAGED)
    clearFlags.set(MODELCONDITION_RUBBLE)
    clearFlags.set(MODELCONDITION_SPECIAL_DAMAGED)
    clearFlags.set(MODELCONDITION_DAMAGED)
    setFlags.set(MODELCONDITION_GARRISONED)
    structure.clearAndSetModelConditionFlags(clearFlags, setFlags)
    structure.getMultiLogicalBonePosition('FIREPOINT', MAX_GARRISON_POINTS, this.m_garrisonPoint[GarrisonContain_GARRISON_POINT_PRISTINE]!, null)

    // damaged garrisoned
    clearFlags.clear()
    setFlags.clear()
    clearFlags.set(MODELCONDITION_REALLY_DAMAGED)
    clearFlags.set(MODELCONDITION_RUBBLE)
    clearFlags.set(MODELCONDITION_SPECIAL_DAMAGED)
    setFlags.set(MODELCONDITION_DAMAGED)
    structure.clearAndSetModelConditionFlags(clearFlags, setFlags)
    structure.getMultiLogicalBonePosition('FIREPOINT', MAX_GARRISON_POINTS, this.m_garrisonPoint[GarrisonContain_GARRISON_POINT_DAMAGED]!, null)

    // really damaged garrisoned
    clearFlags.clear()
    setFlags.clear()
    clearFlags.set(MODELCONDITION_RUBBLE)
    clearFlags.set(MODELCONDITION_SPECIAL_DAMAGED)
    clearFlags.set(MODELCONDITION_DAMAGED)
    setFlags.set(MODELCONDITION_REALLY_DAMAGED)
    structure.clearAndSetModelConditionFlags(clearFlags, setFlags)
    structure.getMultiLogicalBonePosition('FIREPOINT', MAX_GARRISON_POINTS, this.m_garrisonPoint[GarrisonContain_GARRISON_POINT_REALLY_DAMAGED]!, null)

    // restore the original condition flags
    draw.replaceModelConditionFlags(originalFlags)

    // garrison points are now initialized
    this.m_garrisonPointsInitialized = true
  }

  /** Validate any exit rally point that has been chosen (if any).  If it's not valid, try to find a new one */
  validateRallyPoint(): void {
    // if we have a rally point already picked, make sure it's valid
    if (this.m_rallyValid === true) {
      const result = new Coord3D()
      const options = new FindPositionOptions()

      // ask for a valid position exactly at the rally point
      options.flags = FindPositionFlags.FPF_IGNORE_ALLY_OR_NEUTRAL_UNITS
      options.minRadius = 0
      options.maxRadius = 0
      options.ignoreObject = this.getObject()
      options.relationshipObject = this.getObject()
      if (G.ThePartitionManager!.findPositionAround(this.m_exitRallyPoint, options, result) === false) this.m_rallyValid = false
    }

    // if no rally point is present, try to find one
    if (this.m_rallyValid === false) {
      const options = new FindPositionOptions()

      // pick a location for everybody to rally at
      options.flags = FindPositionFlags.FPF_IGNORE_ALLY_OR_NEUTRAL_UNITS
      options.minRadius = this.getObject()!.getGeometryInfo().getBoundingCircleRadius()
      options.maxRadius = fround(options.minRadius * fround(1.8)) // arbitrary max distance away, change as needed
      options.ignoreObject = this.getObject()
      options.relationshipObject = this.getObject()
      this.m_rallyValid = G.ThePartitionManager!.findPositionAround(this.getObject()!.getPosition(), options, this.m_exitRallyPoint)
    }
  }

  override onSelling(): void {
    if (!RTS.GENERALS) this.removeAllContained(false)
    super.onSelling()
  }

  /**
   * Remove all contents of this container.  We will try to do so with intelligent garrison
   * logic, but if all else fails no matter, we need to get all things out after this
   * call is complete
   */
  override removeAllContained(exposeStealthUnits = false): void {
    //
    // we will call this when we are destroying the object (either normally or through a game
    // reset/exit etc) *and* also when we have received an "evacuate" command from the player.
    // We will attempt to find a spot for all the contents to scatter to that is around the
    // structure, but if such a spot is not found, we'll just scatter in a random direction
    // from the building.
    //

    // only even bother doing this if we have contents inside us just cause it's a waste
    if (this.getContainCount() > 0) {
      // validate the current rally point is still a good one, or pick a new one
      this.validateRallyPoint()
    }

    // call the base class to extend functionality and do the actual removal
    super.removeAllContained(exposeStealthUnits)

    this.recalcApparentControllingPlayer()
  }

  /** 'exitObj' is one of the things we contain, it needs to 'exit' us */
  override exitObjectViaDoor(exitObj: Object | null, exitDoor: ExitDoorType): void {
    // We don't use the ExitPath system of the general OpenContain, we just send people out.  The
    // direction of outing has been picked by Design to be the Screen Down at the default camera angle.
    this.removeFromContain(exitObj)

    const startPosition = new Coord3D()
    const endPosition = new Coord3D()

    const exitAngle = this.getObject()!.getOrientation()

    // Garrison doesn't have reserveDoor or exitDelay, so if we do nothing, everyone will appear on top
    // of each other and get stuck inside each others' extent (except for the first guy).  So we'll
    // scatter the start point around a little to make it better.
    startPosition.set(this.getObject()!.getPosition()!)
    // In the case of cliff bunkers, the units start in a cliff.  So we want to adjust.
    const ai = exitObj!.getAI()
    if (ai) {
      const loco = ai.getCurLocomotor()
      if (loco && !G.TheAI!.pathfinder()!.validMovementTerrain(PathfindLayerEnum.LAYER_GROUND, loco, startPosition)) {
        // try front & back.
        const offset = this.getObject()!.getGeometryInfo().getMajorRadius()
        startPosition.x = fround(startPosition.x - fround(offset * Cos(exitAngle)))
        startPosition.y = fround(startPosition.y - fround(offset * Sin(exitAngle)))
        if (!G.TheAI!.pathfinder()!.validMovementTerrain(PathfindLayerEnum.LAYER_GROUND, loco, startPosition)) {
          startPosition.x = fround(startPosition.x + fround(fround(2 * offset) * Cos(exitAngle)))
          startPosition.y = fround(startPosition.y + fround(fround(2 * offset) * Sin(exitAngle)))
          if (!G.TheAI!.pathfinder()!.validMovementTerrain(PathfindLayerEnum.LAYER_GROUND, loco, startPosition)) startPosition.set(this.getObject()!.getPosition()!)
        }
      }
    }

    if (this.m_evacDisposition === EvacDisposition.EVAC_TO_LEFT || this.m_evacDisposition === EvacDisposition.EVAC_TO_RIGHT) {
      const EVAC__SCALAR = this.m_evacDisposition === EvacDisposition.EVAC_TO_LEFT ? 1 : -1

      const containerHalfLength = this.getObject()!.getGeometryInfo().getMajorRadius()
      const containerHalfWidth = this.getObject()!.getGeometryInfo().getMinorRadius()

      const doorPosition = new Vector3()
      doorPosition.X = GameLogicRandomValueReal(fround(-containerHalfLength / 4), fround(containerHalfLength / 4)) // a rectangular pocket to act as the "doorway"
      doorPosition.Y = fround(GameLogicRandomValueReal(fround(containerHalfWidth / 2), fround(containerHalfWidth * 2)) * EVAC__SCALAR)
      doorPosition.Z = 0
      const walkToPosition = new Vector3()
      walkToPosition.X = GameLogicRandomValueReal(-containerHalfLength, containerHalfLength)
      walkToPosition.Y = fround(fround(containerHalfWidth * 10) * EVAC__SCALAR) // spread-out!
      walkToPosition.Z = 0

      const mtx = this.getObject()!.getTransformMatrix()!
      Matrix3D.Transform_Vector(mtx, doorPosition, doorPosition)
      startPosition.x = doorPosition.X
      startPosition.y = doorPosition.Y
      startPosition.z = doorPosition.Z

      Matrix3D.Transform_Vector(mtx, walkToPosition, walkToPosition)
      endPosition.x = walkToPosition.X
      endPosition.y = walkToPosition.Y
      endPosition.z = walkToPosition.Z

      exitObj!.setPosition(startPosition)
      exitObj!.setOrientation(exitAngle)

      // tell the AI about it
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(exitObj)
      if (ai) {
        G.TheAI!.pathfinder()!.adjustToPossibleDestination(exitObj, ai.getLocomotorSet(), endPosition)
        const exitPath = [endPosition.clone()]

        ai.aiFollowPath(exitPath, this.getObject(), CommandSourceType.CMD_FROM_AI)
        G.TheAI!.pathfinder()!.updateGoal(exitObj, endPosition, G.TheTerrainLogic!.getLayerForDestination(endPosition))
      }
    } else {
      // must be EVAC_BURST_FROM_CENTER. then!
      // if we are not enclosed, then just walk away from where we "are."
      if (this.isEnclosingContainerFor(exitObj)) {
        exitObj!.setPosition(startPosition) // correct for non-ground-level station points
        if (!RTS.GENERALS) exitObj!.setPositionZ(G.TheTerrainLogic!.getGroundHeight(startPosition.x, startPosition.y))
      }

      exitObj!.setOrientation(exitAngle)
      // tell the AI about it
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(exitObj)
      endPosition.set(startPosition)
      if (ai) {
        G.TheAI!.pathfinder()!.adjustToPossibleDestination(exitObj, ai.getLocomotorSet(), endPosition)
        const exitPath = [endPosition.clone()]

        ai.aiFollowPath(exitPath, this.getObject(), CommandSourceType.CMD_FROM_AI)
        G.TheAI!.pathfinder()!.updateGoal(exitObj, endPosition, G.TheTerrainLogic!.getLayerForDestination(endPosition))
      }
    }

    this.recalcApparentControllingPlayer()
  }

  override onContaining(obj: Object | null, wasSelected: boolean): void {
    // extend base class
    super.onContaining(obj, wasSelected)

    // get the structure object
    const structure = this.getObject()!

    // objects inside a building are held
    obj!.setDisabled(DisabledType.DISABLED_HELD)

    // the building can now attack, since it has soldiers inside of it
    structure.setStatus(CAN_ATTACK)

    // give the object a garrisoned version of its weapon
    obj!.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_GARRISONED)

    // put the object in the center of the building
    if (this.isEnclosingContainerFor(obj)) obj!.setPosition(structure.getPosition())

    obj!.getControllingPlayer()!.getAcademyStats()!.recordBuildingGarrisoned()

    //
    // the team of the building is now the same as those that have garrisoned it, be sure
    // to save our original team tho so that we can revert back to it when all the
    // occupants are gone
    //
    this.recalcApparentControllingPlayer()

    const draw = obj!.getDrawable()
    if (draw && draw.isSelected()) G.TheInGameUI!.deselectDrawable(draw)
  }

  override onRemoving(obj: Object | null): void {
    super.onRemoving(obj)
    if (this.m_originalTeam?.m_team?.getControllingPlayer()?.isPlayableSide() === false) markStory(obj!, TOLD.HOUSED)

    if (this.isEnclosingContainerFor(obj)) {
      // first remove the object from any garrison fire point if it's at one
      this.removeObjectFromGarrisonPoint(obj)
    } else {
      this.removeObjectFromStationPoint(obj)
      obj!.setPositionZ(G.TheTerrainLogic!.getGroundHeight(obj!.getPosition()!.x, obj!.getPosition()!.y))
    }
    // give the object back a regular weapon
    obj!.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_GARRISONED)

    // object is no longer held inside a garrisoned building
    obj!.clearDisabled(DisabledType.DISABLED_HELD)

    // if we have nothing left inside of us then we are once again back to our original team
    if (this.getContainCount() === 0) {
      // put us back on our original team
      // (hokey exception: if our team is null, don't bother -- this
      // usually means we are being called during game-teardown and
      // the teams are no longer valid...)
      if (this.getObject()!.getTeam() !== null) {
        this.getObject()!.setTeam(this.m_originalTeam?.m_team ?? null)
        this.m_originalTeam = null
      }

      // we also lose our transient attack ability
      this.getObject()!.clearStatus(CAN_ATTACK)
      this.m_hideGarrisonedStateFromNonallies = false

      // change the state back from garrisoned
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.clearModelConditionState(MODELCONDITION_GARRISONED)
    } else if (this.getStealthUnitsContained() !== this.getContainCount()) {
      this.m_hideGarrisonedStateFromNonallies = false
    }

    // disable occlusion while the unit walks out of the building
    obj!.setSafeOcclusionFrame((G.TheGameLogic!.getFrame() + obj!.getTemplate()!.getOcclusionDelay()) >>> 0)

    this.recalcApparentControllingPlayer()
  }

  /** A GarrisonContain always lets people shoot out */
  override isPassengerAllowedToFire(id: ObjectID = ObjectID.INVALID_ID): boolean {
    const self = this.getObject()
    if (self && self.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return false

    return true
  }

  /** A Mobile garrison keeps its occupants with it when it moves */
  moveObjectsWithMe(): void {
    const modData = this.getGarrisonContainModuleData()

    if (!modData.m_mobileGarrison) return

    const containList = this.getContainList()
    for (const obj of containList) obj!.setPosition(this.getObject()!.getPosition())
  }

  /** A Garrison Contain must eject all passengers when it crosses the ReallyDamaged threshold. */
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {
    // This is an event triggered on edge, so we just need to look at the newState. We know a change happened.
    // And we don't need to check Rubble, since death exiting is already handled. This is Garrison specific.
    if (newState === BodyDamageType.BODY_REALLYDAMAGED && !this.getObject()!.isKindOf(KindOfType.KINDOF_GARRISONABLE_UNTIL_DESTROYED)) {
      if (this.getContainCount() > 0) this.orderAllPassengersToExit(CommandSourceType.CMD_FROM_AI, false)
    }
  }

  override onObjectCreated(): void {
    const self = this.getGarrisonContainModuleData()

    const count = self.m_initialRoster.count
    const rosterTemplate = G.TheThingFactory!.findTemplate(self.m_initialRoster.templateName)
    const object = this.getObject()!

    for (let i = 0; i < count; i++) {
      // We are creating a garrison that comes with an initial roster, so add it now!
      const payload = G.TheThingFactory!.newObject(rosterTemplate, object.getControllingPlayer()!.getDefaultTeam())
      if (object.getContain() && object.getContain()!.isValidContainerFor(payload, true)) object.getContain()!.addToContain(payload)
    }
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // original team
    const teamID = ref<number>(this.m_originalTeam ? this.m_originalTeam.m_team!.getID() : TEAM_ID_INVALID)
    xfer.xferUser_Ref(teamID, XferType.UnsignedInt)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      if (teamID.value !== TEAM_ID_INVALID) {
        this.m_originalTeam = G.TheTeamFactory!.findTeamByID(teamID.value)?.m_address ?? null
        if (this.m_originalTeam === null) throw new Error('SC_INVALID_DATA')
      } else {
        this.m_originalTeam = null
      }
    }

    xfer.xferBool(refTo(this, 'm_hideGarrisonedStateFromNonallies'))

    // garrison point data
    const pointDataCount = ref<number>(MAX_GARRISON_POINTS)
    xfer.xferUnsignedShort(pointDataCount)
    for (let i = 0; i < pointDataCount.value; ++i) {
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        const data = this.m_garrisonPointData[i]!

        // object at this point
        const obj = data.object
        const objectID = ref<ObjectID>(obj ? obj.getID() : ObjectID.INVALID_ID)
        xfer.xferObjectID(objectID)

        // target
        xfer.xferObjectID(refTo(data, 'targetID'))

        // placement frame
        xfer.xferUnsignedInt(refTo(data, 'placeFrame'))

        // last effect frame
        xfer.xferUnsignedInt(refTo(data, 'lastEffectFrame'))

        // effect drawable id
        const draw = data.effect
        const drawableID = ref<DrawableID>(draw ? draw.getID() : DrawableID.INVALID_DRAWABLE_ID)
        xfer.xferDrawableID(drawableID)
      } else {
        // objectID
        const objectID = ref<ObjectID>(ObjectID.INVALID_ID)
        xfer.xferObjectID(objectID)

        // target
        const targetID = ref<ObjectID>(ObjectID.INVALID_ID)
        xfer.xferObjectID(targetID)

        // placement frame
        const placeFrame = ref(0)
        xfer.xferUnsignedInt(placeFrame)

        // last effect frame
        const lastEffectFrame = ref(0)
        xfer.xferUnsignedInt(lastEffectFrame)

        // effect drawable id
        const drawableID = ref<DrawableID>(DrawableID.INVALID_DRAWABLE_ID)
        xfer.xferDrawableID(drawableID)

        // store
        if (i < MAX_GARRISON_POINTS) {
          const data = this.m_garrisonPointData[i]!
          data.objectID = objectID.value
          data.targetID = targetID.value
          data.placeFrame = placeFrame.value
          data.lastEffectFrame = lastEffectFrame.value
          data.effectID = drawableID.value
        }
      }
    }

    // garrison points in use
    xfer.xferInt(refTo(this, 'm_garrisonPointsInUse'))

    // garrison points
    const points = this.m_garrisonPoint.flat()
    const garrisonPoint = Float32Array.from(points.flatMap(point => [point.x, point.y, point.z]))
    xfer.xferUser(garrisonPoint, garrisonPoint.byteLength)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      points.forEach((point, i) => {
        point.x = garrisonPoint[3 * i]!
        point.y = garrisonPoint[3 * i + 1]!
        point.z = garrisonPoint[3 * i + 2]!
      })
    }

    // garrison points initialized
    xfer.xferBool(refTo(this, 'm_garrisonPointsInitialized'))

    // rally valid
    xfer.xferBool(refTo(this, 'm_rallyValid'))

    // exit rally point
    xfer.xferCoord3D(this.m_exitRallyPoint)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()

    // connect up pointers needed
    for (const data of this.m_garrisonPointData) {
      // object pointer
      if (data.objectID !== ObjectID.INVALID_ID) {
        data.object = G.TheGameLogic!.findObjectByID(data.objectID)
        if (data.object === null) throw new Error('SC_INVALID_DATA')
      } else {
        data.object = null
      }

      // drawable effect pointer
      if (data.effectID !== DrawableID.INVALID_DRAWABLE_ID) {
        data.effect = G.TheGameClient!.findDrawableByID(data.effectID)
        if (data.effect === null) throw new Error('SC_INVALID_DATA')
      } else {
        data.effect = null
      }
    }
  }

  /** Load the loadStationGarrisonPoints data and save for use later */
  loadStationGarrisonPoints(): void {
    const modData = this.getGarrisonContainModuleData()

    const structure = this.getObject()!

    //
    // in order to get all the station point positions we will actually switch the model
    // condition to garrisoned pristine, and use these for any modelcondition
    //

    // save the original paramters for the model condition
    const draw = structure.getDrawable()!
    const originalFlags = draw.getModelConditionFlags().clone()
    const clearFlags = new ModelConditionFlags()
    const setFlags = new ModelConditionFlags()

    // pristine garrisoned
    clearFlags.clear()
    setFlags.clear()
    clearFlags.set(MODELCONDITION_REALLY_DAMAGED)
    clearFlags.set(MODELCONDITION_RUBBLE)
    clearFlags.set(MODELCONDITION_SPECIAL_DAMAGED)
    clearFlags.set(MODELCONDITION_DAMAGED)
    setFlags.set(MODELCONDITION_GARRISONED)
    structure.clearAndSetModelConditionFlags(clearFlags, setFlags)

    const tempBuffer = Array.from({ length: MAX_GARRISON_POINTS }, () => structure.getPosition()!.clone())

    const count = structure.getMultiLogicalBonePosition('STATION', modData.m_containMax, tempBuffer, null)

    this.m_stationPointList.length = 0 // we are starting over... forget everything

    for (let t = 0; t < count; ++t) {
      const tempStationPointData = new GarrisonContain_StationPointData()
      tempStationPointData.position.set(tempBuffer[t]!)
      tempStationPointData.occupantID = ObjectID.INVALID_ID
      this.m_stationPointList.push(tempStationPointData) // store for later use
    }
    // restore the original condition flags
    draw.replaceModelConditionFlags(originalFlags)

    // garrison points are now initialized
    this.m_stationGarrisonPointsInitialized = true
  }
}
