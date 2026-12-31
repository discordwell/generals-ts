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

// Translated to TypeScript and changed: CreateObjectDie.cpp and CreateObjectDie.h.

import {
  DamageInfo, DamageType, DieModule, DieModuleData, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, ObjectID, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CreateObjectDie')

const dataFieldParse: readonly FieldParse<CreateObjectDieModuleData>[] = [
  ['CreationList', INI.parseObjectCreationList, null, 'm_ocl'],
  ['TransferPreviousHealth', INI.parseBool, null, 'm_transferPreviousHealth'],
  [null, null, null, 0],
]

export class CreateObjectDieModuleData extends DieModuleData {
  /** object creation list to make */
  m_ocl: ObjectCreationList | null = null
  /** Transfers previous health before death to the new object created. */
  m_transferPreviousHealth = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** When this object dies, create another object in its place */
export class CreateObjectDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CreateObjectDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCreateObjectDieModuleData(): CreateObjectDieModuleData { return this.getModuleData() as CreateObjectDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CreateObjectDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, CreateObjectDieModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    const data = this.getCreateObjectDieModuleData()
    if (!this.isDieApplicable(damageInfo)) return

    const damageDealer = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)

    const newObject = ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(data.m_ocl, this.getObject(), damageDealer)

    // If we're transferring previous health, we're transferring the last known
    // health before we died. In the case of the sneak attack tunnel network, it
    // is killed after the lifetime update expires.
    if (newObject && data.m_transferPreviousHealth) {
      // Convert old health to new health.
      const oldObject = this.getObject()!
      const oldBody = oldObject.getBodyModule()
      const newBody = newObject.getBodyModule()
      if (oldBody && newBody) {
        // First transfer subdual damage
        const damInfo = new DamageInfo()
        const subdualDamageAmount = oldBody.getCurrentSubdualDamageAmount()
        if (subdualDamageAmount > 0) {
          damInfo.in.m_amount = subdualDamageAmount
          damInfo.in.m_damageType = DamageType.DAMAGE_SUBDUAL_UNRESISTABLE
          damInfo.in.m_sourceID = ObjectID.INVALID_ID
          newBody.attemptDamage(damInfo)
        }

        // Now transfer the previous health from the old object to the new.
        damInfo.in.m_amount = fround(oldBody.getMaxHealth() - oldBody.getPreviousHealth())
        damInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
        damInfo.in.m_sourceID = oldBody.getLastDamageInfo()!.in.m_sourceID
        if (damInfo.in.m_amount > 0) {
          newBody.attemptDamage(damInfo)
        }
      }

      // Transfer attackers.
      for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
        const ai = obj.getAI()
        if (!ai) continue

        ai.transferAttack(oldObject.getID(), newObject.getID())
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
