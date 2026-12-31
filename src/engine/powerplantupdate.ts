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

// Translated to TypeScript and changed: PowerPlantUpdate.cpp and PowerPlantUpdate.h.

import {
  type FieldParse, INI, MAKE_MODELCONDITION_MASK, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule,
  UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('PowerPlantUpdate')

const { MODELCONDITION_POWER_PLANT_UPGRADING, MODELCONDITION_POWER_PLANT_UPGRADED } = ModelConditionFlagType
const MODELCONDITION_MASK_POWER_PLANT = MAKE_MODELCONDITION_MASK(MODELCONDITION_POWER_PLANT_UPGRADING, MODELCONDITION_POWER_PLANT_UPGRADED)

const dataFieldParse: readonly FieldParse<PowerPlantUpdateModuleData>[] = [
  ['RodsExtendTime', INI.parseDurationUnsignedInt, null, 'm_rodsExtendTime'],
  [null, null, null, 0],
]

export class PowerPlantUpdateModuleData extends UpdateModuleData {
  /** in frames, time it takes the rods to be built */
  m_rodsExtendTime = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export abstract class PowerPlantUpdateInterface {
  abstract extendRods(extend: boolean): void
}

/** The control rods of a power plant: only how it looks. */
export class PowerPlantUpdate extends UpdateModule implements PowerPlantUpdateInterface {
  /** TRUE when extend is all done */
  m_extended = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PowerPlantUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getPowerPlantUpdateModuleData(): PowerPlantUpdateModuleData { return this.getModuleData() as PowerPlantUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new PowerPlantUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, PowerPlantUpdateModuleData.buildFieldParse)
    return data
  }

  override getPowerPlantUpdateInterface(): PowerPlantUpdateInterface | null { return this }

  extendRods(extend: boolean): void {
    if (extend) {
      if (!this.m_extended) {
        const modData = this.getPowerPlantUpdateModuleData()

        // set the model condition for radar extension
        const draw = this.getObject()!.getDrawable()
        if (draw) draw.setModelConditionState(MODELCONDITION_POWER_PLANT_UPGRADING)

        this.m_extended = true
        this.setWakeFrame(this.getObject(), UPDATE_SLEEP(modData.m_rodsExtendTime))
      }
    } else {
      // they de-extend instantly.
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.clearModelConditionFlags(MODELCONDITION_MASK_POWER_PLANT)

      this.m_extended = false
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
    }
  }

  override update(): UpdateSleepTime {
    // remove the extending condition and set the extened condition
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.clearAndSetModelConditionState(MODELCONDITION_POWER_PLANT_UPGRADING, MODELCONDITION_POWER_PLANT_UPGRADED)

    this.m_extended = true
    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferBool(refTo(this, 'm_extended'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
