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

// Translated to TypeScript and changed: InactiveBody.cpp and InactiveBody.h.

import {
  type ArmorSetType, BodyDamageType, BodyModule, type DamageInfo, type DamageInfoInput, DamageType, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, type VeterancyLevel, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('InactiveBody')

/** Has none of the data for health and damage: such an object is not affected by matters of the body. */
export class InactiveBody extends BodyModule {
  m_dieCalled = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.getObject()!.setEffectivelyDead(true)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new InactiveBody(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override setAflame(_setting: boolean): void {}
  override onVeterancyLevelChanged(_oldLevel: VeterancyLevel, _newLevel: VeterancyLevel, _provideFeedback: boolean): void {}
  override setArmorSetFlag(_ast: ArmorSetType): void {}
  override clearArmorSetFlag(_ast: ArmorSetType): void {}
  override testArmorSetFlag(_ast: ArmorSetType): boolean { return false }

  override estimateDamage(damageInfo: DamageInfoInput): number {
    // Inactive bodies have no health so no damage can really be done
    let amount = 0

    // exception!
    if (damageInfo.m_damageType === DamageType.DAMAGE_UNRESISTABLE) amount = damageInfo.m_amount

    return amount
  }

  override attemptDamage(damageInfo: DamageInfo | null): void {
    if (damageInfo === null) return

    if (damageInfo.in.m_damageType === DamageType.DAMAGE_HEALING) {
      // Healing and Damage are separate, so this shouldn't happen
      this.attemptHealing(damageInfo)
      return
    }

    // Inactive bodies have no health so no damage can really be done
    damageInfo.out.m_actualDamageDealt = 0
    damageInfo.out.m_actualDamageClipped = 0
    damageInfo.out.m_noEffect = true

    // exception: damage type KILL always wipes us out
    if (damageInfo.in.m_damageType === DamageType.DAMAGE_UNRESISTABLE) {
      damageInfo.out.m_noEffect = false

      // since we have no Health, we do not call DamageModules, nor do DamageFX.
      // however, we DO process DieModules.
      if (!this.m_dieCalled) {
        this.getObject()!.onDie(damageInfo)
        this.m_dieCalled = true
      }
    }
  }

  override attemptHealing(damageInfo: DamageInfo | null): void {
    if (damageInfo === null) return

    if (damageInfo.in.m_damageType !== DamageType.DAMAGE_HEALING) {
      // Healing and Damage are separate, so this shouldn't happen
      this.attemptDamage(damageInfo)
      return
    }

    // Inactive bodies have no health so no damage can really be done
    damageInfo.out.m_actualDamageDealt = 0
    damageInfo.out.m_actualDamageClipped = 0
    damageInfo.out.m_noEffect = true
  }

  override internalChangeHealth(_delta: number): void {}

  override getHealth(): number {
    return 0
  }

  override getDamageState(): BodyDamageType {
    return BodyDamageType.BODY_PRISTINE
  }

  override setDamageState(_newState: BodyDamageType): void {}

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
