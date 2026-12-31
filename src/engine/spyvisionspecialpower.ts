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

// Translated to TypeScript and changed: SpyVisionSpecialPower.cpp and SpyVisionSpecialPower.h.

import {
  type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, SpecialPowerModule, SpecialPowerModuleData, type SpyVisionUpdate, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('SpyVisionSpecialPower')
const key_SpyVisionUpdate = new StaticNameKey('SpyVisionUpdate')

const dataFieldParse: readonly FieldParse<SpyVisionSpecialPowerModuleData>[] = [
  ['BaseDuration', INI.parseDurationUnsignedInt, null, 'm_baseDurationInFrames'],
  ['BonusDurationPerCaptured', INI.parseDurationUnsignedInt, null, 'm_bonusDurationPerCapturedInFrames'],
  ['MaxDuration', INI.parseDurationUnsignedInt, null, 'm_maxDurationInFrames'],
  [null, null, null, 0],
]

export class SpyVisionSpecialPowerModuleData extends SpecialPowerModuleData {
  /** duration of the demoralization (in frames) */
  m_baseDurationInFrames: number = 0
  /** additional duration added for each prisoner we have */
  m_bonusDurationPerCapturedInFrames: number = 0
  /** no matter how many prisoners we have, this is max */
  m_maxDurationInFrames: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Special Power will spy on the vision of all enemy players. */
export class SpyVisionSpecialPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpyVisionSpecialPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpyVisionSpecialPowerModuleData(): SpyVisionSpecialPowerModuleData { return this.getModuleData() as SpyVisionSpecialPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpyVisionSpecialPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpyVisionSpecialPowerModuleData.buildFieldParse)
    return data
  }

  override doSpecialPower(commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPower(commandOptions)

    // get the source of this power
    const source = this.getObject()!

    const modData = this.getSpyVisionSpecialPowerModuleData()

    // the SpyVision special power increases in range and duration of effect the more
    // units we have captured within us
    let duration = modData.m_baseDurationInFrames
    const contain = source.getContain()
    if (contain) {
      // for every captured unit we get a bonus
      duration = (duration + Math.imul(contain.getContainCount(), modData.m_bonusDurationPerCapturedInFrames)) >>> 0

      // cap at the max
      if (duration > modData.m_maxDurationInFrames) duration = modData.m_maxDurationInFrames
    }

    const update = source.findUpdateModule(key_SpyVisionUpdate.key()) as SpyVisionUpdate | null
    if (!update) return

    update.activateSpyVision(duration)
  }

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
