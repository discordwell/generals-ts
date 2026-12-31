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

// Translated to TypeScript and changed: BaikonurLaunchPower.cpp and BaikonurLaunchPower.h.

import {
  type Coord3D, type FieldParse, G, INI, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, SpecialPowerModule, SpecialPowerModuleData, StaticNameKey,
  type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('BaikonurLaunchPower')

const dataFieldParse: readonly FieldParse<BaikonurLaunchPowerModuleData>[] = [
  ['DetonationObject', INI.parseAsciiString, null, 'm_detonationObject'],
  [null, null, null, 0],
]

export class BaikonurLaunchPowerModuleData extends SpecialPowerModuleData {
  m_detonationObject: string = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Triggers the beginning of the launch for the baikonur launch tower. This is used only by script to trigger the GLA end game. */
export class BaikonurLaunchPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BaikonurLaunchPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getBaikonurLaunchPowerModuleData(): BaikonurLaunchPowerModuleData { return this.getModuleData() as BaikonurLaunchPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BaikonurLaunchPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, BaikonurLaunchPowerModuleData.buildFieldParse)
    return data
  }

  override doSpecialPower(commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPower(commandOptions)

    this.getObject()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_OPENING)
  }

  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    const data = this.getBaikonurLaunchPowerModuleData()

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtLocation(loc, angle, commandOptions)

    // Create the detonation
    const thing = G.TheThingFactory!.findTemplate(data.m_detonationObject)
    if (thing) {
      const detonation = G.TheThingFactory!.newObject(thing, this.getObject()!.getTeam())
      if (detonation) detonation.setPosition(loc)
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
