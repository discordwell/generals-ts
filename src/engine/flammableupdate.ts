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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FlammableUpdate.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModuleInterface, FlammabilityStatusType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class FlammableUpdateModuleData extends UpdateModuleData {
  m_burnedDelay: number = 0
  m_aflameDuration: number = 0
  m_aflameDamageDelay: number = 0
  m_aflameDamageAmount: number = 0
  m_burningSoundName: string = ''
  m_flameDamageLimitData: number = 0
  m_flameDamageExpirationDelay: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FlammableUpdateModuleData::buildFieldParse') }
}

export class FlammableUpdate extends UpdateModule implements DamageModuleInterface {
  m_status: FlammabilityStatusType = 0 as FlammabilityStatusType
  m_aflameEndFrame: number = 0
  m_burnedEndFrame: number = 0
  m_damageEndFrame: number = 0
  m_audioHandle: number = 0
  m_flameDamageLimit: number = 0
  m_lastFlameDamageDealt: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('FlammableUpdate::FlammableUpdate') }
  override destroy(): void { return untranslated('FlammableUpdate::~FlammableUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FlammableUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FlammableUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FlammableUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FlammableUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('FlammableUpdate::loadPostProcess') }
  getFlammableUpdateModuleData(): FlammableUpdateModuleData | null { return untranslated('FlammableUpdate::getFlammableUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FlammableUpdate::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('FlammableUpdate::getInterfaceMask') }
  override getDamage(): DamageModuleInterface | null { return untranslated('FlammableUpdate::getDamage') }
  tryToIgnite(): void { return untranslated('FlammableUpdate::tryToIgnite') }
  wouldIgnite(): boolean { return untranslated('FlammableUpdate::wouldIgnite') }
  override update(): UpdateSleepTime { return untranslated('FlammableUpdate::update') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('FlammableUpdate::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('FlammableUpdate::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('FlammableUpdate::onBodyDamageStateChange') }
  calcSleepTime(): UpdateSleepTime { return untranslated('FlammableUpdate::calcSleepTime') }
  doAflameDamage(): void { return untranslated('FlammableUpdate::doAflameDamage') }
  startBurningSound(): void { return untranslated('FlammableUpdate::startBurningSound') }
  stopBurningSound(): void { return untranslated('FlammableUpdate::stopBurningSound') }
}
