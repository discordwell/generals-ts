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

// Translated to TypeScript and changed: UndeadBody.cpp and UndeadBody.h.

import {
  ActiveBody, ActiveBodyModuleData, ArmorSetType, type DamageInfo, DamageType, DeathType, type FieldParse, GameLogicRandomValue, INI, IsHealthDamagingDamage, MaxHealthChangeType, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, StaticNameKey, type Thing, type Xfer, ref, refTo, Pro,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('UndeadBody')

const dataFieldParse: readonly FieldParse<UndeadBodyModuleData>[] = [
  ['SecondLifeMaxHealth', INI.parseReal, null, 'm_secondLifeMaxHealth'],
  [null, null, null, 0],
]

export class UndeadBodyModuleData extends ActiveBodyModuleData {
  m_secondLifeMaxHealth = 1

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ActiveBodyModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** First death is intercepted and sets flags and setMaxHealth. Second death is handled normally. */
export class UndeadBody extends ActiveBody {
  /** false until I detect death the first time, then I change my Max, Initial, and Current health and stop intercepting anything */
  m_isSecondLife = false

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new UndeadBody(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  getUndeadBodyModuleData(): UndeadBodyModuleData { return this.getModuleData() as UndeadBodyModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new UndeadBodyModuleData()
    if (ini) ini.initFromINIMultiProc(data, UndeadBodyModuleData.buildFieldParse)
    return data
  }

  override attemptDamage(damageInfo: DamageInfo): void {
    // If we are on our first life, see if this damage will kill us. If it will, bind it to one hitpoint
    // remaining, then go ahead and take it.
    let shouldStartSecondLife = false

    if (damageInfo.in.m_damageType !== DamageType.DAMAGE_UNRESISTABLE
      && !this.m_isSecondLife
      && (Pro.repairs ? this.estimateDamage(damageInfo.in) : damageInfo.in.m_amount) >= this.getHealth() // A closed fault: the amount is compared before armor, so damage that would not have killed starts the second life too.
      && IsHealthDamagingDamage(damageInfo.in.m_damageType)
      // A closed fault: who blows himself up begins his second life, and is taken out of the world by it without a bang.
      && !(Pro.repairs && damageInfo.in.m_deathType === DeathType.DEATH_SUICIDED && damageInfo.in.m_sourceID === this.getObject()!.getID())
    ) {
      const most = fround(this.getHealth() - 1)
      damageInfo.in.m_amount = damageInfo.in.m_amount < most ? damageInfo.in.m_amount : most
      shouldStartSecondLife = true
    }

    super.attemptDamage(damageInfo)

    // After we take it (which allows for damaging special effects), we will do our modifications to the body module
    if (shouldStartSecondLife) this.startSecondLife(damageInfo)
  }

  startSecondLife(damageInfo: DamageInfo): void {
    const data = this.getUndeadBodyModuleData()

    // Flag module as no longer intercepting damage
    this.m_isSecondLife = true

    // Modify ActiveBody's max health and initial health
    this.setMaxHealth(data.m_secondLifeMaxHealth, MaxHealthChangeType.FULLY_HEAL)

    // Set Armor set flag to use second life armor
    this.setArmorSetFlag(ArmorSetType.ARMORSET_SECOND_LIFE)

    // A closed fault: somebody else's suicide takes him out of the world too, in place of leaving him on his second life.
    if (Pro.repairs && damageInfo.in.m_deathType === DeathType.DEATH_SUICIDED) damageInfo.in.m_deathType = DeathType.DEATH_EXPLODED

    // Fire the Slow Death module. The fact that this is not the result of an onDie will cause the special behavior
    let total = 0
    for (const update of this.getObject()!.getBehaviorModules()) {
      const sdu = update.getSlowDeathBehaviorInterface()
      if (sdu !== null && sdu.isDieApplicable(damageInfo)) total = (total + sdu.getProbabilityModifier(damageInfo)) | 0
    }

    // this returns a value from 1...total, inclusive
    let roll = GameLogicRandomValue(1, total)

    for (const update of this.getObject()!.getBehaviorModules()) {
      const sdu = update.getSlowDeathBehaviorInterface()
      if (sdu !== null && sdu.isDieApplicable(damageInfo)) {
        roll = (roll - sdu.getProbabilityModifier(damageInfo)) | 0
        if (roll <= 0) {
          sdu.beginSlowDeath(damageInfo)
          return
        }
      }
    }
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_isSecondLife'))
  }
}
