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

// Translated to TypeScript and changed: W3DTerrainVisual.cpp and W3DTerrainVisual.h.
//
// Without a screen (m_headless) there is only the ground, as in the reference: no water, tracks, shadows and smudges, and m_3DScene is null.
// Seismic simulations are not compiled (DO_SEISMIC_SIMULATIONS), so the ground that is drawn is the one that the logic goes by.

import {
  CachedFileInputStream, CastResultStruct, G, GeometryType, HeightMapRenderObjClass, LightClass, LightClass_LightType, LineSegClass, MapObject, Matrix3D, ModelConditionFlagType, ModelConditionFlags, PI,
  PickType, RGBColor, RayCollisionTestClass, REAL_TO_INT, SeismicSimulationFilterBase, SeismicSimulationFilterBase_SeismicSimStatusCode, TerrainTracksRenderObjClassSystem, TerrainVisual, TerrainVisual_NumSkyboxTextures,
  TheKey_lightAmbientColor, TheKey_lightDiffuseColor, TheKey_lightHeightAboveTerrain, TheKey_lightInnerRadius, TheKey_lightOuterRadius, TheKey_objectRadius, TheKey_scorchType, TimeOfDay,
  Vector3, W3DDisplay, W3DGround, W3DShadowManager, WWMath, Weather, WorldHeightMap, XferMode, ref,
  type BaseHeightMapRenderObjClass, type Coord3D, type Drawable, type GeometryInfo, type ICoord2D, type Object, type Ref, type Scorches, type SeismicSimulationNode, type TerrainType,
  type ThingTemplate, type WaterHandle, type WaterRenderObjClass, type WorldHeightMapInterfaceClass, type Xfer,
} from './all.ts'

const fround = Math.fround

/** Nobody uses it. DomeStyleSeismicFilter is the same with a limit for the speed. */
export class TestSeismicFilter extends SeismicSimulationFilterBase {
  override filterCallback(heightMap: WorldHeightMapInterfaceClass | null, node: SeismicSimulationNode): SeismicSimulationFilterBase_SeismicSimStatusCode {
    const life = node.m_life | 0

    if (heightMap === null) return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_INVALID

    if (life === 0) return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_ACTIVE
    if (life >= 15) return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_ZERO_ENERGY

    // ADD HEIGHT BECAUSE THE EXPLOSION IS PUSHING DIRT UP
    const offsScalar = fround(node.m_magnitude / life) // real-life, get it?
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
          const distScalar = WWMath.Cosf(fround(fround(distance / radius) * fround(PI / 2)))
          const height = fround(offsScalar * distScalar)

          // kaleidoscope. The non-zero tests prevent a cross-shaped double stamp
          for (const sx of x !== 0 ? [1, -1] : [1]) {
            for (const sy of y !== 0 ? [1, -1] : [1]) {
              workspace[radius + sx * x + workspaceWidth * (radius + sy * y)] = height + heightMap.getBilinearSampleSeismicZVelocity(centerX + sx * x, centerY + sy * y)
            }
          }
        }
      }
    }

    // stuff the values from the workspace into the heightmap's velocities
    for (let x = 0; x < workspaceWidth; ++x) {
      for (let y = 0; y < workspaceWidth; ++y) heightMap.setSeismicZVelocity(centerX - radius + x, centerY - radius + y, workspace[x + workspaceWidth * y]!)
    }

    return SeismicSimulationFilterBase_SeismicSimStatusCode.SEISMIC_STATUS_ACTIVE
  }

  override applyGravityCallback(velocityIn: number): number {
    return fround(velocityIn - 1.5)
  }
}

// of addFactionBib. Whoever gets them keeps none of them.
const corners = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const
const gridX = ref(0)
const gridY = ref(0)

/** W3D impelmentation of visual terrain details singleton */
export class W3DTerrainVisual extends TerrainVisual {
  /** W3D render object for terrain */
  m_terrainRenderObject: BaseHeightMapRenderObjClass | null = null
  /** W3D render object for water plane */
  m_waterRenderObject: WaterRenderObjClass | null = null
  /** height map used for render obj building */
  m_logicHeightMap: WorldHeightMap | null = null
  m_isWaterGridRenderingEnabled = false
  /** store current texture names applied to skybox. */
  m_currentSkyboxTexNames: string[] = Array.from({ length: TerrainVisual_NumSkyboxTextures }, () => '')
  /** store starting texture/default skybox textures. */
  m_initialSkyboxTexNames: string[] = Array.from({ length: TerrainVisual_NumSkyboxTextures }, () => '')

  constructor() {
    super()
    G.TheWaterRenderObj = null
  }

  override destroy(): void {
    // release our render object
    if (G.TheTerrainRenderObject === this.m_terrainRenderObject) {
      G.TheTerrainRenderObject = null
    }

    G.TheTerrainTracksRenderObjClassSystem?.destroy()
    G.TheTerrainTracksRenderObjClassSystem = null

    G.TheW3DShadowManager?.destroy()
    G.TheW3DShadowManager = null

    G.TheSmudgeManager?.destroy()
    G.TheSmudgeManager = null

    // The scene has a reference of its own to what is in it.
    if (this.m_waterRenderObject && !this.m_waterRenderObject.Is_In_Scene()) this.m_waterRenderObject.destroy()
    this.m_waterRenderObject = null
    G.TheWaterRenderObj = null
    this.releaseTerrainRenderObject()
    this.m_logicHeightMap?.Release_Ref()
    this.m_logicHeightMap = null
    super.destroy()
  }
  /** REF_PTR_RELEASE( m_terrainRenderObject ) */
  private releaseTerrainRenderObject(): void {
    if (this.m_terrainRenderObject && !this.m_terrainRenderObject.Is_In_Scene()) this.m_terrainRenderObject.destroy()
    this.m_terrainRenderObject = null
  }

  override init(): void {
    // extend
    super.init()
    // create a new render object for W3D
    this.m_terrainRenderObject = new HeightMapRenderObjClass()
    this.m_terrainRenderObject.Set_Collision_Type(PickType.PICK_TYPE_TERRAIN)
    G.TheTerrainRenderObject = this.m_terrainRenderObject

    const TheGlobalData = G.TheWritableGlobalData!
    if (!TheGlobalData.m_headless) {
      const parts = W3DGround.parts!
      const m_3DScene = W3DDisplay.m_3DScene!
      // initialize track drawing system
      G.TheTerrainTracksRenderObjClassSystem = new TerrainTracksRenderObjClassSystem()
      G.TheTerrainTracksRenderObjClassSystem.init(m_3DScene)

      // initialize object shadow drawing system
      G.TheW3DShadowManager = new W3DShadowManager()
      G.TheW3DShadowManager.init()

      // create a water plane render object
      G.TheWaterRenderObj = this.m_waterRenderObject = parts.newWaterRenderObjClass()
      this.m_waterRenderObject.init(TheGlobalData.m_waterPositionZ, TheGlobalData.m_waterExtentX, TheGlobalData.m_waterExtentY, m_3DScene, TheGlobalData.m_waterType) // create a water plane that's 128x128 units
      this.m_waterRenderObject.Set_Position(new Vector3(TheGlobalData.m_waterPositionX, TheGlobalData.m_waterPositionY, TheGlobalData.m_waterPositionZ)) // place water in world

      // create smudge rendering system.
      G.TheSmudgeManager = parts.newW3DSmudgeManager()
      G.TheSmudgeManager.init()

      if (TheGlobalData.m_waterType !== 1 /* WATER_TYPE_1_FB_REFLECTION */) {
        // add water render object to the post-pass scene (to be rendered after main scene)
        m_3DScene.Add_Render_Object(this.m_waterRenderObject)
      }
      this.m_waterRenderObject.toggleCloudLayer(TheGlobalData.m_useCloudPlane)
    }

    // set the vertex animated water properties
    const waterSettingIndex = 0 // use index 0 settings by default
    const TheTerrainVisual = G.TheTerrainVisual!
    TheTerrainVisual.setWaterGridHeightClamps(null, TheGlobalData.m_vertexWaterHeightClampLow[waterSettingIndex]!, TheGlobalData.m_vertexWaterHeightClampHi[waterSettingIndex]!)
    TheTerrainVisual.setWaterTransform(null, TheGlobalData.m_vertexWaterAngle[waterSettingIndex]!, TheGlobalData.m_vertexWaterXPosition[waterSettingIndex]!,
      TheGlobalData.m_vertexWaterYPosition[waterSettingIndex]!, TheGlobalData.m_vertexWaterZPosition[waterSettingIndex]!)
    TheTerrainVisual.setWaterGridResolution(null, fround(TheGlobalData.m_vertexWaterXGridCells[waterSettingIndex]!), fround(TheGlobalData.m_vertexWaterYGridCells[waterSettingIndex]!),
      TheGlobalData.m_vertexWaterGridSize[waterSettingIndex]!)
    TheTerrainVisual.setWaterAttenuationFactors(null, TheGlobalData.m_vertexWaterAttenuationA[waterSettingIndex]!, TheGlobalData.m_vertexWaterAttenuationB[waterSettingIndex]!,
      TheGlobalData.m_vertexWaterAttenuationC[waterSettingIndex]!, TheGlobalData.m_vertexWaterAttenuationRange[waterSettingIndex]!)
    this.m_isWaterGridRenderingEnabled = false
  }

  override reset(): void {
    // extend
    super.reset()

    this.m_terrainRenderObject!.reset()

    G.TheW3DShadowManager?.Reset()

    G.TheSmudgeManager?.reset()

    G.TheTerrainTracksRenderObjClassSystem?.Reset()

    // reset water render object if present
    if (this.m_waterRenderObject) {
      for (let i = 0; i < TerrainVisual_NumSkyboxTextures; i++) {
        // check if this texture was ever changed from default
        if (this.m_currentSkyboxTexNames[i] !== this.m_initialSkyboxTexNames[i]) {
          this.m_waterRenderObject.replaceSkyboxTexture(this.m_currentSkyboxTexNames[i]!, this.m_initialSkyboxTexNames[i]!)
          this.m_currentSkyboxTexNames[i] = this.m_initialSkyboxTexNames[i]! // update current state to new texture
        }
      }

      this.m_waterRenderObject.reset()
    }
  }

  override update(): void {
    // extend
    super.update()

    // if we have a water render object, it has an update method
    if (this.m_waterRenderObject) this.m_waterRenderObject.update()
  }

  /** load method for W3D visual terrain */
  override load(filename: string): boolean {
    // enhancing functionality specific for W3D terrain
    if (super.load(filename) === false) return false // failed

    // open the terrain file
    const fileStrm = new CachedFileInputStream()
    if (!fileStrm.open(filename)) {
      this.releaseTerrainRenderObject()
      return false
    }

    if (this.m_terrainRenderObject === null) return false

    // allocate new height map data to read from file
    this.m_logicHeightMap?.Release_Ref()
    this.m_logicHeightMap = null
    this.m_logicHeightMap = new WorldHeightMap(fileStrm)

    const m_3DScene = W3DDisplay.m_3DScene
    // Add any lights loaded by map.
    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
      const d = pMapObj.getProperties()
      if (pMapObj.isLight()) {
        const loc = pMapObj.getLocation().clone()
        if (loc.z < 0) {
          loc.z = this.m_terrainRenderObject.getHeightMapHeight(loc.x, loc.y, null)
          loc.z = fround(loc.z + d.getReal(TheKey_lightHeightAboveTerrain.key()))
        }
        // It is a light, and handled at the device level.  jba.
        // The properties are read without a screen as well: a key gets its number when it is first asked for.
        const ambient = new RGBColor()
        ambient.setFromInt(d.getInt(TheKey_lightAmbientColor.key()))
        const diffuse = new RGBColor()
        diffuse.setFromInt(d.getInt(TheKey_lightDiffuseColor.key()))
        const outerRadius = d.getReal(TheKey_lightOuterRadius.key())
        const innerRadius = d.getReal(TheKey_lightInnerRadius.key())

        if (m_3DScene) {
          const lightP = new LightClass(LightClass_LightType.POINT)
          lightP.Set_Ambient(new Vector3(ambient.red, ambient.green, ambient.blue))
          lightP.Set_Diffuse(new Vector3(diffuse.red, diffuse.green, diffuse.blue))
          lightP.Set_Position(new Vector3(loc.x, loc.y, loc.z))
          lightP.Set_Far_Attenuation_Range(innerRadius, outerRadius)
          m_3DScene.Add_Render_Object(lightP)
        }
      }
    }

    // apply the heightmap to the terrain render object
    this.m_terrainRenderObject.initHeightData(this.m_logicHeightMap.getDrawWidth(), this.m_logicHeightMap.getDrawHeight(), this.m_logicHeightMap, m_3DScene ? m_3DScene.createLightsIterator() : null)

    // add our terrain render object to the scene
    if (m_3DScene) m_3DScene.Add_Render_Object(this.m_terrainRenderObject)

    if (this.m_waterRenderObject) {
      m_3DScene!.Add_Render_Object(this.m_waterRenderObject)
      this.m_waterRenderObject.enableWaterGrid(false)
      this.m_waterRenderObject.updateMapOverrides()
    }

    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
      const d = pMapObj.getProperties()
      if (pMapObj.isScorch()) {
        const pos = pMapObj.getLocation()
        const loc = new Vector3(pos.x, pos.y, pos.z)
        const radius = d.getReal(TheKey_objectRadius.key())
        const type = d.getInt(TheKey_scorchType.key()) as Scorches
        this.m_terrainRenderObject.addScorch(loc, radius, type)
      }
    }

    // reset water render object if present
    if (this.m_waterRenderObject) {
      this.m_waterRenderObject.load()
    }

    return true // success
  }

  override enableWaterGrid(enable: boolean): void {
    // Get default water type
    this.m_isWaterGridRenderingEnabled = enable

    // make the changes in the water render object
    if (this.m_waterRenderObject) this.m_waterRenderObject.enableWaterGrid(enable)
  }

  override intersectTerrain(rayStart: Coord3D | null, rayEnd: Coord3D | null, result: Coord3D | null): boolean {
    let hit = false

    // sanity
    if (rayStart === null || rayEnd === null) return hit

    if (this.m_terrainRenderObject) {
      const res = new CastResultStruct()
      const lineSeg = new LineSegClass(new Vector3(rayStart.x, rayStart.y, rayStart.z), new Vector3(rayEnd.x, rayEnd.y, rayEnd.z))
      const rayTest = new RayCollisionTestClass(lineSeg, res)

      hit = this.m_terrainRenderObject.Cast_Ray(rayTest)
      if (hit && result) {
        const point = rayTest.Result.ContactPoint

        result.x = point.X
        result.y = point.Y
        result.z = point.Z
      }
    }

    // return hit result
    return hit
  }

  override getTerrainColorAt(x: number, y: number, pColor: RGBColor): void {
    if (this.m_logicHeightMap) this.m_logicHeightMap.getTerrainColorAt(x, y, pColor)
  }

  override getTerrainTile(x: number, y: number): TerrainType | null {
    let tile: TerrainType | null = null

    if (this.m_logicHeightMap) {
      const tileName = this.m_logicHeightMap.getTerrainNameAt(x, y)
      tile = G.TheTerrainTypes!.findTerrain(tileName)
    }

    return tile
  }

  override setWaterGridHeightClamps(waterTable: WaterHandle | null, minZ: number, maxZ: number): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.setGridHeightClamps(minZ, maxZ)
  }

  override setWaterAttenuationFactors(waterTable: WaterHandle | null, a: number, b: number, c: number, range: number): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.setGridChangeAttenuationFactors(a, b, c, range)
  }

  override setWaterTransform(waterTable: WaterHandle | null, angle: number, x: number, y: number, z: number): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.setGridTransform(angle, x, y, z)
  }

  override setWaterTransform_Matrix3D(transform: Matrix3D | null): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.setGridTransform_Matrix3D(transform)
  }

  override getWaterTransform(waterTable: WaterHandle | null, transform: Matrix3D | null): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.getGridTransform(transform)
  }

  override setWaterGridResolution(waterTable: WaterHandle | null, gridCellsX: number, gridCellsY: number, cellSize: number): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.setGridResolution(gridCellsX, gridCellsY, cellSize)
  }

  override getWaterGridResolution(waterTable: WaterHandle | null, gridCellsX: Ref<number> | null, gridCellsY: Ref<number> | null, cellSize: Ref<number> | null): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.getGridResolution(gridCellsX, gridCellsY, cellSize)
  }

  override changeWaterHeight(x: number, y: number, delta: number): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.changeGridHeight(x, y, delta)
  }

  override addWaterVelocity(worldX: number, worldY: number, velocity: number, preferredHeight: number): void {
    if (this.m_waterRenderObject) this.m_waterRenderObject.addVelocity(worldX, worldY, velocity, preferredHeight)
  }

  override getWaterGridHeight(worldX: number, worldY: number, height: Ref<number> | null): boolean {
    if (this.m_isWaterGridRenderingEnabled && this.m_waterRenderObject && this.m_waterRenderObject.worldToGridSpace(worldX, worldY, gridX, gridY)) {
      // point falls within grid, return correct height
      this.m_waterRenderObject.getGridVertexHeight(REAL_TO_INT(gridX.value), REAL_TO_INT(gridY.value), height)
      return true
    }
    return false
  }

  /** Only makes the ground lower. */
  override setRawMapHeight(gridPos: ICoord2D | null, height: number): void {
    if (this.m_logicHeightMap) {
      const x = gridPos!.x + this.m_logicHeightMap.getBorderSizeInline()
      const y = gridPos!.y + this.m_logicHeightMap.getBorderSizeInline()
      // if (m_logicHeightMap->getHeight(x,y) != height) //ML changed to prevent scissoring with roads
      if (this.m_logicHeightMap.getHeight(x, y) > height) {
        this.m_logicHeightMap.setRawHeight(x, y, height)
        this.m_terrainRenderObject!.staticLightingChanged()
      }
    }
  }

  override getRawMapHeight(gridPos: ICoord2D | null): number {
    if (this.m_logicHeightMap) {
      const x = gridPos!.x + this.m_logicHeightMap.getBorderSizeInline()
      const y = gridPos!.y + this.m_logicHeightMap.getBorderSizeInline()
      return this.m_logicHeightMap.getHeight(x, y)
    }
    return 0
  }

  /** The common part of addFactionBib and addFactionBibDrawable: puts the corners of the ground under a building into `corners`. */
  private setBibCorners(mtx: Matrix3D, tmplate: ThingTemplate, info: GeometryInfo, extra: number): void {
    const exitWidth = tmplate.getFactoryExitWidth()
    const extraWidth = fround(tmplate.getFactoryExtraBibWidth() + extra)
    const sizeX = info.getMajorRadius()
    let sizeY = info.getMinorRadius()
    if (info.getGeomType() !== GeometryType.GEOMETRY_BOX) {
      sizeY = sizeX
    }
    const left = 0 - fround(sizeX + extraWidth)
    const right = fround(fround(sizeX + exitWidth) + extraWidth)
    const side = fround(sizeY + extraWidth)
    corners[0].Set(left, 0 - side, 0)
    corners[1].Set(right, 0 - side, 0)
    corners[2].Set(right, side, 0)
    corners[3].Set(left, side, 0)
    for (const corner of corners) Matrix3D.Transform_Vector(mtx, corner, corner)
  }

  override addFactionBibDrawable(factionBuilding: Drawable | null, highlight: boolean, extra = 0): void {
    if (this.m_logicHeightMap) {
      const tmplate = factionBuilding!.getTemplate()!
      this.setBibCorners(factionBuilding!.getTransformMatrix(), tmplate, tmplate.getTemplateGeometryInfo(), extra)
      this.m_terrainRenderObject!.addTerrainBibDrawable(corners, factionBuilding!.getID(), highlight)
    }
  }

  override addFactionBib(factionBuilding: Object | null, highlight: boolean, extra = 0): void {
    if (this.m_logicHeightMap) {
      this.setBibCorners(factionBuilding!.getTransformMatrix(), factionBuilding!.getTemplate()!, factionBuilding!.getGeometryInfo(), extra)
      this.m_terrainRenderObject!.addTerrainBib(corners, factionBuilding!.getID(), highlight)
    }
  }

  override removeFactionBibDrawable(factionBuilding: Drawable | null): void {
    if (this.m_terrainRenderObject) {
      this.m_terrainRenderObject.removeTerrainBibDrawable(factionBuilding!.getID())
    }
  }

  override removeFactionBib(factionBuilding: Object | null): void {
    if (this.m_terrainRenderObject) {
      this.m_terrainRenderObject.removeTerrainBib(factionBuilding!.getID())
    }
  }

  override removeAllBibs(): void {
    if (this.m_terrainRenderObject) {
      this.m_terrainRenderObject.removeAllTerrainBibs()
    }
  }

  override removeBibHighlighting(): void {
    if (this.m_terrainRenderObject) {
      this.m_terrainRenderObject.removeTerrainBibHighlighting()
    }
  }

  override removeTreesAndPropsForConstruction(pos: Coord3D | null, geom: GeometryInfo, angle: number): void {
    if (this.m_terrainRenderObject) {
      this.m_terrainRenderObject.removeTreesAndPropsForConstruction(pos!, geom, angle)
    }
  }

  override addProp(tTemplate: ThingTemplate | null, pos: Coord3D | null, angle: number): void {
    const state = new ModelConditionFlags()
    state.clear()
    const TheGlobalData = G.TheWritableGlobalData!
    if (TheGlobalData.m_weather === Weather.WEATHER_SNOWY) {
      state.set(ModelConditionFlagType.MODELCONDITION_SNOW)
    }
    if (TheGlobalData.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) {
      state.set(ModelConditionFlagType.MODELCONDITION_NIGHT)
    }
    let modelName = ''
    const scale = tTemplate!.getAssetScale()
    const mi = tTemplate!.getDrawModuleInfo()
    if (mi.getCount() > 0) {
      const mdd = mi.getNthData(0)
      const md = mdd ? mdd.getAsW3DModelDrawModuleData() : null
      if (md) {
        modelName = md.getBestModelNameForWB(state)
      }
    }
    if (this.m_terrainRenderObject && modelName !== '') {
      this.m_terrainRenderObject.addProp(1, pos!, angle, scale, modelName)
    }
  }

  override setTerrainTracksDetail(): void {
    G.TheTerrainTracksRenderObjClassSystem?.setDetail()
  }

  override setShoreLineDetail(): void {
    if (this.m_terrainRenderObject) this.m_terrainRenderObject.setShoreLineDetail()
  }

  override replaceSkyboxTextures(oldTexName: readonly string[], newTexName: readonly string[]): void {
    if (this.m_waterRenderObject) {
      for (let i = 0; i < TerrainVisual_NumSkyboxTextures; i++) {
        // check if this texture was never changed before and is still using the default art.
        if (this.m_initialSkyboxTexNames[i] === '') {
          this.m_initialSkyboxTexNames[i] = oldTexName[i]!
          this.m_currentSkyboxTexNames[i] = oldTexName[i]!
        }

        if (this.m_currentSkyboxTexNames[i] !== newTexName[i]) {
          this.m_waterRenderObject.replaceSkyboxTexture(this.m_currentSkyboxTexNames[i]!, newTexName[i]!)
          this.m_currentSkyboxTexNames[i] = newTexName[i]! // update current state to new texture
        }
      }
    }
  }

  override getLogicHeightMap(): WorldHeightMap | null { return this.m_logicHeightMap }
  override getClientHeightMap(): WorldHeightMap | null { return this.m_logicHeightMap }

  /** Of the reference: without a screen half of it is missing, so it is neither saved nor loaded. */
  override isXferEnabled(): boolean { return !G.TheWritableGlobalData!.m_headless }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Version Info:
   * 1: Initial version
   * 2: Add height map heights.
   * 3: Add client side trees & props. jba.
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 3
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // flag for whether or not the water grid is enabled
    const gridEnabled = ref(this.m_isWaterGridRenderingEnabled)
    xfer!.xferBool(gridEnabled)
    if (gridEnabled.value !== this.m_isWaterGridRenderingEnabled) {
      throw new Error('SC_INVALID_DATA')
    }

    // xfer grid data if enabled
    if (gridEnabled.value) xfer!.xferSnapshot(this.m_waterRenderObject)

    // Write out the terrain height data.
    if (version.value >= 2) {
      const data = this.m_logicHeightMap!.getDataPtr()!
      let len = Math.imul(this.m_logicHeightMap!.getXExtent(), this.m_logicHeightMap!.getYExtent())
      const xferLen = ref(len)
      xfer!.xferInt(xferLen)
      if (len !== xferLen.value) {
        if (len > xferLen.value) {
          len = xferLen.value
        }
      }
      xfer!.xferUser(data, len)
      if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
        // Update the display height map.
        this.m_terrainRenderObject!.staticLightingChanged()
      }
    }

    if (version.value >= 3) {
      xfer!.xferSnapshot(this.m_terrainRenderObject)
    }
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
