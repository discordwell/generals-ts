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

// Translated to TypeScript and changed: GameClient/TerrainVisual.h and GameClient/Terrain/TerrainVisual.cpp.
// updateSeismicSimulations and addSeismicSimulation are not compiled (DO_SEISMIC_SIMULATIONS), so nobody makes a SeismicSimulationNode.

import {
  type Coord3D, type Drawable, G, type GeometryInfo, ICoord2D, type Matrix3D, type Object, type RGBColor, type Ref, Snapshot, SubsystemInterface, type TerrainType,
  type ThingTemplate, type WaterHandle, type WorldHeightMap, type Xfer, mixin, ref,
} from './all.ts'

/** Device independent implementation for visual terrain */
export interface TerrainVisual extends SubsystemInterface {}
export abstract class TerrainVisual extends Snapshot implements SubsystemInterface {
  m_name = '' // of SubsystemInterface
  /** file with terrain data */
  m_filenameString = ''

  constructor() {
    super()
    if (G.TheSubsystemList) G.TheSubsystemList.addSubsystem(this) // SubsystemInterface::SubsystemInterface
  }
  override destroy(): void {
    SubsystemInterface.prototype.destroy.call(this)
    super.destroy()
  }

  init(): void {}

  reset(): void {
    this.m_filenameString = ''
  }

  update(): void {
    // All the interesting stuff happens in load.  jba.
  }

  load(filename: string): boolean {
    // save the filename
    if (filename === '') return false

    this.m_filenameString = filename

    return true // success
  }

  /** get color of texture on the terrain at location specified */
  abstract getTerrainColorAt(x: number, y: number, pColor: RGBColor): void
  /** get the terrain tile type at the world location in the (x,y) plane ignoring Z */
  abstract getTerrainTile(x: number, y: number): TerrainType | null

  // water methods
  abstract enableWaterGrid(enable: boolean): void
  /** set min/max height values allowed in water grid pointed to by waterTable */
  abstract setWaterGridHeightClamps(waterTable: WaterHandle | null, minZ: number, maxZ: number): void
  /** adjust fallof parameters for grid change method */
  abstract setWaterAttenuationFactors(waterTable: WaterHandle | null, a: number, b: number, c: number, range: number): void
  /** set the water table position and orientation in world space */
  abstract setWaterTransform(waterTable: WaterHandle | null, angle: number, x: number, y: number, z: number): void
  abstract setWaterTransform_Matrix3D(transform: Matrix3D | null): void
  /** get water transform parameters */
  abstract getWaterTransform(waterTable: WaterHandle | null, transform: Matrix3D | null): void
  /** water grid resolution spacing */
  abstract setWaterGridResolution(waterTable: WaterHandle | null, gridCellsX: number, gridCellsY: number, cellSize: number): void
  abstract getWaterGridResolution(waterTable: WaterHandle | null, gridCellsX: Ref<number> | null, gridCellsY: Ref<number> | null, cellSize: Ref<number> | null): void
  /** adjust the velocity at a water grid point corresponding to the world x,y */
  abstract addWaterVelocity(worldX: number, worldY: number, velocity: number, preferredHeight: number): void
  /** get height of water grid at specified position */
  abstract getWaterGridHeight(worldX: number, worldY: number, height: Ref<number> | null): boolean

  /** set detail of terrain tracks. */
  abstract setTerrainTracksDetail(): void
  abstract setShoreLineDetail(): void

  /** Add a bib for an object at location. The C++ has 0 for `extra`. */
  abstract addFactionBib(factionBuilding: Object | null, highlight: boolean, extra?: number): void
  /** Add a bib for a drawable at location. The C++ has 0 for `extra`. */
  abstract addFactionBibDrawable(factionBuilding: Drawable | null, highlight: boolean, extra?: number): void
  abstract removeFactionBibDrawable(factionBuilding: Drawable | null): void
  abstract removeAllBibs(): void

  abstract removeTreesAndPropsForConstruction(pos: Coord3D | null, geom: GeometryInfo, angle: number): void

  abstract addProp(tt: ThingTemplate | null, pos: Coord3D | null, angle: number): void

  // Modify height.
  abstract setRawMapHeight(gridPos: ICoord2D | null, height: number): void
  abstract getRawMapHeight(gridPos: ICoord2D | null): number

  getLogicHeightMap(): WorldHeightMap | null { return null }

  /** Replace the skybox texture. Both have NumSkyboxTextures names. */
  abstract replaceSkyboxTextures(oldTexName: readonly string[], newTexName: readonly string[]): void

  override crc(xfer: Xfer | null): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)
  }

  override loadPostProcess(): void {}
}
mixin(TerrainVisual, SubsystemInterface)
