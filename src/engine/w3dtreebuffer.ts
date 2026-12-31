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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DTreeBuffer.h. Take this line away when the file is translated.

import { BreezeInfo, CameraClass, Coord3D, DX8IndexBufferClass, DX8VertexBufferClass, DrawableID, GeometryInfo, GlobalData_TerrainLighting, Object, ObjectID, Region2D, Snapshot, TextureClass, TileData, Vector3, W3DProjectedShadow, W3DTreeDrawModuleData, Xfer, blank, untranslated } from './all.ts'

export class W3DTreeBuffer extends Snapshot {
  m_vertexTree: (DX8VertexBufferClass | null)[] = Array.from({ length: 1 }, () => null)
  m_indexTree: (DX8IndexBufferClass | null)[] = Array.from({ length: 1 }, () => null)
  m_dwTreePixelShader: number = 0
  m_dwTreeVertexShader: number = 0
  m_areaPartition: (number)[] = Array.from({ length: 10000 }, () => 0)
  m_bounds: Region2D = blank(() => new Region2D())
  m_treeTexture: TextureClass | null = null
  m_textureWidth: number = 0
  m_textureHeight: number = 0
  m_curNumTreeVertices: (number)[] = Array.from({ length: 1 }, () => 0)
  m_curNumTreeIndices: (number)[] = Array.from({ length: 1 }, () => 0)
  m_trees: (unknown)[] = Array.from({ length: 4000 }, () => null)
  m_numTrees: number = 0
  m_anythingChanged: boolean = false
  m_anyPushChanged: boolean = false
  m_updateAllKeys: boolean = false
  m_initialized: boolean = false
  m_isTerrainPass: boolean = false
  m_needToUpdateTexture: boolean = false
  m_treeTypes: (unknown)[] = Array.from({ length: 64 }, () => null)
  m_numTreeTypes: number = 0
  m_numTiles: number = 0
  m_sourceTiles: (TileData | null)[] = Array.from({ length: 512 }, () => null)
  m_cameraLookAtVector: Vector3 = blank(() => new Vector3())
  m_swayOffsets: (Vector3)[] = Array.from({ length: 100 }, () => blank(() => new Vector3()))
  m_curSwayVersion: number = 0
  m_curSwayOffset: (number)[] = Array.from({ length: 10 }, () => 0)
  m_curSwayStep: (number)[] = Array.from({ length: 10 }, () => 0)
  m_curSwayFactor: (number)[] = Array.from({ length: 10 }, () => 0)
  m_shadow: W3DProjectedShadow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('W3DTreeBuffer::~W3DTreeBuffer') }
  addTree(id: DrawableID, location: Coord3D, scale: number, angle: number, randomScaleAmount: number, data: W3DTreeDrawModuleData | null): void { return untranslated('W3DTreeBuffer::addTree') }
  unitMoved(unit: Object | null): void { return untranslated('W3DTreeBuffer::unitMoved') }
  addTreeType(data: W3DTreeDrawModuleData | null): number { return untranslated('W3DTreeBuffer::addTreeType') }
  updateTreePosition(id: DrawableID, location: Coord3D, angle: number): boolean { return untranslated('W3DTreeBuffer::updateTreePosition') }
  pushAsideTree(id: DrawableID, pusherPos: Coord3D | null, pusherDirection: Coord3D | null, pusherID: ObjectID): void { return untranslated('W3DTreeBuffer::pushAsideTree') }
  removeTree(id: DrawableID): void { return untranslated('W3DTreeBuffer::removeTree') }
  removeTreesForConstruction(pos: Coord3D | null, geom: GeometryInfo, angle: number): void { return untranslated('W3DTreeBuffer::removeTreesForConstruction') }
  setTextureLOD(lod: number): void { return untranslated('W3DTreeBuffer::setTextureLOD') }
  clearAllTrees(): void { return untranslated('W3DTreeBuffer::clearAllTrees') }
  setBounds(bounds: Region2D): void { return untranslated('W3DTreeBuffer::setBounds') }
  drawTrees(camera: CameraClass | null, pDynamicLightsIterator: unknown): void { return untranslated('W3DTreeBuffer::drawTrees') }
  doFullUpdate(): void { return untranslated('W3DTreeBuffer::doFullUpdate') }
  setIsTerrain(): void { return untranslated('W3DTreeBuffer::setIsTerrain') }
  needToDraw(): boolean { return untranslated('W3DTreeBuffer::needToDraw') }
  getNumTiles(): number { return untranslated('W3DTreeBuffer::getNumTiles') }
  getSourceTile(ndx: number): TileData | null { return untranslated('W3DTreeBuffer::getSourceTile') }
  allocateTreeBuffers(): void { return untranslated('W3DTreeBuffer::allocateTreeBuffers') }
  freeTreeBuffers(): void { return untranslated('W3DTreeBuffer::freeTreeBuffers') }
  override crc(xfer: Xfer | null): void { return untranslated('W3DTreeBuffer::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('W3DTreeBuffer::xfer') }
  override loadPostProcess(): void { return untranslated('W3DTreeBuffer::loadPostProcess') }
  updateSway(info: BreezeInfo): void { return untranslated('W3DTreeBuffer::updateSway') }
  loadTreesInVertexAndIndexBuffers(pDynamicLightsIterator: unknown): void { return untranslated('W3DTreeBuffer::loadTreesInVertexAndIndexBuffers') }
  updateVertexBuffer(): void { return untranslated('W3DTreeBuffer::updateVertexBuffer') }
  cull(camera: CameraClass | null): void { return untranslated('W3DTreeBuffer::cull') }
  doLighting(normal: Vector3 | null, objectLighting: GlobalData_TerrainLighting | null, emissive: Vector3 | null, vertexDiffuse: number, scale: number): number { return untranslated('W3DTreeBuffer::doLighting') }
  updateTexture(): void { return untranslated('W3DTreeBuffer::updateTexture') }
  getPartitionBucket(pos: Coord3D): number { return untranslated('W3DTreeBuffer::getPartitionBucket') }
  updateTopplingTree(tree: unknown): void { return untranslated('W3DTreeBuffer::updateTopplingTree') }
  applyTopplingForce(tree: unknown, toppleDirection: Coord3D | null, toppleSpeed: number, options: number): void { return untranslated('W3DTreeBuffer::applyTopplingForce') }
}

export class W3DTreeBuffer_W3DTreeTextureClass extends TextureClass {
  constructor(width: number, height: number) { super(...([] as unknown as ConstructorParameters<typeof TextureClass>)); untranslated('W3DTreeBuffer::W3DTreeTextureClass::W3DTreeBuffer::W3DTreeTextureClass') }
  override glueEnforcer(): number { return untranslated('W3DTreeBuffer::W3DTreeTextureClass::glueEnforcer') }
  override Apply(stage: number): void { return untranslated('W3DTreeBuffer::W3DTreeTextureClass::Apply') }
  update(buffer: W3DTreeBuffer | null): number { return untranslated('W3DTreeBuffer::W3DTreeTextureClass::update') }
  setLOD(LOD: number): void { return untranslated('W3DTreeBuffer::W3DTreeTextureClass::setLOD') }
}
