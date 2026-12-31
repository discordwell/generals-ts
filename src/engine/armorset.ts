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

// Translated to TypeScript and changed: ArmorSet.h, and ArmorTemplateSet::parseArmorTemplateSet of ThingTemplate.cpp.

import { ArmorSetFlags, type ArmorTemplate, type DamageFX, type FieldParse, INI } from './all.ts'

const myFieldParse: readonly FieldParse<ArmorTemplateSet>[] = [
  ['Conditions', ArmorSetFlags.parseFromINI, null, 'm_types'],
  ['Armor', INI.parseArmorTemplate, null, 'm_template'],
  ['DamageFX', INI.parseDamageFX, null, 'm_fx'],
  [null, null, null, 0],
]

export class ArmorTemplateSet {
  m_types = new ArmorSetFlags()
  m_template: ArmorTemplate | null = null
  m_fx: DamageFX | null = null

  clone(): ArmorTemplateSet {
    const set = new ArmorTemplateSet()
    set.m_types.assign(this.m_types)
    set.m_template = this.m_template
    set.m_fx = this.m_fx
    return set
  }

  clear(): void {
    this.m_types.clear()
    this.m_template = null
    this.m_fx = null
  }

  getArmorTemplate(): ArmorTemplate | null { return this.m_template }
  getDamageFX(): DamageFX | null { return this.m_fx }
  getConditionsYesCount(): number { return 1 }
  getNthConditionsYes(i: number): ArmorSetFlags { return this.m_types }

  parseArmorTemplateSet(ini: INI): void {
    ini.initFromINI(this, myFieldParse)
  }
}
