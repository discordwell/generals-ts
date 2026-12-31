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

// Translated to TypeScript and changed: TechBuildingBehavior.h and TechBuildingBehavior.cpp.

import {
  type DamageInfo, type DieModuleInterface, type FieldParse, FXList, G, INI, ModelConditionFlagType, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Player, StaticNameKey,
  type Thing, UPDATE_SLEEP, type UnsignedInt, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, RTS,
} from './all.ts'

const { MODELCONDITION_CAPTURED } = ModelConditionFlagType
const { UPDATE_SLEEP_FOREVER, UPDATE_SLEEP_NONE } = UpdateSleepTime

const moduleNameKey = new StaticNameKey('TechBuildingBehavior')

const dataFieldParse: readonly FieldParse<TechBuildingBehaviorModuleData>[] = [
  ['PulseFX', INI.parseFXList, null, 'm_pulseFX'],
  ['PulseFXRate', INI.parseDurationUnsignedInt, null, 'm_pulseFXRate'],
  [null, null, null, 0],
]

export class TechBuildingBehaviorModuleData extends UpdateModuleData {
  /** FXList to play when bldg is owned is updated */
  m_pulseFX: FXList | null = null
  /** how frequently to play it */
  m_pulseFXRate: UnsignedInt = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Tech building basic behavior */
export class TechBuildingBehavior extends UpdateModule implements DieModuleInterface {
  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    // setup ourselves so we do at least one update evaluation after the module is in the world
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP_NONE)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new TechBuildingBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return moduleNameKey.key() }
  getTechBuildingBehaviorModuleData(): TechBuildingBehaviorModuleData { return this.getModuleData() as TechBuildingBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new TechBuildingBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, TechBuildingBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  override update(): UpdateSleepTime {
    const us = this.getObject()!
    const d = this.getTechBuildingBehaviorModuleData()
    let captured = false

    // update our model condition for the captured status
    const player = us.getControllingPlayer()
    if (player && player.isPlayableSide()) {
      us.setModelConditionState(MODELCONDITION_CAPTURED)
      captured = true
    } else {
      us.clearModelConditionState(MODELCONDITION_CAPTURED)
      captured = false
    }

    // if we have a pulse fx, and are owned, sleep only a little while, otherwise sleep forever
    if (d.m_pulseFX !== null && d.m_pulseFXRate > 0 && captured) {
      FXList.doFXObj(d.m_pulseFX, us)
      return UPDATE_SLEEP(d.m_pulseFXRate)
    } else {
      // now sleep forever my dear
      return UPDATE_SLEEP_FOREVER
    }
  }

  // die methods
  override getDie(): DieModuleInterface | null { return this }

  onDie(_damageInfo: DamageInfo | null): void {
    // put us on the team of the neutral player so no player has any bonus from us
    const us = this.getObject()!
    if (!RTS.GENERALS) us.clearModelConditionState(MODELCONDITION_CAPTURED)
    us.setTeam(G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())
  }

  override onCapture(_oldOwner: Player | null, _newOwner: Player | null): void {
    // wake up next frame so we can re-evaluate our captured status
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP_NONE)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
