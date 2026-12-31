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

// Translated to TypeScript and changed: VeterancyCrateCollide.cpp and VeterancyCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, DistanceCalculationType, type FieldParse, G, INI, IterOrderType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object,
  PartitionFilterSameMapStatus, PartitionFilterSamePlayer, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('VeterancyCrateCollide')

const dataFieldParse: readonly FieldParse<VeterancyCrateCollideModuleData>[] = [
  ['EffectRange', INI.parseUnsignedInt, null, 'm_rangeOfEffect'],
  ['AddsOwnerVeterancy', INI.parseBool, null, 'm_addsOwnerVeterancy'],
  ['IsPilot', INI.parseBool, null, 'm_isPilot'],
  [null, null, null, 0],
]

export class VeterancyCrateCollideModuleData extends CrateCollideModuleData {
  m_rangeOfEffect = 0
  m_addsOwnerVeterancy = false
  m_isPilot = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate that gives a level of experience to all within n distance */
export class VeterancyCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new VeterancyCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getVeterancyCrateCollideModuleData(): VeterancyCrateCollideModuleData { return this.getModuleData() as VeterancyCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new VeterancyCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, VeterancyCrateCollideModuleData.buildFieldParse)
    return data
  }

  getLevelsToGain(): number {
    const d = this.getVeterancyCrateCollideModuleData()
    if (!d || !d.m_addsOwnerVeterancy) return 1

    // this requires that "regular" is 0, vet is 1, etc.
    return this.getObject()!.getVeterancyLevel()
  }

  override isValidToExecute(other: Object | null): boolean {
    const d = this.getVeterancyCrateCollideModuleData()
    if (!d) return false

    if (!super.isValidToExecute(other)) return false

    if (other!.isEffectivelyDead()) return false

    if (other!.isSignificantlyAboveTerrain()) return false

    const levelsToGain = this.getLevelsToGain()
    if (levelsToGain <= 0) return false

    // If the other unit can't gain experience, then we can't help promote it!
    const et = other!.getExperienceTracker()
    if (!et || !et.isTrainable()) return false

    if (!et || !et.canGainExpForLevel(levelsToGain)) return false

    if (d.m_isPilot) {
      // This is a pilot and we are checking to make sure the pilot is entering a vehicle on
      // the same team. If it's not, then don't allow it.. this is particularly the case for
      // pilots attempting to enter civilian vehicles.
      if (other!.getControllingPlayer() !== this.getObject()!.getControllingPlayer()) return false

      // Can't upgrade a helicopter or plane, but we will think we can for a moment while it
      // is on the ground from being built.
      if (other!.isUsingAirborneLocomotor()) return false
    }

    return true
  }

  override executeCrateBehavior(other: Object): boolean {
    // Make sure the pilot is actually *TRYING* to enter the object
    // unlike other crates
    const ai = this.getObject()!.getAIUpdateInterface()
    const md = this.getVeterancyCrateCollideModuleData()

    if (!ai || ai.getGoalObject() !== other) return false

    const levelsToGain = this.getLevelsToGain()
    const range = fround(md.m_rangeOfEffect)
    if (range === 0) {
      // do just the collider
      if (other !== null) other.getExperienceTracker()!.gainExpForLevel(levelsToGain, !md.m_isPilot)
    } else {
      const othersPlayerFilter = new PartitionFilterSamePlayer(other.getControllingPlayer())
      const filterMapStatus = new PartitionFilterSameMapStatus(other)
      const filters = [othersPlayerFilter, filterMapStatus]
      const iter = G.ThePartitionManager!.iterateObjectsInRange(other, range, DistanceCalculationType.FROM_CENTER_2D, filters, IterOrderType.ITER_FASTEST)!

      for (let potentialObject = iter.first(); potentialObject; potentialObject = iter.next()) {
        // This function will give just enough exp for the Object to gain a level, if it can
        potentialObject.getExperienceTracker()!.gainExpForLevel(levelsToGain, !md.m_isPilot)
      }
      iter.destroy()
    }

    // In order to make things easier for the designers, we are going to transfer the terrorist name
    // to the car... so the designer can control the car with their scripts.
    if (md.m_isPilot) G.TheScriptEngine!.transferObjectName(this.getObject()!.getName(), other)

    return true
  }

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
