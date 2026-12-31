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

// Translated to TypeScript and changed: HiveStructureBody.cpp and HiveStructureBody.h.

import {
  type DamageInfo, DamageTypeFlags, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, StructureBody, StructureBodyModuleData, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('HiveStructureBody')

const dataFieldParse: readonly FieldParse<HiveStructureBodyModuleData>[] = [
  ['PropagateDamageTypesToSlavesWhenExisting', INI.parseDamageTypeFlags, null, 'm_damageTypesToPropagateToSlaves'],
  ['SwallowDamageTypesIfSlavesNotExisting', INI.parseDamageTypeFlags, null, 'm_damageTypesToSwallow'],
  [null, null, null, 0],
]

export class HiveStructureBodyModuleData extends StructureBodyModuleData {
  m_damageTypesToPropagateToSlaves = new DamageTypeFlags()
  /** A subset of the damage types to propagate. Do not take them ourselves */
  m_damageTypesToSwallow = new DamageTypeFlags()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    StructureBodyModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Gives certain damage types to its slaves or riders. If there are none, the structure takes the damage. */
export class HiveStructureBody extends StructureBody {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HiveStructureBody(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  getHiveStructureBodyModuleData(): HiveStructureBodyModuleData { return this.getModuleData() as HiveStructureBodyModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HiveStructureBodyModuleData()
    if (ini) ini.initFromINIMultiProc(data, HiveStructureBodyModuleData.buildFieldParse)
    return data
  }

  override attemptDamage(damageInfo: DamageInfo): void {
    const data = this.getHiveStructureBodyModuleData()
    const hive = this.getObject()!

    if (data.m_damageTypesToPropagateToSlaves.test(damageInfo.in.m_damageType)) {
      // We have the right type of damage types incoming to propagate to slaves. Do we have slaves?
      const spawnInterface = hive.getSpawnBehaviorInterface()
      if (spawnInterface) {
        // We found the spawn interface, now get some slaves!
        const shooter = G.TheGameLogic!.findObjectByID(damageInfo.in.m_sourceID)
        if (shooter) {
          const slave = spawnInterface.getClosestSlave(shooter.getPosition())
          if (slave) {
            // Propagate damage and return!
            slave.attemptDamage(damageInfo)
            return
          } else if (data.m_damageTypesToSwallow.test(damageInfo.in.m_damageType)) {
            // no slave to give to, so eat it
            damageInfo.out.m_actualDamageDealt = 0
            damageInfo.out.m_actualDamageClipped = 0
            damageInfo.out.m_noEffect = true
            return
          }
        }
      } else if (hive.getContain()) {
        const contain = hive.getContain()!
        const shooter = G.TheGameLogic!.findObjectByID(damageInfo.in.m_sourceID)
        if (shooter) {
          const rider = contain.getClosestRider(shooter.getPosition())
          if (rider) {
            // Propagate damage and return!
            rider.attemptDamage(damageInfo)
            return
          } else if (data.m_damageTypesToSwallow.test(damageInfo.in.m_damageType)) {
            // no slave to give to, so eat it
            damageInfo.out.m_actualDamageDealt = 0
            damageInfo.out.m_actualDamageClipped = 0
            damageInfo.out.m_noEffect = true
            return
          }
        }
      }
    }

    // Nothing to propagate (either different damage type or no slaves), so damage me instead!
    super.attemptDamage(damageInfo)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
