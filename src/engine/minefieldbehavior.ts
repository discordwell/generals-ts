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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/MinefieldBehavior.h. Take this line away when the file is translated.

import { BodyDamageType, CollideModuleInterface, Coord3D, DamageInfo, DamageModuleInterface, DieModuleInterface, INI, LandMineInterface, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectCreationList, ObjectID, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class MinefieldBehaviorModuleData extends UpdateModuleData {
  m_detonationWeapon: WeaponTemplate | null = null
  m_detonatedBy: number = 0
  m_stopsRegenAfterCreatorDies: boolean = false
  m_regenerates: boolean = false
  m_workersDetonate: boolean = false
  m_creatorDeathCheckRate: number = 0
  m_scootFromStartingPointTime: number = 0
  m_numVirtualMines: number = 0
  m_repeatDetonateMoveThresh: number = 0
  m_healthPercentToDrainPerSecond: number = 0
  m_ocl: ObjectCreationList | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('MinefieldBehaviorModuleData::buildFieldParse') }
}

export class MinefieldBehavior extends UpdateModule implements CollideModuleInterface, DamageModuleInterface, DieModuleInterface, LandMineInterface {
  m_nextDeathCheckFrame: number = 0
  m_scootFramesLeft: number = 0
  m_scootVel: Coord3D = blank(() => new Coord3D())
  m_scootAccel: Coord3D = blank(() => new Coord3D())
  m_virtualMinesRemaining: number = 0
  m_immunes: (MinefieldBehavior_ImmuneInfo)[] = Array.from({ length: 3 }, () => blank(() => new MinefieldBehavior_ImmuneInfo()))
  m_detonators: (MinefieldBehavior_DetonatorInfo)[] = []
  m_ignoreDamage: boolean = false
  m_regenerates: boolean = false
  m_draining: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('MinefieldBehavior::MinefieldBehavior') }
  override destroy(): void { return untranslated('MinefieldBehavior::~MinefieldBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('MinefieldBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('MinefieldBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('MinefieldBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('MinefieldBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('MinefieldBehavior::loadPostProcess') }
  getMinefieldBehaviorModuleData(): MinefieldBehaviorModuleData | null { return untranslated('MinefieldBehavior::getMinefieldBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('MinefieldBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('MinefieldBehavior::getInterfaceMask') }
  override getCollide(): CollideModuleInterface | null { return untranslated('MinefieldBehavior::getCollide') }
  override getLandMineInterface(): LandMineInterface | null { return untranslated('MinefieldBehavior::getLandMineInterface') }
  override getDamage(): DamageModuleInterface | null { return untranslated('MinefieldBehavior::getDamage') }
  override getDie(): DieModuleInterface | null { return untranslated('MinefieldBehavior::getDie') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('MinefieldBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('MinefieldBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('MinefieldBehavior::onBodyDamageStateChange') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('MinefieldBehavior::onDie') }
  override update(): UpdateSleepTime { return untranslated('MinefieldBehavior::update') }
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('MinefieldBehavior::onCollide') }
  wouldLikeToCollideWith(other: Object | null): boolean { return untranslated('MinefieldBehavior::wouldLikeToCollideWith') }
  isHijackedVehicleCrateCollide(): boolean { return untranslated('MinefieldBehavior::isHijackedVehicleCrateCollide') }
  isCarBombCrateCollide(): boolean { return untranslated('MinefieldBehavior::isCarBombCrateCollide') }
  isRailroad(): boolean { return untranslated('MinefieldBehavior::isRailroad') }
  isSalvageCrateCollide(): boolean { return untranslated('MinefieldBehavior::isSalvageCrateCollide') }
  isSabotageBuildingCrateCollide(): boolean { return untranslated('MinefieldBehavior::isSabotageBuildingCrateCollide') }
  setScootParms(start: Coord3D, end: Coord3D): void { return untranslated('MinefieldBehavior::setScootParms') }
  disarm(): void { return untranslated('MinefieldBehavior::disarm') }
  detonateOnce(position: Coord3D): void { return untranslated('MinefieldBehavior::detonateOnce') }
  calcSleepTime(): UpdateSleepTime { return untranslated('MinefieldBehavior::calcSleepTime') }
}

export class MinefieldBehavior_ImmuneInfo {
  id: ObjectID = 0 as ObjectID
  collideTime: number = 0
}

export class MinefieldBehavior_DetonatorInfo {
  id: ObjectID = 0 as ObjectID
  where: Coord3D = blank(() => new Coord3D())
}
