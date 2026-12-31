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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/TerrainTypes.h. Take this line away when the file is translated.

import { type FieldParse, SubsystemInterface, TerrainClass, untranslated } from './all.ts'

export class TerrainType {
  m_name: string = ''
  m_texture: string = ''
  m_blendEdgeTexture: boolean = false
  m_class: TerrainClass = 0 as TerrainClass
  m_restrictConstruction: boolean = false
  m_next: TerrainType | null = null
  static m_terrainTypeFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  destroy(): void { return untranslated('TerrainType::~TerrainType') }
  getName(): string { return untranslated('TerrainType::getName') }
  isBlendEdge(): boolean { return untranslated('TerrainType::isBlendEdge') }
  getClass(): TerrainClass { return untranslated('TerrainType::getClass') }
  getRestrictConstruction(): boolean { return untranslated('TerrainType::getRestrictConstruction') }
  getTexture(): string { return untranslated('TerrainType::getTexture') }
  friend_getNext(): TerrainType | null { return untranslated('TerrainType::friend_getNext') }
  friend_setName(name: string): void { return untranslated('TerrainType::friend_setName') }
  friend_setNext(next: TerrainType | null): void { return untranslated('TerrainType::friend_setNext') }
  friend_setTexture(texture: string): void { return untranslated('TerrainType::friend_setTexture') }
  friend_setClass(terrainClass: TerrainClass): void { return untranslated('TerrainType::friend_setClass') }
  friend_setRestrictConstruction(restrict: boolean): void { return untranslated('TerrainType::friend_setRestrictConstruction') }
  friend_setBlendEdge(isBlend: boolean): void { return untranslated('TerrainType::friend_setBlendEdge') }
  getFieldParse(): FieldParse | null { return untranslated('TerrainType::getFieldParse') }
}

export class TerrainTypeCollection extends SubsystemInterface {
  m_terrainList: TerrainType | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('TerrainTypeCollection::~TerrainTypeCollection') }
  override init(): void { return untranslated('TerrainTypeCollection::init') }
  override reset(): void { return untranslated('TerrainTypeCollection::reset') }
  override update(): void { return untranslated('TerrainTypeCollection::update') }
  findTerrain(name: string): TerrainType | null { return untranslated('TerrainTypeCollection::findTerrain') }
  newTerrain(name: string): TerrainType | null { return untranslated('TerrainTypeCollection::newTerrain') }
  firstTerrain(): TerrainType | null { return untranslated('TerrainTypeCollection::firstTerrain') }
  nextTerrain(terrainType: TerrainType | null): TerrainType | null { return untranslated('TerrainTypeCollection::nextTerrain') }
}
