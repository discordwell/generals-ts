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

// Translated to TypeScript and changed: DieModule.cpp and DieModule.h.

import {
  BehaviorModule, BehaviorModuleData, DEATH_TYPE_FLAGS_ALL, type DamageInfo, type FieldParse, INI, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type Object, ObjectStatusMaskType, type Thing,
  VETERANCY_LEVEL_FLAGS_ALL, type Xfer, getDeathTypeFlag, getVeterancyLevelFlag, ref,
} from './all.ts'

export abstract class DieModuleInterface {
  abstract onDie(damageInfo: DamageInfo | null): void
}

const DieMuxData_dataFieldParse: readonly FieldParse<DieMuxData>[] = [
  ['DeathTypes', INI.parseDeathTypeFlags, null, 'm_deathTypes'],
  ['VeterancyLevels', INI.parseVeterancyLevelFlags, null, 'm_veterancyLevels'],
  ['ExemptStatus', ObjectStatusMaskType.parseFromINI, null, 'm_exemptStatus'],
  ['RequiredStatus', ObjectStatusMaskType.parseFromINI, null, 'm_requiredStatus'],
  [null, null, null, 0],
]

/** does NOT inherit from ModuleData. */
export class DieMuxData {
  m_deathTypes = DEATH_TYPE_FLAGS_ALL
  m_veterancyLevels = VETERANCY_LEVEL_FLAGS_ALL
  /** die module is ignored if any of these status bits are set */
  m_exemptStatus = new ObjectStatusMaskType()
  /** die module is ignored if any of these status bits are clear */
  m_requiredStatus = new ObjectStatusMaskType()

  static getFieldParse(): readonly FieldParse<DieMuxData>[] {
    return DieMuxData_dataFieldParse
  }

  isDieApplicable(obj: Object | null, damageInfo: DamageInfo | null): boolean {
    // wrong death type? punt
    if (!getDeathTypeFlag(this.m_deathTypes, damageInfo!.in.m_deathType)) return false

    // wrong vet level? punt
    if (!getVeterancyLevelFlag(this.m_veterancyLevels, obj!.getVeterancyLevel())) return false

    // all 'exempt' bits must be clear for us to run.
    if (this.m_exemptStatus.any() && obj!.getStatusBits().testForAny(this.m_exemptStatus)) return false

    // all 'required' bits must be set for us to run.
    // But only if we have a required status to check
    if (this.m_requiredStatus.any() && !obj!.getStatusBits().testForAll(this.m_requiredStatus)) return false

    return true
  }
}

export class DieModuleData extends BehaviorModuleData {
  m_dieMuxData = new DieMuxData()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
    p.add(DieMuxData.getFieldParse(), 'm_dieMuxData')
  }

  isDieApplicable(obj: Object | null, damageInfo: DamageInfo | null): boolean { return this.m_dieMuxData.isDieApplicable(obj, damageInfo) }
}

/** OBJECT DIE MODULE base class */
export abstract class DieModule extends BehaviorModule implements DieModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  getDieModuleData(): DieModuleData { return this.getModuleData() as DieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DieModuleData()
    if (ini) ini.initFromINIMultiProc(data, DieModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_DIE }

  override getDie(): DieModuleInterface | null { return this }

  abstract onDie(damageInfo: DamageInfo | null): void

  isDieApplicable(damageInfo: DamageInfo | null): boolean { return this.getDieModuleData().isDieApplicable(this.getObject(), damageInfo) }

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
