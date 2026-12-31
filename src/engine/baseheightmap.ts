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

// Translated to TypeScript and changed: BaseHeightMap.cpp and BaseHeightMap.h.
//
// The simulation asks this object for the height of the ground, for cliffs and for clear lines of sight, and it loads the bridges. So it is there without a screen as well, as in the
// reference; then it has no trees, props, bibs, roads, waypoints and no shroud. Lists of lights are arrays, null for none.

import {
  AABoxClass, BUFFER_TYPE_DYNAMIC_DX8, CastResultStruct, CloudMapTerrainTextureClass, CollisionMath, D3DCOLORWRITEENABLE_ALPHA, D3DCOLORWRITEENABLE_BLUE, D3DCOLORWRITEENABLE_GREEN,
  D3DCOLORWRITEENABLE_RED, D3DRS_COLORWRITEENABLE, D3DTSS_TEXCOORDINDEX, D3DTS_WORLD, DX8IndexBufferClass, DX8VertexBufferClass, DX8Wrapper, DX8_FVF_XYZDUV1, DX8_FVF_XYZNDUV2,
  DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass, DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, FlatHeightMapRenderObjClass, G, HeightMapRenderObjClass,
  INVALID_WATER_HEIGHT, IndexBufferClass_WriteLockClass, LightClass_LightType, LightMapTerrainTextureClass, LineSegClass, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MAX_GLOBAL_LIGHTS,
  MIP_LEVELS_1, Matrix3D, MinMaxAABoxClass, PI, PlaneClass, REAL_TO_INT, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, Region2D, RenderObjClass, RenderObjClass_CLASSID_TILEMAP, SHADE_CNST,
  SUCCEEDED, SceneClass_ON_FRAME_UPDATE, ScorchTextureClass, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_ColorMaskType, ShaderClass_CullModeType,
  ShaderClass_DepthCompareType, ShaderClass_DepthMaskType, ShaderClass_DetailAlphaFuncType, ShaderClass_DetailColorFuncType, ShaderClass_DstBlendFuncType, ShaderClass_FogFuncType,
  ShaderClass_PriGradientType, ShaderClass_SecGradientType, ShaderClass_SrcBlendFuncType, ShaderClass_TexturingType, TerrainLOD, TextureClass,
  TextureFilterClass_TEXTURE_ADDRESS_CLAMP, TriClass, Vector3, VertexBufferClass_WriteLockClass, VertexMaterialClass, VertexMaterialClass_PresetType, W3DBibBuffer, W3DBridgeBuffer,
  W3DPropBuffer, W3DRoadBuffer, W3DShaderManager, W3DShroud, W3DTreeBuffer, W3DWaypointBuffer, WWMath, WaterRenderObjClass_getWaterHeight, WorldHeightMap, fast_float2long_round,
  fast_float_floor, ref, type CameraClass, type Coord3D, type D3DPOINTER, type DX8_CleanupHook, type DrawableID, type FrustumClass, type GeometryInfo, type IRegion2D,
  type LightClass, type Object, type ObjectID, type RGBColor, type RTS3DScene, type RayCollisionTestClass, type RenderInfoClass, type SceneClass, type Scorches, type Snapshot,
  type SphereClass, type TimeOfDay, type W3DAssetManager, type W3DSnowManager, type W3DTerrainLogic, type W3DTreeDrawModuleData, type Xfer,
} from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'

const fround = Math.fround
/** An Int out of a float or a double. */
const toInt = REAL_TO_INT

const SURFACE_TYPE_DEFAULT = 13

const detailOpaqueShader = new ShaderClass(SHADE_CNST(
  ShaderClass_DepthCompareType.PASS_LEQUAL, ShaderClass_DepthMaskType.DEPTH_WRITE_ENABLE, ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE, ShaderClass_SrcBlendFuncType.SRCBLEND_ONE,
  ShaderClass_DstBlendFuncType.DSTBLEND_ZERO, ShaderClass_FogFuncType.FOG_DISABLE, ShaderClass_PriGradientType.GRADIENT_MODULATE, ShaderClass_SecGradientType.SECONDARY_GRADIENT_DISABLE,
  ShaderClass_TexturingType.TEXTURING_ENABLE, ShaderClass_AlphaTestType.ALPHATEST_DISABLE, ShaderClass_CullModeType.CULL_MODE_ENABLE, ShaderClass_DetailColorFuncType.DETAILCOLOR_SCALE,
  ShaderClass_DetailAlphaFuncType.DETAILALPHA_DISABLE,
))

/** Entry point so that trees can be drawn at the appropriate point in the rendering pipe for transparent objects. */
export function DoTrees(rinfo: RenderInfoClass): void {
  if (G.TheTerrainRenderObject) {
    G.TheTerrainRenderObject.renderTrees(rinfo.Camera)
  }
}

export function oversizeTheTerrain(amount: number): void {
  if (G.TheTerrainRenderObject) {
    G.TheTerrainRenderObject.oversizeTerrain(amount)
  }
}

const DEFAULT_MAX_BATCH_SHORELINE_TILES = 512 // maximum number of terrain tiles rendered per call (must fit in one VB)

const MAX_SCORCH_VERTEX = 8194
const MAX_SCORCH_INDEX = 6 * 8194
const MAX_SCORCH_MARKS = 500
const SCORCH_MARKS_IN_TEXTURE = 9
const SCORCH_PER_ROW = 3

interface TScorch {
  location: Vector3
  radius: number
  scorchType: number
}

interface shoreLineTileInfo {
  /** x,y position of tile */
  m_xy: number
  /** position of tile vertices. 4 verts with 3 components. */
  verts: Float32Array
  /** index into water depth alpha LUT, for each vertex. */
  t: Float32Array
}

/**
 * at each x or y coordinate of the map (depending on major axis) we store a list of
 * shoreline blend tiles having the same x or y coordinate.  This makes searching the
 * shoreline tiles much faster.
 */
interface shoreLineTileSortInfo {
  /** index within m_shoreLineTilePositions where tiles start */
  tileStartIndex: number
  /** total tiles at this coordinate. */
  numTiles: number
  /** lowest coordinate in list */
  minTileCoordinate: number
  /** highest coordinate in list. */
  maxTileCoordinate: number
}

/** What doTheLight needs of a VERTEX_FORMAT of the C++: where it lies, and its colour. */
export class VERTEX_FORMAT {
  x = 0
  y = 0
  z = 0
  diffuse = 0
}

/** (UnsignedInt) */
const packColor = (r: number, g: number, b: number, alpha: number): number => (REAL_TO_INT(b) | (REAL_TO_INT(g) << 8) | (REAL_TO_INT(r) << 16) | (alpha << 24)) >>> 0
const clamp01 = (shade: number): number => (shade > 1 ? 1 : shade < 0 ? 0 : shade)

// of getHeightMapHeight and getStaticDiffuse
const l2r = new Vector3()
const n2f = new Vector3()
const normalAtTexel = new Vector3()
const lightRay = Array.from({ length: MAX_GLOBAL_LIGHTS }, () => new Vector3())
const vertex = new VERTEX_FORMAT()
// of doTheLight
const lightDirection = new Vector3()
const lightLoc = new Vector3()
const color = new Vector3()
const range = ref(0)
const midRange = ref(0)

/** What getStaticDiffuse gave for each slope under this sun. */
const slopeDiffuse = new Map<number, number>()
const sun = new Float64Array(4 + 6 * MAX_GLOBAL_LIGHTS)
/** Whether the light of the ground is another than at the last call. */
function sunChanged(): boolean {
  const { m_numGlobalLights, m_terrainAmbient, m_terrainDiffuse, m_terrainLightPos } = G.TheWritableGlobalData!
  const ambient = m_terrainAmbient[0]!
  let isChanged = sun[0] !== m_numGlobalLights || sun[1] !== ambient.red || sun[2] !== ambient.green || sun[3] !== ambient.blue
  for (let i = 0, at = 4; i < m_numGlobalLights && !isChanged; i++, at += 6) {
    const diffuse = m_terrainDiffuse[i]!
    const pos = m_terrainLightPos[i]!
    isChanged = sun[at] !== diffuse.red || sun[at + 1] !== diffuse.green || sun[at + 2] !== diffuse.blue || sun[at + 3] !== pos.x || sun[at + 4] !== pos.y || sun[at + 5] !== pos.z
  }
  if (!isChanged) return false
  sun.set([m_numGlobalLights, ambient.red, ambient.green, ambient.blue])
  for (let i = 0; i < m_numGlobalLights; i++) {
    const diffuse = m_terrainDiffuse[i]!
    const pos = m_terrainLightPos[i]!
    sun.set([diffuse.red, diffuse.green, diffuse.blue, pos.x, pos.y, pos.z], 4 + 6 * i)
  }
  return true
}

/** This one never changes, so don't bother recomputing it. */
const distance = [0, MAP_XY_FACTOR, fround(Math.sqrt(2) * MAP_XY_FACTOR), MAP_XY_FACTOR]

/** The corners of a tile in the order of its two triangles, for renderShoreLines. */
const shoreFlipped = [1, 3, 0, 1, 2, 3]
const shoreNotFlipped = [0, 2, 3, 0, 1, 2]
/** The tiles that renderShoreLines draws next, and whether their triangles are flipped. */
const shoreTiles: shoreLineTileInfo[] = []
const shoreFlips: boolean[] = []

/**
 * Custom W3D render object that's used to process the terrain.  It handles
 * virtually everything to do with the terrain, including: drawing, lighting,
 * scorchmarks and intersection tests.
 */
export abstract class BaseHeightMapRenderObjClass extends RenderObjClass implements DX8_CleanupHook, Snapshot {
  /** dimensions of heightmap */
  m_x = 0
  m_y = 0

  /** Scorch vertex buffer. */
  m_vertexScorch: DX8VertexBufferClass | null = null
  /** indices defining a triangles for the scorch drawing. */
  m_indexScorch: DX8IndexBufferClass | null = null
  m_scorchTexture: TextureClass | null = null
  /** number of vertices used in m_vertexScorch. */
  m_curNumScorchVertices = 0
  /** number of indices used in m_indexScorch. */
  m_curNumScorchIndices = 0
  m_scorches: TScorch[] = []
  /** how many are in the buffers.  If less than numScorches, we need to update */
  m_scorchesInBuffer = 0

  /** This argument (contrary to most of the rest of the engine), is in degrees, not radians. */
  m_curImpassableSlope = 45 // default to 45 degrees.

  m_map: WorldHeightMap | null = null
  /** fade terrain lighting under water */
  m_useDepthFade = false
  m_updating = false
  /** True if we updated y scroll, and need to do x scroll next frame. */
  m_doXNextTime = false
  /** depth based fall off values for r,g,b */
  m_depthFade = new Vector3(0, 0, 0)
  m_disableTextures = false
  /** True if lighting changed, and we need to update all instead of what moved. */
  m_needFullUpdate = false
  /** minimum value of height samples in heightmap */
  m_minHeight = 0
  /** maximum value of height samples in heightmap. Until a map is there it is the maximum value that can be stored. */
  m_maxHeight = 255 * MAP_HEIGHT_SCALE
  /** If true, shade impassable areas. */
  m_showImpassableAreas = false
  /** 1 for each cell that is too steep to be shown as passable. */
  m_showAsVisibleCliff = new Uint8Array(0)

  /** shader or rendering state for heightmap */
  m_shaderClass: ShaderClass = detailOpaqueShader
  /** vertex shader (lighting) for terrain */
  m_vertexMaterialClass: VertexMaterialClass | null = null
  /** primary texture */
  m_stageZeroTexture: TextureClass | null = null
  /** transparent edging texture */
  m_stageOneTexture: TextureClass | null = null
  /** Cloud map texture */
  m_stageTwoTexture: CloudMapTerrainTextureClass | null = null
  /** light/noise map texture */
  m_stageThreeTexture: LightMapTerrainTextureClass | null = null
  /** Name for stage 3 texture. */
  m_macroTextureName = ''
  /** Texture holding destination alpha LUT for water depth. */
  m_destAlphaTexture: TextureClass | null = null

  m_treeBuffer: W3DTreeBuffer | null = null
  m_propBuffer: W3DPropBuffer | null = null
  m_bibBuffer: W3DBibBuffer | null = null
  m_waypointBuffer: W3DWaypointBuffer | null = null
  m_roadBuffer: W3DRoadBuffer | null = null
  m_bridgeBuffer: W3DBridgeBuffer | null
  m_shroud: W3DShroud | null = null

  /** all shoreline terrain. */
  m_shoreLineTilePositions: shoreLineTileInfo[] = []
  /** number of visible tiles. */
  m_numVisibleShoreLineTiles = 0
  /** current value inside the gradient lookup texture. */
  m_currentMinWaterOpacity = -1
  m_shoreLineSortInfos: shoreLineTileSortInfo[] | null = null
  m_shoreLineSortInfosXMajor = true
  /** keep track of coordinate range along axis used for m_shoreLineSortInfos */
  m_shoreLineTileSortMaxCoordinate = 0
  m_shoreLineTileSortMinCoordinate = 0

  constructor() {
    super()
    G.TheTerrainRenderObject = this
    this.m_bridgeBuffer = new W3DBridgeBuffer()
    if (G.TheWritableGlobalData!.m_headless) return

    this.m_treeBuffer = new W3DTreeBuffer()
    this.m_propBuffer = new W3DPropBuffer()
    this.m_bibBuffer = new W3DBibBuffer()
    this.m_waypointBuffer = new W3DWaypointBuffer()
    this.m_roadBuffer = new W3DRoadBuffer()
    this.m_shroud = new W3DShroud()
    DX8Wrapper.SetCleanupHook(this)
  }

  /** Destructor. Releases w3d assets. */
  override destroy(): void {
    BaseHeightMapRenderObjClass.prototype.freeMapResources.call(this)
    this.m_treeBuffer?.destroy()
    this.m_treeBuffer = null
    this.m_propBuffer?.destroy()
    this.m_propBuffer = null
    this.m_bibBuffer?.destroy()
    this.m_bibBuffer = null
    this.m_roadBuffer?.destroy()
    this.m_roadBuffer = null
    this.m_bridgeBuffer?.destroy()
    this.m_bridgeBuffer = null
    this.m_waypointBuffer?.destroy()
    this.m_waypointBuffer = null
    this.m_shroud?.destroy()
    this.m_shroud = null
    this.m_shoreLineTilePositions = []
    this.m_shoreLineSortInfos = null
    if (G.TheTerrainRenderObject === this) G.TheTerrainRenderObject = null // a repair of the reference
    super.destroy()
  }

  abstract doPartialUpdate(partialRange: IRegion2D, htMap: WorldHeightMap, pLights: readonly LightClass[] | null): void
  abstract updateBlock(x0: number, y0: number, x1: number, y1: number, pMap: WorldHeightMap | null, pLights: readonly LightClass[] | null): number

  /** Frees the w3d resources used to draw the terrain. */
  freeMapResources(): number {
    this.freeScorchBuffers()
    this.m_vertexMaterialClass?.Release_Ref()
    this.m_vertexMaterialClass = null
    this.m_stageZeroTexture?.Release_Ref()
    this.m_stageZeroTexture = null
    this.m_stageOneTexture?.Release_Ref()
    this.m_stageOneTexture = null
    this.m_stageTwoTexture?.Release_Ref()
    this.m_stageTwoTexture = null
    this.m_stageThreeTexture?.Release_Ref()
    this.m_stageThreeTexture = null
    this.m_destAlphaTexture?.Release_Ref()
    this.m_destAlphaTexture = null
    this.m_map?.Release_Ref()
    this.m_map = null

    return 0
  }

  /** REF_PTR_SET( m_map, pMap ) */
  protected setMap(pMap: WorldHeightMap | null): void {
    pMap?.Add_Ref()
    this.m_map?.Release_Ref()
    this.m_map = pMap
  }

  /** update our heightmap pointer in case it changed since last call. */
  redirectToHeightmap(pMap: WorldHeightMap | null): void {
    this.m_map?.Release_Ref()
    this.m_map = null
    this.setMap(pMap)
  }

  getClipHeight(x: number, y: number): number {
    const m_map = this.m_map!
    const xextent = m_map.getXExtent() - 1
    const yextent = m_map.getYExtent() - 1

    if (x < 0) x = 0
    else if (x > xextent) x = xextent

    if (y < 0) y = 0
    else if (y > yextent) y = yextent

    return m_map.getDataPtr()![x + y * m_map.getXExtent()]!
  }

  doTextures(flag: boolean): void { this.m_disableTextures = !flag }
  getShroud(): W3DShroud | null { return this.m_shroud }
  getNumExtraBlendTiles(visible: boolean): number { return 0 }
  getNumShoreLineTiles(visible: boolean): number { return visible ? this.m_numVisibleShoreLineTiles : this.m_shoreLineTilePositions.length }
  /** return minimum height of entire terrain */
  getMinHeight(): number { return this.m_minHeight }
  /** return maximum height of entire terrain */
  getMaxHeight(): number { return this.m_maxHeight }
  /** returns object holding the heightmap samples - need this for fast access. */
  getMap(): WorldHeightMap | null { return this.m_map }
  getShowImpassableAreas(): boolean { return this.m_showImpassableAreas }
  setShowImpassableAreas(show: boolean): void { this.m_showImpassableAreas = show }
  getViewImpassableAreaSlope(): number { return this.m_curImpassableSlope }
  setViewImpassableAreaSlope(viewSlope: number): void { this.m_curImpassableSlope = viewSlope }
  doesNeedFullUpdate(): boolean { return this.m_needFullUpdate }

  /** Draws the scorch marks. */
  drawScorches(): void {
    this.updateScorches()
    if (this.m_curNumScorchIndices === 0) {
      return
    }
    DX8Wrapper.Set_Index_Buffer(this.m_indexScorch, 0)
    DX8Wrapper.Set_Vertex_Buffer(this.m_vertexScorch)
    DX8Wrapper.Set_Shader(ShaderClass._PresetAlphaShader)

    DX8Wrapper.Set_Texture(0, this.m_scorchTexture)
    if (!this.Is_Hidden()) {
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, this.m_curNumScorchIndices / 3, 0, this.m_curNumScorchVertices)
    }
  }

  /** change the maximum mip-level sent to the hardware. */
  setTextureLOD(lod: number): void {
    if (this.m_treeBuffer) this.m_treeBuffer.setTextureLOD(lod)
    if (this.m_map) this.m_map.setTextureLOD(lod)
  }

  /**
   * Adjust the terrain Level Of Detail.  If adj > 0 , increases LOD 1 step, if
   * adj < 0 decreases it one step, if adj==0, then just sets up for the current LOD
   */
  adjustTerrainLOD(adj: number): void {
    const TheGlobalData = G.TheWritableGlobalData!
    if (adj > 0 && TheGlobalData.m_terrainLOD < TerrainLOD.TERRAIN_LOD_MAX) TheGlobalData.m_terrainLOD = (TheGlobalData.m_terrainLOD + 1) as TerrainLOD
    if (adj < 0 && TheGlobalData.m_terrainLOD > TerrainLOD.TERRAIN_LOD_MIN) TheGlobalData.m_terrainLOD = (TheGlobalData.m_terrainLOD - 1) as TerrainLOD

    if (TheGlobalData.m_terrainLOD === TerrainLOD.TERRAIN_LOD_AUTOMATIC) {
      TheGlobalData.m_terrainLOD = TerrainLOD.TERRAIN_LOD_MAX
    }

    const m_map = this.m_map
    if (m_map === null) return
    if (this.m_shroud) this.m_shroud.reset() // need reset here since initHeightData will load new shroud.

    let newROBJ: BaseHeightMapRenderObjClass | null = null
    if (TheGlobalData.m_terrainLOD === TerrainLOD.TERRAIN_LOD_MAX) {
      newROBJ = G.TheHeightMap
      if (newROBJ === null) {
        newROBJ = new HeightMapRenderObjClass()
      }
    } else {
      newROBJ = G.TheFlatHeightMap
      if (newROBJ === null) {
        newROBJ = new FlatHeightMapRenderObjClass()
      }
    }
    if (TheGlobalData.m_terrainLOD === TerrainLOD.TERRAIN_LOD_STRETCH_CLOUDS) newROBJ = null
    const pMyScene = this.Scene
    if (pMyScene) {
      pMyScene.Remove_Render_Object(this)
      pMyScene.Unregister(this, SceneClass_ON_FRAME_UPDATE)
      // add our terrain render object to the scene
      if (newROBJ) {
        pMyScene.Add_Render_Object(newROBJ)
        pMyScene.Register(newROBJ, SceneClass_ON_FRAME_UPDATE)
      }
    }

    if (newROBJ) {
      // apply the heightmap to the terrain render object
      newROBJ.initHeightData(m_map.getDrawWidth(), m_map.getDrawHeight(), m_map, null)
      G.TheTerrainRenderObject = newROBJ
      newROBJ.staticLightingChanged()
      newROBJ.m_roadBuffer?.loadRoads()
    }
    if (G.TheTacticalView) {
      G.TheTacticalView.setAngle(fround(G.TheTacticalView.getAngle() + 1))
      G.TheTacticalView.setAngle(fround(G.TheTacticalView.getAngle() - 1))
    }
  }

  /** Releases all w3d assets, to prepare for Reset device call. */
  ReleaseResources(): void {
    this.m_treeBuffer?.freeTreeBuffers()
    this.m_bibBuffer?.freeBibBuffers()
    this.m_bridgeBuffer?.freeBridgeBuffers()
    this.m_waypointBuffer?.freeWaypointBuffers()
    // We need to save the map.
    const pMap = this.m_map
    pMap?.Add_Ref()
    this.freeMapResources()
    this.m_map = pMap // ref_ptr_set has already incremented the ref count.
    G.TheWaterRenderObj?.ReleaseResources()
    G.TheTerrainTracksRenderObjClassSystem?.ReleaseResources()
    G.TheW3DShadowManager?.ReleaseResources()
    if (this.m_shroud) {
      this.m_shroud.reset()
      this.m_shroud.ReleaseResources()
    }

    G.TheSmudgeManager?.ReleaseResources()

    if (G.TheSnowManager) (G.TheSnowManager as W3DSnowManager).ReleaseResources()

    // Release any resources that may be used by custom pixel/vertex shaders
    W3DShaderManager.shutdown()
    this.m_roadBuffer?.freeRoadBuffers()
  }

  /** Reallocates all W3D assets after a reset.. */
  ReAcquireResources(): void {
    W3DShaderManager.init() // reaquire resources which may be needed by custom shaders

    G.TheWaterRenderObj?.ReAcquireResources()
    G.TheTerrainTracksRenderObjClassSystem?.ReAcquireResources()
    G.TheW3DShadowManager?.ReAcquireResources()
    this.m_shroud?.ReAcquireResources()

    if (this.m_map) {
      this.initHeightData(this.m_x, this.m_y, this.m_map, null)
      // Tell lights to update next time through.
      this.m_needFullUpdate = true
    }

    this.m_treeBuffer?.allocateTreeBuffers()
    this.m_bibBuffer?.allocateBibBuffers()
    this.m_bridgeBuffer?.allocateBridgeBuffers()

    G.TheSmudgeManager?.ReAcquireResources()

    if (G.TheSnowManager) (G.TheSnowManager as W3DSnowManager).ReAcquireResources()

    // Waypoint buffers are done dynamically. One line, one node (just rendered multiple times accessing other data).
    // Internally creates it if needed.

    if (this.m_roadBuffer) {
      this.m_roadBuffer.allocateRoadBuffers()
      this.m_roadBuffer.loadRoads()
    }

    if (G.TheTacticalView) {
      G.TheTacticalView.forceRedraw() // force map to update itself for the current camera position.
      // for some reason we need to do it twice otherwise we sometimes end up with a black map until
      // the player moves.
      G.TheTacticalView.forceRedraw()
    }
  }

  /**
   * Calculates the diffuse lighting for a vertex in the terrain, taking all of the
   * static lights into account as well.  It is possible to just use the normal in the
   * vertex and let D3D do the lighting, but it is slower to render, and can only
   * handle 4 lights at this point.
   */
  doTheLight(vb: VERTEX_FORMAT, light: readonly Vector3[], normal: Vector3, pLights: readonly LightClass[] | null, alpha: number): void {
    const TheGlobalData = G.TheWritableGlobalData!
    let shade: number
    let shadeR = TheGlobalData.m_terrainAmbient[0]!.red // only the first terrain light contributes to ambient
    let shadeG = TheGlobalData.m_terrainAmbient[0]!.green
    let shadeB = TheGlobalData.m_terrainAmbient[0]!.blue

    if (pLights) {
      for (const pLight of pLights) {
        lightDirection.Set(vb.x, vb.y, vb.z)
        let factor = 1
        switch (pLight.Get_Type()) {
          case LightClass_LightType.POINT:
          case LightClass_LightType.SPOT: {
            pLight.Get_Position(lightLoc)
            lightDirection.minusEquals(lightLoc)
            pLight.Get_Far_Attenuation_Range(midRange, range)
            if (vb.x < lightLoc.X - range.value) continue
            if (vb.x > lightLoc.X + range.value) continue
            if (vb.y < lightLoc.Y - range.value) continue
            if (vb.y > lightLoc.Y + range.value) continue
            const dist = lightDirection.Length()
            if (dist >= range.value) continue
            if (midRange.value < 0.1) continue
            factor = fround(1 - (dist - midRange.value) / (range.value - midRange.value))
            factor = WWMath.Clamp(factor, 0, 1)
            break
          }
          case LightClass_LightType.DIRECTIONAL:
            pLight.Get_Transform().Get_Z_Vector(lightDirection)
            factor = 1
            break
        }
        lightDirection.Normalize()
        lightLoc.Set(-lightDirection.X, -lightDirection.Y, -lightDirection.Z) // the lightRay of the C++
        shade = Vector3.Dot_Product(lightLoc, normal)
        shade = clamp01(fround(shade * factor))
        pLight.Get_Diffuse(color)
        shadeR = fround(shadeR + fround(shade * color.X))
        shadeG = fround(shadeG + fround(shade * color.Y))
        shadeB = fround(shadeB + fround(shade * color.Z))
        pLight.Get_Ambient(color)
        shadeR = fround(shadeR + fround(factor * color.X))
        shadeG = fround(shadeG + fround(factor * color.Y))
        shadeB = fround(shadeB + fround(factor * color.Z))
      }
    }
    // Add in global diffuse value.
    for (let lightIndex = 0; lightIndex < TheGlobalData.m_numGlobalLights; lightIndex++) {
      shade = clamp01(Vector3.Dot_Product(light[lightIndex]!, normal))
      const terrainDiffuse: RGBColor = TheGlobalData.m_terrainDiffuse[lightIndex]!
      shadeR = fround(shadeR + fround(shade * terrainDiffuse.red))
      shadeG = fround(shadeG + fround(shade * terrainDiffuse.green))
      shadeB = fround(shadeB + fround(shade * terrainDiffuse.blue))
    }

    shadeR = clamp01(shadeR)
    shadeG = clamp01(shadeG)
    shadeB = clamp01(shadeB)

    if (this.m_useDepthFade && vb.z <= TheGlobalData.m_waterPositionZ) {
      // height is below water level
      // reduce lighting values based on light fall off as it travels through water.
      const depthScale = fround(fround(fround(1.4) - vb.z) / TheGlobalData.m_waterPositionZ)
      shadeR = fround(shadeR * fround(1 - fround(depthScale * fround(1 - this.m_depthFade.X))))
      shadeG = fround(shadeG * fround(1 - fround(depthScale * fround(1 - this.m_depthFade.Y))))
      shadeB = fround(shadeB * fround(1 - fround(depthScale * fround(1 - this.m_depthFade.Z))))
    }

    vb.diffuse = packColor(fround(shadeR * 255), fround(shadeG * 255), fround(shadeB * 255), alpha)
  }

  /** Updates the macro noise/lightmap texture (pass 3) */
  updateMacroTexture(textureName: string): void {
    this.m_macroTextureName = textureName
    // Reallocate texture.
    this.m_stageThreeTexture?.Release_Ref()
    this.m_stageThreeTexture = new LightMapTerrainTextureClass(this.m_macroTextureName)
  }

  reset(): void {
    this.m_treeBuffer?.clearAllTrees()
    this.m_propBuffer?.clearAllProps()
    this.clearAllScorches()
    this.m_roadBuffer?.clearAllRoads()
    this.m_bridgeBuffer?.clearAllBridges()
    this.m_bibBuffer?.clearAllBibs()

    this.m_showAsVisibleCliff = new Uint8Array(0)

    if (this.m_shroud) {
      this.m_shroud.reset()
      this.m_shroud.setBorderShroudLevel(G.TheWritableGlobalData!.m_shroudAlpha) // assume border is always black at start.
    }
  }

  /**
   * Return intersection of a ray with the heightmap mesh.
   * This is a quick version that just checks every polygon inside
   * a 2D bounding rectangle of the ray projected onto the heightfield plane.
   * For most of our view-picking cases the ray in almost perpendicular to the
   * map plane so this is very quick (small bounding box).  But it can become slow
   * for arbitrary rays such as those used in AI visbility checks.(2 units on
   * opposite corners of the map would check every polygon in the map).
   */
  override Cast_Ray(raytest: RayCollisionTestClass): boolean {
    let hit = false

    const m_map = this.m_map
    if (!m_map) return false // need valid pointer to heightmap samples
    const border = m_map.getBorderSizeInline()
    // Clip ray to extents of heightfield
    const hbox = new AABoxClass()
    const result = new CastResultStruct()
    let StartCellX = 0
    let EndCellX = 0
    let StartCellY = 0
    let EndCellY = 0
    const overhang = 2 * 32 + border // Allow picking past the edge for scrolling & objects.
    hbox.Init_MinMaxAABoxClass(new MinMaxAABoxClass(
      new Vector3(MAP_XY_FACTOR * -overhang, MAP_XY_FACTOR * -overhang, -MAP_XY_FACTOR),
      new Vector3(MAP_XY_FACTOR * (m_map.getXExtent() + overhang), MAP_XY_FACTOR * (m_map.getYExtent() + overhang), MAP_HEIGHT_SCALE * WorldHeightMap.getMaxHeightValue() + MAP_XY_FACTOR)))

    const lineseg = new LineSegClass().set(raytest.Ray)
    const lineseg2 = new LineSegClass()

    // Set initial ray endpoints
    const P0 = raytest.Ray.Get_P0().clone()
    const P1 = raytest.Ray.Get_P1().clone()
    const P2 = new Vector3()
    const P3 = new Vector3()

    for (let p = 0; p < 3; p++) {
      // find intersection point of ray and terrain bounding box
      result.Reset()
      result.ComputeContactPoint = true
      if (CollisionMath.Collide_LineSegClass_AABoxClass(lineseg, hbox, result)) {
        // ray intersects terrain or starts inside the terrain.
        if (!result.StartBad) P0.set(result.ContactPoint) // make intersection point the new start of the ray.

        // reverse direction of original ray and clip again to extent of heightmap
        result.Fraction = 1 // reset the result
        result.StartBad = false
        lineseg2.Set(lineseg.Get_P1(), lineseg.Get_P0()) // reverse line segment
        if (CollisionMath.Collide_LineSegClass_AABoxClass(lineseg2, hbox, result)) {
          if (!result.StartBad) P1.set(result.ContactPoint) // make intersection point the new end pont of ray
        }
      } else {
        if (p === 0) return false
        break
      }

      // Take the 2D bounding box of ray and check heights
      // inside this box for intersection.
      const flipX = P0.X > P1.X // flip start/end points
      StartCellX = REAL_TO_INT_FLOOR(fround((flipX ? P1.X : P0.X) / MAP_XY_FACTOR))
      EndCellX = REAL_TO_INT_CEIL(fround((flipX ? P0.X : P1.X) / MAP_XY_FACTOR))
      const flipY = P0.Y > P1.Y
      StartCellY = REAL_TO_INT_FLOOR(fround((flipY ? P1.Y : P0.Y) / MAP_XY_FACTOR))
      EndCellY = REAL_TO_INT_CEIL(fround((flipY ? P0.Y : P1.Y) / MAP_XY_FACTOR))

      let minHt = WorldHeightMap.getMaxHeightValue()
      let maxHt = 0

      for (let j = StartCellY; j <= EndCellY; j++) {
        for (let i = StartCellX; i <= EndCellX; i++) {
          const cur = this.getClipHeight(i + border, j + border)
          if (cur < minHt) minHt = cur
          if (maxHt < cur) maxHt = cur
        }
      }
      hbox.Init_MinMaxAABoxClass(new MinMaxAABoxClass(
        new Vector3(MAP_XY_FACTOR * (StartCellX - 1), MAP_XY_FACTOR * (StartCellY - 1), MAP_HEIGHT_SCALE * (minHt - 1)),
        new Vector3(MAP_XY_FACTOR * (EndCellX + 1), MAP_XY_FACTOR * (EndCellY + 1), MAP_HEIGHT_SCALE * (maxHt + 1))))
    }

    raytest.Result.ComputeContactPoint = true // tell CollisionMath that we need point.

    // Adjust indexes into the bordered height map.

    StartCellX += border
    EndCellX += border
    StartCellY += border
    EndCellY += border

    // test the 2 triangles in this cell
    //	3-----2
    //  |    /|
    //  |  /  |
    //	|/    |
    //  0-----1
    const bottom = new TriClass(P0, P1, P2)
    const top = new TriClass(P2, P3, P0)
    const setPoint = (P: Vector3, X: number, Y: number): void => P.Set((X - border) * MAP_XY_FACTOR, (Y - border) * MAP_XY_FACTOR, MAP_HEIGHT_SCALE * this.getClipHeight(X, Y))

    for (let offset = 1; offset < 5; offset *= 3) {
      for (let Y = StartCellY - offset; Y <= EndCellY + offset; Y++) {
        for (let X = StartCellX - offset; X <= EndCellX + offset; X++) {
          setPoint(P0, X, Y)
          setPoint(P1, X + 1, Y)
          setPoint(P2, X + 1, Y + 1)
          setPoint(P3, X, Y + 1)

          // Once something is hit, no further triangle is asked, though a nearer one may follow.
          bottom.Compute_Normal()
          hit = hit || CollisionMath.Collide_LineSegClass_TriClass(raytest.Ray, bottom, raytest.Result)

          if (raytest.Result.StartBad) return true

          top.Compute_Normal()
          hit = hit || CollisionMath.Collide_LineSegClass_TriClass(raytest.Ray, top, raytest.Result)

          if (hit) raytest.Result.SurfaceType = SURFACE_TYPE_DEFAULT ///@todo: WW3D uses this to return dirt, grass, etc.  Do we need this?
        }
      }
    }
    return hit
  }

  /** The height map that the logic goes by. */
  private logicHeightMap(): WorldHeightMap | null {
    return G.TheTerrainVisual ? G.TheTerrainVisual.getLogicHeightMap() : this.m_map
  }

  /** return the height and normal of the triangle plane containing given location within heightmap. */
  getHeightMapHeight(x: number, y: number, normal: Coord3D | null): number {
    const logicHeightMap = this.logicHeightMap()

    if (!logicHeightMap) {
      if (normal) {
        // return a default normal pointing up
        normal.x = 0
        normal.y = 0
        normal.z = 1
      }
      return 0
    }

    //	3-----2
    //  |    /|
    //  |  /  |
    //	|/    |
    //  0-----1
    // Find surrounding grid points

    const xdiv = fround(x * MAP_XY_FACTOR_INV)
    const ydiv = fround(y * MAP_XY_FACTOR_INV)

    const ixf = fast_float_floor(xdiv)
    const iyf = fast_float_floor(ydiv)

    const fx = fround(xdiv - ixf) // get fraction
    const fy = fround(ydiv - iyf) // get fraction

    // since ixf & iyf are already floor'ed, we can use the fastest f->i conversion we have...
    const ix = (fast_float2long_round(ixf) + logicHeightMap.getBorderSizeInline()) | 0
    const iy = (fast_float2long_round(iyf) + logicHeightMap.getBorderSizeInline()) | 0
    const xExtent = logicHeightMap.getXExtent()

    // Check for extent-3, not extent-1: we go into the next row/column of data for smoothed triangle points, so extent-1
    // goes off the end...
    if (ix > xExtent - 3 || iy > logicHeightMap.getYExtent() - 3 || iy < 1 || ix < 1) {
      // sample point is not on the heightmap
      if (normal) {
        // return a default normal pointing up
        normal.x = 0
        normal.y = 0
        normal.z = 1
      }
      return this.getClipHeight(ix, iy) * MAP_HEIGHT_SCALE
    }

    let height: number
    const data = logicHeightMap.getDataPtr()!
    const idx = ix + iy * xExtent
    const p0 = data[idx]!
    const p2 = data[idx + xExtent + 1]!
    if (fy > fx) {
      // test if we are in the upper triangle
      const p3 = data[idx + xExtent]!
      height = fround(fround(fround(p3 + fround(fround(1 - fy) * (p0 - p3))) + fround(fx * (p2 - p3))) * MAP_HEIGHT_SCALE)
    } else {
      // we are in the lower triangle
      const p1 = data[idx + 1]!
      height = fround(fround(fround(p1 + fround(fy * (p2 - p1))) + fround(fround(1 - fx) * (p0 - p1))) * MAP_HEIGHT_SCALE)
    }

    if (normal) {
      //		9		  8
      //
      //10	3-----2		7
      //	  |    /|
      //	  |  /  |
      //		|/    |
      //11	0-----1		6
      //
      //		4			5
      // Find surrounding grid points for smoothed normals.
      const idx4 = ix + (iy - 1) * xExtent
      const idx0 = ix + iy * xExtent
      const idx3 = ix + iy * xExtent + xExtent
      const idx9 = ix + (iy + 2) * xExtent
      const d0 = data[idx0]!
      const d1 = data[idx0 + 1]!
      const d2 = data[idx3 + 1]!
      const d3 = data[idx3]!
      const d4 = data[idx4]!
      const d5 = data[idx4 + 1]!
      const d6 = data[idx0 + 2]!
      const d7 = data[idx3 + 2]!
      const d8 = data[idx9 + 1]!
      const d9 = data[idx9]!
      // d10, left of 3, is not used: the C++ takes d6-d0 twice.
      const d11 = data[idx0 - 1]!

      const deltaZ_X0 = d1 - d11
      const deltaZ_X1 = d6 - d0
      const deltaZ_X2 = d7 - d3
      const deltaZ_X3 = d6 - d0

      const deltaZ_Y0 = d3 - d4
      const deltaZ_Y1 = d2 - d5
      const deltaZ_Y2 = d8 - d1
      const deltaZ_Y3 = d9 - d0

      // Interpolate to get the smoothed valued.
      const ofx = fround(1 - fx)
      const deltaZ_X_Left = fround(fround(deltaZ_X0 * ofx) + fround(fx * deltaZ_X3))
      const deltaZ_X_Right = fround(fround(deltaZ_X1 * ofx) + fround(fx * deltaZ_X2))
      const deltaZ_X = fround(deltaZ_X_Left * (1 - fy) + fround(fy * deltaZ_X_Right))

      const deltaZ_Y_Left = fround(fround(deltaZ_Y0 * ofx) + fround(fx * deltaZ_Y3))
      const deltaZ_Y_Right = fround(fround(deltaZ_Y1 * ofx) + fround(fx * deltaZ_Y2))
      const deltaZ_Y = fround(deltaZ_Y_Left * (1 - fy) + fround(fy * deltaZ_Y_Right))

      l2r.Set((2 * MAP_XY_FACTOR) / MAP_HEIGHT_SCALE, 0, deltaZ_X)
      n2f.Set(0, (2 * MAP_XY_FACTOR) / MAP_HEIGHT_SCALE, deltaZ_Y)
      Vector3.Normalized_Cross_Product(l2r, n2f, normalAtTexel)
      normal.x = normalAtTexel.X
      normal.y = normalAtTexel.Y
      normal.z = normalAtTexel.Z
    }

    return height
  }

  isClearLineOfSight(pos: Coord3D, posOther: Coord3D): boolean {
    if (this.m_map === null) return false // doh. should not happen.

    const logicHeightMap = this.logicHeightMap()!

    /*
      this is WAY faster, though not quite as accurate... however, the inaccuracy
      is pretty minimal, so we really should force other code to live with it. (srj)
    */
    const borderSize = logicHeightMap.getBorderSizeInline()
    const start_x = (REAL_TO_INT_FLOOR(fround(pos.x * MAP_XY_FACTOR_INV)) + borderSize) | 0
    const start_y = (REAL_TO_INT_FLOOR(fround(pos.y * MAP_XY_FACTOR_INV)) + borderSize) | 0
    const end_x = (REAL_TO_INT_FLOOR(fround(posOther.x * MAP_XY_FACTOR_INV)) + borderSize) | 0
    const end_y = (REAL_TO_INT_FLOOR(fround(posOther.y * MAP_XY_FACTOR_INV)) + borderSize) | 0
    const delta_x = Math.abs(end_x - start_x) // The difference between the x's
    const delta_y = Math.abs(end_y - start_y) // The difference between the y's
    let x = start_x // Start x off at the first pixel
    let y = start_y // Start y off at the first pixel

    // The x-values are increasing or decreasing, and so the y-values
    let xinc1 = end_x >= start_x ? 1 : -1
    let xinc2 = xinc1
    let yinc1 = end_y >= start_y ? 1 : -1
    let yinc2 = yinc1

    let den: number, num: number, numadd: number, numpixels: number

    if (delta_x >= delta_y) {
      // There is at least one x-value for every y-value
      xinc1 = 0 // Don't change the x when numerator >= denominator
      yinc2 = 0 // Don't change the y for every iteration
      den = delta_x
      num = (delta_x / 2) | 0
      numadd = delta_y
      numpixels = delta_x // There are more x-values than y-values
    } else {
      // There is at least one y-value for every x-value
      xinc2 = 0 // Don't change the x for every iteration
      yinc1 = 0 // Don't change the y when numerator >= denominator
      den = delta_y
      num = (delta_y / 2) | 0
      numadd = delta_x
      numpixels = delta_y // There are more y-values than x-values
    }

    const nsInv = fround(1 / numpixels)
    let z = pos.z
    const dz = fround(posOther.z - z)
    const zinc = fround(dz * nsInv)

    let result = true
    const data = logicHeightMap.getDataPtr()!
    const xExtent = logicHeightMap.getXExtent()
    const yExtent = logicHeightMap.getYExtent()
    for (let curpixel = 0; curpixel < numpixels; curpixel++) {
      if (x < 0 || y < 0 || x >= xExtent - 1 || y >= yExtent - 1) {
        // once we go off the map, we're done
        break
      }

      const idx = x + y * xExtent
      const height = Math.max(data[idx]!, data[idx + 1]!, data[idx + xExtent]!, data[idx + xExtent + 1]!) * MAP_HEIGHT_SCALE

      // if terrainHeight > z, we can't see, so punt.
      // add a little fudge to account for slop.
      const LOS_FUDGE = 0.5
      if (height > fround(z + LOS_FUDGE)) {
        result = false
        break
      }

      // we're above the max height of the terrain and still looking up, so we're done.
      // (don't bother for reverse test, since that doesn't generally happen)
      if (z >= this.getMaxHeight() && zinc > 0) {
        break
      }

      z = fround(z + zinc)

      // continue with the maintenance.
      num += numadd // Increase the numerator by the top of the fraction
      if (num >= den) {
        // Check if numerator >= denominator
        num -= den // Calculate the new numerator value
        x += xinc1 // Change the x as appropriate
        y += yinc1 // Change the y as appropriate
      }
      x += xinc2 // Change the x as appropriate
      y += yinc2 // Change the y as appropriate
    }

    return result
  }

  /** Returns maximum height of the 4 corners containing the given point */
  getMaxCellHeight(x: number, y: number): number {
    if (this.m_map === null) {
      // sample point is not on the heightmap
      return 0 // return default height
    }

    const logicHeightMap = this.logicHeightMap()!

    const iX = clampCell(x, logicHeightMap.getBorderSizeInline(), logicHeightMap.getXExtent())
    const iY = clampCell(y, logicHeightMap.getBorderSizeInline(), logicHeightMap.getYExtent())
    const data = logicHeightMap.getDataPtr()!
    const xExtent = logicHeightMap.getXExtent()
    const at = iX + iY * xExtent
    return Math.max(data[at]!, data[at + 1]!, data[at + 1 + xExtent]!, data[at + xExtent]!) * MAP_HEIGHT_SCALE
  }

  /** Returns true if the cell containing the point is a cliff cell */
  isCliffCell(x: number, y: number): boolean {
    if (this.m_map === null) {
      // sample point is not on the heightmap
      return false
    }

    const logicHeightMap = this.logicHeightMap()!

    const iX = clampCell(x, logicHeightMap.getBorderSizeInline(), logicHeightMap.getXExtent())
    const iY = clampCell(y, logicHeightMap.getBorderSizeInline(), logicHeightMap.getYExtent())
    return logicHeightMap.getCliffState(iX, iY)
  }

  showAsVisibleCliff(xIndex: number, yIndex: number): boolean {
    if (this.m_map === null) {
      return false
    }

    const xSize = this.m_map.getXExtent()

    return !!this.m_showAsVisibleCliff[xIndex + yIndex * xSize]
  }

  evaluateAsVisibleCliff(xIndex: number, yIndex: number, valuesGreaterThanRad: number): boolean {
    // Note: getHeight will protect us from going out of bounds by returning 0 if we give it
    // a value outside of its bounds.
    const m_map = this.m_map!
    const height0 = m_map.getHeight(xIndex, yIndex) * MAP_HEIGHT_SCALE
    const steep = (height: number, i: number): boolean => Math.abs(fround((height * MAP_HEIGHT_SCALE - height0) / distance[i]!)) > valuesGreaterThanRad

    return steep(m_map.getHeight(xIndex + 1, yIndex), 1) || steep(m_map.getHeight(xIndex + 1, yIndex + 1), 2) || steep(m_map.getHeight(xIndex, yIndex + 1), 3)
  }

  /** Sets the terrain oversize amount. */
  oversizeTerrain(tilesToOversize: number): void {
    // Not needed with flat version. [3/20/2003]
  }

  /** WW3D method that returns object bounding sphere used in frustum culling */
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    const { m_map, m_minHeight, m_maxHeight } = this
    const x = m_map ? m_map.getXExtent() : 0
    const y = m_map ? m_map.getYExtent() : 0
    const ObjSpaceCenter = new Vector3(x * 0.5 * MAP_XY_FACTOR, y * 0.5 * MAP_XY_FACTOR, fround(m_minHeight + fround(fround(m_maxHeight - m_minHeight) * 0.5)))
    const length = ObjSpaceCenter.Length()

    if (m_map) {
      ObjSpaceCenter.X = fround(ObjSpaceCenter.X + m_map.getDrawOrgX() * MAP_XY_FACTOR)
      ObjSpaceCenter.Y = fround(ObjSpaceCenter.Y + m_map.getDrawOrgY() * MAP_XY_FACTOR)
    }
    sphere.Init(ObjSpaceCenter, length)
  }

  /** WW3D method that returns object bounding box used in collision detection */
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    const x = this.m_map ? this.m_map.getXExtent() : 0
    const y = this.m_map ? this.m_map.getYExtent() : 0
    const minPt = new Vector3(0, 0, this.m_minHeight)
    const maxPt = new Vector3(x * MAP_XY_FACTOR, y * MAP_XY_FACTOR, this.m_maxHeight)

    box.Init_MinMaxAABoxClass(new MinMaxAABoxClass(minPt, maxPt))
  }

  /**
   * Get the 3D extent of the terrain visible through the camera.  Return value
   * is false if no part of terrain is visible.  This function returns a worse
   * case bounding volume based on lowest/highest points in entire terrain.  It
   * does not optimize the volume to heights actually visible.  Unlike some of
   * the other methods, this function is guaranteed not to miss any visible
   * polygons.  The ignoreMaxHeight flag is used to return a box that uses the
   * camera position as the maximum height instead of the terrain - good for getting
   * a volume enclosing things that can float above terrain.
   */
  getMaximumVisibleBox(frustum: FrustumClass, box: AABoxClass | null, ignoreMaxHeight: boolean): boolean {
    // create a plane from the lowest point on the terrain
    const groundPlane = new PlaneClass()
    groundPlane.D = this.m_minHeight

    // clip each side of the view frustum to ground plane
    const clipFraction = ref(0)
    const ClippedCorners: Vector3[] = []
    for (let i = 0; i < 4; i++) {
      const near = frustum.Corners[i]!
      const far = frustum.Corners[i + 4]!
      ClippedCorners[i] = near
      // edge intersects the terrain?
      if (groundPlane.Compute_Intersection(near, far, clipFraction)) ClippedCorners[i + 4] = near.plus(far.minus(near).times(clipFraction.value))
      else ClippedCorners[i + 4] = far
    }

    if (box) box.Init_Vector3_int(ClippedCorners, 8)

    return true
  }

  /** returns the class id, so the scene can tell what kind of render object it has. */
  override Class_ID(): number {
    return RenderObjClass_CLASSID_TILEMAP
  }

  /** Not used, but required virtual method. */
  override Clone(): RenderObjClass {
    return null as unknown as RenderObjClass
  }

  /** Loads the roads from the map objects. */
  loadRoadsAndBridges(pTerrainLogic: W3DTerrainLogic | null, saveGame: boolean): void {
    if (!G.TheWritableGlobalData!.m_headless && !SUCCEEDED(DX8Wrapper._Get_D3D_Device8().TestCooperativeLevel())) return // device not ready to render anything

    if (this.m_roadBuffer) {
      this.m_roadBuffer.loadRoads()
    }
    if (this.m_bridgeBuffer) {
      this.m_bridgeBuffer.loadBridges(pTerrainLogic, saveGame)
    }
  }

  /** The worldbuilder has it's own method here to update the visual representation of the bridge towers */
  worldBuilderUpdateBridgeTowers(assetManager: W3DAssetManager | null, scene: SceneClass | null): void {
    if (this.m_bridgeBuffer) this.m_bridgeBuffer.worldBuilderUpdateBridgeTowers(assetManager, scene)
  }

  /** update shoreline tiles in case the feature was toggled by user. */
  setShoreLineDetail(): void {
    if (!this.m_map) return

    const m_mapDX = this.m_map.getXExtent()
    const m_mapDY = this.m_map.getYExtent()

    // Find all shoreline tiles so they can get extra alpha blend
    this.updateShorelineTiles(0, 0, m_mapDX - 1, m_mapDY - 1, this.m_map)
  }

  /**
   * This is an extra pre-process of shoreline data to make it more efficient for runtime culling.  It is not
   * used by the world builder since it modifies the terrain too frequently.  The function also assumes that updateShoreLineTiles()
   * was previously called and inserted the tiles in the correctly sorted order.
   * WARNING!!! Current version assumes we always sort the entire map!  So don't set parameters to partial updates!
   */
  recordShoreLineSortInfos(): void {
    if (G.TheWritableGlobalData!.m_isWorldBuilder || !this.m_map) return // we must be in the builder so don't sort.

    // Find how many sortinfos we need.
    let shoreLineSortInfosSize = this.m_map.getXExtent() - 1
    this.m_shoreLineSortInfosXMajor = true

    if (shoreLineSortInfosSize <= this.m_map.getYExtent() - 1) {
      shoreLineSortInfosSize = this.m_map.getYExtent() - 1
      this.m_shoreLineSortInfosXMajor = false
    }

    // Clear the sort infos
    this.m_shoreLineSortInfos = Array.from({ length: shoreLineSortInfosSize }, () => ({ tileStartIndex: 0, numTiles: 0, minTileCoordinate: 0, maxTileCoordinate: 0 }))

    // map is wider than taller, so tiles are already sorted by x. Else they are sorted by y.
    const tiles = this.m_shoreLineTilePositions
    const major = (i: number): number => (this.m_shoreLineSortInfosXMajor ? tiles[i]!.m_xy & 0xffff : tiles[i]!.m_xy >> 16)
    const minor = (i: number): number => (this.m_shoreLineSortInfosXMajor ? tiles[i]!.m_xy >> 16 : tiles[i]!.m_xy & 0xffff)

    // scan all the tiles and record batches of tiles using same x (or y) value.
    this.m_shoreLineTileSortMaxCoordinate = this.m_shoreLineTileSortMinCoordinate = tiles.length ? major(0) : 0
    for (let i = 0; i < tiles.length; i++) {
      const x = major(i)

      const sortInfo = this.m_shoreLineSortInfos[x]!

      if (x > this.m_shoreLineTileSortMaxCoordinate) this.m_shoreLineTileSortMaxCoordinate = x

      // find number of tiles in a row using same coordinate.
      let j = i + 1
      const minY = minor(i)
      let maxY = minY

      while (j < tiles.length && major(j) === x) {
        // keep track of highest coordinate.
        const y = minor(j)
        if (y > maxY) maxY = y
        j++
      }

      sortInfo.tileStartIndex = i
      sortInfo.numTiles = j - i
      sortInfo.minTileCoordinate = minY
      sortInfo.maxTileCoordinate = maxY
      i += sortInfo.numTiles - 1 // skip tiles we just scanned.
    }
  }

  /** figure out which tiles on this map cross water plane */
  updateShorelineTile(i: number, j: number, border: number, pMap: WorldHeightMap): void {
    // Figure out maximum depth of water before we reach the m_minWaterOpacity value.  Depths greater than this don't need
    // custom shoreline tiles because they will get their opacity from the default value stored in the frame buffer during
    // a screen clear operation.
    const TheWaterTransparency = G.TheWaterTransparency!.getFinalOverride()
    const transparentDepth = fround(TheWaterTransparency.m_transparentWaterDepth * TheWaterTransparency.m_minWaterOpacity)
    const depthScaleFactor = fround(1 / transparentDepth)

    const X0 = (i - border) * MAP_XY_FACTOR
    const Y0 = (j - border) * MAP_XY_FACTOR
    const X1 = (i - border + 1) * MAP_XY_FACTOR
    const Y1 = (j - border + 1) * MAP_XY_FACTOR
    // This matters without a screen as well: it brings the bounds of each area of water up to date, and those are saved with the logic.
    const waterZ0 = WaterRenderObjClass_getWaterHeight(X0, Y0)
    const waterZ1 = WaterRenderObjClass_getWaterHeight(X1, Y0)
    const waterZ2 = WaterRenderObjClass_getWaterHeight(X1, Y1)
    const waterZ3 = WaterRenderObjClass_getWaterHeight(X0, Y1)
    const terrainZ0 = MAP_HEIGHT_SCALE * pMap.getHeight(i, j)
    const terrainZ1 = MAP_HEIGHT_SCALE * pMap.getHeight(i + 1, j)
    const terrainZ2 = MAP_HEIGHT_SCALE * pMap.getHeight(i + 1, j + 1)
    const terrainZ3 = MAP_HEIGHT_SCALE * pMap.getHeight(i, j + 1)
    const waterSide = (waterZ0 > terrainZ0 ? 1 : 0) | (waterZ1 > terrainZ1 ? 2 : 0) | (waterZ2 > terrainZ2 ? 4 : 0) | (waterZ3 > terrainZ3 ? 8 : 0)

    if (!waterSide || fround(fround(fround(waterZ0 * waterZ1) * waterZ2) * waterZ3) <= INVALID_WATER_HEIGHT) {
      return // all verts are on positive (surface) side of water so don't need blending.  Or one of them is outside the water plane bounds (waterHeight <= 0!)
    }

    // Check if mix of under/over water vertices or some vertices within depth fade region.
    const depth0 = fround(waterZ0 - terrainZ0)
    const depth1 = fround(waterZ1 - terrainZ1)
    const depth2 = fround(waterZ2 - terrainZ2)
    const depth3 = fround(waterZ3 - terrainZ3)
    if (waterSide < 0xf || depth0 < transparentDepth || depth1 < transparentDepth || depth2 < transparentDepth || depth3 < transparentDepth) {
      // add tile to set that needs shoreline blending.
      this.m_shoreLineTilePositions.push({
        // Pack x and y position into single integer since maps are limited in size
        m_xy: i | (j << 16),
        verts: new Float32Array([X0, Y0, terrainZ0, X1, Y0, terrainZ1, X1, Y1, terrainZ2, X0, Y1, terrainZ3]),
        t: new Float32Array([depth0 * depthScaleFactor, depth1 * depthScaleFactor, depth2 * depthScaleFactor, depth3 * depthScaleFactor]),
      })
    }
  }

  /** Scan through our map and record all tiles which cross a water plane and are within visible depth under water. */
  updateShorelineTiles(minX: number, minY: number, maxX: number, maxY: number, pMap: WorldHeightMap): void {
    const border = pMap.getBorderSizeInline()

    // Clamp region to valid terrain tiles
    if (minX < 0) minX = 0
    if (minY < 0) minY = 0
    if (maxX > pMap.getXExtent() - 1) maxX = pMap.getXExtent() - 1
    if (maxY > pMap.getYExtent() - 1) maxY = pMap.getYExtent() - 1

    // First remove any existing extra blend tiles within this partial region
    this.m_shoreLineTilePositions = this.m_shoreLineTilePositions.filter(({ m_xy }) => {
      const x = m_xy & 0xffff
      const y = m_xy >> 16
      return !(x >= minX && x < maxX && y >= minY && y < maxY)
    })

    const TheGlobalData = G.TheWritableGlobalData!
    if (G.TheWaterTransparency!.getFinalOverride().m_transparentWaterDepth === 0 || !TheGlobalData.m_showSoftWaterEdge) return

    // we want to add the tiles in a certain order to make culling faster
    // by default they are inserted in x-order
    let shoreLineSortInfosXMajor = false
    if (!TheGlobalData.m_isWorldBuilder) {
      // we're in the game, not the builder
      if (this.m_map!.getXExtent() - 1 > this.m_map!.getYExtent() - 1) shoreLineSortInfosXMajor = true
    }

    if (shoreLineSortInfosXMajor) {
      for (let i = minX; i < maxX; i++) {
        for (let j = minY; j < maxY; j++) this.updateShorelineTile(i, j, border, pMap)
      }
    } else {
      for (let j = minY; j < maxY; j++) {
        for (let i = minX; i < maxX; i++) this.updateShorelineTile(i, j, border, pMap)
      }
    }

    this.recordShoreLineSortInfos()
  }

  /** Generate a lookup table for arbitrary angled impassable area viewing. */
  updateViewImpassableAreas(partial = false, minX = 0, maxX = 0, minY = 0, maxY = 0): void {
    const xSize = this.m_map!.getXExtent()
    const ySize = this.m_map!.getYExtent()
    if (this.m_showAsVisibleCliff.length !== xSize * ySize) {
      const old = this.m_showAsVisibleCliff
      this.m_showAsVisibleCliff = new Uint8Array(xSize * ySize)
      this.m_showAsVisibleCliff.set(old.subarray(0, xSize * ySize))
    }

    if (!partial) {
      minX = 0
      minY = 0
      maxX = xSize
      maxY = ySize
    }

    // save calculating the tangent over and over again.
    const tanImpassableRad = WWMath.Tan(fround(fround(fround(this.m_curImpassableSlope / 360) * 2) * PI))
    for (let j = minY; j < maxY; ++j) {
      for (let i = minX; i < maxX; ++i) {
        this.m_showAsVisibleCliff[i + j * xSize] = this.evaluateAsVisibleCliff(i, j, tanImpassableRad) ? 1 : 0
      }
    }
  }

  /**
   * Generate a lookup table which can be used to generate an
   * alpha value from a given set of uv coordinates.  Currently used
   * for smoothing water/terrain border
   */
  initDestAlphaLUT(): void {
    if (!this.m_destAlphaTexture) return

    const surf = this.m_destAlphaTexture.Get_Surface_Level()

    if (surf) {
      const m_minWaterOpacity = G.TheWaterTransparency!.getFinalOverride().m_minWaterOpacity
      const maxOpacity = toInt(fround(m_minWaterOpacity * 255))

      // Fill texture with alpha gradient
      const { u32, offset } = surf.Lock()
      for (let x = 0; x < 256; x++) u32[(offset >> 2) + x] = (Math.min(x, maxOpacity) << 24) | 0x00ffffff
      surf.Unlock()

      this.m_destAlphaTexture.Get_Filter().Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
      this.m_destAlphaTexture.Get_Filter().Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
      surf.Release_Ref()
      this.m_currentMinWaterOpacity = m_minWaterOpacity
    }
  }

  /**
   * Allocate a heightmap of x by y vertices and fill with initial height values.
   * Also allocates all rendering resources such as vertex buffers, index buffers,
   * shaders, and materials.
   */
  initHeightData(x: number, y: number, pMap: WorldHeightMap | null, pLights: readonly LightClass[] | null, updateExtraPassTiles = true): number {
    this.setMap(pMap) // update our heightmap pointer in case it changed since last call.

    const TheGlobalData = G.TheWritableGlobalData!
    if (this.m_shroud) this.m_shroud.init(this.m_map, TheGlobalData.m_partitionCellSize, TheGlobalData.m_partitionCellSize)
    this.m_roadBuffer?.setMap(this.m_map)
    const data = pMap ? pMap.getDataPtr() : null

    if (this.m_treeBuffer) {
      const bounds = new Region2D()
      bounds.lo.x = 0
      bounds.lo.y = 0
      bounds.hi.x = (pMap!.getXExtent() - 2 * pMap!.getBorderSize()) * MAP_XY_FACTOR
      bounds.hi.y = (pMap!.getYExtent() - 2 * pMap!.getBorderSize()) * MAP_XY_FACTOR
      this.m_treeBuffer.setBounds(bounds)
    }

    if (updateExtraPassTiles) {
      this.m_shoreLineTilePositions = []
      // Do some preprocessing on map to extract useful data
      if (pMap) {
        // Find min/max values for all terrain heights, useful for rendering optimization
        const m_mapDX = pMap.getXExtent()
        const m_mapDY = pMap.getYExtent()

        let minHt = WorldHeightMap.getMaxHeightValue()
        let maxHt = 0

        for (let j = 0; j < m_mapDY; j++) {
          for (let i = 0; i < m_mapDX; i++) {
            const cur = pMap.getHeight(i, j)
            if (cur < minHt) minHt = cur
            if (maxHt < cur) maxHt = cur
          }
        }
        this.m_minHeight = minHt * MAP_HEIGHT_SCALE
        this.m_maxHeight = maxHt * MAP_HEIGHT_SCALE

        // Find all shoreline tiles so they can get extra alpha blend
        this.updateShorelineTiles(0, 0, m_mapDX - 1, m_mapDY - 1, pMap)
        if (G.TheWaterTransparency!.getFinalOverride().m_minWaterOpacity !== this.m_currentMinWaterOpacity) this.initDestAlphaLUT()
      }
    }

    this.Set_Force_Visible(true) // terrain is always visible.
    this.m_needFullUpdate = true

    this.m_scorchesInBuffer = 0
    this.m_curNumScorchVertices = 0
    this.m_curNumScorchIndices = 0
    // If the textures aren't allocated (usually because of a hardware reset) need to allocate. Without a screen there are none.
    const needToAllocate = this.m_stageTwoTexture === null && !TheGlobalData.m_headless
    if (data && needToAllocate) {
      // requested heightmap different from old one.
      // allocate a new one.
      this.freeMapResources() // free old data and ib/vb
      this.setMap(pMap) // update our heightmap pointer in case it changed since last call.
      this.m_stageTwoTexture = new CloudMapTerrainTextureClass()
      this.m_stageThreeTexture = new LightMapTerrainTextureClass(this.m_macroTextureName)
      this.m_destAlphaTexture = new TextureClass(256, 1, WW3DFormat.WW3D_FORMAT_A8R8G8B8, MIP_LEVELS_1)
      this.initDestAlphaLUT()
      this.allocateScorchBuffers()

      this.m_vertexMaterialClass = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)

      this.m_shaderClass = detailOpaqueShader
    }

    return 0
  }

  /** Frees the vertex buffers for scorches. */
  freeScorchBuffers(): void {
    this.m_vertexScorch?.Release_Ref()
    this.m_vertexScorch = null
    this.m_indexScorch?.Release_Ref()
    this.m_indexScorch = null
    this.m_scorchTexture?.Release_Ref()
    this.m_scorchTexture = null
  }

  /** Allocates the vertex buffer and texture for scorches. */
  allocateScorchBuffers(): void {
    this.m_vertexScorch = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, MAX_SCORCH_VERTEX)
    this.m_indexScorch = new DX8IndexBufferClass(MAX_SCORCH_INDEX)
    this.m_scorchTexture = new ScorchTextureClass()
    this.m_scorchesInBuffer = 0 // If we just allocated the buffers, we got no scorches in the buffer.
    this.m_curNumScorchVertices = 0
    this.m_curNumScorchIndices = 0
  }

  /** Builds the vertex buffer data for drawing the scorches. */
  updateScorches(): void {
    if (this.m_scorchesInBuffer > 1) {
      return
    }
    if (this.m_scorches.length === 0) {
      return
    }
    if (!this.m_indexScorch || !this.m_vertexScorch) {
      return
    }
    this.m_curNumScorchVertices = 0
    this.m_curNumScorchIndices = 0
    const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexScorch)
    const lockVtxBuffer = new VertexBufferClass_WriteLockClass(this.m_vertexScorch)
    this.loadScorches(lockIdxBuffer.Get_Index_Array(), lockVtxBuffer.Get_Vertex_Array())
    lockVtxBuffer.destroy()
    lockIdxBuffer.destroy()
  }
  private loadScorches({ u16: ib, offset: ibOffset }: D3DPOINTER, { f32: f, u32: u, offset: vbOffset }: D3DPOINTER): void {
    let curVb = vbOffset >> 2
    let curIb = ibOffset >> 1

    const TheGlobalData = G.TheWritableGlobalData!
    const ambient = TheGlobalData.m_terrainAmbient[0]!
    const sun = TheGlobalData.m_terrainDiffuse[0]!
    const shadeR = fround(fround(ambient.red + fround(sun.red / 2)) * 255)
    const shadeG = fround(fround(ambient.green + fround(sun.green / 2)) * 255)
    const shadeB = fround(fround(ambient.blue + fround(sun.blue / 2)) * 255)
    const diffuse = packColor(shadeR, shadeG, shadeB, 255)
    const m_map = this.m_map!
    const border = m_map.getBorderSizeInline()
    this.m_scorchesInBuffer = 0
    for (let curScorch = this.m_scorches.length - 1; curScorch >= 0; curScorch--) {
      this.m_scorchesInBuffer++
      const { radius, location: loc } = this.m_scorches[curScorch]!
      let type = this.m_scorches[curScorch]!.scorchType
      if (type < 0) {
        type = 0
      }
      if (type >= SCORCH_MARKS_IN_TEXTURE) {
        type = 0
      }
      const amtToFloat = fround(MAP_HEIGHT_SCALE / 10)

      let minX = REAL_TO_INT_FLOOR(fround(fround(loc.X - radius) / MAP_XY_FACTOR))
      let minY = REAL_TO_INT_FLOOR(fround(fround(loc.Y - radius) / MAP_XY_FACTOR))
      if (minX < -border) minX = 0 - border
      if (minY < -border) minY = 0 - border
      let maxX = REAL_TO_INT_CEIL(fround(fround(loc.X + radius) / MAP_XY_FACTOR))
      let maxY = REAL_TO_INT_CEIL(fround(fround(loc.Y + radius) / MAP_XY_FACTOR))
      maxX++
      maxY++
      if (maxX > m_map.getXExtent() - border) {
        maxX = m_map.getXExtent() - border
      }
      if (maxY > m_map.getYExtent() - border) {
        maxY = m_map.getYExtent() - border
      }
      const startVertex = this.m_curNumScorchVertices
      // The scorchmarks are spaced out by 1.5 in the texture.
      const uOffset = (type % SCORCH_PER_ROW) * 1.5
      const vOffset = toInt(type / SCORCH_PER_ROW) * 1.5
      for (let j = minY; j < maxY; j++) {
        for (let i = minX; i < maxX; i++) {
          if (this.m_curNumScorchVertices >= MAX_SCORCH_VERTEX) return
          const X = i * MAP_XY_FACTOR
          const Y = j * MAP_XY_FACTOR
          f[curVb] = X
          f[curVb + 1] = Y
          f[curVb + 2] = amtToFloat + this.getClipHeight(i + border, j + border) * MAP_HEIGHT_SCALE
          u[curVb + 3] = diffuse
          f[curVb + 4] = fround(uOffset + 0.5 + fround(fround(X - loc.X) / fround(2 * radius))) / (SCORCH_PER_ROW + 1)
          f[curVb + 5] = fround(vOffset + 0.5 + fround(fround(Y - loc.Y) / fround(2 * radius))) / (SCORCH_PER_ROW + 1)
          curVb += 6
          this.m_curNumScorchVertices++
        }
      }
      const yOffset = maxX - minX
      for (let j = 0; j < maxY - minY - 1; j++) {
        for (let i = 0; i < maxX - minX - 1; i++) {
          if (this.m_curNumScorchIndices + 6 > MAX_SCORCH_INDEX) return
          const xNdx = i + minX + border
          const yNdx = j + minY + border
          const flipForBlend = m_map.getFlipState(xNdx, yNdx)
          const at = startVertex + j * yOffset + i
          if (flipForBlend) {
            ib[curIb++] = at + 1
            ib[curIb++] = at + yOffset
            ib[curIb++] = at
            ib[curIb++] = at + 1
            ib[curIb++] = at + 1 + yOffset
            ib[curIb++] = at + yOffset
          } else {
            ib[curIb++] = at
            ib[curIb++] = at + 1 + yOffset
            ib[curIb++] = at + yOffset
            ib[curIb++] = at
            ib[curIb++] = at + 1
            ib[curIb++] = at + 1 + yOffset
          }
          this.m_curNumScorchIndices += 6
        }
      }
    }
  }

  /** Removes all scorches. */
  clearAllScorches(): void {
    this.m_scorches = []
    this.m_scorchesInBuffer = 0
  }

  /** Adds a scorch mark. */
  addScorch(location: Vector3, radius: number, type: Scorches): void {
    if (this.m_scorches.length >= MAX_SCORCH_MARKS) {
      this.m_scorches.shift()
    }

    const limit = fround(radius / 4)
    for (const scorch of this.m_scorches) {
      if (Math.abs(fround(location.X - scorch.location.X)) < limit && Math.abs(fround(location.Y - scorch.location.Y)) < limit &&
          Math.abs(fround(radius - scorch.radius)) < limit && scorch.scorchType === type) {
        return // basically a duplicate.
      }
    }

    this.m_scorches.push({ location: location.clone(), radius, scorchType: type })
    this.m_scorchesInBuffer = 0 // force buffer regenerations.
  }

  /** Gets the static diffuse color value for a terrain vertex. */
  getStaticDiffuse(x: number, y: number): number {
    const m_map = this.m_map
    if (m_map === null) {
      return 0
    }

    if (x < 0) x = 0
    if (y < 0) y = 0
    if (x >= m_map.getXExtent()) x = m_map.getXExtent() - 1
    if (y >= m_map.getYExtent()) y = m_map.getYExtent() - 1

    const cellOffset = 1

    let vn0 = y - cellOffset
    let vp1 = y + cellOffset
    if (vp1 >= m_map.getYExtent()) vp1 = m_map.getYExtent() - 1
    if (vn0 < 0) vn0 = 0
    let un0 = x - cellOffset
    let up1 = x + cellOffset
    if (un0 < 0) un0 = 0
    if (up1 >= m_map.getXExtent()) up1 = m_map.getXExtent() - 1

    const TheGlobalData = G.TheWritableGlobalData!
    const across = m_map.getHeight(up1, y) - m_map.getHeight(un0, y)
    const along = m_map.getHeight(x, vp1) - m_map.getHeight(x, vn0)

    // Without lamps and water only the slope and the sun count. Roads and tiles with three textures ask for the same corners in each picture.
    const lights = (this.Scene as RTS3DScene | null)?.createLightsIterator() ?? null
    const isSunOnly = (lights === null || lights.length === 0) && !this.m_useDepthFade
    const slope = across * 1024 + along
    if (isSunOnly) {
      if (sunChanged()) slopeDiffuse.clear()
      const known = slopeDiffuse.get(slope)
      if (known !== undefined) return known
    }

    for (let lightIndex = 0; lightIndex < TheGlobalData.m_numGlobalLights; lightIndex++) {
      const lightPos = TheGlobalData.m_terrainLightPos[lightIndex]!
      lightRay[lightIndex]!.Set(-lightPos.x, -lightPos.y, -lightPos.z)
    }

    // top-left sample
    l2r.Set(2 * MAP_XY_FACTOR, 0, MAP_HEIGHT_SCALE * across)
    n2f.Set(0, 2 * MAP_XY_FACTOR, MAP_HEIGHT_SCALE * along)

    Vector3.Normalized_Cross_Product(l2r, n2f, normalAtTexel)

    const border = m_map.getBorderSizeInline()
    vertex.x = (x - border) * MAP_XY_FACTOR
    vertex.y = (y - border) * MAP_XY_FACTOR

    vertex.z = m_map.getHeight(x, y) * MAP_HEIGHT_SCALE

    this.doTheLight(vertex, lightRay, normalAtTexel, lights, 1)
    const diffuse = vertex.diffuse | 0
    if (isSunOnly) slopeDiffuse.set(slope, diffuse)
    return diffuse
  }

  /** Updates the diffuse color values in the vertices as affected by the dynamic lights. */
  override On_Frame_Update(): void {}

  /** Tell that a unit moved. */
  unitMoved(unit: Object): void {
    this.m_treeBuffer?.unitMoved(unit)
  }

  removeTreesAndPropsForConstruction(pos: Coord3D, geom: GeometryInfo, angle: number): void {
    this.m_treeBuffer?.removeTreesForConstruction(pos, geom, angle)
    this.m_propBuffer?.removePropsForConstruction(pos, geom, angle)
  }

  /** Adds a tree to the tree buffer. */
  addTree(id: DrawableID, location: Coord3D, scale: number, angle: number, randomScaleAmount: number, data: W3DTreeDrawModuleData): void {
    this.m_treeBuffer?.addTree(id, location, scale, angle, randomScaleAmount, data)
  }

  removeTree(id: DrawableID): void {
    this.m_treeBuffer?.removeTree(id)
  }

  removeAllTrees(): void {
    this.m_treeBuffer?.clearAllTrees()
  }

  /** Updates a tree's position and angle in the tree buffer. */
  updateTreePosition(id: DrawableID, location: Coord3D, angle: number): boolean {
    if (this.m_treeBuffer) {
      return this.m_treeBuffer.updateTreePosition(id, location, angle)
    }
    return false
  }

  /** Adds a prop to the prop buffer. */
  addProp(id: number, location: Coord3D, angle: number, scale: number, modelName: string): void {
    this.m_propBuffer?.addProp(id, location, angle, scale, modelName)
  }

  removeProp(id: number): void {
    this.m_propBuffer?.removeProp(id)
  }

  removeAllProps(): void {
    this.m_propBuffer?.clearAllProps()
  }

  /** Notifies that the local shroud changed. */
  notifyShroudChanged(): void {
    this.m_propBuffer?.notifyShroudChanged()
  }

  /** Adds a terrainBib to the bib buffer. */
  addTerrainBib(corners: readonly Vector3[], id: ObjectID, highlight: boolean): void {
    this.m_bibBuffer?.addBib(corners, id, highlight)
  }

  addTerrainBibDrawable(corners: readonly Vector3[], id: DrawableID, highlight: boolean): void {
    this.m_bibBuffer?.addBibDrawable(corners, id, highlight)
  }

  /** Removes all terrainBib highlighting from the bib buffer. */
  removeTerrainBibHighlighting(): void {
    this.m_bibBuffer?.removeHighlighting()
  }

  /** Removes all terrainBibs from the bib buffer. */
  removeAllTerrainBibs(): void {
    this.m_bibBuffer?.clearAllBibs()
  }

  /** Removes a terrainBib from the bib buffer. */
  removeTerrainBib(id: ObjectID): void {
    this.m_bibBuffer?.removeBib(id)
  }

  removeTerrainBibDrawable(id: DrawableID): void {
    this.m_bibBuffer?.removeBibDrawable(id)
  }

  /** Notification that all lighting needs to be recalculated. */
  staticLightingChanged(): void {
    // Cause the terrain to get updated with new lighting.
    this.m_needFullUpdate = true

    // Cause the scorches to get updated with new lighting.
    this.m_scorchesInBuffer = 0 // If we just allocated the buffers, we got no scorches in the buffer.
    this.m_curNumScorchVertices = 0
    this.m_curNumScorchIndices = 0
    this.m_roadBuffer?.updateLighting()
  }

  /** When the time of day changes, the lighting changes and we need to update. */
  setTimeOfDay(tod: TimeOfDay): void {
    this.staticLightingChanged()
  }

  /** W3D render object method, we use it to add ourselves to tthe update list, so On_Frame_Update gets called. */
  override Notify_Added(scene: SceneClass | null): void {
    super.Notify_Added(scene)
    scene!.Register(this, SceneClass_ON_FRAME_UPDATE)
  }

  /**
   * Updates the positioning of the drawn portion of the height map in the
   * heightmap.  As the view slides around, this determines what is the actually
   * rendered portion of the terrain.  Only a 96x96 section is rendered at any time,
   * even though maps can be up to 1024x1024.  This function determines which subset
   * is rendered.
   */
  updateCenter(camera: CameraClass, pLights: readonly LightClass[] | null): void {
    if (this.m_map === null) {
      return
    }
    if (this.m_updating) {
      return
    }

    this.m_treeBuffer?.doFullUpdate() // Tell the trees to update for view change.
    this.m_propBuffer?.doFullUpdate() // Tell the trees to update for view change.
    this.m_updating = true
    this.m_roadBuffer?.updateCenter()
    if (this.m_needFullUpdate) {
      this.m_bridgeBuffer!.doFullUpdate()
      this.m_bridgeBuffer!.updateCenter(camera, pLights)
      this.m_updating = false
      return
    }
    this.m_bridgeBuffer!.updateCenter(camera, pLights)
    this.m_updating = false
  }

  /** Renders (draws) the terrain. */
  override Render(rinfo: RenderInfoClass): void {}

  /** Sets up the drawing of shore lines, which writes only the alpha of the picture. False if there is nothing to draw. */
  private beginShoreLines(): boolean {
    this.m_numVisibleShoreLineTiles = 0

    if (!G.TheWritableGlobalData!.m_showSoftWaterEdge || G.TheWaterTransparency!.getFinalOverride().m_transparentWaterDepth === 0 || this.m_shoreLineTilePositions.length === 0) return false

    // Check if video card is capable of using this effect
    return DX8Wrapper.getBackBufferFormat() === WW3DFormat.WW3D_FORMAT_A8R8G8B8 // can't apply effect on cards without destination alpha
  }
  private setShoreLineStates(): void {
    const unlitShader = ShaderClass._PresetOpaque2DShader.clone()
    unlitShader.Set_Depth_Compare(ShaderClass_DepthCompareType.PASS_LEQUAL)
    DX8Wrapper.Set_Shader(unlitShader)
    const vmat = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)
    DX8Wrapper.Set_Material(vmat)
    vmat.Release_Ref()
    DX8Wrapper.Set_Texture(0, this.m_destAlphaTexture)
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, new Matrix3D(true))
    // Enabled writes to destination alpha only
    DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_ALPHA)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_TEXCOORDINDEX, 0)
  }
  /** Draws the first `count` of shoreTiles. */
  private flushShoreLineTiles(count: number): void {
    if (count === 0) return
    const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, DX8_FVF_XYZNDUV2, count * 4)
    const ib_access = new DynamicIBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, count * 6)
    const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
    const lockib = new DynamicIBAccessClass_WriteLockClass(ib_access)
    const { f32: f, u32: u, offset: vbOffset } = lock.Get_Formatted_Vertex_Array()
    const { u16, offset: ibOffset } = lockib.Get_Index_Array()
    let vb = vbOffset >> 2
    let ib = ibOffset >> 1
    for (let tile = 0; tile < count; tile++) {
      const { verts, t } = shoreTiles[tile]!
      for (let i = 0; i < 4; i++) {
        f[vb] = verts[3 * i]!
        f[vb + 1] = verts[3 * i + 1]!
        f[vb + 2] = verts[3 * i + 2]!
        f.fill(0, vb + 3, vb + 6) // filling these to keep AGP write buffer happy.
        u[vb + 6] = 0
        f[vb + 7] = t[i]!
        f.fill(0, vb + 8, vb + 11)
        vb += 11
      }
      const corners = shoreFlips[tile] ? shoreFlipped : shoreNotFlipped
      for (let i = 0; i < 6; i++) u16[ib++] = corners[i]! + tile * 4
    }
    lockib.destroy()
    lock.destroy()
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(ib_access, 0)
    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)
    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, count * 2, 0, count * 4) // draw a quad, 2 triangles, 4 verts
    this.m_numVisibleShoreLineTiles += count
    vb_access.destroy()
    ib_access.destroy()
  }
  private endShoreLines(): void {
    // Disable writes to destination alpha
    DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_BLUE | D3DCOLORWRITEENABLE_GREEN | D3DCOLORWRITEENABLE_RED)
    ShaderClass.Invalidate()
  }
  /** Disable writes to destination alpha channel (if there is one) */
  protected disableDestinationAlpha(): void {
    if (DX8Wrapper.getBackBufferFormat() === WW3DFormat.WW3D_FORMAT_A8R8G8B8) {
      DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, D3DCOLORWRITEENABLE_BLUE | D3DCOLORWRITEENABLE_GREEN | D3DCOLORWRITEENABLE_RED)
    }
  }

  /**
   * Render parts of terrain that are along the coast line and have vertices directly under the
   * water plane.  Applying a custom render to these polygons allows for a smoother land->water
   * transition
   */
  renderShoreLines(pCamera: CameraClass): void {
    if (!G.TheWritableGlobalData!.m_isWorldBuilder) {
      // use faster version optimized for game and not world builder?
      this.renderShoreLinesSorted(pCamera)
      return
    }
    if (!this.beginShoreLines()) return

    const m_map = this.m_map!
    let drawEdgeY = m_map.getDrawOrgY() + m_map.getDrawHeight() - 1
    let drawEdgeX = m_map.getDrawOrgX() + m_map.getDrawWidth() - 1
    if (drawEdgeX > m_map.getXExtent() - 1) drawEdgeX = m_map.getXExtent() - 1
    if (drawEdgeY > m_map.getYExtent() - 1) drawEdgeY = m_map.getYExtent() - 1
    const drawStartX = m_map.getDrawOrgX()
    const drawStartY = m_map.getDrawOrgY()

    this.setShoreLineStates()
    // Loop over visible terrain and extract all the tiles that need shoreline blend
    let count = 0
    for (const shoreInfo of this.m_shoreLineTilePositions) {
      if (count === DEFAULT_MAX_BATCH_SHORELINE_TILES) {
        this.flushShoreLineTiles(count) // no room in vertex buffer
        count = 0
      }
      const x = shoreInfo.m_xy & 0xffff
      const y = shoreInfo.m_xy >> 16

      // this tile is inside visible region
      if (x >= drawStartX && x < drawEdgeX && y >= drawStartY && y < drawEdgeY) {
        shoreFlips[count] = m_map.getQuickFlipState(x, y)
        shoreTiles[count++] = shoreInfo
      }
    }
    this.flushShoreLineTiles(count)
    this.endShoreLines()
  }

  /**
   * Render parts of terrain that are along the coast line and have vertices directly under the
   * water plane.  This version is exactly like the one above but optimized for the case where tiles
   * are assumed to be sorted.  Not used by World Builder.
   * The C++ has it once for each axis. Major is x if the map is wider than taller, else y.
   */
  renderShoreLinesSorted(pCamera: CameraClass): void {
    if (!this.beginShoreLines()) return

    const m_map = this.m_map!
    let drawEdgeY = m_map.getDrawOrgY() + m_map.getDrawHeight() - 1
    let drawEdgeX = m_map.getDrawOrgX() + m_map.getDrawWidth() - 1
    if (drawEdgeX > m_map.getXExtent() - 1) drawEdgeX = m_map.getXExtent() - 1
    if (drawEdgeY > m_map.getYExtent() - 1) drawEdgeY = m_map.getYExtent() - 1

    const xMajor = this.m_shoreLineSortInfosXMajor
    let drawStartMajor = xMajor ? m_map.getDrawOrgX() : m_map.getDrawOrgY()
    const drawStartMinor = xMajor ? m_map.getDrawOrgY() : m_map.getDrawOrgX()
    let drawEdgeMajor = xMajor ? drawEdgeX : drawEdgeY
    const drawEdgeMinor = xMajor ? drawEdgeY : drawEdgeX

    // Clamp the major map axis to available shoreline tiles.
    if (this.m_shoreLineTileSortMinCoordinate > drawStartMajor) drawStartMajor = this.m_shoreLineTileSortMinCoordinate
    if (this.m_shoreLineTileSortMaxCoordinate + 1 < drawEdgeMajor) drawEdgeMajor = this.m_shoreLineTileSortMaxCoordinate + 1
    if (drawEdgeMajor - drawStartMajor <= 0) return // nothing to draw

    this.setShoreLineStates()
    let count = 0
    for (let major = drawStartMajor; major < drawEdgeMajor; major++) {
      // figure out how many tiles are available in this column
      const sortInfo = this.m_shoreLineSortInfos![major]!

      if (!sortInfo.numTiles) continue // no tiles in this column.

      // Clamp visible area to actual tiles in this column
      let start = drawStartMinor
      if (sortInfo.minTileCoordinate > start) start = sortInfo.minTileCoordinate
      let edge = drawEdgeMinor
      if (sortInfo.maxTileCoordinate + 1 < edge) edge = sortInfo.maxTileCoordinate + 1

      if (edge - start <= 0) continue // no tiles visible in this column.

      // Loop over tiles in this column and render visible ones
      for (let k = 0; k < sortInfo.numTiles; k++) {
        const shoreInfo = this.m_shoreLineTilePositions[sortInfo.tileStartIndex + k]!
        const minor = xMajor ? shoreInfo.m_xy >> 16 : shoreInfo.m_xy & 0xffff
        if (minor < start) continue // this tile is not visible

        if (minor >= edge) break // since tiles are x-sorted, there will not be any visible ones after this one.

        if (count === DEFAULT_MAX_BATCH_SHORELINE_TILES) {
          this.flushShoreLineTiles(count)
          count = 0
        }
        shoreFlips[count] = xMajor ? m_map.getQuickFlipState(major, minor) : m_map.getQuickFlipState(minor, major)
        shoreTiles[count++] = shoreInfo
      }
    }
    this.flushShoreLineTiles(count)
    this.endShoreLines()
  }

  /** Renders (draws) the trees. Since the trees are transparent, this has to be called after flush. */
  renderTrees(camera: CameraClass): void {
    if (this.m_map === null) return
    if (this.Scene === null) return
    if (this.m_treeBuffer) {
      DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Transform)
      DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
      this.m_treeBuffer.drawTrees(camera, (this.Scene as RTS3DScene).getDynamicLights())
    }
  }

  crc(xfer: Xfer): void {
    // empty. jba [8/11/2003]
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferSnapshot(this.m_treeBuffer)
    xfer.xferSnapshot(this.m_propBuffer)
  }

  loadPostProcess(): void {
    // empty. jba [8/11/2003]
  }
}

const MAP_XY_FACTOR_INV = fround(1 / MAP_XY_FACTOR)

/** The cell of a coordinate of the world, never the last one of the map. */
function clampCell(at: number, border: number, extent: number): number {
  let i = toInt(fround(at / MAP_XY_FACTOR))
  i += border
  if (i < 0) i = 0
  if (i >= extent - 1) {
    i = extent - 2
  }
  return i
}
