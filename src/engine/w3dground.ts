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

// Translated to TypeScript and changed: what the ground, its roads and its bridges need of dx8wrapper.h, dx8vertexbuffer.h, dx8indexbuffer.h, dx8fvf.h, shader.h, vertmaterial.h, light.h,
// frustum.h, W3DShaderManager.h, W3DTreeBuffer.h, W3DPropBuffer.h, W3DBibBuffer.h, W3DWaypointBuffer.h, W3DShroud.h, W3DSnow.h and TerrainTex.cpp.
//
// Vertices and indices lie in typed arrays, which need no graphics card. What only draws is an interface here, and whoever draws puts it into W3DGround. A run without a screen leaves
// all of W3DGround null, as the reference does with -headless.

import type {
  BaseHeightMapRenderObjClass, CameraClass, Coord3D, DrawableID, GeometryInfo, Matrix3D, Object, ObjectID, Ref, Region2D, RenderInfoClass, RenderObjClass, SmudgeManager, Snapshot,
  TerrainTracksRenderObjClassSystem_StandIn, TextureClass, Vector3, W3DShadowManager_StandIn, W3DTreeDrawModuleData, WaterRenderObjClass, WorldHeightMap,
} from './all.ts'
import type { WW3DFormat } from '../formats/dds.ts'

/** Fields of 4 bytes in each vertex: x, y, z, the normal if there is an N, diffuse (A8R8G8B8), and two for each U and V. */
export const DX8_FVF_XYZDUV1 = 6
export const DX8_FVF_XYZNDUV1 = 9
export const DX8_FVF_XYZNDUV2 = 11

/** Many vertices, one after the other. */
export class DX8VertexBufferClass_StandIn {
  readonly fields: number
  readonly f: Float32Array
  /** The same memory, for diffuse. */
  readonly u: Uint32Array
  /** Counts how often somebody has written into it, so that whoever draws knows when to send it to the graphics card. */
  changes = 0

  constructor(fvf: number, count: number) {
    this.fields = fvf
    this.f = new Float32Array(fvf * count)
    this.u = new Uint32Array(this.f.buffer)
  }
}

export class DX8IndexBufferClass_StandIn {
  readonly indices: Uint16Array
  changes = 0

  constructor(count: number) { this.indices = new Uint16Array(count) }
}

/** The VERTEX_FORMAT of the ground. */
export class VertexFormatXYZDUV2_StandIn {
  x = 0
  y = 0
  z = 0
  diffuse = 0
  u1 = 0
  v1 = 0
  u2 = 0
  v2 = 0
}

/** A ShaderClass_StandIn is the number of its bits. These are the values that occur here. */
export const ShaderClass_StandIn = {
  PASS_LEQUAL: 3, PASS_ALWAYS: 7, DEPTH_WRITE_DISABLE: 0, DEPTH_WRITE_ENABLE: 1, COLOR_WRITE_ENABLE: 1, SRCBLEND_ONE: 1, SRCBLEND_SRC_ALPHA: 2, DSTBLEND_ZERO: 0, DSTBLEND_ONE_MINUS_SRC_ALPHA: 5,
  FOG_DISABLE: 0, GRADIENT_DISABLE: 0, GRADIENT_MODULATE: 1, SECONDARY_GRADIENT_DISABLE: 0, TEXTURING_ENABLE: 1, ALPHATEST_DISABLE: 0, ALPHATEST_ENABLE: 1, CULL_MODE_DISABLE: 0,
  CULL_MODE_ENABLE: 1, DETAILCOLOR_DISABLE: 0, DETAILCOLOR_SCALE: 2, DETAILALPHA_DISABLE: 0,
} as const
export const SHADE_CNST = (
  depth_compare: number, depth_mask: number, color_mask: number, src_blend: number, dst_blend: number, fog: number, pri_grad: number, sec_grad: number, texture: number, alpha_test: number,
  cullmode: number, post_det_color: number, post_det_alpha: number,
): number =>
  depth_compare | (depth_mask << 3) | (color_mask << 4) | (dst_blend << 5) | (fog << 8) | (pri_grad << 10) | (sec_grad << 13) | (src_blend << 14) | (texture << 16) | (alpha_test << 18) |
  (cullmode << 19) | (post_det_color << 20) | (post_det_alpha << 24)

const S = ShaderClass_StandIn
/** Texturing, zbuffer, primary gradient, no blending */
export const ShaderClass__PresetOpaqueShader = SHADE_CNST(S.PASS_LEQUAL, S.DEPTH_WRITE_ENABLE, S.COLOR_WRITE_ENABLE, S.SRCBLEND_ONE, S.DSTBLEND_ZERO, S.FOG_DISABLE, S.GRADIENT_MODULATE,
  S.SECONDARY_GRADIENT_DISABLE, S.TEXTURING_ENABLE, S.ALPHATEST_DISABLE, S.CULL_MODE_ENABLE, S.DETAILCOLOR_DISABLE, S.DETAILALPHA_DISABLE)
/** Texturing, zbuffer, disabled zbuffer write, primary gradient, alpha blending */
export const ShaderClass__PresetAlphaShader = SHADE_CNST(S.PASS_LEQUAL, S.DEPTH_WRITE_DISABLE, S.COLOR_WRITE_ENABLE, S.SRCBLEND_SRC_ALPHA, S.DSTBLEND_ONE_MINUS_SRC_ALPHA, S.FOG_DISABLE,
  S.GRADIENT_MODULATE, S.SECONDARY_GRADIENT_DISABLE, S.TEXTURING_ENABLE, S.ALPHATEST_DISABLE, S.CULL_MODE_ENABLE, S.DETAILCOLOR_DISABLE, S.DETAILALPHA_DISABLE)
/** ShaderClass::_PresetOpaque2DShader after Set_Depth_Compare( PASS_LEQUAL ) */
export const unlitShader = SHADE_CNST(S.PASS_LEQUAL, S.DEPTH_WRITE_DISABLE, S.COLOR_WRITE_ENABLE, S.SRCBLEND_ONE, S.DSTBLEND_ZERO, S.FOG_DISABLE, S.GRADIENT_DISABLE,
  S.SECONDARY_GRADIENT_DISABLE, S.TEXTURING_ENABLE, S.ALPHATEST_DISABLE, S.CULL_MODE_ENABLE, S.DETAILCOLOR_DISABLE, S.DETAILALPHA_DISABLE)

/** VertexMaterialClass::PresetType. The colour of a vertex is its light. */
export const VertexMaterialClass_PRELIT_DIFFUSE = 0

export const D3DTS_WORLD = 256
export const D3DRS_COLORWRITEENABLE = 168
export const D3DCOLORWRITEENABLE_RED = 1
export const D3DCOLORWRITEENABLE_GREEN = 2
export const D3DCOLORWRITEENABLE_BLUE = 4
export const D3DCOLORWRITEENABLE_ALPHA = 8
export const D3DTSS_TEXCOORDINDEX = 11

export interface DX8_CleanupHook_StandIn {
  ReleaseResources(): void
  ReAcquireResources(): void
}

export interface DX8Wrapper_StandIn {
  /** _Get_D3D_Device8()->TestCooperativeLevel() == D3D_OK */
  TestCooperativeLevel(): boolean
  SetCleanupHook(pCleanupHook: DX8_CleanupHook_StandIn): void
  getBackBufferFormat(): WW3DFormat
  Set_Shader(shader: number): void
  /** ShaderClass::Invalidate */
  Invalidate_Shader(): void
  /** VertexMaterialClass::Get_Preset */
  Set_Material(preset: number | null): void
  Set_Texture(stage: number, texture: TextureClass | null): void
  Set_Transform(transform: number, m: Matrix3D): void
  Set_DX8_Render_State(state: number, value: number): void
  Set_DX8_Texture_Stage_State(stage: number, state: number, value: number): void
  Set_Index_Buffer(ib: DX8IndexBufferClass_StandIn | null, index_base_offset: number): void
  Set_Vertex_Buffer(vb: DX8VertexBufferClass_StandIn | null): void
  Draw_Triangles(start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void
  Apply_Render_State_Changes(): void
  Invalidate_Cached_Render_States(): void
}

/** W3DShaderManager::ShaderTypes */
export const W3DShaderManager_ShaderTypes = {
  ST_INVALID: 0, ST_TERRAIN_BASE: 1, ST_TERRAIN_BASE_NOISE1: 2, ST_TERRAIN_BASE_NOISE2: 3, ST_TERRAIN_BASE_NOISE12: 4, ST_SHROUD_TEXTURE: 5, ST_MASK_TEXTURE: 6, ST_ROAD_BASE: 7,
  ST_ROAD_BASE_NOISE1: 8, ST_ROAD_BASE_NOISE2: 9, ST_ROAD_BASE_NOISE12: 10, ST_CLOUD_TEXTURE: 11, ST_FLAT_TERRAIN_BASE: 12, ST_FLAT_TERRAIN_BASE_NOISE1: 13, ST_FLAT_TERRAIN_BASE_NOISE2: 14,
  ST_FLAT_TERRAIN_BASE_NOISE12: 15, ST_FLAT_SHROUD_TEXTURE: 16, ST_MAX: 17,
} as const
export type W3DShaderManager_ShaderTypes = (typeof W3DShaderManager_ShaderTypes)[keyof typeof W3DShaderManager_ShaderTypes]

export interface W3DShaderManager_StandIn {
  init(): void
  shutdown(): void
  getShaderPasses(shader: W3DShaderManager_ShaderTypes): number
  setShader(shader: W3DShaderManager_ShaderTypes, pass: number): void
  resetShader(shader: W3DShaderManager_ShaderTypes): void
  setTexture(stage: number, texture: TextureClass | null): void
}

/** LightClass::LightType */
export const LightClass_LightType = { POINT: 0, DIRECTIONAL: 1, SPOT: 2 } as const
export type LightClass_LightType = (typeof LightClass_LightType)[keyof typeof LightClass_LightType]
export interface LightClass_StandIn extends RenderObjClass {
  Get_Type(): number
  Set_Ambient(color: Vector3): void
  Get_Ambient(set_c: Vector3): void
  Set_Diffuse(color: Vector3): void
  Get_Diffuse(set_c: Vector3): void
  /** Both are doubles. */
  Set_Far_Attenuation_Range(fStart: number, fEnd: number): void
  Get_Far_Attenuation_Range(fStart: Ref<number>, fEnd: Ref<number>): void
  Get_Attenuation_Range(): number
}

export interface FrustumClass {
  /** Eight: the four of the near plane, then those of the far one behind them. */
  readonly Corners: readonly Vector3[]
}

export interface W3DTreeBuffer_StandIn extends Snapshot {
  addTree(id: DrawableID, location: Coord3D, scale: number, angle: number, randomScaleAmount: number, data: W3DTreeDrawModuleData): void
  updateTreePosition(id: DrawableID, location: Coord3D, angle: number): boolean
  removeTree(id: DrawableID): void
  removeTreesForConstruction(pos: Coord3D, geom: GeometryInfo, angle: number): void
  clearAllTrees(): void
  unitMoved(unit: Object): void
  setBounds(bounds: Region2D): void
  setTextureLOD(lod: number): void
  doFullUpdate(): void
  drawTrees(camera: CameraClass, pDynamicLights: readonly LightClass_StandIn[]): void
  allocateTreeBuffers(): void
  freeTreeBuffers(): void
}
export interface W3DPropBuffer_StandIn extends Snapshot {
  addProp(id: number, location: Coord3D, angle: number, scale: number, modelName: string): void
  removeProp(id: number): void
  removePropsForConstruction(pos: Coord3D, geom: GeometryInfo, angle: number): void
  clearAllProps(): void
  notifyShroudChanged(): void
  doFullUpdate(): void
}
export interface W3DBibBuffer_StandIn {
  destroy(): void
  /** They keep no Vector3 that they are given. */
  addBib(corners: readonly Vector3[], id: ObjectID, highlight: boolean): void
  addBibDrawable(corners: readonly Vector3[], id: DrawableID, highlight: boolean): void
  removeBib(id: ObjectID): void
  removeBibDrawable(id: DrawableID): void
  removeHighlighting(): void
  clearAllBibs(): void
  allocateBibBuffers(): void
  freeBibBuffers(): void
}
export interface W3DWaypointBuffer_StandIn {
  destroy(): void
  drawWaypoints(rinfo: RenderInfoClass): void
  freeWaypointBuffers(): void
}
export interface W3DShroud_StandIn {
  destroy(): void
  init(pMap: WorldHeightMap | null, worldCellSizeX: number, worldCellSizeY: number): void
  reset(): void
  setBorderShroudLevel(level: number): void
  getShroudTexture(): TextureClass | null
  ReleaseResources(): void
  ReAcquireResources(): void
}
/** W3DSnowManager, and what else only holds things of the graphics card. */
export interface HoldsResources {
  ReleaseResources(): void
  ReAcquireResources(): void
}

/** `new W3DTreeBuffer_StandIn` and so on of the C++. */
export interface W3DGroundParts {
  newW3DTreeBuffer(): W3DTreeBuffer_StandIn
  newW3DPropBuffer(): W3DPropBuffer_StandIn
  newW3DBibBuffer(): W3DBibBuffer_StandIn
  newW3DWaypointBuffer(): W3DWaypointBuffer_StandIn
  newW3DShroud(): W3DShroud_StandIn
  newWaterRenderObjClass(): WaterRenderObjClass
  newTerrainTracksRenderObjClassSystem(): TerrainTracksRenderObjClassSystem_StandIn
  newW3DShadowManager(): W3DShadowManager_StandIn
  newW3DSmudgeManager(): SmudgeManager
  newLightClass(type: number): LightClass_StandIn
  /** The ground at a lower level of detail. */
  newFlatHeightMapRenderObjClass(): BaseHeightMapRenderObjClass
  /** The clouds slide over the ground. */
  newCloudMapTerrainTextureClass(): TextureClass
  newLightMapTerrainTextureClass(name: string): TextureClass
  newScorchTextureClass(): TextureClass
}

export const W3DGround = {
  DX8Wrapper: null as DX8Wrapper_StandIn | null,
  W3DShaderManager: null as W3DShaderManager_StandIn | null,
  parts: null as W3DGroundParts | null,
}
