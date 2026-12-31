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

// Translated to TypeScript and changed: W3DBridgeBuffer.cpp and W3DBridgeBuffer.h.
//
// The simulation needs a part of this without a screen as well: loadBridges finds the bridges of the map, measures their models and hands them to the logic.

import {
  BodyDamageType, BridgeInfo, BridgeTowerType, Coord2D, Coord3D, D3DPOINTER, DX8IndexBufferClass, DX8VertexBufferClass, DX8Wrapper, DX8_FVF_XYZNDUV1, FLAG_BRIDGE_POINT1, FLAG_BRIDGE_POINT2, G, IndexBufferClass_WriteLockClass, MAX_GLOBAL_LIGHTS,
  MIP_LEVELS_3, MapObject, Matrix3D, ModelConditionFlags, PI, REAL_TO_INT_FLOOR, SHADE_CNST, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_ColorMaskType, ShaderClass_CullModeType, ShaderClass_DepthCompareType,
  ShaderClass_DepthMaskType, ShaderClass_DetailAlphaFuncType, ShaderClass_DetailColorFuncType, ShaderClass_DstBlendFuncType, ShaderClass_FogFuncType, ShaderClass_PriGradientType,
  ShaderClass_SecGradientType, ShaderClass_SrcBlendFuncType, ShaderClass_TexturingType, Vector3, VertexBufferClass_WriteLockClass,
  VERTEX_FORMAT, VertexMaterialClass,
  VertexMaterialClass_PresetType, W3DShaderManager, W3DShaderManager_ShaderTypes, WW3DAssetManager, WWMATH_FLOAT_MAX, toLower,
  type CameraClass, type Dict, type LightClass, type MeshClass, type Ref, type RenderObjClass, type SceneClass, type TextureClass, type W3DAssetManager, type W3DTerrainLogic,
} from './all.ts'

const fround = Math.fround
/** Words of 4 bytes in a vertex: x y z nx ny nz diffuse u v */
const VERTEX = 9

/** A W3D shader that does alpha, texturing, tests zbuffer, doesn't update zbuffer. */
const detailAlphaShader = new ShaderClass(SHADE_CNST(
  ShaderClass_DepthCompareType.PASS_LEQUAL, ShaderClass_DepthMaskType.DEPTH_WRITE_ENABLE, ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE, ShaderClass_SrcBlendFuncType.SRCBLEND_SRC_ALPHA,
  ShaderClass_DstBlendFuncType.DSTBLEND_ONE_MINUS_SRC_ALPHA, ShaderClass_FogFuncType.FOG_DISABLE, ShaderClass_PriGradientType.GRADIENT_MODULATE, ShaderClass_SecGradientType.SECONDARY_GRADIENT_DISABLE,
  ShaderClass_TexturingType.TEXTURING_ENABLE, ShaderClass_AlphaTestType.ALPHATEST_ENABLE, ShaderClass_CullModeType.CULL_MODE_DISABLE, ShaderClass_DetailColorFuncType.DETAILCOLOR_DISABLE,
  ShaderClass_DetailAlphaFuncType.DETAILALPHA_DISABLE,
))

export const W3DBridgeBuffer_MAX_BRIDGE_VERTEX = 12000 // make sure it stays under 65535
export const W3DBridgeBuffer_MAX_BRIDGE_INDEX = 2 * W3DBridgeBuffer_MAX_BRIDGE_VERTEX // make sure it stays under 65535
export const W3DBridgeBuffer_MAX_BRIDGES = 200

const BRIDGE_FLOAT_AMT = 0.25

const FIXED_BRIDGE = 0
const SECTIONAL_BRIDGE = 1

/** 0 == strnicmp( start, s, strlen( start ) ) */
const startsWithNoCase = (s: string, start: string): boolean => toLower(s.slice(0, start.length)) === toLower(start)

const vert = new Vector3()

/** The vertex of a mesh, moved by a matrix, in `vert`. */
function transformedVertex(mtx: Matrix3D, vertices: Float32Array, i: number): Vector3 {
  vert.Set(vertices[3 * i]!, vertices[3 * i + 1]!, vertices[3 * i + 2]!)
  Matrix3D.Transform_Vector(mtx, vert, vert)
  return vert
}

/** The individual data for a bridge. */
export class W3DBridge {
  /** Drawing location */
  m_start = new Vector3()
  m_end = new Vector3()
  /** Width scale. */
  m_scale = 1
  m_length = 0
  m_bridgeType = FIXED_BRIDGE
  m_bridgeTexture: TextureClass | null = null
  // W3D mesh models for the bridges, their transforms, and between which x and y their vertices lie.
  m_leftMesh: MeshClass | null = null
  m_leftMtx = new Matrix3D()
  m_minY = 0
  m_maxY = 0
  m_leftMinX = 0
  m_leftMaxX = 0
  m_sectionMesh: MeshClass | null = null
  m_sectionMtx = new Matrix3D()
  m_sectionMinX = 0
  m_sectionMaxX = 0
  m_rightMesh: MeshClass | null = null
  m_rightMtx = new Matrix3D()
  m_rightMinX = 0
  m_rightMaxX = 0
  /** Starting index buffer. */
  m_firstIndex = 0
  /** Number of vertex used. */
  m_numVertex = 0
  m_firstVertex = 0
  /** Number of polygons to draw. */
  m_numPolygons = 0
  m_visible = false
  /** Name of the bridge type. */
  m_templateName = ''
  m_curDamageState: BodyDamageType = BodyDamageType.BODY_PRISTINE
  m_enabled = false

  destroy(): void { this.clearBridge() }

  getTemplateName(): string { return this.m_templateName }
  getStart(): Vector3 { return this.m_start }
  getEnd(): Vector3 { return this.m_end }
  getDamageState(): BodyDamageType { return this.m_curDamageState }
  setDamageState(state: BodyDamageType): void { this.m_curDamageState = state }
  isVisible(): boolean { return this.m_visible }
  isEnabled(): boolean { return this.m_enabled }
  setEnabled(enable: boolean): void { this.m_enabled = enable }

  /** Renders the bride.  It is assumed that the shared vertex and index buffers are already set. */
  renderBridge(wireframe: boolean): void {
    if (this.m_visible && this.m_numPolygons && this.m_numVertex) {
      if (!wireframe) DX8Wrapper.Set_Texture(0, this.m_bridgeTexture)
      // Draw all the bridges.
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(this.m_firstIndex, this.m_numPolygons, this.m_firstVertex, this.m_numVertex)
    }
  }

  private releaseModel(): void {
    this.m_bridgeTexture?.Release_Ref()
    this.m_bridgeTexture = null
    this.m_leftMesh = null
    this.m_sectionMesh = null
    this.m_rightMesh = null
  }

  /** Frees all bridge objects (meshes & texture). */
  clearBridge(): void {
    this.m_visible = false
    this.releaseModel()
  }

  /** Culls bridge to camera. */
  cullBridge(camera: CameraClass): boolean {
    ///@todo - cull bridges.
    const wasVisible = this.m_visible

    this.m_visible = true

    return wasVisible !== this.m_visible
  }

  /** Inits a bridges location & type so it can be load'ed. */
  init(fromLoc: Vector3, toLoc: Vector3, bridgeTemplateName: string): void {
    this.m_start.set(fromLoc)
    this.m_end.set(toLoc)
    this.m_templateName = bridgeTemplateName
    this.m_enabled = true
  }

  /** Loads a bridge model(if not already loaded) and gets meshes for use at specified location. */
  load(curDamageState: BodyDamageType): boolean {
    this.releaseModel()

    let textureFile: string
    let modelName: string

    // try to find bridge in INI
    const bridge = G.TheTerrainRoads!.findBridge(this.m_templateName)
    if (!bridge) return false

    const scale = bridge.getBridgeScale()
    switch (curDamageState) {
      default: return false

      case BodyDamageType.BODY_PRISTINE:
        textureFile = bridge.getTexture()
        modelName = bridge.getBridgeModel()
        break
      case BodyDamageType.BODY_DAMAGED:
        textureFile = bridge.getTextureDamaged()
        modelName = bridge.getBridgeModelNameDamaged()
        break
      case BodyDamageType.BODY_REALLYDAMAGED:
        textureFile = bridge.getTextureReallyDamaged()
        modelName = bridge.getBridgeModelNameReallyDamaged()
        break
      case BodyDamageType.BODY_RUBBLE:
        textureFile = bridge.getTextureBroken()
        modelName = bridge.getBridgeModelNameBroken()
        break
    }

    const pMgr = WW3DAssetManager.Get_Instance()!
    let left = `${modelName}.BRIDGE_LEFT`
    let section = `${modelName}.BRIDGE_SPAN`
    let right = `${modelName}.BRIDGE_RIGHT`

    this.m_bridgeTexture = pMgr.Get_Texture(textureFile, MIP_LEVELS_3)
    this.m_leftMtx.Make_Identity()
    this.m_rightMtx.Make_Identity()
    this.m_sectionMtx.Make_Identity()

    const pObj = pMgr.Create_Render_Obj(modelName)
    if (!pObj) return false
    for (let i = 0; i < pObj.Get_Num_Sub_Objects(); i++) {
      const pSub = pObj.Get_Sub_Object(i)!
      const mtx = pSub.Get_Transform()
      const name = pSub.Get_Name()
      if (startsWithNoCase(name, left)) {
        this.m_leftMtx.set(mtx)
        left = name
      }
      if (startsWithNoCase(name, section)) {
        this.m_sectionMtx.set(mtx)
        section = name
      }
      if (startsWithNoCase(name, right)) {
        this.m_rightMtx.set(mtx)
        right = name
      }
    }

    this.m_leftMesh = pMgr.Create_Render_Obj(left) as MeshClass | null
    this.m_sectionMesh = pMgr.Create_Render_Obj(section) as MeshClass | null
    this.m_rightMesh = pMgr.Create_Render_Obj(right) as MeshClass | null
    this.m_scale = scale

    if (this.m_leftMesh === null) {
      this.clearBridge()
      return false
    }
    this.m_bridgeType = SECTIONAL_BRIDGE

    if (this.m_rightMesh === null || this.m_sectionMesh === null) {
      this.m_bridgeType = FIXED_BRIDGE
    }

    let numVertex = this.m_leftMesh.Peek_Model().Get_Vertex_Count()
    let pVert = this.m_leftMesh.Peek_Model().Get_Vertex_Array()
    this.m_leftMinX = WWMATH_FLOAT_MAX
    this.m_leftMaxX = -WWMATH_FLOAT_MAX
    this.m_minY = WWMATH_FLOAT_MAX
    this.m_maxY = -WWMATH_FLOAT_MAX
    for (let i = 0; i < numVertex; i++) {
      const vert = transformedVertex(this.m_leftMtx, pVert, i)
      if (this.m_leftMinX > vert.X) this.m_leftMinX = vert.X
      if (this.m_minY > vert.Y) this.m_minY = vert.Y
      if (vert.X > this.m_leftMaxX) this.m_leftMaxX = vert.X
      if (vert.Y > this.m_maxY) this.m_maxY = vert.Y // Note - we assume all sections are the same width, so we only do maxY for first section.
    }
    if (this.m_bridgeType === SECTIONAL_BRIDGE) {
      numVertex = this.m_sectionMesh!.Peek_Model().Get_Vertex_Count()
      pVert = this.m_sectionMesh!.Peek_Model().Get_Vertex_Array()
      this.m_sectionMinX = WWMATH_FLOAT_MAX
      this.m_sectionMaxX = -WWMATH_FLOAT_MAX
      for (let i = 0; i < numVertex; i++) {
        const vert = transformedVertex(this.m_sectionMtx, pVert, i)
        if (this.m_sectionMinX > vert.X) this.m_sectionMinX = vert.X
        if (vert.X > this.m_sectionMaxX) this.m_sectionMaxX = vert.X
      }

      numVertex = this.m_rightMesh!.Peek_Model().Get_Vertex_Count()
      pVert = this.m_rightMesh!.Peek_Model().Get_Vertex_Array()
      this.m_rightMinX = WWMATH_FLOAT_MAX
      this.m_rightMaxX = -WWMATH_FLOAT_MAX
      for (let i = 0; i < numVertex; i++) {
        const vert = transformedVertex(this.m_rightMtx, pVert, i)
        if (this.m_rightMinX > vert.X) this.m_rightMinX = vert.X
        if (vert.X > this.m_rightMaxX) this.m_rightMaxX = vert.X
      }
    } else {
      this.m_sectionMinX = this.m_leftMaxX
      this.m_sectionMaxX = this.m_leftMaxX
      this.m_rightMinX = this.m_leftMaxX
      this.m_rightMaxX = this.m_leftMaxX
    }
    let length = fround(this.m_rightMaxX - this.m_leftMinX)
    if (length < 1) length = 1
    this.m_length = length
    if (this.m_bridgeType === SECTIONAL_BRIDGE) {
      const allowableError = fround(fround(0.05) * length)
      // make sure the sections align.

      if (this.m_leftMaxX > fround(this.m_sectionMinX + allowableError)) {
        this.m_bridgeType = FIXED_BRIDGE
      }

      if (this.m_rightMinX < fround(this.m_sectionMaxX - allowableError)) {
        this.m_bridgeType = FIXED_BRIDGE
      }
    }
    return true
  }

  /** Gets the location info for the bridge. */
  getBridgeInfo(pInfo: BridgeInfo): void {
    const { m_start, m_end, m_minY, m_maxY, m_scale } = this
    pInfo.from.set_Real_Real_Real(m_start.X, m_start.Y, m_start.Z)
    pInfo.to.set_Real_Real_Real(m_end.X, m_end.Y, m_end.Z)
    pInfo.bridgeWidth = fround(fround(m_maxY - m_minY) * m_scale)

    const vec = m_end.minus(m_start)
    const vecNormal = new Vector3(-vec.Y, vec.X, 0)
    vecNormal.Normalize()

    // from + vecNormal*y*scale
    const corner = (at: Vector3, y: number, set: Coord3D): void => {
      set.x = fround(at.X + fround(fround(vecNormal.X * y) * m_scale))
      set.y = fround(at.Y + fround(fround(vecNormal.Y * y) * m_scale))
      set.z = fround(at.Z + fround(fround(vecNormal.Z * y) * m_scale))
    }
    corner(m_start, m_maxY, pInfo.fromLeft)
    corner(m_start, m_minY, pInfo.fromRight)
    corner(m_end, m_maxY, pInfo.toLeft)
    corner(m_end, m_minY, pInfo.toRight)
  }

  /** Gets the vertex values for a section of a bridge. */
  getModelVertices(
    destination_vb: D3DPOINTER, curVertex: number, xOffset: number, vec: Vector3, vecNormal: Vector3, vecZ: Vector3, offset: Vector3, mtx: Matrix3D, pMesh: MeshClass | null,
    pLights: readonly LightClass[] | null,
  ): number {
    if (pMesh === null) return 0

    const numVertex = pMesh.Peek_Model().Get_Vertex_Count()
    const pVert = pMesh.Peek_Model().Get_Vertex_Array()

    const pNormal = pMesh.Peek_Model().Get_Vertex_Normal_Array()

    // If we happen to have too many bridges, stop.
    if (curVertex + numVertex + 2 >= W3DBridgeBuffer_MAX_BRIDGE_VERTEX) {
      return 0
    }

    const TheGlobalData = G.TheWritableGlobalData!
    for (let lightIndex = 0; lightIndex < TheGlobalData.m_numGlobalLights; lightIndex++) {
      const lightPos = TheGlobalData.m_terrainLightPos[lightIndex]!
      lightRay[lightIndex]!.Set(-lightPos.x, -lightPos.y, -lightPos.z)
      lightRay[lightIndex]!.Normalize()
    }

    const uvs = pMesh.Peek_Model().Get_UV_Array_By_Index(0) ?? new Float32Array(2 * numVertex)
    const { f32: f, u32: u, offset: first } = destination_vb
    let curVb = (first >> 2) + curVertex * VERTEX

    for (let i = 0; i < numVertex; i++) {
      const vertex = transformedVertex(mtx, pVert, i)
      const vLoc = vec.times(fround(vertex.X + xOffset)).plus(vecNormal.times(vertex.Y)).plus(vecZ.times(vertex.Z))

      vLoc.plusEquals(this.m_start)

      f[curVb] = vLoc.X
      f[curVb + 1] = vLoc.Y
      f[curVb + 2] = vLoc.Z

      vb.x = vLoc.X
      vb.y = vLoc.Y
      vb.z = vLoc.Z

      normal.Set(pNormal[3 * i]!, pNormal[3 * i + 1]!, pNormal[3 * i + 2]!)
      Matrix3D.Rotate_Vector(mtx, normal, normal)
      normal.set(vec.times(normal.X).plus(vecNormal.times(normal.Y)).plus(vecZ.times(normal.Z)))
      normal.Normalize()
      G.TheTerrainRenderObject!.doTheLight(vb, lightRay, normal, null, 1)
      f[curVb + 3] = 0 // will these to keep AGP write buffer happy.
      f[curVb + 4] = 0
      f[curVb + 5] = 1
      u[curVb + 6] = vb.diffuse | 0xff000000
      f[curVb + 7] = uvs[2 * i]!
      f[curVb + 8] = uvs[2 * i + 1]!
      curVb += VERTEX
    }
    return numVertex
  }

  /** Gets the vertex values for a section of a fixed bridge. */
  getModelVerticesFixed(destination_vb: D3DPOINTER, curVertex: number, mtx: Matrix3D, pMesh: MeshClass | null, pLights: readonly LightClass[] | null): number {
    if (pMesh === null) return 0

    const vec = this.m_end.minus(this.m_start)
    if (vec.Length2() < 1) {
      vec.Normalize()
    }
    const vecNormal = new Vector3(-vec.Y, vec.X, 0)
    vecNormal.Normalize()
    let deltaZ = fround(this.m_end.Z - this.m_start.Z)
    deltaZ = fround(deltaZ / vec.Length())
    const deltaX = fround(Math.sqrt(1 - fround(deltaZ * deltaZ)))
    const vecZ = new Vector3(-deltaZ, 0, deltaX)
    vec.dividedByEquals(this.m_length)
    vecNormal.timesEquals(this.m_scale)
    vecZ.timesEquals(this.m_scale)
    const xOffset = -this.m_leftMinX
    return this.getModelVertices(destination_vb, curVertex, xOffset, vec, vecNormal, vecZ, this.m_start, mtx, pMesh, pLights)
  }

  /** Gets the index values and vertex values for a bridge. */
  getIndicesNVertices(
    destination_ib: D3DPOINTER, destination_vb: D3DPOINTER, curIndexP: Ref<number>, curVertexP: Ref<number>, pLights: readonly LightClass[] | null,
  ): void {
    this.m_firstVertex = curVertexP.value
    this.m_firstIndex = curIndexP.value
    this.m_numVertex = 0
    this.m_numPolygons = 0

    /** Counts the vertices of a mesh and adds its indices. False if there is not enough room for one of them. */
    const add = (numV: number, pMesh: MeshClass | null): boolean => {
      if (!numV) return false
      const numI = this.getModelIndices(destination_ib, curIndexP.value, curVertexP.value, pMesh)
      if (!numI) return false
      curIndexP.value += numI
      curVertexP.value += numV
      this.m_numVertex += numV
      this.m_numPolygons += numI / 3
      return true
    }

    if (this.m_sectionMesh === null) {
      add(this.getModelVerticesFixed(destination_vb, curVertexP.value, this.m_leftMtx, this.m_leftMesh, pLights), this.m_leftMesh)
      return
    }

    const vec = this.m_end.minus(this.m_start)
    if (vec.Length2() < 1) {
      vec.Normalize()
    }

    const vecNormal = new Vector3(-vec.Y, vec.X, 0)
    vecNormal.Normalize()
    vecNormal.timesEquals(this.m_scale)

    // Rotate along the y axis to get the appropriate Z height adjustment.
    let deltaZ = fround(this.m_end.Z - this.m_start.Z)
    const desiredLength = vec.Length()
    deltaZ = fround(deltaZ / desiredLength)
    const deltaX = fround(Math.sqrt(1 - fround(deltaZ * deltaZ)))
    const vecZ = new Vector3(-deltaZ, 0, deltaX)
    vecZ.timesEquals(this.m_scale)

    const spanLength = fround(this.m_rightMinX - this.m_leftMaxX)
    let numSpans = 1
    if (this.m_bridgeType !== FIXED_BRIDGE) {
      const spannable = fround(desiredLength - fround(this.m_length - spanLength))
      numSpans = REAL_TO_INT_FLOOR(fround(fround(spannable + fround(spanLength / 2)) / spanLength))
      if (numSpans < 0) numSpans = 0
    }

    const bridgeLength = fround(this.m_length + fround((numSpans - 1) * spanLength))
    const xOffset = -this.m_leftMinX

    // Draw the left end.
    vec.dividedByEquals(bridgeLength)
    if (!add(this.getModelVertices(destination_vb, curVertexP.value, xOffset, vec, vecNormal, vecZ, this.m_start, this.m_leftMtx, this.m_leftMesh, pLights), this.m_leftMesh)) return

    // draw the spans.
    for (let i = 0; i < numSpans; i++) {
      const at = fround(xOffset + fround(i * spanLength))
      if (!add(this.getModelVertices(destination_vb, curVertexP.value, at, vec, vecNormal, vecZ, this.m_start, this.m_sectionMtx, this.m_sectionMesh, pLights), this.m_sectionMesh)) return
    }

    // Draw the right end.
    const at = fround(xOffset + fround((numSpans - 1) * spanLength))
    add(this.getModelVertices(destination_vb, curVertexP.value, at, vec, vecNormal, vecZ, this.m_start, this.m_rightMtx, this.m_rightMesh, pLights), this.m_rightMesh)
  }

  /** Gets the index values for a particular mesh section of the bridge. */
  getModelIndices(destination_ib: D3DPOINTER, curIndex: number, vertexOffset: number, pMesh: MeshClass | null): number {
    if (pMesh === null) return 0
    const numPoly = pMesh.Peek_Model().Get_Polygon_Count()
    const pPoly = pMesh.Peek_Model().Get_Polygon_Array()
    if (curIndex + 3 * numPoly + 6 >= W3DBridgeBuffer_MAX_BRIDGE_INDEX) {
      return 0
    }
    const { u16, offset } = destination_ib
    for (let i = 0; i < numPoly * 3; i++) u16[(offset >> 1) + curIndex + i] = vertexOffset + pPoly[i]!
    return numPoly * 3
  }
}

// of W3DBridge::getModelVertices
const lightRay = Array.from({ length: MAX_GLOBAL_LIGHTS }, () => new Vector3())
const normal = new Vector3()
const vb = new VERTEX_FORMAT()

/** The corner of a bridge where a tower stands. */
const cornerOf = (bridgeInfo: BridgeInfo, type: BridgeTowerType): Coord3D =>
  [bridgeInfo.fromLeft, bridgeInfo.fromRight, bridgeInfo.toLeft, bridgeInfo.toRight][type]!

function createTower(scene: SceneClass | null, assetManager: W3DAssetManager | null, mapObject: MapObject | null, type: BridgeTowerType, bridgeInfo: BridgeInfo | null): RenderObjClass | null {
  // sanity
  if (scene === null || assetManager === null || mapObject === null || bridgeInfo === null || type < 0 || type >= BridgeTowerType.BRIDGE_MAX_TOWERS) return null

  // get template for this bridge
  const bridgeTemplate = G.TheTerrainRoads!.findBridge(mapObject.getName())
  if (bridgeTemplate === null) return null

  // given the type of tower (corner position) find the appropriate spot to put the tower
  const towerPos = cornerOf(bridgeInfo, type).clone()

  // set the Z position to that of the terrain
  towerPos.z = G.TheTerrainRenderObject!.getHeightMapHeight(towerPos.x, towerPos.y, null)

  // find the thing template for the tower we want to construct
  const towerTemplateName = bridgeTemplate.getTowerObjectName(type)
  const towerTemplate = G.TheThingFactory!.findTemplate(towerTemplateName)
  if (towerTemplate === null) return null

  // find the name of the render object to show
  const mi = towerTemplate.getDrawModuleInfo()
  if (mi.getCount() <= 0) return null
  const mdd = mi.getNthData(0)
  const md = mdd ? mdd.getAsW3DModelDrawModuleData() : null
  if (md === null) return null
  const state = new ModelConditionFlags()
  state.clear()
  const modelName = md.getBestModelNameForWB(state)

  // create the render object
  const playerColor = 0xffffff
  const tower = assetManager.Create_Render_Obj_char_float_int_char_char(modelName, 1, playerColor)!

  // tie the render object into the map object
  mapObject.setBridgeRenderObject(type, tower)

  // set the position of the tower render object to the position in the world
  const transform = new Matrix3D()
  transform.Make_Identity()
  transform.Set_X_Translation(towerPos.x)
  transform.Set_Y_Translation(towerPos.y)
  transform.Set_Z_Translation(towerPos.z)
  tower.Set_Transform(transform)

  // set the angle for the tower
  /// @todo --> write me

  // add tower render object to the scene
  scene.Add_Render_Object(tower)

  // return the render object of the tower created
  return tower
}

function updateTowerPos(tower: RenderObjClass | null, type: BridgeTowerType, bridgeInfo: BridgeInfo | null): void {
  // sanity
  if (tower === null || type < 0 || type >= BridgeTowerType.BRIDGE_MAX_TOWERS || bridgeInfo === null) return

  //
  // compute the angle of the bridge ... we consider the angle of the bridge to be
  // from 'from' to 'to' in the bridge info ... and so does the game
  //
  const v = new Coord2D()
  v.x = fround(bridgeInfo.toLeft.x - bridgeInfo.fromLeft.x)
  v.y = fround(bridgeInfo.toLeft.y - bridgeInfo.fromLeft.y)
  let angle = v.toAngle()

  //
  // given the type of tower (corner position) find the appropriate spot to put the tower
  // NOTE that we're also adjusting the angle for the from side to point the
  // opposite way the "bridge is pointing"
  //
  const towerPos = cornerOf(bridgeInfo, type)
  if (type === BridgeTowerType.BRIDGE_TOWER_FROM_LEFT || type === BridgeTowerType.BRIDGE_TOWER_FROM_RIGHT) angle = fround(angle + PI)

  // set the position of the tower render object to the position in the world
  const transform = new Matrix3D()
  transform.Make_Identity()
  transform.Set_X_Translation(towerPos.x)
  transform.Set_Y_Translation(towerPos.y)
  transform.Set_Z_Translation(towerPos.z)
  transform.Rotate_Z(angle)
  tower.Set_Transform(transform)
}

/** Draw buffer for the bridges. */
export class W3DBridgeBuffer {
  /** Bridge vertex buffer. */
  m_vertexBridge: DX8VertexBufferClass | null = null
  /** indices defining a triangles for the bridge drawing. */
  m_indexBridge: DX8IndexBufferClass | null = null
  m_vertexMaterial: VertexMaterialClass | null = null
  /** Number of vertices used in m_vertexBridge. */
  readonly m_curNumBridgeVertices: Ref<number> = { value: 0 }
  /** Number of indices used in b_indexBridge */
  readonly m_curNumBridgeIndices: Ref<number> = { value: 0 }
  /** All bridges are stored here. */
  readonly m_bridges: readonly W3DBridge[] = Array.from({ length: W3DBridgeBuffer_MAX_BRIDGES }, () => new W3DBridge())
  /** Number of bridges in m_bridges. */
  m_numBridges = 0
  /** True if the subsystem initialized. */
  m_initialized = false
  /** True if the camera moved, and we need to recalculate visibility. */
  m_updateVis = false
  /** Set to true if visibility changed. */
  m_anythingChanged = false

  constructor() {
    this.clearAllBridges()
    this.allocateBridgeBuffers()
    this.m_initialized = true
  }
  destroy(): void {
    this.freeBridgeBuffers()
    for (const bridge of this.m_bridges) bridge.destroy()
  }

  /** Called when the view changes, and sort key needs to be recalculated. */
  doFullUpdate(): void { this.m_updateVis = true }

  /** Culls the bridges, marking the visible flag.  If a bridge changes visibility, it sets m_anythingChanged */
  cull(camera: CameraClass): void {
    this.m_anythingChanged = this.m_updateVis

    for (let curBridge = 0; curBridge < this.m_numBridges; curBridge++) {
      if (this.m_bridges[curBridge]!.cullBridge(camera)) {
        this.m_anythingChanged = true
      }
    }
  }

  /** Loads the bridges into the vertex buffer for drawing. */
  loadBridgesInVertexAndIndexBuffers(pLights: readonly LightClass[] | null): void {
    if (!this.m_indexBridge || !this.m_vertexBridge || !this.m_initialized) {
      return
    }
    this.m_curNumBridgeVertices.value = 0
    this.m_curNumBridgeIndices.value = 0

    const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexBridge)
    const lockVtxBuffer = new VertexBufferClass_WriteLockClass(this.m_vertexBridge)
    for (let curBridge = 0; curBridge < this.m_numBridges; curBridge++) {
      this.m_bridges[curBridge]!.getIndicesNVertices(lockIdxBuffer.Get_Index_Array(), lockVtxBuffer.Get_Vertex_Array(), this.m_curNumBridgeIndices, this.m_curNumBridgeVertices, pLights)
    }
    lockVtxBuffer.destroy()
    lockIdxBuffer.destroy()
  }

  /** Frees the index and vertex buffers. */
  freeBridgeBuffers(): void {
    this.m_vertexBridge?.Release_Ref()
    this.m_vertexBridge = null
    this.m_indexBridge?.Release_Ref()
    this.m_indexBridge = null
    this.m_vertexMaterial?.Release_Ref()
    this.m_vertexMaterial = null
  }

  /** Allocates the index and vertex buffers. */
  allocateBridgeBuffers(): void {
    if (G.TheWritableGlobalData!.m_headless) return
    this.m_vertexBridge = new DX8VertexBufferClass(DX8_FVF_XYZNDUV1, W3DBridgeBuffer_MAX_BRIDGE_VERTEX + 4)
    this.m_indexBridge = new DX8IndexBufferClass(W3DBridgeBuffer_MAX_BRIDGE_INDEX + 4)
    this.m_vertexMaterial = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)
    this.m_curNumBridgeVertices.value = 0
    this.m_curNumBridgeIndices.value = 0
  }

  /** Removes all bridges. */
  clearAllBridges(): void {
    for (let curBridge = 0; curBridge < this.m_numBridges; curBridge++) {
      this.m_bridges[curBridge]!.clearBridge()
    }
    this.m_curNumBridgeIndices.value = 0
    this.m_numBridges = 0
  }

  /** loadBridges.  When loaded, tell the terrain logic where the bridge is. */
  loadBridges(pTerrainLogic: W3DTerrainLogic | null, saveGame: boolean): void {
    this.clearAllBridges()
    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
      if (pMapObj.getFlag(FLAG_BRIDGE_POINT1)) {
        const pMapObj2 = pMapObj.getNext()
        if (pMapObj2 === null) break
        if (!pMapObj2.getFlag(FLAG_BRIDGE_POINT2)) continue
        const from = new Vector3()
        const to = new Vector3()
        from.Set(pMapObj.getLocation().x, pMapObj.getLocation().y, 0)
        from.Z = fround(G.TheTerrainRenderObject!.getHeightMapHeight(from.X, from.Y, null) + BRIDGE_FLOAT_AMT)
        to.Set(pMapObj2.getLocation().x, pMapObj2.getLocation().y, 0)
        to.Z = fround(G.TheTerrainRenderObject!.getHeightMapHeight(to.X, to.Y, null) + BRIDGE_FLOAT_AMT)
        this.addBridge(from, to, pMapObj.getName(), pTerrainLogic, pMapObj.getProperties())
        pMapObj = pMapObj2
      }
    }
    if (pTerrainLogic) {
      pTerrainLogic.updateBridgeDamageStates()
    }
  }

  /** for the editor and showing visual bridge towers */
  worldBuilderUpdateBridgeTowers(assetManager: W3DAssetManager | null, scene: SceneClass | null): void {
    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
      if (pMapObj.getFlag(FLAG_BRIDGE_POINT1)) {
        const pMapObj2 = pMapObj.getNext()

        if (pMapObj2 === null) break
        if (!pMapObj2.getFlag(FLAG_BRIDGE_POINT2)) continue

        //
        // now that we've got the two map objects that are bridge point 1 and 2, get the
        // bridge info that has been stored
        //
        for (let i = 0; i < this.m_numBridges; ++i) {
          //
          // find the bridge with the matching name and position ... note we're just matching
          // (x,y) here cause name and location (without the additional complication of Z) is
          // really all we have to match bridges.
          /// @todo integrate the editor with the game ... will never happen tho ...
          //
          const bridge = this.m_bridges[i]!
          if (bridge.getTemplateName() === pMapObj.getName() && bridge.getStart().X === pMapObj.getLocation().x && bridge.getStart().Y === pMapObj.getLocation().y &&
              bridge.getEnd().X === pMapObj2.getLocation().x && bridge.getEnd().Y === pMapObj2.getLocation().y) {
            // get the bridge info
            const bridgeInfo = new BridgeInfo()
            bridge.getBridgeInfo(bridgeInfo)

            // go through all bridge tower render objects
            for (let j = 0; j < BridgeTowerType.BRIDGE_MAX_TOWERS; ++j) {
              // create render object if needed
              let towerRenderObj = pMapObj.getBridgeRenderObject(j as BridgeTowerType) as RenderObjClass | null
              if (towerRenderObj === null) towerRenderObj = createTower(scene, assetManager, pMapObj, j as BridgeTowerType, bridgeInfo)

              // update the position of the towers
              updateTowerPos(towerRenderObj, j as BridgeTowerType, bridgeInfo)
            }
          }
        }

        // skip the 2nd map object representing the second half of the bridgef
        pMapObj = pMapObj2
      }
    }
  }

  /** Adds a bridge.  Name is the GDF object name. */
  addBridge(fromLoc: Vector3, toLoc: Vector3, name: string, pTerrainLogic: W3DTerrainLogic | null, props: Dict | null): void {
    if (this.m_numBridges >= W3DBridgeBuffer_MAX_BRIDGES) {
      return
    }

    if (!this.m_initialized) {
      return
    }
    const pBridge = this.m_bridges[this.m_numBridges]!
    pBridge.init(fromLoc, toLoc, name)
    if (pBridge.load(BodyDamageType.BODY_PRISTINE)) {
      if (pTerrainLogic) {
        const info = new BridgeInfo()
        pBridge.getBridgeInfo(info)
        info.bridgeIndex = this.m_numBridges
        pTerrainLogic.addBridgeToLogic(info, props, name)
      }
      this.m_numBridges++
    }
  }

  /** Updates the drawing buffer, based on the camera position. */
  updateCenter(camera: CameraClass, pLights: readonly LightClass[] | null): void {
    this.cull(camera)
    if (this.m_anythingChanged || this.m_curNumBridgeIndices.value === 0) {
      this.loadBridgesInVertexAndIndexBuffers(pLights)
    }
    this.m_updateVis = false
  }

  /** Draws the bridges.  Uses camera for culling. */
  drawBridges(camera: CameraClass, wireframe: boolean, cloudTexture: TextureClass | null): void {
    if (G.TheTerrainLogic) {
      for (let curBridge = 0; curBridge < this.m_numBridges; curBridge++) {
        this.m_bridges[curBridge]!.setEnabled(false)
      }
      /* Check for any changed damage states. */
      let changed = false
      for (let bridge = G.TheTerrainLogic.getFirstBridge(); bridge; bridge = bridge.getNext()) {
        bridge.getBridgeInfo(info)
        if (info.bridgeIndex < 0 || info.bridgeIndex >= this.m_numBridges) {
          continue
        }
        const drawn = this.m_bridges[info.bridgeIndex]!
        drawn.setEnabled(true)
        if (drawn.getDamageState() !== info.curDamageState) {
          changed = true
          const curState = drawn.getDamageState()
          drawn.setDamageState(info.curDamageState)
          if (!drawn.load(info.curDamageState)) {
            // put the old model back.
            drawn.load(curState)
            drawn.setDamageState(info.curDamageState)
          }
        }
      }
      if (changed) {
        this.loadBridgesInVertexAndIndexBuffers(null)
      }
    } else {
      // In wb, all are enabled.
      for (let curBridge = 0; curBridge < this.m_numBridges; curBridge++) {
        this.m_bridges[curBridge]!.setEnabled(true)
      }
    }

    if (this.m_curNumBridgeIndices.value === 0) {
      return
    }

    DX8Wrapper.Set_Material(this.m_vertexMaterial)
    // Setup the vertex buffer, shader & texture.
    DX8Wrapper.Set_Index_Buffer(this.m_indexBridge, 0)
    DX8Wrapper.Set_Vertex_Buffer(this.m_vertexBridge)
    DX8Wrapper.Set_Shader(detailAlphaShader)

    DX8Wrapper.Apply_Render_State_Changes()

    if (!wireframe && cloudTexture) {
      // Force a cloud texture projection into stage 1
      W3DShaderManager.setTexture(1, cloudTexture)
      W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_CLOUD_TEXTURE, 1)
    }

    for (let curBridge = 0; curBridge < this.m_numBridges; curBridge++) {
      const bridge = this.m_bridges[curBridge]!
      if (bridge.isEnabled() && bridge.isVisible()) {
        bridge.renderBridge(wireframe)
      }
    }

    if (!wireframe && cloudTexture) {
      // Force a cloud texture projection into stage 1
      W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_CLOUD_TEXTURE)
    }

    // Render shroud pass over all the bridges
    const shroud = G.TheTerrainRenderObject!.getShroud()
    if (!wireframe && shroud) {
      // Reset to a known shader.
      DX8Wrapper.Invalidate_Cached_Render_States()
      DX8Wrapper.Set_Shader(ShaderClass._PresetOpaqueShader)
      DX8Wrapper.Set_Material(this.m_vertexMaterial)
      DX8Wrapper.Set_Index_Buffer(this.m_indexBridge, 0)
      DX8Wrapper.Set_Vertex_Buffer(this.m_vertexBridge)
      DX8Wrapper.Apply_Render_State_Changes()
      // Apply custom shroud projection shader.
      W3DShaderManager.setTexture(0, shroud.getShroudTexture())
      W3DShaderManager.setShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE, 0)
      for (let curBridge = 0; curBridge < this.m_numBridges; curBridge++) {
        const bridge = this.m_bridges[curBridge]!
        if (bridge.isEnabled() && bridge.isVisible()) {
          // Pretend we're in wireframe so function doesn't reset the shroud texture.
          bridge.renderBridge(true)
        }
      }
      W3DShaderManager.resetShader(W3DShaderManager_ShaderTypes.ST_SHROUD_TEXTURE)
    }
  }
}

// of W3DBridgeBuffer::drawBridges
const info = new BridgeInfo()
