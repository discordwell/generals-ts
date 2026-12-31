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

// Translated to TypeScript and changed: FireSpreadUpdate.cpp and FireSpreadUpdate.h.

import {
  DistanceCalculationType, type FieldParse, type FlammableUpdate, G, GameLogicRandomValue, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectCreationList,
  ObjectStatusTypes, PartitionFilter, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('FireSpreadUpdate')
const key_FlammableUpdate = new StaticNameKey('FlammableUpdate')

/** This is a one sided query, as in I am not checking for "Flammable By Me", I'm simply testing for a property */
class PartitionFilterFlammable extends PartitionFilter {
  override allow(objOther: Object | null): boolean {
    // It must be burnable in general, and burnable now
    const fu = objOther!.findUpdateModule(key_FlammableUpdate.key()) as FlammableUpdate | null
    if (fu === null) return false

    if (!fu.wouldIgnite()) return false

    return true
  }
}
const filters = [new PartitionFilterFlammable()]

const dataFieldParse: readonly FieldParse<FireSpreadUpdateModuleData>[] = [
  ['OCLEmbers', INI.parseObjectCreationList, null, 'm_oclEmbers'],
  ['MinSpreadDelay', INI.parseDurationUnsignedInt, null, 'm_minSpreadTryDelayData'],
  ['MaxSpreadDelay', INI.parseDurationUnsignedInt, null, 'm_maxSpreadTryDelayData'],
  ['SpreadTryRange', INI.parseReal, null, 'm_spreadTryRange'],
  [null, null, null, 0],
]

export class FireSpreadUpdateModuleData extends UpdateModuleData {
  m_oclEmbers: ObjectCreationList | null = null
  m_minSpreadTryDelayData = 0
  m_maxSpreadTryDelayData = 0
  m_spreadTryRange = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Update looks for ::Aflame and explicitly ignites someone nearby if set */
export class FireSpreadUpdate extends UpdateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FireSpreadUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFireSpreadUpdateModuleData(): FireSpreadUpdateModuleData { return this.getModuleData() as FireSpreadUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FireSpreadUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, FireSpreadUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const d = this.getFireSpreadUpdateModuleData()
    const me = this.getObject()!

    if (!me.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_AFLAME)) return UpdateSleepTime.UPDATE_SLEEP_FOREVER // not on fire -- sleep forever

    ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(d.m_oclEmbers, this.getObject(), null)

    if (d.m_spreadTryRange !== 0) {
      // This will spread fire explicitly
      const objectToLight = G.ThePartitionManager!.getClosestObject(this.getObject(), d.m_spreadTryRange, DistanceCalculationType.FROM_CENTER_3D, filters)
      if (objectToLight) {
        const fu = objectToLight.findUpdateModule(key_FlammableUpdate.key()) as FlammableUpdate | null
        if (fu) fu.tryToIgnite()
      }
    }

    return UPDATE_SLEEP(this.calcNextSpreadDelay())
  }

  startFireSpreading(): void {
    if (!this.getObject()!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_AFLAME)) return // sorry, must be on fire

    this.setWakeFrame(this.getObject(), UPDATE_SLEEP(this.calcNextSpreadDelay()))
  }

  calcNextSpreadDelay(): number {
    const d = this.getFireSpreadUpdateModuleData()
    let delay = GameLogicRandomValue(d.m_minSpreadTryDelayData, d.m_maxSpreadTryDelayData) >>> 0
    if (delay < 1) delay = 1
    return delay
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
