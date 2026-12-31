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

// Translated to TypeScript and changed: InstantDeathBehavior.cpp and InstantDeathBehavior.h.

import {
  type DamageInfo, DieModule, DieModuleData, FXList, type FieldParse, G, GameLogicRandomValue, type INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList,
  StaticNameKey, type Thing, type WeaponTemplate, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('InstantDeathBehavior')

function parseFX(ini: INI, self: InstantDeathBehaviorModuleData): void {
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const fxl = G.TheFXListStore!.findFXList(token) // could be null! this is OK!
    self.m_fx.push(fxl)
  }
}

function parseOCL(ini: INI, self: InstantDeathBehaviorModuleData): void {
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const ocl = G.TheObjectCreationListStore!.findObjectCreationList(token) // could be null! this is OK!
    self.m_ocls.push(ocl)
  }
}

function parseWeapon(ini: INI, self: InstantDeathBehaviorModuleData): void {
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    const wt = G.TheWeaponStore!.findWeaponTemplate(token) // could be null! this is OK!
    self.m_weapons.push(wt)
  }
}

const dataFieldParse: readonly FieldParse<InstantDeathBehaviorModuleData>[] = [
  ['FX', parseFX, null, 0],
  ['OCL', parseOCL, null, 0],
  ['Weapon', parseWeapon, null, 0],
  [null, null, null, 0],
]

export class InstantDeathBehaviorModuleData extends DieModuleData {
  m_fx: (FXList | null)[] = []
  m_ocls: (ObjectCreationList | null)[] = []
  m_weapons: (WeaponTemplate | null)[] = []

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class InstantDeathBehavior extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new InstantDeathBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getInstantDeathBehaviorModuleData(): InstantDeathBehaviorModuleData { return this.getModuleData() as InstantDeathBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new InstantDeathBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, InstantDeathBehaviorModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return

    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) {
      // has another AI already handled us. (hopefully another InstantDeathBehavior)
      if (ai.isAiInDeadState()) return
      ai.markAsDead()
    }

    const d = this.getInstantDeathBehaviorModuleData()

    let listSize = d.m_fx.length
    if (listSize > 0) {
      const idx = GameLogicRandomValue(0, listSize - 1)
      const fxl = d.m_fx[idx]!
      FXList.doFXObj(fxl, this.getObject(), null)
    }

    listSize = d.m_ocls.length
    if (listSize > 0) {
      const idx = GameLogicRandomValue(0, listSize - 1)
      const ocl = d.m_ocls[idx]!
      ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(ocl, this.getObject(), null)
    }

    listSize = d.m_weapons.length
    if (listSize > 0) {
      const idx = GameLogicRandomValue(0, listSize - 1)
      const wt = d.m_weapons[idx]
      if (wt) G.TheWeaponStore!.createAndFireTempWeapon(wt, this.getObject(), this.getObject()!.getPosition())
    }

    G.TheGameLogic!.destroyObject(this.getObject())
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
