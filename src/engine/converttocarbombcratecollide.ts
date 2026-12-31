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

// Translated to TypeScript and changed: ConvertToCarBombCrateCollide.cpp and ConvertToCarBombCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, FXList, type FieldParse, G, INI, KindOfType, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusTypes, StaticNameKey,
  type Thing, WeaponSetFlags, WeaponSetType, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('ConvertToCarBombCrateCollide')

const flags = new WeaponSetFlags()
flags.set(WeaponSetType.WEAPONSET_CARBOMB)

const dataFieldParse: readonly FieldParse<ConvertToCarBombCrateCollideModuleData>[] = [
  ['FXList', INI.parseFXList, null, 'm_fxList'],
  [null, null, null, 0],
]

export class ConvertToCarBombCrateCollideModuleData extends CrateCollideModuleData {
  m_rangeOfEffect = 0
  m_fxList: FXList | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class ConvertToCarBombCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ConvertToCarBombCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getConvertToCarBombCrateCollideModuleData(): ConvertToCarBombCrateCollideModuleData { return this.getModuleData() as ConvertToCarBombCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ConvertToCarBombCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, ConvertToCarBombCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isRailroad(): boolean { return false }
  override isCarBombCrateCollide(): boolean { return true }

  override isValidToExecute(other: Object | null): boolean {
    if (!super.isValidToExecute(other)) return false

    if (other!.isEffectivelyDead()) return false

    // Can't make carbombs out of planes and boats!
    if (other!.isKindOf(KindOfType.KINDOF_AIRCRAFT) || other!.isKindOf(KindOfType.KINDOF_BOAT)) return false

    // oops, sorry, I'll convert the next one.
    if (other!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_IS_CARBOMB)) return false

    // Check to see if this other object has a carbomb weapon set that isn't in use.
    const set = other!.getTemplate()!.findWeaponTemplateSet(flags)
    // This unit has no weapon set!
    if (!set) return false
    // This unit has a weaponset, but the best match code above chose a different weaponset.
    if (!set.testWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB)) return false

    // Also make sure that the car isn't already a carbomb!
    if (other!.testWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB)) return false

    return true
  }

  override executeCrateBehavior(other: Object | null): boolean {
    // Check to make sure that the other object is also the goal object in the AIUpdateInterface
    // in order to prevent an unintentional conversion simply by having the terrorist walk too close
    // to it.
    const obj = this.getObject()!
    const ai = obj.getAIUpdateInterface()
    if (ai && ai.getGoalObject() !== other) return false

    if (other && other.checkAndDetonateBoobyTrap(obj)) {
      // Whoops, it was mined. Cancel if it or us is now dead.
      if (other.isEffectivelyDead() || this.getObject()!.isEffectivelyDead()) return false
    }

    other!.setWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB)

    FXList.doFXObj(this.getConvertToCarBombCrateCollideModuleData().m_fxList, other)

    other!.defect(this.getObject()!.getControllingPlayer()!.getDefaultTeam(), 0)

    // In order to make things easier for the designers, we are going to transfer the terrorist name
    // to the car... so the designer can control the car with their scripts.
    G.TheScriptEngine!.transferObjectName(this.getObject()!.getName(), other)

    // This is kinda special... we will endow our new ride with our vision and shroud range, since we are driving
    other!.setVisionRange(this.getObject()!.getVisionRange())
    other!.setShroudClearingRange(this.getObject()!.getShroudClearingRange())
    other!.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IS_CARBOMB))

    const exp = other!.getExperienceTracker()
    if (exp) exp.setVeterancyLevel(obj.getExperienceTracker()!.getVeterancyLevel())

    G.TheRadar!.removeObject(other)
    G.TheRadar!.addObject(other)

    return true
  }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
