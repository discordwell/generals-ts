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

// Translated to TypeScript and changed: SabotageCommandCenterCrateCollide.cpp and SabotageCommandCenterCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, CrateCollide_SabotageVictimType, EvaMessage, type FieldParse, G, type INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, Relationship,
  StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SabotageCommandCenterCrateCollide')

const dataFieldParse: readonly FieldParse<SabotageCommandCenterCrateCollideModuleData>[] = [
  [null, null, null, 0],
]

export class SabotageCommandCenterCrateCollideModuleData extends CrateCollideModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate (actually a saboteur - mobile crate) that resets the timers of all special powers of a command center. */
export class SabotageCommandCenterCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SabotageCommandCenterCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSabotageCommandCenterCrateCollideModuleData(): SabotageCommandCenterCrateCollideModuleData { return this.getModuleData() as SabotageCommandCenterCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SabotageCommandCenterCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, SabotageCommandCenterCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isSabotageBuildingCrateCollide(): boolean { return true }

  override isValidToExecute(other: Object | null): boolean {
    if (!super.isValidToExecute(other)) return false

    // Can't sabotage dead structures
    if (other!.isEffectivelyDead()) return false

    if (!other!.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) return false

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

    this.doSabotageFeedbackFX(other, CrateCollide_SabotageVictimType.SAB_VICTIM_COMMAND_CENTER)

    // When the sabotage occurs, play the appropriate EVA
    // event if the local player is the victim!
    if (other!.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingSabotaged)

    // Reset ALL special powers!
    for (const m of other!.getBehaviorModules()) {
      const sp = m.getSpecialPower()
      if (!sp) continue
      sp.startPowerRecharge()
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
