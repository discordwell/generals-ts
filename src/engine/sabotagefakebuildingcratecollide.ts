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

// Translated to TypeScript and changed: SabotageFakeBuilding.cpp and SabotageFakeBuildingCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, CrateCollide_SabotageVictimType, DamageInfo, DamageType, DeathType, EvaMessage, type FieldParse, G, type INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType,
  type Object, Relationship, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SabotageFakeBuildingCrateCollide')

const dataFieldParse: readonly FieldParse<SabotageFakeBuildingCrateCollideModuleData>[] = [
  [null, null, null, 0],
]

export class SabotageFakeBuildingCrateCollideModuleData extends CrateCollideModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate (actually a saboteur - mobile crate) that destroys a fake building. */
export class SabotageFakeBuildingCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SabotageFakeBuildingCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSabotageFakeBuildingCrateCollideModuleData(): SabotageFakeBuildingCrateCollideModuleData { return this.getModuleData() as SabotageFakeBuildingCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SabotageFakeBuildingCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, SabotageFakeBuildingCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isSabotageBuildingCrateCollide(): boolean { return true }

  override isValidToExecute(other: Object | null): boolean {
    if (!super.isValidToExecute(other)) return false

    // Can't sabotage dead structures
    if (other!.isEffectivelyDead()) return false

    // We can only sabotage fake structures.
    if (!other!.isKindOf(KindOfType.KINDOF_FS_FAKE)) return false

    // Can only sabotage enemy buildings.
    const r = this.getObject()!.getRelationship(other)
    if (r !== Relationship.ENEMIES) return false

    return true
  }

  override executeCrateBehavior(other: Object | null): boolean {
    // Check to make sure that the other object is also the goal object in the AIUpdateInterface
    // in order to prevent an unintentional conversion simply by having the terrorist walk too close
    // to it.
    const obj = this.getObject()!
    const ai = obj.getAIUpdateInterface()
    if (ai && ai.getGoalObject() !== other) return false

    G.TheRadar!.tryInfiltrationEvent(other)

    this.doSabotageFeedbackFX(other, CrateCollide_SabotageVictimType.SAB_VICTIM_FAKE_BUILDING)

    // When the sabotage occurs, play the appropriate EVA
    // event if the local player is the victim!
    if (other!.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingSabotaged)

    const player = other!.getControllingPlayer()
    if (player) {
      const damageInfo = new DamageInfo()
      damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
      damageInfo.in.m_deathType = DeathType.DEATH_DETONATED
      damageInfo.in.m_sourceID = obj.getID()
      damageInfo.in.m_amount = other!.getBodyModule()!.getMaxHealth()
      other!.attemptDamage(damageInfo)
    }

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
