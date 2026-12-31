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

// Translated to TypeScript and changed: HighlanderBody.cpp and HighlanderBody.h.

import { ActiveBody, type DamageInfo, DamageType, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref } from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('HighlanderBody')

export class HighlanderBody extends ActiveBody {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HighlanderBody(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override attemptDamage(damageInfo: DamageInfo): void {
    // Bind to one hitpoint remaining afterwards, unless it is Unresistable damage
    if (damageInfo.in.m_damageType !== DamageType.DAMAGE_UNRESISTABLE) {
      const most = fround(this.getHealth() - 1)
      damageInfo.in.m_amount = damageInfo.in.m_amount < most ? damageInfo.in.m_amount : most
    }

    super.attemptDamage(damageInfo)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
