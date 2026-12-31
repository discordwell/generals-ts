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

// Translated to TypeScript and changed: what the draw modules need of W3DDisplay.h, W3DScene.h, W3DDynamicLight.h, W3DShadow.h, W3DTerrainTracks.h, line3d.h and segline.h.
//
// Render objects, bones and animations exist without a screen as well, since the simulation reads them: m_assetManager is always there. What only draws is an interface
// here. A run without a screen leaves these null, as the reference does with -headless: m_3DScene, m_lines, G.TheW3DShadowManager, G.TheProjectedShadowManager and
// G.TheTerrainTracksRenderObjClassSystem.

import type {
  Drawable, HoldsResources, LightClass_StandIn, RenderObjClass, SceneClass, Shadow, Shadow_ShadowTypeInfo, TextureClass, Vector2, Vector3, W3DAssetManager,
} from './all.ts'

export interface W3DDynamicLight_StandIn {
  setEnabled(enabled: boolean): void
  Set_Ambient(color: Vector3): void
  Set_Diffuse(color: Vector3): void
  Set_Position(pos: Vector3): void
  Set_Far_Attenuation_Range(fStart: number, fEnd: number): void
  /** Cause the light to fade out over a period of frames. */
  setFrameFade(frameIncreaseTime: number, decayFrameTime: number): void
  setDecayRange(): void
  setDecayColor(): void
}

export interface RTS3DScene_StandIn extends SceneClass {
  getADynamicLight(): W3DDynamicLight_StandIn | null
  /** All lights but the dynamic ones: the C++ has createLightsIterator. */
  getLightList(): readonly LightClass_StandIn[]
  getDynamicLights(): readonly LightClass_StandIn[]
}

export interface W3DShadowManager_StandIn extends HoldsResources {
  init(): void
  Reset(): void
  destroy(): void
  /** sets the shadow color and alpha, value in ARGB format. */
  setShadowColor(color: number): void
  addShadow(robj: RenderObjClass | null, shadowInfo?: Shadow_ShadowTypeInfo | null, draw?: Drawable | null): Shadow | null
  removeShadow(shadow: Shadow): void
}

export interface TerrainTracksRenderObjClass_StandIn {
  addEdgeToTrack(x: number, y: number): void
  addCapEdgeToTrack(x: number, y: number): void
  setAirborne(): void
  setOwnerDrawable(owner: Drawable | null): void
}

export interface TerrainTracksRenderObjClassSystem_StandIn extends HoldsResources {
  init(TerrainTracksScene: SceneClass): void
  Reset(): void
  destroy(): void
  setDetail(): void
  bindTrack(renderObject: RenderObjClass, length: number, texturename: string): TerrainTracksRenderObjClass_StandIn | null
  unbindTrack(mod: TerrainTracksRenderObjClass_StandIn): void
}

/** A straight beam (line3d.h). It keeps no Vector3 that it is given. */
export interface Line3DClass_StandIn extends RenderObjClass {
  Reset(new_start: Vector3, new_end: Vector3): void
  Reset_Vector3_Vector3_float(new_start: Vector3, new_end: Vector3, new_width: number): void
  Re_Color(r: number, g: number, b: number): void
  Set_Opacity(opacity: number): void
}

/** SegLineRendererClass::TextureMapMode: tiled continuously over the line. */
export const SegLineRendererClass_TILED_TEXTURE_MAP = 2

/** A thick line through several points (segline.h). It keeps no Vector3 that it is given. */
export interface SegmentedLineClass_StandIn extends RenderObjClass {
  Set_Points(num_points: number, locs: readonly Vector3[]): void
  Set_Texture(texture: TextureClass | null): void
  /** One of the presets of ShaderClass_StandIn, by its name. */
  Set_Shader(shader: '_PresetAdditiveShader' | '_PresetAdditiveSpriteShader'): void
  Set_Width(width: number): void
  Set_Color(color: Vector3): void
  Set_Texture_Mapping_Mode(mode: number): void
  /** Number of times to tile the texture across each segment. */
  Set_Texture_Tile_Factor(factor: number): void
  Set_UV_Offset_Rate(rate: Vector2): void
}

/** `new Line3DClass_StandIn(...)` and `new SegmentedLineClass_StandIn` of the C++. */
export interface W3DLines {
  newLine3DClass(start: Vector3, end: Vector3, width: number, r: number, g: number, b: number, opacity: number): Line3DClass_StandIn
  newSegmentedLineClass(): SegmentedLineClass_StandIn
}

/** The static members of the C++'s class, and what makes its lines. */
export const W3DDisplay = {
  m_assetManager: null as W3DAssetManager | null,
  m_3DScene: null as RTS3DScene_StandIn | null,
  /** our 3D interface scene that contains the 3D mouse */
  m_3DInterfaceScene: null as SceneClass | null,
  m_lines: null as W3DLines | null,
}
