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

// Translated to TypeScript and changed: what the draw modules need of W3DDisplay.h, W3DScene.h, W3DDynamicLight.h, W3DShadow.h and W3DTerrainTracks.h.
//
// Render objects, bones and animations exist without a screen as well, since the simulation reads them: m_assetManager is always there. What only draws is an interface
// here. A run without a screen leaves these null, as the reference does with -headless: m_3DScene, G.TheW3DShadowManager, G.TheProjectedShadowManager and
// G.TheTerrainTracksRenderObjClassSystem.

import type { Drawable, RenderObjClass, Shadow, Shadow_ShadowTypeInfo, Vector3, W3DAssetManager } from './all.ts'

export interface W3DDynamicLight {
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

export interface RTS3DScene {
  Add_Render_Object(obj: RenderObjClass): void
  Remove_Render_Object(obj: RenderObjClass): void
  getADynamicLight(): W3DDynamicLight | null
}

export interface W3DShadowManager {
  /** sets the shadow color and alpha, value in ARGB format. */
  setShadowColor(color: number): void
  addShadow(robj: RenderObjClass, shadowInfo?: Shadow_ShadowTypeInfo | null, draw?: Drawable | null): Shadow | null
}

export interface TerrainTracksRenderObjClass {
  addEdgeToTrack(x: number, y: number): void
  addCapEdgeToTrack(x: number, y: number): void
  setAirborne(): void
  setOwnerDrawable(owner: Drawable | null): void
}

export interface TerrainTracksRenderObjClassSystem {
  bindTrack(renderObject: RenderObjClass, length: number, texturename: string): TerrainTracksRenderObjClass | null
  unbindTrack(mod: TerrainTracksRenderObjClass): void
}

/** The static members of the C++'s class. */
export const W3DDisplay = {
  m_assetManager: null as W3DAssetManager | null,
  m_3DScene: null as RTS3DScene | null,
}
