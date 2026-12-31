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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpawnBehavior.h. Take this line away when the file is translated.

import { AbleToAttackType, BehaviorModuleData, BodyDamageType, CanAttackResult, CommandSourceType, Coord3D, DamageInfo, DamageModuleInterface, DamageTypeFlags, DieModuleInterface, DieMuxData, DisabledType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, ThingTemplate, UpdateModule, UpdateModuleInterface, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class SpawnBehaviorModuleData extends BehaviorModuleData {
  m_spawnNumberData: number = 0
  m_spawnStartNumberData: number = 0
  m_spawnReplaceDelayData: number = 0
  m_initialBurst: number = 0
  m_isOneShotData: boolean = false
  m_canReclaimOrphans: boolean = false
  m_aggregateHealth: boolean = false
  m_exitByBudding: boolean = false
  m_spawnedRequireSpawner: boolean = false
  m_slavesHaveFreeWill: boolean = false
  m_damageTypesToPropagateToSlaves: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_spawnTemplateNameData: (string)[] = []
  m_dieMuxData: DieMuxData = blank(() => new DieMuxData())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpawnBehaviorModuleData::buildFieldParse') }
}

export class SpawnBehaviorInterface {
  maySpawnSelfTaskAI(maxSelfTaskersRatio: number): boolean { return untranslated('SpawnBehaviorInterface::maySpawnSelfTaskAI = 0') }
  onSpawnDeath(deadSpawn: ObjectID, damageInfo: DamageInfo | null): void { return untranslated('SpawnBehaviorInterface::onSpawnDeath = 0') }
  getClosestSlave(pos: Coord3D | null): Object | null { return untranslated('SpawnBehaviorInterface::getClosestSlave = 0') }
  orderSlavesToAttackTarget(target: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('SpawnBehaviorInterface::orderSlavesToAttackTarget = 0') }
  orderSlavesToAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('SpawnBehaviorInterface::orderSlavesToAttackPosition = 0') }
  getCanAnySlavesAttackSpecificTarget(attackType: AbleToAttackType, target: Object | null, cmdSource: CommandSourceType): CanAttackResult { return untranslated('SpawnBehaviorInterface::getCanAnySlavesAttackSpecificTarget = 0') }
  getCanAnySlavesUseWeaponAgainstTarget(attackType: AbleToAttackType, victim: Object | null, pos: Coord3D | null, cmdSource: CommandSourceType): CanAttackResult { return untranslated('SpawnBehaviorInterface::getCanAnySlavesUseWeaponAgainstTarget = 0') }
  canAnySlavesAttack(): boolean { return untranslated('SpawnBehaviorInterface::canAnySlavesAttack = 0') }
  orderSlavesToGoIdle(cmdSource: CommandSourceType): void { return untranslated('SpawnBehaviorInterface::orderSlavesToGoIdle = 0') }
  orderSlavesDisabledUntil(type: DisabledType, frame: number): void { return untranslated('SpawnBehaviorInterface::orderSlavesDisabledUntil = 0') }
  orderSlavesToClearDisabled(type: DisabledType): void { return untranslated('SpawnBehaviorInterface::orderSlavesToClearDisabled = 0') }
  giveSlavesStealthUpgrade(grantStealth: boolean): void { return untranslated('SpawnBehaviorInterface::giveSlavesStealthUpgrade = 0') }
  areAllSlavesStealthed(): boolean { return untranslated('SpawnBehaviorInterface::areAllSlavesStealthed = 0') }
  revealSlaves(): void { return untranslated('SpawnBehaviorInterface::revealSlaves = 0') }
  doSlavesHaveFreedom(): boolean { return untranslated('SpawnBehaviorInterface::doSlavesHaveFreedom = 0') }
}

export class SpawnBehavior extends UpdateModule implements SpawnBehaviorInterface, DieModuleInterface, DamageModuleInterface {
  m_spawnTemplate: ThingTemplate | null = null
  m_oneShotCountdown: number = 0
  m_framesToWait: number = 0
  m_firstBatchCount: number = 0
  m_replacementTimes: (number)[] = []
  m_spawnIDs: (ObjectID)[] = []
  m_active: boolean = false
  m_aggregateHealth: boolean = false
  m_initialBurstTimesInited: boolean = false
  m_spawnCount: number = 0
  m_selfTaskingSpawnCount: number = 0
  m_initialBurstCountdown: number = 0
  m_templateNameIterator: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SpawnBehavior::SpawnBehavior') }
  override destroy(): void { return untranslated('SpawnBehavior::~SpawnBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpawnBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpawnBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpawnBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpawnBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('SpawnBehavior::loadPostProcess') }
  getSpawnBehaviorModuleData(): SpawnBehaviorModuleData | null { return untranslated('SpawnBehavior::getSpawnBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpawnBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('SpawnBehavior::getInterfaceMask') }
  override onDelete(): void { return untranslated('SpawnBehavior::onDelete') }
  override getUpdate(): UpdateModuleInterface | null { return untranslated('SpawnBehavior::getUpdate') }
  override getDie(): DieModuleInterface | null { return untranslated('SpawnBehavior::getDie') }
  override getDamage(): DamageModuleInterface | null { return untranslated('SpawnBehavior::getDamage') }
  override getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return untranslated('SpawnBehavior::getSpawnBehaviorInterface') }
  override update(): UpdateSleepTime { return untranslated('SpawnBehavior::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('SpawnBehavior::onDie') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('SpawnBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('SpawnBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('SpawnBehavior::onBodyDamageStateChange') }
  maySpawnSelfTaskAI(maxSelfTaskersRatio: number): boolean { return untranslated('SpawnBehavior::maySpawnSelfTaskAI') }
  onSpawnDeath(deadSpawn: ObjectID, damageInfo: DamageInfo | null): void { return untranslated('SpawnBehavior::onSpawnDeath') }
  getClosestSlave(pos: Coord3D | null): Object | null { return untranslated('SpawnBehavior::getClosestSlave') }
  orderSlavesToAttackTarget(target: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('SpawnBehavior::orderSlavesToAttackTarget') }
  orderSlavesToAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('SpawnBehavior::orderSlavesToAttackPosition') }
  getCanAnySlavesAttackSpecificTarget(attackType: AbleToAttackType, target: Object | null, cmdSource: CommandSourceType): CanAttackResult { return untranslated('SpawnBehavior::getCanAnySlavesAttackSpecificTarget') }
  getCanAnySlavesUseWeaponAgainstTarget(attackType: AbleToAttackType, victim: Object | null, pos: Coord3D | null, cmdSource: CommandSourceType): CanAttackResult { return untranslated('SpawnBehavior::getCanAnySlavesUseWeaponAgainstTarget') }
  canAnySlavesAttack(): boolean { return untranslated('SpawnBehavior::canAnySlavesAttack') }
  orderSlavesToGoIdle(cmdSource: CommandSourceType): void { return untranslated('SpawnBehavior::orderSlavesToGoIdle') }
  orderSlavesDisabledUntil(type: DisabledType, frame: number): void { return untranslated('SpawnBehavior::orderSlavesDisabledUntil') }
  orderSlavesToClearDisabled(type: DisabledType): void { return untranslated('SpawnBehavior::orderSlavesToClearDisabled') }
  giveSlavesStealthUpgrade(grantStealth: boolean): void { return untranslated('SpawnBehavior::giveSlavesStealthUpgrade') }
  areAllSlavesStealthed(): boolean { return untranslated('SpawnBehavior::areAllSlavesStealthed') }
  revealSlaves(): void { return untranslated('SpawnBehavior::revealSlaves') }
  doSlavesHaveFreedom(): boolean { return untranslated('SpawnBehavior::doSlavesHaveFreedom') }
  stopSpawning(): void { return untranslated('SpawnBehavior::stopSpawning') }
  startSpawning(): void { return untranslated('SpawnBehavior::startSpawning') }
  computeAggregateStates(): void { return untranslated('SpawnBehavior::computeAggregateStates') }
  shouldTryToSpawn(): boolean { return untranslated('SpawnBehavior::shouldTryToSpawn') }
  createSpawn(): boolean { return untranslated('SpawnBehavior::createSpawn') }
  reclaimOrphanSpawn(): Object | null { return untranslated('SpawnBehavior::reclaimOrphanSpawn') }
}
