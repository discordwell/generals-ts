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

// Translated to TypeScript and changed: VeterancyGainCreate.cpp and VeterancyGainCreate.h.

import {
  CreateModule, CreateModuleData, type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ScienceType, StaticNameKey, type Thing, TheVeterancyNames, VeterancyLevel,
  type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('VeterancyGainCreate')

const dataFieldParse: readonly FieldParse<VeterancyGainCreateModuleData>[] = [
  ['StartingLevel', INI.parseIndexList, TheVeterancyNames, 'm_startingLevel'],
  ['ScienceRequired', INI.parseScience, null, 'm_scienceRequired'],
  [null, null, null, 0],
]

export class VeterancyGainCreateModuleData extends CreateModuleData {
  /** Level to set Object at */
  m_startingLevel: VeterancyLevel = VeterancyLevel.LEVEL_REGULAR
  /** The science you must have to trigger this */
  m_scienceRequired: ScienceType = ScienceType.SCIENCE_INVALID

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CreateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** On creation, will set Object's veterancy level if required Science is present. */
export class VeterancyGainCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new VeterancyGainCreate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getVeterancyGainCreateModuleData(): VeterancyGainCreateModuleData { return this.getModuleData() as VeterancyGainCreateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new VeterancyGainCreateModuleData()
    if (ini) ini.initFromINIMultiProc(data, VeterancyGainCreateModuleData.buildFieldParse)
    return data
  }

  override onCreate(): void {
    // When produced normally, this Object will ask the Player if the correct Science is known for it
    // to set its level to the given level

    const md = this.getVeterancyGainCreateModuleData()
    const myPlayer = this.getObject()!.getControllingPlayer()
    if (myPlayer && (md.m_scienceRequired === ScienceType.SCIENCE_INVALID || myPlayer.hasScience(md.m_scienceRequired))) {
      const myExp = this.getObject()!.getExperienceTracker()
      if (myExp && myExp.isTrainable()) {
        // srj sez: use "setMin" here so that we never lose levels
        myExp.setMinVeterancyLevel(md.m_startingLevel) // sVL can override isTrainable, but this module should not.
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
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
