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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ObjectDefectionHelper.h. Take this line away when the file is translated.

import { DisabledMaskType, INI, Module, ModuleData, NameKeyType, ObjectHelper, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class ObjectDefectionHelperModuleData extends ModuleData {

}

export class ObjectDefectionHelper extends ObjectHelper {
  m_defectionDetectionStart: number = 0
  m_defectionDetectionEnd: number = 0
  m_defectionDetectionFlashPhase: number = 0
  m_doDefectorFX: boolean = false
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ObjectHelper>)); untranslated('ObjectDefectionHelper::ObjectDefectionHelper') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ObjectDefectionHelper::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ObjectDefectionHelper::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ObjectDefectionHelper::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ObjectDefectionHelper::xfer') }
  override loadPostProcess(): void { return untranslated('ObjectDefectionHelper::loadPostProcess') }
  getObjectDefectionHelperModuleData(): ObjectDefectionHelperModuleData | null { return untranslated('ObjectDefectionHelper::getObjectDefectionHelperModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ObjectDefectionHelper::friend_newModuleData') }
  override destroy(): void { return untranslated('ObjectDefectionHelper::~ObjectDefectionHelper') }
  override update(): UpdateSleepTime { return untranslated('ObjectDefectionHelper::update') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('ObjectDefectionHelper::getDisabledTypesToProcess') }
  startDefectionTimer(numFrames: number, withDefectorFX?: boolean): void { return untranslated('ObjectDefectionHelper::startDefectionTimer') }
}
