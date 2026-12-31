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

// Translated to TypeScript and changed: Armor.cpp and Armor.h.

import { DamageType, DamageTypeFlags, type FieldParse, G, INI, type NameKeyType, SubsystemInterface, stricmp, theTypeTable } from './all.ts'

const fround = Math.fround

/** An Armor encapsulates a particular type of actual modifier to damage taken, in order to simulate different materials, and to help make game balance easier to adjust. */
export class ArmorTemplate {
  /** modifiers to damage */
  m_damageCoefficient: number[] = Array.from({ length: DamageType.DAMAGE_NUM_TYPES }, () => 0)

  constructor() {
    this.clear()
  }

  clear(): void {
    for (let i = 0; i < DamageType.DAMAGE_NUM_TYPES; i++) {
      this.m_damageCoefficient[i] = 1
    }
  }

  /** This is the real "meat" of the class: given a damage type and amount, adjust the damage and return the amount that should be dealt. */
  adjustDamage(t: DamageType, damage: number): number {
    if (t === DamageType.DAMAGE_UNRESISTABLE) return damage
    if (t === DamageType.DAMAGE_SUBDUAL_UNRESISTABLE) return damage

    damage = fround(damage * this.m_damageCoefficient[t]!)

    if (damage < 0) damage = 0

    return damage
  }

  static parseArmorCoefficients(ini: INI, instance: ArmorTemplate, store: unknown, userData: unknown): void {
    const self = instance

    const damageName = ini.getNextToken()
    const pct = INI.scanPercentToReal(ini.getNextToken())

    if (stricmp(damageName, 'Default') === 0) {
      for (let i = 0; i < DamageType.DAMAGE_NUM_TYPES; i++) {
        self.m_damageCoefficient[i] = pct
      }
      return
    }

    // For an unknown name the original writes in front of the array. The reference stops, and so does this.
    const dt = INI.scanIndexList(damageName, DamageTypeFlags.getBitNames())
    self.m_damageCoefficient[dt] = pct
  }
}

export class Armor {
  /** the kind of armor this is */
  declare m_template: ArmorTemplate | null

  constructor(tmpl: ArmorTemplate | null = null) {
    this.m_template = tmpl
  }

  adjustDamage(t: DamageType, damage: number): number {
    return this.m_template ? this.m_template.adjustDamage(t, damage) : damage
  }

  clear(): void {
    this.m_template = null
  }
}

const myFieldParse: readonly FieldParse<ArmorTemplate>[] = [
  ['Armor', ArmorTemplate.parseArmorCoefficients, null, 0],
  [null, null, null, 0],
]

/** Each Armor we read from INI, with some access methods for finding Armors. */
export class ArmorStore extends SubsystemInterface {
  m_armorTemplates: Map<NameKeyType, ArmorTemplate> = new Map()

  constructor() {
    super()
    this.m_armorTemplates.clear()
  }

  override destroy(): void {
    this.m_armorTemplates.clear()
    super.destroy()
  }

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  /** Find the Armor with the given name. If no such Armor exists, return null. */
  findArmorTemplate(name: string): ArmorTemplate | null {
    const namekey = G.TheNameKeyGenerator!.nameToKey(name)
    return this.m_armorTemplates.get(namekey) ?? null
  }

  makeArmor(tmpl: ArmorTemplate | null): Armor {
    return new Armor(tmpl) // my, that was easy
  }

  static parseArmorDefinition(ini: INI): void {
    const c = ini.getNextToken()
    const key = G.TheNameKeyGenerator!.nameToKey(c)
    const armorTemplates = G.TheArmorStore!.m_armorTemplates
    let armorTmpl = armorTemplates.get(key)
    if (armorTmpl === undefined) armorTemplates.set(key, (armorTmpl = new ArmorTemplate()))
    armorTmpl.clear()
    ini.initFromINI(armorTmpl, myFieldParse)
  }
}

function parseArmorDefinition(ini: INI): void {
  ArmorStore.parseArmorDefinition(ini)
}
theTypeTable.Armor = parseArmorDefinition
