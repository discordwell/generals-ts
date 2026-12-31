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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BridgeTowerBehavior.h. Take this line away when the file is translated.

import { BehaviorModule, BodyDamageType, BridgeTowerType, DamageInfo, DamageModuleInterface, DieModuleInterface, Module, ModuleData, NameKeyType, Object, ObjectID, Thing, Xfer, untranslated } from './all.ts'

export class BridgeTowerBehaviorInterface {
  setBridge(bridge: Object | null): void { return untranslated('BridgeTowerBehaviorInterface::setBridge = 0') }
  getBridgeID(): ObjectID { return untranslated('BridgeTowerBehaviorInterface::getBridgeID = 0') }
  setTowerType(type: BridgeTowerType): void { return untranslated('BridgeTowerBehaviorInterface::setTowerType = 0') }
}

export class BridgeTowerBehavior extends BehaviorModule implements BridgeTowerBehaviorInterface, DieModuleInterface, DamageModuleInterface {
  m_bridgeID: ObjectID = 0 as ObjectID
  m_type: BridgeTowerType = 0 as BridgeTowerType
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('BridgeTowerBehavior::BridgeTowerBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BridgeTowerBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BridgeTowerBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BridgeTowerBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BridgeTowerBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('BridgeTowerBehavior::loadPostProcess') }
  override destroy(): void { return untranslated('BridgeTowerBehavior::~BridgeTowerBehavior') }
  static override getInterfaceMask(): number { return untranslated('BridgeTowerBehavior::getInterfaceMask') }
  override getBridgeTowerBehaviorInterface(): BridgeTowerBehaviorInterface | null { return untranslated('BridgeTowerBehavior::getBridgeTowerBehaviorInterface') }
  setBridge(bridge: Object | null): void { return untranslated('BridgeTowerBehavior::setBridge') }
  getBridgeID(): ObjectID { return untranslated('BridgeTowerBehavior::getBridgeID') }
  setTowerType(type: BridgeTowerType): void { return untranslated('BridgeTowerBehavior::setTowerType') }
  static getBridgeTowerBehaviorInterfaceFromObject(obj: Object | null): BridgeTowerBehaviorInterface | null { return untranslated('BridgeTowerBehavior::getBridgeTowerBehaviorInterfaceFromObject') }
  override getDamage(): DamageModuleInterface | null { return untranslated('BridgeTowerBehavior::getDamage') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('BridgeTowerBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('BridgeTowerBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('BridgeTowerBehavior::onBodyDamageStateChange') }
  override getDie(): DieModuleInterface | null { return untranslated('BridgeTowerBehavior::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('BridgeTowerBehavior::onDie') }
}
