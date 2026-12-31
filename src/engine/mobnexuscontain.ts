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

// Translated to TypeScript and changed: MobNexusContain.cpp and MobNexusContain.h.

import {
  AIFreeToExitType, Coord3D, DisabledType, ExitDoorType, type FieldParse, G, INI, KindOfType, MAKE_KINDOF_MASK, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, OpenContain, OpenContainModuleData, Relationship, SECONDS_PER_LOGICFRAME_REAL, StaticNameKey, type Thing, type ThingTemplate, type TransportPassengerInterface,
  type UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('MobNexusContain')

export class MobNexusContainModuleData extends OpenContainModuleData {
  m_slotCapacity = 0 // max units that can be inside us
  m_exitPitchRate = 0
  m_scatterNearbyOnExit = true
  m_orientLikeContainerOnExit = false
  m_keepContainerVelocityOnExit = false
  m_exitBone = ''
  m_initialPayload = new MobNexusContainModuleData_InitialPayload()
  m_healthRegen = 0

  constructor() {
    super()
    //
    // by default we say that MobNexae can have infantry inside them, this will be totally
    // overwritten by any data provided from the INI entry tho
    //
    this.m_allowInsideKindOf = MAKE_KINDOF_MASK(KindOfType.KINDOF_INFANTRY)
  }

  static parseInitialPayload(ini: INI, instance: MobNexusContainModuleData): void {
    const name = ini.getNextToken()
    const countStr = ini.getNextTokenOrNull()
    const count = countStr !== null ? INI.scanInt(countStr) : 1

    instance.m_initialPayload.name = name
    instance.m_initialPayload.count = count
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    OpenContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class MobNexusContainModuleData_InitialPayload {
  name = ''
  count = 0
}

const dataFieldParse: readonly FieldParse<MobNexusContainModuleData>[] = [
  ['Slots', INI.parseInt, null, 'm_slotCapacity'],
  ['ScatterNearbyOnExit', INI.parseBool, null, 'm_scatterNearbyOnExit'],
  ['OrientLikeContainerOnExit', INI.parseBool, null, 'm_orientLikeContainerOnExit'],
  ['KeepContainerVelocityOnExit', INI.parseBool, null, 'm_keepContainerVelocityOnExit'],
  ['ExitBone', INI.parseAsciiString, null, 'm_exitBone'],
  ['ExitPitchRate', INI.parseAngularVelocityReal, null, 'm_exitPitchRate'],
  ['InitialPayload', MobNexusContainModuleData.parseInitialPayload, null, 0],
  ['HealthRegen%PerSec', INI.parseReal, null, 'm_healthRegen'],
  [null, null, null, 0],
]

export class MobNexusContain extends OpenContain implements TransportPassengerInterface {
  m_extraSlotsInUse = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new MobNexusContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getMobNexusContainModuleData(): MobNexusContainModuleData | null { return this.getModuleData() as MobNexusContainModuleData | null }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new MobNexusContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, MobNexusContainModuleData.buildFieldParse)
    return data
  }

  override getTransportPassengerInterface(): TransportPassengerInterface | null { return this }
  override getExtraSlotsInUse(): number { return this.m_extraSlotsInUse }

  override getContainMax(): number {
    const data = this.getMobNexusContainModuleData()
    return data ? data.m_slotCapacity : 0
  }

  /**
   * can this container contain this kind of object?
   * and, if checkCapacity is TRUE, does this container have enough space left to hold the given unit?
   */
  override isValidContainerFor(rider: Object | null, checkCapacity: boolean): boolean {
    // sanity
    if (!rider) return false

    //The point of this new code is to determine when something has a negative 1 contain max, to
    //look at the object inside of it to use that as the valid check. There is a case, when a
    //paratrooper (an infantry contained in a parachute). In this case, when we pass this object
    //to contain in a --- plane, we want to check the infantry, not the parachute.

    //Check if we are a fake container, and if so, get an object inside it to see what kind this object *is*.
    if (rider.getContain() && rider.getContain()!.isSpecialZeroSlotContainer()) {
      //Report the first thing inside it!
      const items = rider.getContain()!.getContainedItemsList()
      //Replace the object we are checking with the *first* object contained within it.
      if (items && items[0]) rider = items[0]
    }

    // extend functionality
    if (super.isValidContainerFor(rider, checkCapacity) === false) return false

    // only allied objects can be MobNexused.
    // order matters: we want to know if IT considers ME to be an ally (a reversal of the usual situation)
    if (rider.getRelationship(this.getObject()) !== Relationship.ALLIES) return false

    const mobNexusSlotCount = rider.getTransportSlotCount()

    // if 0, this object isn't MobNexusable.
    if (mobNexusSlotCount === 0) return false

    if (checkCapacity) {
      // getContainCount() is unsigned, and so are the sum and the comparison.
      return (this.m_extraSlotsInUse + this.getContainCount() + mobNexusSlotCount) >>> 0 <= this.getContainMax() >>> 0
    } else {
      return true
    }
  }

  /** object now contains 'rider' */
  override onContaining(rider: Object | null, wasSelected: boolean): void {
    super.onContaining(rider, wasSelected)

    // objects inside a MobNexus are held
    rider!.setDisabled(DisabledType.DISABLED_HELD)

    const mobNexusSlotCount = rider!.getTransportSlotCount()

    this.m_extraSlotsInUse = (this.m_extraSlotsInUse + (mobNexusSlotCount - 1)) | 0

    //
    // when we go from holding nothing to holding something we have a model condition
    // to visually show the change
    //
    if (this.getContainCount() === 1) {
      const draw = this.getObject()!.getDrawable()

      if (draw) draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_LOADED)
    }
  }

  /** object no longer contains 'rider' */
  override onRemoving(rider: Object | null): void {
    super.onRemoving(rider)

    // object is no longer held inside a MobNexus
    rider!.clearDisabled(DisabledType.DISABLED_HELD)

    const d = this.getMobNexusContainModuleData()!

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

    if (d.m_scatterNearbyOnExit) this.scatterToNearbyPosition(rider)

    const mobNexusSlotCount = rider!.getTransportSlotCount()
    this.m_extraSlotsInUse = (this.m_extraSlotsInUse - (mobNexusSlotCount - 1)) | 0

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
  }

  override onObjectCreated(): void {
    const self = this.getMobNexusContainModuleData()!

    const count = self.m_initialPayload.count
    const payloadTemplate = G.TheThingFactory!.findTemplate(self.m_initialPayload.name)
    const object = this.getObject()!

    for (let i = 0; i < count; i++) {
      //We are creating a MobNexus that comes with a initial payload, so add it now!

      const payload = G.TheThingFactory!.newObject(payloadTemplate, object.getControllingPlayer()!.getDefaultTeam())
      // A payload that does not fit stays in the world.
      if (object.getContain() && object.getContain()!.isValidContainerFor(payload, true)) object.getContain()!.addToContain(payload)
    }
  }

  /** called once per frame */
  override update(): UpdateSleepTime {
    const moduleData = this.getMobNexusContainModuleData()

    if (moduleData && moduleData.m_healthRegen) {
      const contain = this.getObject()!.getContain()
      if (contain) {
        //This MobNexus has a health regeneration value, so go through and heal all inside.
        const items = contain.getContainedItemsList()
        if (items) {
          // The original looks for a null behind the last one. The reference stops at the end of the list.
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

  /** All types can answer if they are free to exit or not, and you can ask about a specific guy or just exit anything in general */
  override reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType {
    if (specificObject === null) return ExitDoorType.DOOR_1 // I can, in general, exit people.

    // This is an override, not an extend.  I will check for game legality for
    // okaying the call to exitObjectViaDoor.
    const me = this.getObject()!

    // this is present solely for some MobNexuss to override, so that they can land before
    // allowing people to exit...
    const ai = me.getAIUpdateInterface()
    if (ai && ai.getAiFreeToExit(me) !== AIFreeToExitType.FREE_TO_EXIT) return ExitDoorType.DOOR_NONE_AVAILABLE

    // I can always kick people out if I am in the air, I know what I'm doing
    if (me.isUsingAirborneLocomotor()) return ExitDoorType.DOOR_1

    const myPosition = me.getPosition()
    if (!specificObject.getAIUpdateInterface()) return ExitDoorType.DOOR_NONE_AVAILABLE

    const hisLocomotor = specificObject.getAIUpdateInterface()!.getCurLocomotor()
    // He can't get to this spot naturally, so I can't force him there.  (amphib MobNexus)
    if (!G.TheAI!.pathfinder()!.validMovementTerrain(me.getLayer(), hisLocomotor, myPosition)) return ExitDoorType.DOOR_NONE_AVAILABLE

    return ExitDoorType.DOOR_1
  }

  override unreserveDoorForExit(exitDoor: ExitDoorType): void {}

  /** Will try to kick everybody out with game checks, and will return whether anyone made it */
  tryToEvacuate(exposeStealthedUnits: boolean): boolean {
    let exitedAnyone = false
    const list = this.getContainList()
    let it = 0
    while (it >= 0 && it < list.length) {
      // get the object
      const obj = list[it]!
      // the next one, since removal will pull this guy from the list somewhere else
      // and we might not actually kick anyone so we don't want to loop forever.
      const next = list[it + 1]

      const exitDoor = this.reserveDoorForExit(obj.getTemplate(), obj)
      if (exitDoor !== ExitDoorType.DOOR_NONE_AVAILABLE) {
        this.exitObjectViaDoor(obj, exitDoor)
        exitedAnyone = true

        if (obj.isKindOf(KindOfType.KINDOF_STEALTH_GARRISON) && exposeStealthedUnits) {
          const stealth = obj.getStealth()
          if (stealth) stealth.markAsDetected()
        }
      }

      it = next ? list.indexOf(next) : -1
    }
    return exitedAnyone
  }

  /** CRC - I like the word nexus */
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

    // extra slots in use
    xfer.xferInt(refTo(this, 'm_extraSlotsInUse'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
