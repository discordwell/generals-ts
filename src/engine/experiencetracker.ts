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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ExperienceTracker.h. Take this line away when the file is translated.

import { Object, ObjectID, Snapshot, VeterancyLevel, Xfer, untranslated } from './all.ts'

export class ExperienceTracker extends Snapshot {
  m_parent: Object | null = null
  m_currentLevel: VeterancyLevel = 0 as VeterancyLevel
  m_currentExperience: number = 0
  m_experienceSink: ObjectID = 0 as ObjectID
  m_experienceScalar: number = 0
  constructor(parent: Object | null) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('ExperienceTracker::ExperienceTracker') }
  override destroy(): void { return untranslated('ExperienceTracker::~ExperienceTracker') }
  getVeterancyLevel(): VeterancyLevel { return untranslated('ExperienceTracker::getVeterancyLevel') }
  getExperienceValue(killer: Object | null): number { return untranslated('ExperienceTracker::getExperienceValue') }
  getCurrentExperience(): number { return untranslated('ExperienceTracker::getCurrentExperience') }
  isTrainable(): boolean { return untranslated('ExperienceTracker::isTrainable') }
  isAcceptingExperiencePoints(): boolean { return untranslated('ExperienceTracker::isAcceptingExperiencePoints') }
  setVeterancyLevel(newLevel: VeterancyLevel, provideFeedback?: boolean): void { return untranslated('ExperienceTracker::setVeterancyLevel') }
  setMinVeterancyLevel(newLevel: VeterancyLevel): void { return untranslated('ExperienceTracker::setMinVeterancyLevel') }
  addExperiencePoints(experienceGain: number, canScaleForBonus?: boolean): void { return untranslated('ExperienceTracker::addExperiencePoints') }
  gainExpForLevel(levelsToGain: number, canScaleForBonus?: boolean): boolean { return untranslated('ExperienceTracker::gainExpForLevel') }
  canGainExpForLevel(levelsToGain: number): boolean { return untranslated('ExperienceTracker::canGainExpForLevel') }
  setExperienceAndLevel(experienceIn: number, provideFeedback?: boolean): void { return untranslated('ExperienceTracker::setExperienceAndLevel') }
  setExperienceSink(sink: ObjectID): void { return untranslated('ExperienceTracker::setExperienceSink') }
  getExperienceScalar(): number { return untranslated('ExperienceTracker::getExperienceScalar') }
  setExperienceScalar(scalar: number): void { return untranslated('ExperienceTracker::setExperienceScalar') }
  override crc(xfer: Xfer | null): void { return untranslated('ExperienceTracker::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ExperienceTracker::xfer') }
  override loadPostProcess(): void { return untranslated('ExperienceTracker::loadPostProcess') }
}
