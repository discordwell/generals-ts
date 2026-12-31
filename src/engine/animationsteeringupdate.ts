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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/AnimationSteeringUpdate.h. Take this line away when the file is translated.

import { INI, ModelConditionFlagType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class AnimationSteeringUpdateModuleData extends UpdateModuleData {
  m_transitionFrames: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('AnimationSteeringUpdateModuleData::buildFieldParse') }
}

export class AnimationSteeringUpdate extends UpdateModule {
  m_currentTurnAnim: ModelConditionFlagType = 0 as ModelConditionFlagType
  m_nextTransitionFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('AnimationSteeringUpdate::AnimationSteeringUpdate') }
  override destroy(): void { return untranslated('AnimationSteeringUpdate::~AnimationSteeringUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('AnimationSteeringUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('AnimationSteeringUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('AnimationSteeringUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AnimationSteeringUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('AnimationSteeringUpdate::loadPostProcess') }
  getAnimationSteeringUpdateModuleData(): AnimationSteeringUpdateModuleData | null { return untranslated('AnimationSteeringUpdate::getAnimationSteeringUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('AnimationSteeringUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('AnimationSteeringUpdate::update') }
}
