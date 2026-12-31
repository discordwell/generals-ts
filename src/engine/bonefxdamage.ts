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

// Translated to TypeScript and changed: BoneFXDamage.cpp and BoneFXDamage.h.

import {
  type BodyDamageType, type BoneFXUpdate, type DamageInfo, DamageModule, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('BoneFXDamage')
const key_BoneFXUpdate = new StaticNameKey('BoneFXUpdate')

/** Damage module that goes with BoneFXUpdate. */
export class BoneFXDamage extends DamageModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new BoneFXDamage(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }

  override onDamage(_damageInfo: DamageInfo | null): void {}
  override onHealing(_damageInfo: DamageInfo | null): void {}

  override onObjectCreated(): void {
    const bfxu = this.getObject()!.findUpdateModule(key_BoneFXUpdate.key()) as BoneFXUpdate | null
    if (bfxu === null) throw new Error('INI_INVALID_DATA')
  }

  /** Switching damage states */
  override onBodyDamageStateChange(_damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {
    const bfxu = this.getObject()!.findUpdateModule(key_BoneFXUpdate.key()) as BoneFXUpdate | null
    if (bfxu) bfxu.changeBodyDamageState(oldState, newState)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
