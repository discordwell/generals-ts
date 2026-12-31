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

// Translated to TypeScript and changed: FireWeaponPower.cpp and FireWeaponPower.h.

import {
  CommandSourceType, type Coord3D, type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, SpecialPowerModule, SpecialPowerModuleData,
  StaticNameKey, type Thing, WhichTurretType, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('FireWeaponPower')

const dataFieldParse: readonly FieldParse<FireWeaponPowerModuleData>[] = [
  ['MaxShotsToFire', INI.parseUnsignedInt, null, 'm_maxShotsToFire'],
  [null, null, null, 0],
]

export class FireWeaponPowerModuleData extends SpecialPowerModuleData {
  m_maxShotsToFire: number = 1

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Simply loads and fires a specific weapon controlled by a superweapon timer. */
export class FireWeaponPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FireWeaponPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFireWeaponPowerModuleData(): FireWeaponPowerModuleData { return this.getModuleData() as FireWeaponPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FireWeaponPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, FireWeaponPowerModuleData.buildFieldParse)
    return data
  }

  override doSpecialPower(commandOptions: number): void {
    const self = this.getObject()!
    const data = this.getFireWeaponPowerModuleData()

    if (self.isDisabled()) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPower(commandOptions)

    self.reloadAllAmmo(true)

    const ai = self.getAI()
    if (ai) {
      // Electronic Arts' code gives NULL for the position, which crashes. The reference gives this one.
      ai.aiAttackPosition(self.getPosition(), data.m_maxShotsToFire | 0, CommandSourceType.CMD_FROM_AI)

      // Order any turrets to attack as well.
      for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) ai.setTurretTargetPosition(i as WhichTurretType, self.getPosition())
    }
  }

  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    const self = this.getObject()!
    const data = this.getFireWeaponPowerModuleData()

    if (self.isDisabled()) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtLocation(loc, angle, commandOptions)

    self.reloadAllAmmo(true)

    const ai = self.getAI()
    if (ai) {
      ai.aiAttackPosition(loc, data.m_maxShotsToFire | 0, CommandSourceType.CMD_FROM_AI)

      // Order any turrets to attack as well.
      for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) ai.setTurretTargetPosition(i as WhichTurretType, loc)
    }
  }

  override doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void {
    const self = this.getObject()!
    const data = this.getFireWeaponPowerModuleData()

    if (self.isDisabled()) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtObject(obj, commandOptions)

    self.reloadAllAmmo(true)

    const ai = self.getAI()
    if (ai) {
      ai.aiAttackObject(obj, data.m_maxShotsToFire | 0, CommandSourceType.CMD_FROM_AI)

      // Order any turrets to attack as well.
      for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) ai.setTurretTargetObject(i as WhichTurretType, obj)
    }
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
