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

// Translated to TypeScript and changed: HelixContain.cpp and HelixContain.h.

import {
  BodyDamageType, ContainModuleInterface, Coord3D, type DamageInfo, DisabledType, type FieldParse, G, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object,
  ObjectID, ObjectStatusTypes, type OpenContain, type Player, type Ref, StaticNameKey, type Thing, TransportContain, TransportContainModuleData, type UpdateSleepTime, WeaponBonusConditionType, type Xfer,
  ref, refTo,
} from './all.ts'

const fround = Math.fround

const { INVALID_ID } = ObjectID
const { KINDOF_PORTABLE_STRUCTURE } = KindOfType

const nk = new StaticNameKey('HelixContain')

export class HelixContainModuleData extends TransportContainModuleData {
  m_payloadTemplateNameData: string[] = []
  m_drawPips = true

  static override buildFieldParse(p: MultiIniFieldParse): void {
    TransportContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<HelixContainModuleData>[] = [
  ['PayloadTemplateName', INI.parseAsciiStringVectorAppend, null, 'm_payloadTemplateNameData'],
  ['ShouldDrawPips', INI.parseBool, null, 'm_drawPips'],
  [null, null, null, 0],
]

const firePos = new Coord3D()

/** A transport with one portable structure on it, which is not in the list of what it contains */
export class HelixContain extends TransportContain {
  m_portableStructureID: ObjectID = INVALID_ID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_payloadCreated = false
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HelixContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getHelixContainModuleData(): HelixContainModuleData | null { return this.getModuleData() as HelixContainModuleData | null }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HelixContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, HelixContainModuleData.buildFieldParse)
    return data
  }

  override asOpenContain(): OpenContain | null { return this } // treat as open container
  override isHealContain(): boolean { return false } // true when container only contains units while healing (not a transport!)
  override isTunnelContain(): boolean { return false }
  override isImmuneToClearBuildingAttacks(): boolean { return true }
  override isSpecialOverlordStyleContainer(): boolean { return true }

  override getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean {
    if (this.getHelixContainModuleData()!.m_drawPips === false) {
      numTotal.value = 0
      numFull.value = 0
      return false
    }

    return ContainModuleInterface.prototype.getContainerPipsToShow.call(this, numTotal, numFull)
  }

  override onObjectCreated(): void {
    HelixContain.prototype.createPayload.call(this)
  }

  /** called once per frame */
  override update(): UpdateSleepTime {
    const portable = this.getPortableStructure()
    if (portable) {
      portable.setPosition(this.getObject()!.getPosition())
      portable.setOrientation(this.getObject()!.getOrientation())
    }

    return super.update() // extend base
  }

  override redeployOccupants(): void {
    const pos = this.getObject()!.getPosition()!
    const x = pos.x
    const y = pos.y
    const z = fround(pos.z + 8)

    for (const rider of this.m_containList) {
      if (rider) {
        // set anew for each, since a rider with riders of his own could come back here
        firePos.set_Real_Real_Real(x, y, z)
        rider.setPosition(firePos)
      }
    }
  }

  override createPayload(): void {
    const self = this.getHelixContainModuleData()!

    // Any number of different passengers can be loaded here at init time
    const object = this.getObject()!
    const contain = object.getContain()
    if (contain) {
      contain.enableLoadSounds(false)

      for (const iter of self.m_payloadTemplateNameData) {
        const temp = G.TheThingFactory!.findTemplate(iter)
        if (temp) {
          const payload = G.TheThingFactory!.newObject(temp, object.getTeam())

          // A payload that does not fit stays in the world.
          if (contain.isValidContainerFor(payload, true)) contain.addToContain(payload)
        }
      }

      contain.enableLoadSounds(true)
    }

    this.m_payloadCreated = true
  }

  /** state change callback */
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {
    // Need to apply state change to the portable structure
    const portable = this.getPortableStructure()
    if (newState !== BodyDamageType.BODY_RUBBLE && portable) portable.getBodyModule()!.setDamageState(newState)
  }

  getPortableStructure(): Object | null {
    return G.TheGameLogic!.findObjectByID(this.m_portableStructureID)
  }

  /** the die callback */
  override onDie(damageInfo: DamageInfo | null): void {
    const portable = this.getPortableStructure()
    if (portable) portable.kill()

    super.onDie(damageInfo) //extend base class
  }

  /** Last possible moment cleanup */
  override onDelete(): void {
    const portable = this.getPortableStructure()
    if (portable) G.TheGameLogic!.destroyObject(portable)

    super.onDelete()
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    // Need to setteam() the portable structure, that's all;
    const portable = this.getPortableStructure()
    if (portable) portable.setTeam(newOwner!.getDefaultTeam())
  }

  /** The part of AddToContain that inheritors can override (Can't do whole thing because of all the private stuff involved) */
  override addToContainList(obj: Object | null): void {
    if (obj!.isKindOf(KINDOF_PORTABLE_STRUCTURE) && this.m_portableStructureID === INVALID_ID) {
      this.m_portableStructureID = obj!.getID()
      obj!.friend_setContainedBy(this.getObject()) //fool portable into thinking my object is his container
    } else super.addToContainList(obj)
  }

  /** add 'obj' to contain list */
  override addToContain(obj: Object | null): void {
    // As in the reference, without the search for an earlier portable structure to destroy: there is none when the ID is INVALID_ID.
    if (obj!.isKindOf(KINDOF_PORTABLE_STRUCTURE) && this.m_portableStructureID === INVALID_ID) {
      this.m_portableStructureID = obj!.getID()
      obj!.friend_setContainedBy(this.getObject()) //fool portable into thinking my object is his container
    } else super.addToContain(obj)
  }

  /** remove 'obj' from contain list */
  override removeFromContain(obj: Object | null, exposeStealthUnits = false): void {
    if (obj!.isKindOf(KINDOF_PORTABLE_STRUCTURE) && obj!.getID() === this.m_portableStructureID) {
      const portable = this.getPortableStructure()
      if (portable) this.m_portableStructureID = INVALID_ID
    } else {
      super.removeFromContain(obj, exposeStealthUnits)
    }
  }

  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean {
    if (obj!.isKindOf(KINDOF_PORTABLE_STRUCTURE) && INVALID_ID === this.m_portableStructureID) return true

    return super.isValidContainerFor(obj, checkCapacity)
  }

  /** Damn.  The draw order dependency bug for riders means that our draw module needs to cheat to get around it. */
  override friend_getRider(): Object | null {
    if (this.m_portableStructureID !== INVALID_ID) {
      const portableAsRider = G.TheGameLogic!.findObjectByID(this.m_portableStructureID)
      return portableAsRider
    }

    return null
  }

  /** Does this type of Contain Visibly enclose its contents? */
  override isEnclosingContainerFor(obj: Object | null): boolean {
    if (this.m_portableStructureID === obj!.getID()) {
      const portableAsRider = G.TheGameLogic!.findObjectByID(this.m_portableStructureID)
      if (portableAsRider === obj) return false
    }

    return super.isEnclosingContainerFor(obj)
  }

  /** if my object gets selected, then my visible passengers should, too */
  override clientVisibleContainedFlashAsSelected(): void {
    if (this.m_portableStructureID !== INVALID_ID) {
      const portable = this.getPortableStructure()
      if (portable && portable.isKindOf(KINDOF_PORTABLE_STRUCTURE)) {
        const draw = portable.getDrawable()
        if (draw) draw.flashAsSelected() //WOW!
      }
    }
  }

  /** Hey, can I shoot out of this container? */
  override isPassengerAllowedToFire(id: ObjectID = INVALID_ID): boolean {
    // WHETHER WE ARE ALLOWED TO FIRE DEPENDS ON WHO WE ARE
    // PASSENGERS (PROPER) MAY ONLY IF THE FLAG IS TRUE
    // RIDERS ARE ALWAYS ALLOWED TO FIRE (GATTLING CANNONS)

    // nested containment voids firing, always
    if (this.getObject() && this.getObject()!.getContainedBy()) return false

    if (this.m_portableStructureID !== INVALID_ID && this.m_portableStructureID === id) return true
    else {
      const rider = G.TheGameLogic!.findObjectByID(id)
      if (rider && rider.isKindOf(KindOfType.KINDOF_INFANTRY)) return super.isPassengerAllowedToFire(id) //extend
    }

    return false
  }

  override onContaining(obj: Object | null, wasSelected: boolean): void {
    // extend base class
    super.onContaining(obj, wasSelected)

    // give the object a garrisoned version of its weapon
    obj!.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_GARRISONED)
    obj!.setDisabled(DisabledType.DISABLED_HELD)

    if (obj!.isKindOf(KINDOF_PORTABLE_STRUCTURE) && this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
      const myStealth = obj!.getStealth()
      if (myStealth) {
        myStealth.receiveGrant(true)
        // note to anyone... once stealth is granted to this gattlingcannon ( or such )
        // let its own stealthupdate govern the allowedtostealth cases
        // a portable structure never gets removed, so...
      }
    }
  }

  override onRemoving(obj: Object | null): void {
    // extend base class
    super.onRemoving(obj)

    // give the object back a regular weapon
    obj!.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_GARRISONED)
    obj!.clearDisabled(DisabledType.DISABLED_HELD)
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
    const currentVersion = 2
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) xfer.xferObjectID(refTo(this, 'm_portableStructureID'))

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
