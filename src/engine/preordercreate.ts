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

// Translated to TypeScript and changed: PreorderCreate.cpp and PreorderCreate.h.

import { CreateModule, ModelConditionFlagType, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('PreorderCreate')

/** When a building is created, set the preorder status if necessary */
export class PreorderCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PreorderCreate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override onCreate(): void {}

  /** Does not call the base's, as in the C++, and so runs each time. */
  override onBuildComplete(): void {
    if (this.getObject()!.getControllingPlayer()!.didPlayerPreorder()) {
      this.getObject()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_PREORDER)
    } else {
      this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_PREORDER)
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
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
