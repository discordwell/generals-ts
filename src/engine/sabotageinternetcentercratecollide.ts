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

// Translated to TypeScript and changed: SabotageInternetCenterCrateCollide.cpp and SabotageInternetCenterCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, CrateCollide_SabotageVictimType, DisabledType, EvaMessage, type FieldParse, G, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, Relationship,
  StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SabotageInternetCenterCrateCollide')

const dataFieldParse: readonly FieldParse<SabotageInternetCenterCrateCollideModuleData>[] = [
  ['SabotageDuration', INI.parseDurationUnsignedInt, null, 'm_sabotageFrames'],
  [null, null, null, 0],
]

export class SabotageInternetCenterCrateCollideModuleData extends CrateCollideModuleData {
  m_sabotageFrames = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

function disableHacker(obj: Object | null, frame: number): void {
  if (obj) obj.setDisabledUntil(DisabledType.DISABLED_HACKED, frame)
}

function disableInternetCenterSpyVision(obj: Object | null, frame: number): void {
  if (obj && obj.isKindOf(KindOfType.KINDOF_FS_INTERNET_CENTER)) {
    // Loop through all it's SpyVisionUpdates() and wake them all up so they can be shut down. This is weird because
    // it's one of the few update modules that is actually properly sleepified.
    for (const u of obj.getBehaviorModules()) {
      const svUpdate = u.getSpyVisionUpdate()
      // Turn off the vision temporarily. When it recovers from being disabled, the
      // timer will need to start over from scratch so it won't come on right away unless
      // it's a permanent spy vision.
      if (svUpdate) svUpdate.setDisabledUntilFrame(frame)
    }
  }
}

/** A crate (actually a saboteur - mobile crate) that temporarily disables an internet center */
export class SabotageInternetCenterCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SabotageInternetCenterCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSabotageInternetCenterCrateCollideModuleData(): SabotageInternetCenterCrateCollideModuleData { return this.getModuleData() as SabotageInternetCenterCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SabotageInternetCenterCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, SabotageInternetCenterCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isSabotageBuildingCrateCollide(): boolean { return true }

  override isValidToExecute(other: Object | null): boolean {
    if (!super.isValidToExecute(other)) return false

    // Can't sabotage dead structures
    if (other!.isEffectivelyDead()) return false

    if (!other!.isKindOf(KindOfType.KINDOF_FS_INTERNET_CENTER)) return false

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

    this.doSabotageFeedbackFX(other, CrateCollide_SabotageVictimType.SAB_VICTIM_INTERNET_CENTER)

    // When the sabotage occurs, play the appropriate EVA
    // event if the local player is the victim!
    if (other!.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingSabotaged)

    const frame = (G.TheGameLogic!.getFrame() + this.getSabotageInternetCenterCrateCollideModuleData().m_sabotageFrames) >>> 0

    // Disable all internet center spy visions (they stack) without visually disabling the other centers.
    // This loop goes before the Disabled_Hacked one since that will use the normal disabled code with its cool timers.
    // This loop is for the other centers, but it hits the main one too.
    other!.getControllingPlayer()!.iterateObjects(disableInternetCenterSpyVision, frame)

    // Disable the internet center. Note this is purely fluff... because the spy vision update will still run even
    // though we are disabling it.
    other!.setDisabledUntil(DisabledType.DISABLED_HACKED, frame)

    // Disable all the hackers inside.
    const contain = other!.getContain()!
    contain.iterateContained(disableHacker, frame, false)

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
