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

// Translated to TypeScript and changed: TerrainTypes.h and TerrainTypes.cpp.

import { type FieldParse, INI, SubsystemInterface, TerrainClass, terrainTypeNames } from './all.ts'

/** A terrain type definition */
export class TerrainType {
  /** Terrain entry name. */
  m_name: string = ''
  /** texture.tga file for terrain. */
  m_texture: string = ''
  /** Contains custom blend edges. */
  m_blendEdgeTexture: boolean = false
  /** Type classification of name. */
  m_class: TerrainClass = TerrainClass.TERRAIN_NONE
  /** Do not allow construction on this terrain tile. */
  m_restrictConstruction: boolean = false
  /** Next in terrain list. */
  m_next: TerrainType | null = null

  /** The parse table for INI definition. */
  static readonly m_terrainTypeFieldParseTable: readonly FieldParse<TerrainType>[] = [
    ['Texture', INI.parseAsciiString, null, 'm_texture'],
    ['BlendEdges', INI.parseBool, null, 'm_blendEdgeTexture'],
    ['Class', INI.parseIndexList, terrainTypeNames, 'm_class'],
    ['RestrictConstruction', INI.parseBool, null, 'm_restrictConstruction'],
  ]

  destroy(): void {}

  set(that: TerrainType): this {
    this.m_name = that.m_name
    this.m_texture = that.m_texture
    this.m_blendEdgeTexture = that.m_blendEdgeTexture
    this.m_class = that.m_class
    this.m_restrictConstruction = that.m_restrictConstruction
    this.m_next = that.m_next
    return this
  }

  getName(): string { return this.m_name }
  isBlendEdge(): boolean { return this.m_blendEdgeTexture }
  getClass(): TerrainClass { return this.m_class }
  getRestrictConstruction(): boolean { return this.m_restrictConstruction }
  getTexture(): string { return this.m_texture }

  // for use by the terrain collection only
  friend_getNext(): TerrainType | null { return this.m_next }
  friend_setName(name: string): void { this.m_name = name }
  friend_setNext(next: TerrainType | null): void { this.m_next = next }
  friend_setTexture(texture: string): void { this.m_texture = texture }
  friend_setClass(terrainClass: TerrainClass): void { this.m_class = terrainClass }
  friend_setRestrictConstruction(restrict: boolean): void { this.m_restrictConstruction = restrict }
  friend_setBlendEdge(isBlend: boolean): void { this.m_blendEdgeTexture = isBlend }

  getFieldParse(): readonly FieldParse<TerrainType>[] { return TerrainType.m_terrainTypeFieldParseTable }
}

/** The collection of all terrain types */
export class TerrainTypeCollection extends SubsystemInterface {
  /** List of available terrain types. */
  m_terrainList: TerrainType | null = null

  override destroy(): void {
    // delete all the type instances
    while (this.m_terrainList) {
      // get the next element
      const temp = this.m_terrainList.friend_getNext()

      // delete the head of the type list
      this.m_terrainList.destroy()

      // set the new head of the type list
      this.m_terrainList = temp
    }
    super.destroy()
  }

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  /** Find a terrain type given the name */
  findTerrain(name: string): TerrainType | null {
    for (let terrain = this.m_terrainList; terrain; terrain = terrain.friend_getNext()) {
      if (terrain.getName() === name) return terrain
    }

    // not found
    return null
  }

  /** Allocate a new type, assign the name, and tie to type list */
  newTerrain(name: string): TerrainType {
    // allocate a new type
    const terrain = new TerrainType()

    // copy default values from the default terrain entry
    const defaultTerrain = this.findTerrain('DefaultTerrain')
    if (defaultTerrain) terrain.set(defaultTerrain)

    // assign a name
    terrain.friend_setName(name)

    // tie to list
    terrain.friend_setNext(this.m_terrainList)
    this.m_terrainList = terrain

    // return the new terrain
    return terrain
  }

  firstTerrain(): TerrainType | null { return this.m_terrainList }
  nextTerrain(terrainType: TerrainType): TerrainType | null { return terrainType.friend_getNext() }
}
