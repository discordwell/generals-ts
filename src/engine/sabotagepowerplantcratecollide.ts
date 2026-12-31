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

// Translated to TypeScript and changed: SabotagePowerPlantCrateCollide.cpp and SabotagePowerPlantCrateCollide.h.

import {
  CrateCollide, CrateCollide_SabotageVictimType, CrateCollideModuleData, EvaMessage, type FieldParse, G, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType,
  type Object, Relationship, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SabotagePowerPlantCrateCollide')

const dataFieldParse: readonly FieldParse<SabotagePowerPlantCrateCollideModuleData>[] = [
  ['SabotagePowerDuration', INI.parseDurationUnsignedInt, null, 'm_powerSabotageFrames'],
  [null, null, null, 0],
]

export class SabotagePowerPlantCrateCollideModuleData extends CrateCollideModuleData {
  m_powerSabotageFrames = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate (actually a saboteur - mobile crate) that makes the target powerplant lose power */
export class SabotagePowerPlantCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SabotagePowerPlantCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSabotagePowerPlantCrateCollideModuleData(): SabotagePowerPlantCrateCollideModuleData { return this.getModuleData() as SabotagePowerPlantCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SabotagePowerPlantCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, SabotagePowerPlantCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isValidToExecute(other: Object | null): boolean {
    // Extend functionality.
    if (!super.isValidToExecute(other)) return false

    // Can't sabotage dead structures
    if (other!.isEffectivelyDead()) return false

    // We can only sabotage power plants.
    if (!other!.isKindOf(KindOfType.KINDOF_FS_POWER)) return false

    // Can only sabotage enemy buildings.
    const r = this.getObject()!.getRelationship(other)
    if (r !== Relationship.ENEMIES) return false

    return true
  }

  override executeCrateBehavior(other: Object): boolean {
    // Check to make sure that the other object is also the goal object in the AIUpdateInterface
    // in order to prevent an unintentional conversion simply by having the terrorist walk too close to it.
    // Assume ai is valid because CrateCollide::isValidToExecute(other) checks it.
    const obj = this.getObject()!
    const ai = obj.getAIUpdateInterface()
    if (ai && ai.getGoalObject() !== other) return false

    G.TheRadar!.tryInfiltrationEvent(other)

    this.doSabotageFeedbackFX(other, CrateCollide_SabotageVictimType.SAB_VICTIM_POWER_PLANT)

    // When the sabotage occurs, play the appropriate EVA event if the local player is the victim!
    if (other.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingSabotaged)

    const player = other.getControllingPlayer()
    if (player) {
      // Set the duration inside the player's energy class to record the length of the power outage.
      const frame = (G.TheGameLogic!.getFrame() + this.getSabotagePowerPlantCrateCollideModuleData().m_powerSabotageFrames) >>> 0
      player.getEnergy()!.setPowerSabotagedTillFrame(frame)

      // Trigger the callback function that will turn everything off.
      player.onPowerBrownOutChange(true)

      // Note: Player::update() will check to turn it back on again once the timer expires.
    }

    return true
  }

  override isSabotageBuildingCrateCollide(): boolean { return true }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
