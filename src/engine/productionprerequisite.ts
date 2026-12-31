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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ProductionPrerequisite.h. Take this line away when the file is translated.

import { Player, type Ref, ScienceType, ThingTemplate, untranslated } from './all.ts'

export class ProductionPrerequisite {
  m_prereqUnits: (ProductionPrerequisite_PrereqUnitRec)[] = []
  m_prereqSciences: (ScienceType)[] = []
  constructor() {  }
  destroy(): void { return untranslated('ProductionPrerequisite::~ProductionPrerequisite') }
  /** What the C++ does when it copies a list of these. */
  clone(): ProductionPrerequisite {
    const prereq = new ProductionPrerequisite()
    prereq.m_prereqUnits = this.m_prereqUnits.map(rec => globalThis.Object.assign(new ProductionPrerequisite_PrereqUnitRec(), rec))
    prereq.m_prereqSciences = [...this.m_prereqSciences]
    return prereq
  }
  init(): void { return untranslated('ProductionPrerequisite::init') }
  resetSciences(): void { return untranslated('ProductionPrerequisite::resetSciences') }
  addSciencePrereq(science: ScienceType): void { return untranslated('ProductionPrerequisite::addSciencePrereq') }
  resetUnits(): void { return untranslated('ProductionPrerequisite::resetUnits') }
  addUnitPrereq(units: string, orUnitWithPrevious: boolean): void { return untranslated('ProductionPrerequisite::addUnitPrereq') }
  addUnitPrereq_std_vector(units: (string)[]): void { return untranslated('ProductionPrerequisite::addUnitPrereq(const std::vector<AsciiString> &)') }
  resolveNames(): void { return untranslated('ProductionPrerequisite::resolveNames') }
  getRequiresList(player: Player | null): string { return untranslated('ProductionPrerequisite::getRequiresList') }
  isSatisfied(player: Player | null): boolean { return untranslated('ProductionPrerequisite::isSatisfied') }
  getExistingBuildFacilityTemplate(player: Player | null): ThingTemplate | null { return untranslated('ProductionPrerequisite::getExistingBuildFacilityTemplate') }
  getAllPossibleBuildFacilityTemplates(tmpls: (ThingTemplate | null)[], maxtmpls: number): number { return untranslated('ProductionPrerequisite::getAllPossibleBuildFacilityTemplates') }
  calcNumPrereqUnitsOwned(player: Player | null, counts: Ref<number> | null): number { return untranslated('ProductionPrerequisite::calcNumPrereqUnitsOwned') }
}

export class ProductionPrerequisite_PrereqUnitRec {
  unit: ThingTemplate | null = null
  flags: number = 0
  name: string = ''
}
