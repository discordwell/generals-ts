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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ArmorSet.h. Take this line away when the file is translated.

import { ArmorSetFlags, ArmorTemplate, DamageFX, INI, untranslated } from './all.ts'

export class ArmorTemplateSet {
  m_types: ArmorSetFlags = null as unknown as ArmorSetFlags
  m_template: ArmorTemplate | null = null
  m_fx: DamageFX | null = null
  constructor() {  }
  clear(): void { return untranslated('ArmorTemplateSet::clear') }
  getArmorTemplate(): ArmorTemplate | null { return untranslated('ArmorTemplateSet::getArmorTemplate') }
  getDamageFX(): DamageFX | null { return untranslated('ArmorTemplateSet::getDamageFX') }
  getConditionsYesCount(): number { return untranslated('ArmorTemplateSet::getConditionsYesCount') }
  getNthConditionsYes(i: number): ArmorSetFlags { return untranslated('ArmorTemplateSet::getNthConditionsYes') }
  parseArmorTemplateSet(ini: INI | null): void { return untranslated('ArmorTemplateSet::parseArmorTemplateSet') }
}
