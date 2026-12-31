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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/AutoDepositUpdate.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Player, type Ref, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class upgradePair {
  type: string = ''
  amount: number = 0
}

export class AutoDepositUpdateModuleData extends UpdateModuleData {
  m_depositFrame: number = 0
  m_depositAmount: number = 0
  m_initialCaptureBonus: number = 0
  m_isActualMoney: boolean = false
  m_upgradeBoost: (upgradePair)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('AutoDepositUpdateModuleData::buildFieldParse') }
}

export class AutoDepositUpdate extends UpdateModule {
  m_depositOnFrame: number = 0
  m_awardInitialCaptureBonus: boolean = false
  m_initialized: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('AutoDepositUpdate::AutoDepositUpdate') }
  override destroy(): void { return untranslated('AutoDepositUpdate::~AutoDepositUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('AutoDepositUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('AutoDepositUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('AutoDepositUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AutoDepositUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('AutoDepositUpdate::loadPostProcess') }
  getAutoDepositUpdateModuleData(): AutoDepositUpdateModuleData | null { return untranslated('AutoDepositUpdate::getAutoDepositUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('AutoDepositUpdate::friend_newModuleData') }
  awardInitialCaptureBonus(player: Player | null): void { return untranslated('AutoDepositUpdate::awardInitialCaptureBonus') }
  override update(): UpdateSleepTime { return untranslated('AutoDepositUpdate::update') }
  getUpgradedSupplyBoost(): number { return untranslated('AutoDepositUpdate::getUpgradedSupplyBoost') }
}

export function parseUpgradePair(ini: INI, instance: unknown, store: Ref<upgradePair[]>, userData: unknown): void { return untranslated('parseUpgradePair') }
