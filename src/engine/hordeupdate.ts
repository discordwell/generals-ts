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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HordeUpdate.h. Take this line away when the file is translated.

import { HordeActionType, INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, SimpleObjectIterator, Thing, UpdateModule, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class HordeUpdateModuleData extends ModuleData {
  m_updateRate: number = 0
  m_kindof: KindOfMaskType = null as unknown as KindOfMaskType
  m_minCount: number = 0
  m_minDist: number = 0
  m_alliesOnly: boolean = false
  m_exactMatch: boolean = false
  m_rubOffRadius: number = 0
  m_action: HordeActionType = 0 as HordeActionType
  m_allowedNationalism: boolean = false
  m_flagSubObjNames: (string)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HordeUpdateModuleData::buildFieldParse') }
}

export class HordeUpdateInterface {
  isInHorde(): boolean { return untranslated('HordeUpdateInterface::isInHorde = 0') }
  hasFlag(): boolean { return untranslated('HordeUpdateInterface::hasFlag = 0') }
  isTrueHordeMember(): boolean { return untranslated('HordeUpdateInterface::isTrueHordeMember = 0') }
  isAllowedNationalism(): boolean { return untranslated('HordeUpdateInterface::isAllowedNationalism = 0') }
}

export class HordeUpdate extends UpdateModule implements HordeUpdateInterface {
  m_lastHordeRefreshFrame: number = 0
  m_inHorde: boolean = false
  m_trueHordeMember: boolean = false
  m_hasFlag: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('HordeUpdate::HordeUpdate') }
  override destroy(): void { return untranslated('HordeUpdate::~HordeUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HordeUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HordeUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HordeUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HordeUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('HordeUpdate::loadPostProcess') }
  getHordeUpdateModuleData(): HordeUpdateModuleData | null { return untranslated('HordeUpdate::getHordeUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HordeUpdate::friend_newModuleData') }
  override getHordeUpdateInterface(): HordeUpdateInterface | null { return untranslated('HordeUpdate::getHordeUpdateInterface') }
  override onDrawableBoundToObject(): void { return untranslated('HordeUpdate::onDrawableBoundToObject') }
  isInHorde(): boolean { return untranslated('HordeUpdate::isInHorde') }
  isTrueHordeMember(): boolean { return untranslated('HordeUpdate::isTrueHordeMember') }
  isAllowedNationalism(): boolean { return untranslated('HordeUpdate::isAllowedNationalism') }
  hasFlag(): boolean { return untranslated('HordeUpdate::hasFlag') }
  override update(): UpdateSleepTime { return untranslated('HordeUpdate::update') }
  showHideFlag(show: boolean): void { return untranslated('HordeUpdate::showHideFlag') }
  joinOrLeaveHorde(iter: SimpleObjectIterator | null, join: boolean): void { return untranslated('HordeUpdate::joinOrLeaveHorde') }
}
