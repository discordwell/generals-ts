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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BattleBusSlowDeathBehavior.h. Take this line away when the file is translated.

import { DamageInfo, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, SlowDeathBehavior, SlowDeathBehaviorModuleData, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class BattleBusSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  m_fxStartUndeath: FXList | null = null
  m_oclStartUndeath: ObjectCreationList | null = null
  m_fxHitGround: FXList | null = null
  m_oclHitGround: ObjectCreationList | null = null
  m_throwForce: number = 0
  m_percentDamageToPassengers: number = 0
  m_emptyHulkDestructionDelay: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BattleBusSlowDeathBehaviorModuleData::buildFieldParse') }
}

export class BattleBusSlowDeathBehavior extends SlowDeathBehavior {
  m_isRealDeath: boolean = false
  m_isInFirstDeath: boolean = false
  m_groundCheckFrame: number = 0
  m_penaltyDeathFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SlowDeathBehavior>)); untranslated('BattleBusSlowDeathBehavior::BattleBusSlowDeathBehavior') }
  override destroy(): void { return untranslated('BattleBusSlowDeathBehavior::~BattleBusSlowDeathBehavior') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BattleBusSlowDeathBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BattleBusSlowDeathBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BattleBusSlowDeathBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BattleBusSlowDeathBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('BattleBusSlowDeathBehavior::loadPostProcess') }
  getBattleBusSlowDeathBehaviorModuleData(): BattleBusSlowDeathBehaviorModuleData | null { return untranslated('BattleBusSlowDeathBehavior::getBattleBusSlowDeathBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('BattleBusSlowDeathBehavior::friend_newModuleData') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('BattleBusSlowDeathBehavior::onDie') }
  override beginSlowDeath(damageInfo: DamageInfo | null): void { return untranslated('BattleBusSlowDeathBehavior::beginSlowDeath') }
  override update(): UpdateSleepTime { return untranslated('BattleBusSlowDeathBehavior::update') }
}
