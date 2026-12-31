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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/TerrainVisual.h. Take this line away when the file is translated.

import { Coord3D, Drawable, GeometryInfo, ICoord2D, IRegion2D, Matrix3D, Object, RGBColor, type Real, type Ref, SeismicSimulationFilterBase_SeismicSimStatusCode, Snapshot, SubsystemInterface, TerrainType, ThingTemplate, WaterHandle, WorldHeightMapInterfaceClass, Xfer, blank, mixin, untranslated } from './all.ts'

export class SeismicSimulationFilterBase {
  filterCallback(heightMap: WorldHeightMapInterfaceClass | null, node: SeismicSimulationNode | null): SeismicSimulationFilterBase_SeismicSimStatusCode { return untranslated('SeismicSimulationFilterBase::filterCallback = 0') }
  applyGravityCallback(velocityIn: number): number { return untranslated('SeismicSimulationFilterBase::applyGravityCallback = 0') }
}

export class SeismicSimulationNode {
  m_region: IRegion2D = blank(() => new IRegion2D())
  m_center: ICoord2D = blank(() => new ICoord2D())
  m_clean: boolean = false
  m_magnitude: number = 0
  m_radius: number = 0
  m_life: number = 0
  callbackFilter: SeismicSimulationFilterBase | null = null
  /** The C++ has others: (const SeismicSimulationNode &) and (const Coord3D *, Real, Real, SeismicSimulationFilterBase *) */
  constructor() {  }
  handleFilterCallback(heightMap: WorldHeightMapInterfaceClass | null): SeismicSimulationFilterBase_SeismicSimStatusCode { return untranslated('SeismicSimulationNode::handleFilterCallback') }
  applyGravity(velocityIn: number): number { return untranslated('SeismicSimulationNode::applyGravity') }
}

export class DomeStyleSeismicFilter extends SeismicSimulationFilterBase {
  override filterCallback(heightMap: WorldHeightMapInterfaceClass | null, node: SeismicSimulationNode | null): SeismicSimulationFilterBase_SeismicSimStatusCode { return untranslated('DomeStyleSeismicFilter::filterCallback') }
  override applyGravityCallback(velocityIn: number): number { return untranslated('DomeStyleSeismicFilter::applyGravityCallback') }
}

export interface TerrainVisual extends SubsystemInterface {}
export class TerrainVisual extends Snapshot implements SubsystemInterface {
  m_filenameString: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('TerrainVisual::~TerrainVisual') }
  init(): void { return untranslated('TerrainVisual::init') }
  reset(): void { return untranslated('TerrainVisual::reset') }
  update(): void { return untranslated('TerrainVisual::update') }
  load(filename: string): boolean { return untranslated('TerrainVisual::load') }
  getTerrainColorAt(x: number, y: number, pColor: RGBColor | null): void { return untranslated('TerrainVisual::getTerrainColorAt = 0') }
  getTerrainTile(x: number, y: number): TerrainType | null { return untranslated('TerrainVisual::getTerrainTile = 0') }
  intersectTerrain(rayStart: Coord3D | null, rayEnd: Coord3D | null, result: Coord3D | null): boolean { return untranslated('TerrainVisual::intersectTerrain') }
  enableWaterGrid(enable: boolean): void { return untranslated('TerrainVisual::enableWaterGrid = 0') }
  setWaterGridHeightClamps(waterTable: WaterHandle | null, minZ: number, maxZ: number): void { return untranslated('TerrainVisual::setWaterGridHeightClamps = 0') }
  setWaterAttenuationFactors(waterTable: WaterHandle | null, a: number, b: number, c: number, range: number): void { return untranslated('TerrainVisual::setWaterAttenuationFactors = 0') }
  setWaterTransform(waterTable: WaterHandle | null, angle: number, x: number, y: number, z: number): void { return untranslated('TerrainVisual::setWaterTransform = 0') }
  setWaterTransform_Matrix3D(transform: Matrix3D | null): void { return untranslated('TerrainVisual::setWaterTransform(const Matrix3D *) = 0') }
  getWaterTransform(waterTable: WaterHandle | null, transform: Matrix3D | null): void { return untranslated('TerrainVisual::getWaterTransform = 0') }
  setWaterGridResolution(waterTable: WaterHandle | null, gridCellsX: number, gridCellsY: number, cellSize: number): void { return untranslated('TerrainVisual::setWaterGridResolution = 0') }
  getWaterGridResolution(waterTable: WaterHandle | null, gridCellsX: Ref<number> | null, gridCellsY: Ref<number> | null, cellSize: Ref<number> | null): void { return untranslated('TerrainVisual::getWaterGridResolution = 0') }
  changeWaterHeight(x: number, y: number, delta: number): void { return untranslated('TerrainVisual::changeWaterHeight = 0') }
  addWaterVelocity(worldX: number, worldY: number, velocity: number, preferredHeight: number): void { return untranslated('TerrainVisual::addWaterVelocity = 0') }
  getWaterGridHeight(worldX: number, worldY: number, height: Ref<number> | null): boolean { return untranslated('TerrainVisual::getWaterGridHeight = 0') }
  setTerrainTracksDetail(): void { return untranslated('TerrainVisual::setTerrainTracksDetail = 0') }
  setShoreLineDetail(): void { return untranslated('TerrainVisual::setShoreLineDetail = 0') }
  addFactionBib(factionBuilding: Object | null, highlight: boolean, extra?: number): void { return untranslated('TerrainVisual::addFactionBib = 0') }
  removeFactionBib(factionBuilding: Object | null): void { return untranslated('TerrainVisual::removeFactionBib = 0') }
  addFactionBibDrawable(factionBuilding: Drawable | null, highlight: boolean, extra?: number): void { return untranslated('TerrainVisual::addFactionBibDrawable = 0') }
  removeFactionBibDrawable(factionBuilding: Drawable | null): void { return untranslated('TerrainVisual::removeFactionBibDrawable = 0') }
  removeAllBibs(): void { return untranslated('TerrainVisual::removeAllBibs = 0') }
  removeBibHighlighting(): void { return untranslated('TerrainVisual::removeBibHighlighting = 0') }
  removeTreesAndPropsForConstruction(pos: Coord3D | null, geom: GeometryInfo, angle: number): void { return untranslated('TerrainVisual::removeTreesAndPropsForConstruction = 0') }
  addProp(tt: ThingTemplate | null, pos: Coord3D | null, angle: number): void { return untranslated('TerrainVisual::addProp = 0') }
  setRawMapHeight(gridPos: ICoord2D | null, height: number): void { return untranslated('TerrainVisual::setRawMapHeight = 0') }
  getRawMapHeight(gridPos: ICoord2D | null): number { return untranslated('TerrainVisual::getRawMapHeight = 0') }
  getLogicHeightMap(): unknown { return untranslated('TerrainVisual::getLogicHeightMap') }
  getClientHeightMap(): unknown { return untranslated('TerrainVisual::getClientHeightMap') }
  replaceSkyboxTextures(oldTexName: readonly string[], newTexName: readonly string[]): void { return untranslated('TerrainVisual::replaceSkyboxTextures = 0') }
  override crc(xfer: Xfer | null): void { return untranslated('TerrainVisual::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TerrainVisual::xfer') }
  override loadPostProcess(): void { return untranslated('TerrainVisual::loadPostProcess') }
}
mixin(TerrainVisual, SubsystemInterface)
