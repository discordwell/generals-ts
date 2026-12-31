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

// Translated to TypeScript and changed: RadiusDecalUpdate.cpp and RadiusDecalUpdate.h.

import {
  type Coord3D, type FieldParse, type INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, RadiusDecal, type RadiusDecalTemplate, StaticNameKey, type Thing, UpdateModule, UpdateModuleData,
  UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('RadiusDecalUpdate')

export class RadiusDecalUpdateModuleData extends UpdateModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<RadiusDecalUpdateModuleData>[] = [
  [null, null, null, 0],
]

export class RadiusDecalUpdate extends UpdateModule {
  m_deliveryDecal = new RadiusDecal()
  m_killWhenNoLongerAttacking = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_deliveryDecal.clear()
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    this.m_deliveryDecal.clear()
    this.m_deliveryDecal.destroy()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new RadiusDecalUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getRadiusDecalUpdateModuleData(): RadiusDecalUpdateModuleData {
    return this.getModuleData() as RadiusDecalUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RadiusDecalUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, RadiusDecalUpdateModuleData.buildFieldParse)
    return data
  }

  createRadiusDecal(tmpl: RadiusDecalTemplate, radius: number, pos: Coord3D): void {
    this.m_deliveryDecal.clear()
    tmpl.createRadiusDecal(pos, radius, this.getObject()!.getControllingPlayer(), this.m_deliveryDecal)
    this.setWakeFrame(this.getObject(), this.m_deliveryDecal.isEmpty() ? UpdateSleepTime.UPDATE_SLEEP_FOREVER : UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  killWhenNoLongerAttacking(v: boolean): void { this.m_killWhenNoLongerAttacking = v }

  killRadiusDecal(): void {
    this.m_deliveryDecal.clear()
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override update(): UpdateSleepTime {
    if (this.m_killWhenNoLongerAttacking && !this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)) {
      this.m_deliveryDecal.clear()
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }

    this.m_deliveryDecal.update()
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    this.m_deliveryDecal.xferRadiusDecal(xfer)

    xfer.xferBool(refTo(this, 'm_killWhenNoLongerAttacking'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
