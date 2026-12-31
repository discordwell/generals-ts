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
  type Coord3D, Cos, DEFAULT_SEISMIC_SIMULATION_MAGNITUDE, type Drawable, G, type GeometryInfo, ICoord2D, IRegion2D, MAP_XY_FACTOR, type Matrix3D, type Object, PI, REAL_TO_INT_FLOOR,
  REAL_TO_UNSIGNEDINT, type RGBColor, type Ref, SeismicSimulationFilterBase_SeismicSimStatusCode, Snapshot, SubsystemInterface, type TerrainType, type ThingTemplate, type WaterHandle,
  type WorldHeightMap, type WorldHeightMapInterfaceClass, type Xfer, mixin, ref,
} from './all.ts'

const fround = Math.fround

export abstract class SeismicSimulationFilterBase {
  abstract filterCallback(heightMap: WorldHeightMapInterfaceClass | null, node: SeismicSimulationNode): SeismicSimulationFilterBase_SeismicSimStatusCode
  abstract applyGravityCallback(velocityIn: number): number
}

export class SeismicSimulationNode {
  readonly m_region = new IRegion2D()
  readonly m_center = new ICoord2D()
  m_clean = false
  m_magnitude = DEFAULT_SEISMIC_SIMULATION_MAGNITUDE
  m_radius = 0
  m_life = 0
  callbackFilter: SeismicSimulationFilterBase | null = null

  constructor()
  constructor(ctr: Coord3D, rad: number, mag: number, cbf?: SeismicSimulationFilterBase | null)
  constructor(ctr?: Coord3D, rad = 0, mag = 0, cbf: SeismicSimulationFilterBase | null = null) {
    if (ctr === undefined) return
    this.m_center.x = REAL_TO_INT_FLOOR(fround(ctr.x / MAP_XY_FACTOR))
    this.m_center.y = REAL_TO_INT_FLOOR(fround(ctr.y / MAP_XY_FACTOR))
    this.m_radius = REAL_TO_UNSIGNEDINT(fround(fround(rad - 1) / MAP_XY_FACTOR))
    const regionSize = REAL_TO_UNSIGNEDINT(fround(rad / MAP_XY_FACTOR))
    this.m_region.lo.x = (this.m_center.x - regionSize) | 0
    this.m_region.lo.y = (this.m_center.y - regionSize) | 0
    this.m_region.hi.x = (this.m_center.x + regionSize) | 0
    this.m_region.hi.y = (this.m_center.y + regionSize) | 0
    this.callbackFilter = cbf
    this.m_magnitude = mag
  }

  /** The copy constructor. */
  clone(): SeismicSimulationNode {
    const node = new SeismicSimulationNode()
    node.m_center.set(this.m_center)
    node.m_radius = this.m_radius
    node.m_region.set(this.m_region)
    node.m_clean = this.m_clean
    node.callbackFilter = this.callbackFilter
    node.m_life = this.m_life
    node.m_magnitude = this.m_magnitude
    return node
  }

  handleFilterCallback(heightMap: WorldHeightMapInterfaceClass | null): SeismicSimulationFilterBase_SeismicSimStatusCode {
    if (this.callbackFilter === null) return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_INVALID

    ++this.m_life

    return this.callbackFilter.filterCallback(heightMap, this)
  }

  applyGravity(velocityIn: number): number {
    if (this.callbackFilter === null) return velocityIn // oops, we have no callback!

    return this.callbackFilter.applyGravityCallback(velocityIn)
  }
}

export class DomeStyleSeismicFilter extends SeismicSimulationFilterBase {
  override filterCallback(heightMap: WorldHeightMapInterfaceClass | null, node: SeismicSimulationNode): SeismicSimulationFilterBase_SeismicSimStatusCode {
    const life = node.m_life | 0

    if (heightMap === null) return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_INVALID

    if (life === 0) return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_ACTIVE
    if (life < 15) {
      // ADD HEIGHT BECAUSE THE EXPLOSION IS PUSHING DIRT UP

      const magnitude = node.m_magnitude

      const offsScalar = fround(magnitude / life) // real-life, get it?
      const radius = node.m_radius | 0
      const border = heightMap.getBorderSize()
      const centerX = node.m_center.x + border
      const centerY = node.m_center.y + border

      const workspaceWidth = (radius * 2) >>> 0
      const workspace = new Float32Array(workspaceWidth * workspaceWidth)

      for (let x = 0; x < radius; ++x) {
        for (let y = 0; y < radius; ++y) {
          const distance = fround(Math.sqrt(x * x + y * y)) // Pythagoras

          if (distance < radius) {
            const distScalar = Cos(fround(fround(distance / radius) * fround(PI / 2)))
            const height = fround(offsScalar * distScalar)

            workspace[radius + x + workspaceWidth * (radius + y)] = fround(height + heightMap.getBilinearSampleSeismicZVelocity(centerX + x, centerY + y)) // kaleidoscope

            if (x !== 0) { // non-zero test prevents cross-shaped double stamp
              workspace[radius - x + workspaceWidth * (radius + y)] = fround(height + heightMap.getBilinearSampleSeismicZVelocity(centerX - x, centerY + y))
              if (y !== 0) workspace[radius - x + workspaceWidth * (radius - y)] = fround(height + heightMap.getBilinearSampleSeismicZVelocity(centerX - x, centerY - y))
            }
            if (y !== 0) workspace[radius + x + workspaceWidth * (radius - y)] = fround(height + heightMap.getBilinearSampleSeismicZVelocity(centerX + x, centerY - y))
          }
        }
      }

      // stuff the values from the workspace into the heightmap's velocities
      for (let x = 0; x < workspaceWidth; ++x) {
        for (let y = 0; y < workspaceWidth; ++y) heightMap.setSeismicZVelocity(centerX - radius + x, centerY - radius + y, Math.min(9, workspace[x + workspaceWidth * y]!))
      }

      return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_ACTIVE
    } else return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_ZERO_ENERGY
  }

  override applyGravityCallback(velocityIn: number): number {
    let velocityOut = velocityIn
    velocityOut = fround(velocityOut - 1.5)
    return velocityOut
  }
}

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
  /** intersect the ray with the terrain, if a hit occurs true is returned and the result point on the terrain is returned in "result" */
  intersectTerrain(rayStart: Coord3D | null, rayEnd: Coord3D | null, result: Coord3D | null): boolean { return false }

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
  /** adjust the water grid in world coords by the delta */
  abstract changeWaterHeight(x: number, y: number, delta: number): void
  /** adjust the velocity at a water grid point corresponding to the world x,y */
  abstract addWaterVelocity(worldX: number, worldY: number, velocity: number, preferredHeight: number): void
  /** get height of water grid at specified position */
  abstract getWaterGridHeight(worldX: number, worldY: number, height: Ref<number> | null): boolean

  /** set detail of terrain tracks. */
  abstract setTerrainTracksDetail(): void
  abstract setShoreLineDetail(): void

  /** Add a bib for an object at location. The C++ has 0 for `extra`. */
  abstract addFactionBib(factionBuilding: Object | null, highlight: boolean, extra?: number): void
  abstract removeFactionBib(factionBuilding: Object | null): void
  /** Add a bib for a drawable at location. The C++ has 0 for `extra`. */
  abstract addFactionBibDrawable(factionBuilding: Drawable | null, highlight: boolean, extra?: number): void
  abstract removeFactionBibDrawable(factionBuilding: Drawable | null): void
  abstract removeAllBibs(): void
  abstract removeBibHighlighting(): void

  abstract removeTreesAndPropsForConstruction(pos: Coord3D | null, geom: GeometryInfo, angle: number): void

  abstract addProp(tt: ThingTemplate | null, pos: Coord3D | null, angle: number): void

  // Modify height.
  abstract setRawMapHeight(gridPos: ICoord2D | null, height: number): void
  abstract getRawMapHeight(gridPos: ICoord2D | null): number

  getLogicHeightMap(): WorldHeightMap | null { return null }
  getClientHeightMap(): WorldHeightMap | null { return null }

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
