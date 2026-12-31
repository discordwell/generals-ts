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

// Translated to TypeScript and changed: SabotageMilitaryFactoryCrateCollide.cpp and SabotageMilitaryFactoryCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, CrateCollide_SabotageVictimType, DisabledType, EvaMessage, type FieldParse, G, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, Relationship,
  StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SabotageMilitaryFactoryCrateCollide')

const dataFieldParse: readonly FieldParse<SabotageMilitaryFactoryCrateCollideModuleData>[] = [
  ['SabotageDuration', INI.parseDurationUnsignedInt, null, 'm_sabotageFrames'],
  [null, null, null, 0],
]

export class SabotageMilitaryFactoryCrateCollideModuleData extends CrateCollideModuleData {
  m_sabotageFrames = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate (actually a saboteur - mobile crate) that temporarily disables a barracks, war factory or airfield. */
export class SabotageMilitaryFactoryCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SabotageMilitaryFactoryCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSabotageMilitaryFactoryCrateCollideModuleData(): SabotageMilitaryFactoryCrateCollideModuleData { return this.getModuleData() as SabotageMilitaryFactoryCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SabotageMilitaryFactoryCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, SabotageMilitaryFactoryCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isSabotageBuildingCrateCollide(): boolean { return true }

  override isValidToExecute(other: Object | null): boolean {
    if (!super.isValidToExecute(other)) return false

    // Can't sabotage dead structures
    if (other!.isEffectivelyDead()) return false

    // Can't sabotage that!
    if (other!.isKindOf(KindOfType.KINDOF_AIRCRAFT_CARRIER)) return false

    // We can only sabotage military factory buildings.
    if (!other!.isKindOf(KindOfType.KINDOF_FS_BARRACKS) && !other!.isKindOf(KindOfType.KINDOF_FS_WARFACTORY) && !other!.isKindOf(KindOfType.KINDOF_FS_AIRFIELD)) return false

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

    this.doSabotageFeedbackFX(other, CrateCollide_SabotageVictimType.SAB_VICTIM_MILITARY_FACTORY)

    // When the sabotage occurs, play the appropriate EVA
    // event if the local player is the victim!
    if (other!.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingSabotaged)

    const frame = (G.TheGameLogic!.getFrame() + this.getSabotageMilitaryFactoryCrateCollideModuleData().m_sabotageFrames) >>> 0
    other!.setDisabledUntil(DisabledType.DISABLED_HACKED, frame)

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
