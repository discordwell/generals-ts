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

// Translated to TypeScript and changed: CashBountyPower.cpp and CashBountyPower.h.

import {
  type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, SpecialPowerModule, SpecialPowerModuleData, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('CashBountyPower')

const dataFieldParse: readonly FieldParse<CashBountyPowerModuleData>[] = [
  ['Bounty', INI.parsePercentToReal, null, 'm_defaultBounty'],
  [null, null, null, 0],
]

export class CashBountyPowerModuleData extends SpecialPowerModuleData {
  m_defaultBounty: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class CashBountyPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CashBountyPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCashBountyPowerModuleData(): CashBountyPowerModuleData { return this.getModuleData() as CashBountyPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CashBountyPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, CashBountyPowerModuleData.buildFieldParse)
    return data
  }

  override onObjectCreated(): void {
    const controller = this.getObject()!.getControllingPlayer()
    if (controller && controller.hasScience(this.getRequiredScience())) {
      const bounty = this.findBounty()
      if (bounty > controller.getCashBounty()) controller.setCashBounty(bounty)
    }
  }

  findBounty(): number {
    return this.getCashBountyPowerModuleData().m_defaultBounty
  }

  /** This is called when you are a finished game object */
  override onSpecialPowerCreation(): void {
    super.onSpecialPowerCreation()

    const controller = this.getObject()!.getControllingPlayer()
    if (controller) {
      const bounty = this.findBounty()
      if (bounty > controller.getCashBounty()) controller.setCashBounty(bounty)
    }
  }

  override doSpecialPower(commandOptions: number): void {}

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
