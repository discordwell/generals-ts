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

// Translated to TypeScript and changed: BodyModule.cpp and BodyModule.h.

import {
  type ArmorSetType, BehaviorModule, BehaviorModuleData, type BodyDamageType, type DamageInfo, type DamageInfoInput, type MaxHealthChangeType, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, ObjectID, type Thing,
  type VeterancyLevel, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

export class BodyModuleData extends BehaviorModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
  }
}

export abstract class BodyModuleInterface {
  /**
   * Try to damage this Object. The module's Armor will be taken into account, so the actual damage done may vary considerably from what you requested.
   * Also note that (if damage is done) the DamageFX will be invoked to provide a/v fx as appropriate.
   */
  abstract attemptDamage(damageInfo: DamageInfo | null): void
  /** Instead of having negative damage count as healing, or allowing access to the private changeHealth Method, we will use this parallel to attemptDamage to do healing without hack. */
  abstract attemptHealing(healingInfo: DamageInfo | null): void
  /** Estimate the (unclipped) damage that would be done to this object by the given damage (taking bonuses, armor, etc into account), but DO NOT alter the body in any way. */
  abstract estimateDamage(damageInfo: DamageInfoInput): number
  abstract getHealth(): number
  abstract getMaxHealth(): number
  abstract getInitialHealth(): number
  abstract getPreviousHealth(): number
  abstract getSubdualDamageHealRate(): number
  abstract getSubdualDamageHealAmount(): number
  abstract hasAnySubdualDamage(): boolean
  abstract getCurrentSubdualDamageAmount(): number
  abstract getDamageState(): BodyDamageType
  /** control damage state directly. Will adjust hitpoints. */
  abstract setDamageState(newState: BodyDamageType): void
  /** This is a major change like a damage state. */
  abstract setAflame(setting: boolean): void
  /** I just achieved this level right this moment */
  abstract onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback: boolean): void
  abstract setArmorSetFlag(ast: ArmorSetType): void
  abstract clearArmorSetFlag(ast: ArmorSetType): void
  abstract testArmorSetFlag(ast: ArmorSetType): boolean
  abstract getLastDamageInfo(): DamageInfo | null
  abstract getLastDamageTimestamp(): number
  abstract getLastHealingTimestamp(): number
  abstract getClearableLastAttacker(): ObjectID
  abstract clearLastAttacker(): void
  abstract getFrontCrushed(): boolean
  abstract getBackCrushed(): boolean
  abstract setInitialHealth(initialPercent: number): void
  abstract setMaxHealth(maxHealth: number, healthChangeType?: MaxHealthChangeType): void
  abstract setFrontCrushed(v: boolean): void
  abstract setBackCrushed(v: boolean): void
  abstract applyDamageScalar(scalar: number): void
  abstract getDamageScalar(): number
  /**
   * Change the module's health by the given delta. Note that the module's DamageFX and Armor are NOT taken into account, so you should think about what you're bypassing
   * when you call this directly (especially when when decreasing health, since you probably want "attemptDamage" or "attemptHealing")
   */
  abstract internalChangeHealth(delta: number): void
  abstract setIndestructible(indestructible: boolean): void
  abstract isIndestructible(): boolean
  abstract evaluateVisualCondition(): void
  /** made public for topple and building collapse updates */
  abstract updateBodyParticleSystems(): void
}

export abstract class BodyModule extends BehaviorModule implements BodyModuleInterface {
  m_damageScalar = 1

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_BODY }

  override getBody(): BodyModuleInterface | null { return this }

  abstract attemptDamage(damageInfo: DamageInfo | null): void
  abstract attemptHealing(healingInfo: DamageInfo | null): void
  abstract estimateDamage(damageInfo: DamageInfoInput): number
  abstract getHealth(): number

  getMaxHealth(): number { return 0 }
  getPreviousHealth(): number { return 0 }

  getSubdualDamageHealRate(): number { return 0 }
  getSubdualDamageHealAmount(): number { return 0 }
  hasAnySubdualDamage(): boolean { return false }
  getCurrentSubdualDamageAmount(): number { return 0 }

  getInitialHealth(): number { return 0 }

  abstract getDamageState(): BodyDamageType
  abstract setDamageState(newState: BodyDamageType): void
  abstract setAflame(setting: boolean): void

  /** Without `provideFeedback` the C++ takes FALSE for a BodyModule and TRUE for an ActiveBody. */
  abstract onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback?: boolean): void

  abstract setArmorSetFlag(ast: ArmorSetType): void
  abstract clearArmorSetFlag(ast: ArmorSetType): void
  abstract testArmorSetFlag(ast: ArmorSetType): boolean

  getLastDamageInfo(): DamageInfo | null { return null }
  getLastDamageTimestamp(): number { return 0 }
  getLastHealingTimestamp(): number { return 0 }
  getClearableLastAttacker(): ObjectID { return ObjectID.INVALID_ID }
  clearLastAttacker(): void {}
  getFrontCrushed(): boolean { return false }
  getBackCrushed(): boolean { return false }

  setInitialHealth(initialPercent: number): void {}
  setMaxHealth(maxHealth: number, healthChangeType?: MaxHealthChangeType): void {}

  setFrontCrushed(v: boolean): void {}
  setBackCrushed(v: boolean): void {}

  setIndestructible(indestructible: boolean): void {}
  isIndestructible(): boolean { return true }

  /** Allows outside systems to apply defensive bonuses or penalties (they all stack as a multiplier!) */
  applyDamageScalar(scalar: number): void { this.m_damageScalar = fround(this.m_damageScalar * scalar) }
  getDamageScalar(): number { return this.m_damageScalar }

  abstract internalChangeHealth(delta: number): void

  evaluateVisualCondition(): void {}
  updateBodyParticleSystems(): void {}

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer.xferReal(refTo(this, 'm_damageScalar'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
