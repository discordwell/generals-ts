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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/TerrainRoads.h. Take this line away when the file is translated.

import { BodyDamageType, BridgeTowerType, type FieldParse, INI, RGBColor, SubsystemInterface, blank, untranslated } from './all.ts'

export class TerrainRoadType {
  m_name: string = ''
  m_isBridge: boolean = false
  m_id: number = 0
  m_next: TerrainRoadType | null = null
  static m_terrainRoadFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  static m_terrainBridgeFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_roadWidth: number = 0
  m_roadWidthInTexture: number = 0
  m_bridgeScale: number = 0
  m_scaffoldObjectName: string = ''
  m_scaffoldSupportObjectName: string = ''
  m_radarColor: RGBColor = blank(() => new RGBColor())
  m_bridgeModelName: string = ''
  m_texture: string = ''
  m_bridgeModelNameDamaged: string = ''
  m_textureDamaged: string = ''
  m_bridgeModelNameReallyDamaged: string = ''
  m_textureReallyDamaged: string = ''
  m_bridgeModelNameBroken: string = ''
  m_textureBroken: string = ''
  m_towerObjectName: (string)[] = Array.from({ length: 4 }, () => '')
  m_damageToSoundString: (string)[] = Array.from({ length: 4 }, () => '')
  m_damageToOCLString: ((string)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => ''))
  m_damageToFXString: ((string)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => ''))
  m_repairedToSoundString: (string)[] = Array.from({ length: 4 }, () => '')
  m_repairedToOCLString: ((string)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => ''))
  m_repairedToFXString: ((string)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => ''))
  m_transitionEffectsHeight: number = 0
  m_numFXPerType: number = 0
  constructor() {  }
  destroy(): void { return untranslated('TerrainRoadType::~TerrainRoadType') }
  getName(): string { return untranslated('TerrainRoadType::getName') }
  getTexture(): string { return untranslated('TerrainRoadType::getTexture') }
  isBridge(): boolean { return untranslated('TerrainRoadType::isBridge') }
  getID(): number { return untranslated('TerrainRoadType::getID') }
  getRoadWidth(): number { return untranslated('TerrainRoadType::getRoadWidth') }
  getRoadWidthInTexture(): number { return untranslated('TerrainRoadType::getRoadWidthInTexture') }
  getBridgeScale(): number { return untranslated('TerrainRoadType::getBridgeScale') }
  getScaffoldObjectName(): string { return untranslated('TerrainRoadType::getScaffoldObjectName') }
  getScaffoldSupportObjectName(): string { return untranslated('TerrainRoadType::getScaffoldSupportObjectName') }
  getRadarColor(): RGBColor { return untranslated('TerrainRoadType::getRadarColor') }
  getBridgeModel(): string { return untranslated('TerrainRoadType::getBridgeModel') }
  getBridgeModelNameDamaged(): string { return untranslated('TerrainRoadType::getBridgeModelNameDamaged') }
  getBridgeModelNameReallyDamaged(): string { return untranslated('TerrainRoadType::getBridgeModelNameReallyDamaged') }
  getBridgeModelNameBroken(): string { return untranslated('TerrainRoadType::getBridgeModelNameBroken') }
  getTextureDamaged(): string { return untranslated('TerrainRoadType::getTextureDamaged') }
  getTextureReallyDamaged(): string { return untranslated('TerrainRoadType::getTextureReallyDamaged') }
  getTextureBroken(): string { return untranslated('TerrainRoadType::getTextureBroken') }
  getTowerObjectName(tower: BridgeTowerType): string { return untranslated('TerrainRoadType::getTowerObjectName') }
  getDamageToSoundString(state: BodyDamageType): string { return untranslated('TerrainRoadType::getDamageToSoundString') }
  getDamageToOCLString(state: BodyDamageType, index: number): string { return untranslated('TerrainRoadType::getDamageToOCLString') }
  getDamageToFXString(state: BodyDamageType, index: number): string { return untranslated('TerrainRoadType::getDamageToFXString') }
  getRepairedToSoundString(state: BodyDamageType): string { return untranslated('TerrainRoadType::getRepairedToSoundString') }
  getRepairedToOCLString(state: BodyDamageType, index: number): string { return untranslated('TerrainRoadType::getRepairedToOCLString') }
  getRepairedToFXString(state: BodyDamageType, index: number): string { return untranslated('TerrainRoadType::getRepairedToFXString') }
  getTransitionEffectsHeight(): number { return untranslated('TerrainRoadType::getTransitionEffectsHeight') }
  getNumFXPerType(): number { return untranslated('TerrainRoadType::getNumFXPerType') }
  friend_setName(name: string): void { return untranslated('TerrainRoadType::friend_setName') }
  friend_setTexture(texture: string): void { return untranslated('TerrainRoadType::friend_setTexture') }
  friend_setBridge(isBridge: boolean): void { return untranslated('TerrainRoadType::friend_setBridge') }
  friend_setID(id: number): void { return untranslated('TerrainRoadType::friend_setID') }
  friend_setNext(next: TerrainRoadType | null): void { return untranslated('TerrainRoadType::friend_setNext') }
  friend_getNext(): TerrainRoadType | null { return untranslated('TerrainRoadType::friend_getNext') }
  friend_setRoadWidth(width: number): void { return untranslated('TerrainRoadType::friend_setRoadWidth') }
  friend_setRoadWidthInTexture(width: number): void { return untranslated('TerrainRoadType::friend_setRoadWidthInTexture') }
  friend_setBridgeScale(scale: number): void { return untranslated('TerrainRoadType::friend_setBridgeScale') }
  friend_setScaffoldObjectName(name: string): void { return untranslated('TerrainRoadType::friend_setScaffoldObjectName') }
  friend_setScaffoldSupportObjectName(name: string): void { return untranslated('TerrainRoadType::friend_setScaffoldSupportObjectName') }
  friend_setBridgeModelName(name: string): void { return untranslated('TerrainRoadType::friend_setBridgeModelName') }
  friend_setBridgeModelNameDamaged(name: string): void { return untranslated('TerrainRoadType::friend_setBridgeModelNameDamaged') }
  friend_setBridgeModelNameReallyDamaged(name: string): void { return untranslated('TerrainRoadType::friend_setBridgeModelNameReallyDamaged') }
  friend_setBridgeModelNameBroken(name: string): void { return untranslated('TerrainRoadType::friend_setBridgeModelNameBroken') }
  friend_setTextureDamaged(texture: string): void { return untranslated('TerrainRoadType::friend_setTextureDamaged') }
  friend_setTextureReallyDamaged(texture: string): void { return untranslated('TerrainRoadType::friend_setTextureReallyDamaged') }
  friend_setTextureBroken(texture: string): void { return untranslated('TerrainRoadType::friend_setTextureBroken') }
  friend_setTowerObjectName(tower: BridgeTowerType, name: string): void { return untranslated('TerrainRoadType::friend_setTowerObjectName') }
  friend_setDamageToSoundString(state: BodyDamageType, s: string): void { return untranslated('TerrainRoadType::friend_setDamageToSoundString') }
  friend_setDamageToOCLString(state: BodyDamageType, index: number, s: string): void { return untranslated('TerrainRoadType::friend_setDamageToOCLString') }
  friend_setDamageToFXString(state: BodyDamageType, index: number, s: string): void { return untranslated('TerrainRoadType::friend_setDamageToFXString') }
  friend_setRepairedToSoundString(state: BodyDamageType, s: string): void { return untranslated('TerrainRoadType::friend_setRepairedToSoundString') }
  friend_setRepairedToOCLString(state: BodyDamageType, index: number, s: string): void { return untranslated('TerrainRoadType::friend_setRepairedToOCLString') }
  friend_setRepairedToFXString(state: BodyDamageType, index: number, s: string): void { return untranslated('TerrainRoadType::friend_setRepairedToFXString') }
  friend_setTransitionEffectsHeight(height: number): void { return untranslated('TerrainRoadType::friend_setTransitionEffectsHeight') }
  friend_setNumFXPerType(num: number): void { return untranslated('TerrainRoadType::friend_setNumFXPerType') }
  getRoadFieldParse(): readonly FieldParse<TerrainRoadType>[] { return untranslated('TerrainRoadType::getRoadFieldParse') }
  getBridgeFieldParse(): readonly FieldParse<TerrainRoadType>[] { return untranslated('TerrainRoadType::getBridgeFieldParse') }
  static parseTransitionToOCL(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('TerrainRoadType::parseTransitionToOCL') }
  static parseTransitionToFX(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('TerrainRoadType::parseTransitionToFX') }
}

export class TerrainRoadCollection extends SubsystemInterface {
  m_roadList: TerrainRoadType | null = null
  m_bridgeList: TerrainRoadType | null = null
  static m_idCounter: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('TerrainRoadCollection::~TerrainRoadCollection') }
  override init(): void { return untranslated('TerrainRoadCollection::init') }
  override reset(): void { return untranslated('TerrainRoadCollection::reset') }
  override update(): void { return untranslated('TerrainRoadCollection::update') }
  findRoad(name: string): TerrainRoadType | null { return untranslated('TerrainRoadCollection::findRoad') }
  newRoad(name: string): TerrainRoadType | null { return untranslated('TerrainRoadCollection::newRoad') }
  firstRoad(): TerrainRoadType | null { return untranslated('TerrainRoadCollection::firstRoad') }
  nextRoad(road: TerrainRoadType | null): TerrainRoadType | null { return untranslated('TerrainRoadCollection::nextRoad') }
  findBridge(name: string): TerrainRoadType | null { return untranslated('TerrainRoadCollection::findBridge') }
  newBridge(name: string): TerrainRoadType | null { return untranslated('TerrainRoadCollection::newBridge') }
  firstBridge(): TerrainRoadType | null { return untranslated('TerrainRoadCollection::firstBridge') }
  nextBridge(bridge: TerrainRoadType | null): TerrainRoadType | null { return untranslated('TerrainRoadCollection::nextBridge') }
  findRoadOrBridge(name: string): TerrainRoadType | null { return untranslated('TerrainRoadCollection::findRoadOrBridge') }
}
