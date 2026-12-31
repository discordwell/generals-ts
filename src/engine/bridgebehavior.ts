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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BridgeBehavior.h. Take this line away when the file is translated.

import { type AudioEventRTS, BehaviorModuleData, BodyDamageType, Bridge, BridgeInfo, BridgeTowerType, Coord3D, DamageInfo, DamageModuleInterface, DieModuleInterface, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectCreationList, ObjectID, type Ref, TerrainRoadType, Thing, UpdateModule, UpdateModuleInterface, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class TimeAndLocationInfo {
  delay: number = 0
  boneName: string = ''
}

export class BridgeFXInfo {
  fx: FXList | null = null
  timeAndLocationInfo: TimeAndLocationInfo = blank(() => new TimeAndLocationInfo())
}

export class BridgeOCLInfo {
  ocl: ObjectCreationList | null = null
  timeAndLocationInfo: TimeAndLocationInfo = blank(() => new TimeAndLocationInfo())
}

export class BridgeBehaviorInterface {
  setTower(towerType: BridgeTowerType, tower: Object | null): void { return untranslated('BridgeBehaviorInterface::setTower = 0') }
  getTowerID(towerType: BridgeTowerType): ObjectID { return untranslated('BridgeBehaviorInterface::getTowerID = 0') }
  createScaffolding(): void { return untranslated('BridgeBehaviorInterface::createScaffolding = 0') }
  removeScaffolding(): void { return untranslated('BridgeBehaviorInterface::removeScaffolding = 0') }
  isScaffoldInMotion(): boolean { return untranslated('BridgeBehaviorInterface::isScaffoldInMotion = 0') }
  isScaffoldPresent(): boolean { return untranslated('BridgeBehaviorInterface::isScaffoldPresent = 0') }
}

export class BridgeBehaviorModuleData extends BehaviorModuleData {
  m_lateralScaffoldSpeed: number = 0
  m_verticalScaffoldSpeed: number = 0
  m_fx: (BridgeFXInfo)[] = []
  m_ocl: (BridgeOCLInfo)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  override destroy(): void { return untranslated('BridgeBehaviorModuleData::~BridgeBehaviorModuleData') }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BridgeBehaviorModuleData::buildFieldParse') }
  static parseFX(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('BridgeBehaviorModuleData::parseFX') }
  static parseOCL(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('BridgeBehaviorModuleData::parseOCL') }
}

export class BridgeBehavior extends UpdateModule implements BridgeBehaviorInterface, DamageModuleInterface, DieModuleInterface {
  m_towerID: (ObjectID)[] = Array.from({ length: 4 }, () => 0 as ObjectID)
  m_damageToOCL: ((ObjectCreationList | null)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => null))
  m_damageToFX: ((FXList | null)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => null))
  m_damageToSound: (AudioEventRTS)[] = Array.from({ length: 4 }, () => null as unknown as AudioEventRTS)
  m_repairToOCL: ((ObjectCreationList | null)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => null))
  m_repairToFX: ((FXList | null)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => null))
  m_repairToSound: (AudioEventRTS)[] = Array.from({ length: 4 }, () => null as unknown as AudioEventRTS)
  m_fxResolved: boolean = false
  m_scaffoldPresent: boolean = false
  m_scaffoldObjectIDList: (ObjectID)[] = []
  m_deathFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('BridgeBehavior::BridgeBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BridgeBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BridgeBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BridgeBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BridgeBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('BridgeBehavior::loadPostProcess') }
  getBridgeBehaviorModuleData(): BridgeBehaviorModuleData | null { return untranslated('BridgeBehavior::getBridgeBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('BridgeBehavior::friend_newModuleData') }
  override destroy(): void { return untranslated('BridgeBehavior::~BridgeBehavior') }
  static override getInterfaceMask(): number { return untranslated('BridgeBehavior::getInterfaceMask') }
  override getBridgeBehaviorInterface(): BridgeBehaviorInterface | null { return untranslated('BridgeBehavior::getBridgeBehaviorInterface') }
  override onDelete(): void { return untranslated('BridgeBehavior::onDelete') }
  override getDamage(): DamageModuleInterface | null { return untranslated('BridgeBehavior::getDamage') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('BridgeBehavior::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('BridgeBehavior::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('BridgeBehavior::onBodyDamageStateChange') }
  override getDie(): DieModuleInterface | null { return untranslated('BridgeBehavior::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('BridgeBehavior::onDie') }
  override getUpdate(): UpdateModuleInterface | null { return untranslated('BridgeBehavior::getUpdate') }
  override update(): UpdateSleepTime { return untranslated('BridgeBehavior::update') }
  static getBridgeBehaviorInterfaceFromObject(obj: Object | null): BridgeBehaviorInterface | null { return untranslated('BridgeBehavior::getBridgeBehaviorInterfaceFromObject') }
  setTower(towerType: BridgeTowerType, tower: Object | null): void { return untranslated('BridgeBehavior::setTower') }
  getTowerID(towerType: BridgeTowerType): ObjectID { return untranslated('BridgeBehavior::getTowerID') }
  createScaffolding(): void { return untranslated('BridgeBehavior::createScaffolding') }
  removeScaffolding(): void { return untranslated('BridgeBehavior::removeScaffolding') }
  isScaffoldInMotion(): boolean { return untranslated('BridgeBehavior::isScaffoldInMotion') }
  isScaffoldPresent(): boolean { return untranslated('BridgeBehavior::isScaffoldPresent') }
  resolveFX(): void { return untranslated('BridgeBehavior::resolveFX') }
  handleObjectsOnBridgeOnDie(): void { return untranslated('BridgeBehavior::handleObjectsOnBridgeOnDie') }
  doAreaEffects(bridgeTemplate: TerrainRoadType | null, bridge: Bridge | null, ocl: ObjectCreationList | null, fx: FXList | null): void { return untranslated('BridgeBehavior::doAreaEffects') }
  setScaffoldData(obj: Object | null, angle: Ref<number> | null, sunkenHeight: Ref<number> | null, riseToPos: Coord3D | null, buildPos: Coord3D | null, bridgeCenter: Coord3D | null): void { return untranslated('BridgeBehavior::setScaffoldData') }
  getRandomSurfacePosition(bridgeTemplate: TerrainRoadType | null, bridgeInfo: BridgeInfo | null, pos: Coord3D | null): void { return untranslated('BridgeBehavior::getRandomSurfacePosition') }
}
