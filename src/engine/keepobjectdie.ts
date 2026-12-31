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

// Translated to TypeScript and changed: KeepObjectDie.cpp and KeepObjectDie.h.

import { type DamageInfo, DieModule, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('KeepObjectDie')

/**
 * Die module for things that want to leave rubble in the world and don't have other die modules. This fixes civilian buildings that don't have garrison contains.
 * Garrison contains have a die module built in, so these buildings need something. Without it they default to the destroydie module which outright removes the object.
 */
export class KeepObjectDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new KeepObjectDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) {
      return
    }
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
