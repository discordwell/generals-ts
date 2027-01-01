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

// Translated to TypeScript and changed: TransportContain.cpp and TransportContain.h.

import {
  AIFreeToExitType, AttitudeType, CommandSourceType, Coord3D, DisabledType, ExitDoorType, type FieldParse, G, INI, KindOfType, MAKE_KINDOF_MASK, ModelConditionFlagType, type Module, type ModuleData,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, OpenContain, OpenContainModuleData, type Player, SECONDS_PER_LOGICFRAME_REAL, StaticNameKey, type Thing, type ThingTemplate,
  type UpdateSleepTime, WeaponSetType, WeaponSlotType, type Xfer, ref, refTo, RTS, Pro, Relationship, isShutUp, areTogether,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('TransportContain')

export class TransportContainModuleData extends OpenContainModuleData {
  m_slotCapacity = 0 // max units that can be inside us
  m_exitPitchRate = 0
  m_exitBone = ''
  m_initialPayload = new TransportContainModuleData_InitialPayload()
  m_healthRegen = 0
  m_exitDelay = 0
  m_scatterNearbyOnExit = true
  m_orientLikeContainerOnExit = false
  m_keepContainerVelocityOnExit = false
  m_goAggressiveOnExit = false
  m_armedRidersUpgradeWeaponSet = false
  m_resetMoodCheckTimeOnExit = true
  m_destroyRidersWhoAreNotFreeToExit = false
  m_isDelayExitInAir = false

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

  static parseInitialPayload(ini: INI, instance: TransportContainModuleData): void {
    const name = ini.getNextToken()
    const countStr = ini.getNextTokenOrNull()
    const count = countStr !== null ? INI.scanCount(countStr) : 1

    instance.m_initialPayload.name = name
    instance.m_initialPayload.count = count
  }
}

export class TransportContainModuleData_InitialPayload {
  name = ''
  count = 0
}

const dataFieldParse: readonly FieldParse[] = [
  ['Slots', INI.parseInt, null, 'm_slotCapacity'],
  ['ScatterNearbyOnExit', INI.parseBool, null, 'm_scatterNearbyOnExit'],
  ['OrientLikeContainerOnExit', INI.parseBool, null, 'm_orientLikeContainerOnExit'],
  ['KeepContainerVelocityOnExit', INI.parseBool, null, 'm_keepContainerVelocityOnExit'],
  ['GoAggressiveOnExit', INI.parseBool, null, 'm_goAggressiveOnExit'],
  ['ResetMoodCheckTimeOnExit', INI.parseBool, null, 'm_resetMoodCheckTimeOnExit'],
  ['DestroyRidersWhoAreNotFreeToExit', INI.parseBool, null, 'm_destroyRidersWhoAreNotFreeToExit'],
  ['ExitBone', INI.parseAsciiString, null, 'm_exitBone'],
  ['ExitPitchRate', INI.parseAngularVelocityReal, null, 'm_exitPitchRate'],
  ['InitialPayload', TransportContainModuleData.parseInitialPayload, null, 0],
  ['HealthRegen%PerSec', INI.parseReal, null, 'm_healthRegen'],
  ['ExitDelay', INI.parseDurationUnsignedInt, null, 'm_exitDelay'],
  ['ArmedRidersUpgradeMyWeaponSet', INI.parseBool, null, 'm_armedRidersUpgradeWeaponSet'],
  ['DelayExitInAir', INI.parseBool, null, 'm_isDelayExitInAir'],
  [null, null, null, 0],
]

export class TransportContain extends OpenContain {
  m_payloadCreated = false
  m_extraSlotsInUse = 0
  m_frameExitNotBusy = 0

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new TransportContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getTransportContainModuleData(): TransportContainModuleData | null { return this.getModuleData() as TransportContainModuleData | null }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new TransportContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, TransportContainModuleData.buildFieldParse)
    return data
  }

  override isRiderChangeContain(): boolean { return false }
  override isSpecialOverlordStyleContainer(): boolean { return false }
  override getExtraSlotsInUse(): number { return this.m_extraSlotsInUse } // Transports have the ability to carry guys how take up more than spot.
  override isDisplayedOnControlBar(): boolean { return true } // Does this container display its contents on the ControlBar?

  override getContainMax(): number {
    const data = this.getTransportContainModuleData()
    return data ? data.m_slotCapacity : 0
  }

  /**
   * can this container contain this kind of object?
   * and, if checkCapacity is TRUE, does this container have enough space left to hold the given unit?
   */
  override isValidContainerFor(rider: Object | null, checkCapacity: boolean): boolean {
    // sanity
    if (!rider) return false

    // The point of this new code is to determine when something is a "fake" container, to
    // look at the object inside of it to use that as the valid check. There is a case, when a
    // paratrooper (an infantry contained in a parachute). In this case, when we pass this object
    // to contain in a transport plane, we want to check the infantry, not the parachute.
    if (rider.getContain() && rider.getContain()!.isSpecialZeroSlotContainer()) {
      // Report the first thing inside it!
      const items = rider.getContain()!.getContainedItemsList()
      // Replace the object we are checking with the *first* object contained within it.
      if (items && items.length > 0 && items[0]) rider = items[0]
    }

    // extend functionality
    if (super.isValidContainerFor(rider, checkCapacity) === false) return false

    // no... actually, only OUR OWN units can be transported.
    if (!areTogether(rider.getControllingPlayer(), this.getObject()!.getControllingPlayer())) return false

    const transportSlotCount = rider.getTransportSlotCount()

    // if 0, this object isn't transportable.
    if (transportSlotCount === 0) return false

    if (checkCapacity) {
      const containMax = this.getContainMax()
      const containCount = this.getContainCount() | 0
      return ((((this.m_extraSlotsInUse + containCount) | 0) + transportSlotCount) | 0) <= containMax
    } else {
      return true
    }
  }

  letRidersUpgradeWeaponSet(): void {
    const d = this.getTransportContainModuleData()!
    if (!d.m_armedRidersUpgradeWeaponSet) return

    const self = this.getObject()
    if (self === null) return

    let anyRiderHasViableWeapon = false

    const riderList = this.getContainedItemsList()
    if (riderList) {
      for (const rider of riderList) {
        if (rider) {
          if (rider.isKindOf(KindOfType.KINDOF_INFANTRY) === false) continue
          for (let w: number = WeaponSlotType.PRIMARY_WEAPON; w < WeaponSlotType.WEAPONSLOT_COUNT; ++w) {
            const weapon = rider.getWeaponInWeaponSlot(w as WeaponSlotType)
            if (weapon) {
              // THIS MAY NEED TO CHECK MORE WEAPON ATTRIBUTES TO WORK BEST
              if (weapon.getTemplate()!.isContactWeapon() === false && weapon.isDamageWeapon() === true) {
                anyRiderHasViableWeapon = true
                break
              }
            }
          }
        }
      }
    }

    if (anyRiderHasViableWeapon) self.setWeaponSetFlag(WeaponSetType.WEAPONSET_PLAYER_UPGRADE)
    else self.clearWeaponSetFlag(WeaponSetType.WEAPONSET_PLAYER_UPGRADE)
  }

  override onContaining(rider: Object | null, wasSelected: boolean): void {
    super.onContaining(rider, wasSelected)

    // objects inside a transport are held
    rider!.setDisabled(DisabledType.DISABLED_HELD)

    const transportSlotCount = rider!.getTransportSlotCount()
    this.m_extraSlotsInUse = (this.m_extraSlotsInUse + ((transportSlotCount - 1) | 0)) | 0

    //
    // when we go from holding nothing to holding something we have a model condition
    // to visually show the change
    //
    if (this.getContainCount() === 1) {
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_LOADED)
    }

    if (this.getTransportContainModuleData()!.m_armedRidersUpgradeWeaponSet) this.letRidersUpgradeWeaponSet()

    //Kris: October 20, 2003 - Patch 1.01
    //Force Jarmen Kell to transfer weapon timer for snipe to and from the combat bike.
    if (this.getObject()!.isKindOf(KindOfType.KINDOF_CLIFF_JUMPER) && rider!.isKindOf(KindOfType.KINDOF_HERO) && rider!.isKindOf(KindOfType.KINDOF_SALVAGER)) {
      //Admittedly brutal hack, but considering the state of the game (post-ship), this is a particularly surgical fix.
      const bikeWeapon = this.getObject()!.getWeaponInWeaponSlot(WeaponSlotType.SECONDARY_WEAPON)
      const riderWeapon = rider!.getWeaponInWeaponSlot(WeaponSlotType.SECONDARY_WEAPON)
      //Transfer the reload time from the rider to the bike
      if (bikeWeapon && riderWeapon) bikeWeapon.transferNextShotStatsFrom(riderWeapon)
    }
  }

  override onRemoving(rider: Object | null): void {
    super.onRemoving(rider)

    // object is no longer held inside a transport
    rider!.clearDisabled(DisabledType.DISABLED_HELD)

    const d = this.getTransportContainModuleData()!

    if (d.m_exitBone !== '') {
      const draw = this.getObject()!.getDrawable()
      if (draw) {
        const bonePos = new Coord3D()
        const worldPos = new Coord3D()
        if (draw.getPristineBonePositions(d.m_exitBone, 0, [bonePos], null, 1) === 1) {
          this.getObject()!.convertBonePosToWorldPos(bonePos, null, worldPos, null)
          rider!.setPosition(worldPos)
        }
      }
    }

    if (d.m_orientLikeContainerOnExit) rider!.setOrientation(this.getObject()!.getOrientation())

    if (d.m_keepContainerVelocityOnExit) {
      const parent = this.getObject()!.getPhysics()
      const child = rider!.getPhysics()
      if (parent && child) {
        const startingForce = parent.getVelocity()!.clone()
        const mass = child.getMass()
        startingForce.x = fround(startingForce.x * mass)
        startingForce.y = fround(startingForce.y * mass)
        startingForce.z = fround(startingForce.z * mass)
        child.applyMotiveForce(startingForce)

        const pitchRate = fround(child.getCenterOfMassOffset() * d.m_exitPitchRate)
        child.setPitchRate(pitchRate)
      }
    }

    const transportSlotCount = rider!.getTransportSlotCount()
    this.m_extraSlotsInUse = (this.m_extraSlotsInUse - ((transportSlotCount - 1) | 0)) | 0

    // when we are empty again, clear the model condition for loaded
    if (this.getContainCount() === 0) {
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_LOADED)
    }

    if (this.getObject()!.isAboveTerrain()) {
      // temporarily mark the guy as being allowed to fall
      // (overriding his locomotor's stick-to-ground attribute).
      // this will be reset (by PhysicsBehavior) when he touches the ground.
      const physics = rider!.getPhysics()
      if (physics) physics.setAllowToFall(true)
    }

    // AI might need help using this transport in a good way.  Make the passengers aggressive.
    //There is no computer player check since Aggressive only means something for computer players anyway
    if (d.m_goAggressiveOnExit && rider!.getAI()) rider!.getAI()!.setAttitude(AttitudeType.AI_AGGRESSIVE)
    if (this.getObject()!.isEffectivelyDead()) this.scatterToNearbyPosition(rider)
    if (d.m_resetMoodCheckTimeOnExit && rider!.getAI()) rider!.getAI()!.wakeUpAndAttemptToTarget()

    this.m_frameExitNotBusy = (G.TheGameLogic!.getFrame() + d.m_exitDelay) >>> 0

    if (d.m_armedRidersUpgradeWeaponSet) this.letRidersUpgradeWeaponSet()

    //Kris: October 20, 2003 - Patch 1.01
    //Force Jarmen Kell to transfer weapon timer for snipe to and from the combat bike.
    if (this.getObject()!.isKindOf(KindOfType.KINDOF_CLIFF_JUMPER) && rider!.isKindOf(KindOfType.KINDOF_HERO) && rider!.isKindOf(KindOfType.KINDOF_SALVAGER)) {
      //Admittedly brutal hack, but considering the state of the game (post-ship), this is a particularly surgical fix.
      const bikeWeapon = this.getObject()!.getWeaponInWeaponSlot(WeaponSlotType.SECONDARY_WEAPON)
      const riderWeapon = rider!.getWeaponInWeaponSlot(WeaponSlotType.SECONDARY_WEAPON)
      //Transfer the reload time from the bike to the rider
      if (bikeWeapon && riderWeapon) riderWeapon.transferNextShotStatsFrom(bikeWeapon)
    }
  }

  /** Not a function of the C++, so that the class below can take another one. */
  findPayloadTemplate(): ThingTemplate | null { return G.TheThingFactory!.findTemplate(this.getTransportContainModuleData()!.m_initialPayload.name) }

  createPayload(): void {
    const self = this.getTransportContainModuleData()!

    const count = self.m_initialPayload.count
    const payloadTemplate = this.findPayloadTemplate()
    const object = this.getObject()!
    const contain = object.getContain()

    if (contain) {
      contain.enableLoadSounds(false)
      for (let i = 0; i < count; i++) {
        //We are creating a transport that comes with a initial payload, so add it now!
        const payload = G.TheThingFactory!.newObject(payloadTemplate, object.getControllingPlayer()!.getDefaultTeam())
        // A payload that does not fit stays in the world.
        if (contain.isValidContainerFor(payload, true)) contain.addToContain(payload)
      }
      contain.enableLoadSounds(true)
    }

    this.m_payloadCreated = true
  }

  override update(): UpdateSleepTime {
    const moduleData = this.getTransportContainModuleData()

    // A closed fault: one that is taken away in this frame, with its parachute, makes them too. They would sit for ever in what is gone.
    if (this.m_payloadCreated === false && !(Pro.repairs >= 8 && this.getObject()!.isDestroyed())) this.createPayload()

    if (moduleData && moduleData.m_healthRegen) {
      const contain = this.getObject()!.getContain()
      if (contain) {
        //This transport has a health regeneration value, so go through and heal all inside.
        const items = contain.getContainedItemsList()
        if (items) {
          for (const object of items) {
            //Determine if we need healing or not.
            const body = object!.getBodyModule()!
            if (body.getHealth() < body.getMaxHealth()) {
              //Calculate the health to be regenerated on each unit.
              const regen = fround(fround(fround(body.getMaxHealth() * moduleData.m_healthRegen) / 100) * SECONDS_PER_LOGICFRAME_REAL)

              //Perform the actual healing for this frame.
              object!.attemptHealing(regen, this.getObject())
            }
          }
        }
      }
    }
    return super.update() //extend
  }

  override unreserveDoorForExit(exitDoor: ExitDoorType): void {}

  override killRidersWhoAreNotFreeToExit(): void {
    const d = this.getTransportContainModuleData()!
    let next = this.getContainList()[0]
    while (next) {
      // get the object
      const obj = next
      // go on to the next one now, since death will pull this guy from the list somewhere else
      const list = this.getContainList()
      next = list[list.indexOf(obj) + 1]

      // only TransportContain has a meaningful failure for isFreeToExit
      if (!this.isSpecificRiderFreeToExit(obj)) {
        // If we cannot exit this guy legally, kill the bastard before removeAllContained forces him out.
        if (d.m_destroyRidersWhoAreNotFreeToExit) G.TheGameLogic!.destroyObject(obj)
        else obj.kill()
      }
    }
  }

  isSpecificRiderFreeToExit(specificObject: Object | null): boolean {
    if (specificObject === null) return true // I can, in general, exit people.

    // This is a override, not an extend.  I will check for game legality for
    // okaying the call to exitObjectViaDoor.
    const me = this.getObject()!

    // A closed fault: whoever sits in a car in a helicopter gets out of both at once, in the air, and lives on when both fall.
    if (Pro.repairs && isShutUp(me)) return false // and not from a bunker that stands on a tank

    // this is present solely for some transports to override, so that they can land before
    // allowing people to exit...
    const ai = me.getAIUpdateInterface()
    if (ai && ai.getAiFreeToExit(specificObject) !== AIFreeToExitType.FREE_TO_EXIT) return false

    // I can always kick people out if I am in the air, I know what I'm doing
    if (me.isUsingAirborneLocomotor()) return true

    const myPosition = me.getPosition()
    if (!specificObject.getAIUpdateInterface()) return false

    const hisLocomotor = specificObject.getAIUpdateInterface()!.getCurLocomotor()
    if (hisLocomotor === null) return false

    // He can't get to this spot naturally, so I can't force him there.  (amphib transport)
    if (!G.TheAI!.pathfinder()!.validMovementTerrain(me.getLayer(), hisLocomotor, myPosition)) return false

    return true
  }

  override isPassengerAllowedToFire(id: ObjectID = ObjectID.INVALID_ID): boolean {
    if (RTS.GENERALS) return super.isPassengerAllowedToFire()
    const passenger = G.TheGameLogic!.findObjectByID(id)

    if (passenger !== null) {
      //only allow infantry, and turrets and such.  no vehicles.
      if (passenger.isKindOf(KindOfType.KINDOF_INFANTRY) === false) return false
    }

    if (!this.getObject()) return false

    // but wait! I may be riding on an Overlord
    // This code detects the case of whether the contained passenger is in a bunker riding on an overlord, inside a helix!
    // Oh  my  God.
    const heWhoContainsMe = this.getObject()!.getContainedBy()
    if (heWhoContainsMe) {
      const hisContain = heWhoContainsMe.getContain()
      if (hisContain && hisContain.isSpecialOverlordStyleContainer()) return hisContain.isPassengerAllowedToFire(id)
    }

    return super.isPassengerAllowedToFire()
  }

  override reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType {
    return this.isSpecificRiderFreeToExit(specificObject) ? ExitDoorType.DOOR_1 : ExitDoorType.DOOR_NONE_AVAILABLE
  }

  /** Contain style exiters are getting the ability to space out exits, so ask this before reserveDoor as a kind of no-commitment check. */
  override isExitBusy(): boolean {
    const data = this.getTransportContainModuleData()!
    if (data.m_isDelayExitInAir && this.getObject()!.isAboveTerrain()) return true

    return G.TheGameLogic!.getFrame() < this.m_frameExitNotBusy
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    if (oldOwner !== newOwner) {
      //If this vehicle was sniped, then instantly eject everyone (otherwise, the next guy to eject will recapture it).
      if (this.getObject()!.isDisabledByType(DisabledType.DISABLED_UNMANNED)) this.removeAllContained()
      //Use standard. A closed fault: whoever is given a full car by an ally gets it empty, and the men beside it.
      // Of those who play a mission together one gives it to the other with whoever is in it.
      else if (!areTogether(oldOwner, newOwner) && (!Pro.repairs || oldOwner!.getRelationship(newOwner!.getDefaultTeam()) !== Relationship.ALLIES)) this.orderAllPassengersToExit(CommandSourceType.CMD_FROM_AI, false)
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
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // payload created
    xfer.xferBool(refTo(this, 'm_payloadCreated'))

    // extra slots in use
    xfer.xferInt(refTo(this, 'm_extraSlotsInUse'))

    // frame exit not busy
    xfer.xferUnsignedInt(refTo(this, 'm_frameExitNotBusy'))
  }
}
