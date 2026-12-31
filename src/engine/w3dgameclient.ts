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

// Translated to TypeScript and changed: W3DGameClient.h and W3DGameClient.cpp.

import {
  BinkVideoPlayer, Coord3D, DirectInputKeyboard, type Display, type DisplayStringManager, Drawable, DrawableStatus, type FontLibrary, G, GameClient, type GameWindowManager, type InGameUI, type Keyboard, type Mouse,
  type Object, type Scorches, type SnowManager, type TerrainVisual, type ThingTemplate, type TimeOfDay, Vector3, type VideoPlayerInterface, W3DDisplay, W3DDisplayStringManager, W3DFontLibrary,
  W3DGameWindowManager, W3DInGameUI, W3DMouse, W3DSnowManager, W3DStatusCircle, W3DTerrainVisual, W3DViewFile, WW3D, WinMainFile, toInt,
} from './all.ts'

const fround = Math.fround

/** W3D implementaion of the GameClient, responsible for maintaining our drawbles, handling our GUI, and creating the display. */
export class W3DGameClient extends GameClient {
  /**
   * allocate a new drawable using the thing template for initialization.
   * if we want to have the thing manager actually contain the pools of
   * object and drawable storage it seems OK to have it be friends with the
   * GameLogic/Client for those purposes, or we could put the allocation pools
   * in the GameLogic and GameClient themselves
   */
  override friend_createDrawable(tmplate: ThingTemplate | null, statusBits: DrawableStatus = DrawableStatus.DRAWABLE_STATUS_NONE): Drawable | null {
    // sanity
    if (tmplate === null) return null

    return new Drawable(tmplate, statusBits)
  }

  override addScorch(pos: Coord3D, radius: number, type: Scorches): void {
    G.TheTerrainRenderObject?.addScorch(new Vector3(pos.x, pos.y, pos.z), radius, type)
  }

  /** create an effect that requires a start and end location */
  override createRayEffectByTemplate(start: Coord3D, end: Coord3D, tmpl: ThingTemplate | null): void {
    const draw = G.TheThingFactory!.newDrawable(tmpl!)

    if (draw) {
      const pos = new Coord3D()

      // add to world, the location of the drawable is at the midpoint of laser
      pos.x = fround(fround(fround(end.x - start.x) * 0.5) + start.x)
      pos.y = fround(fround(fround(end.y - start.y) * 0.5) + start.y)
      pos.z = fround(fround(fround(end.z - start.z) * 0.5) + start.z)
      draw.setPosition(pos)

      // add this ray effect to the list of ray effects
      G.TheRayEffects!.addRayEffect(draw, start, end)
    }
  }

  /** Tell all the drawables what time of day it is now */
  override setTimeOfDay(tod: TimeOfDay): void {
    super.setTimeOfDay(tod)

    // tell cloud/water plane to update its lighting/texture
    if (G.TheWaterRenderObj) G.TheWaterRenderObj.setTimeOfDay(tod)
    if (G.TheW3DShadowManager) G.TheW3DShadowManager.setTimeOfDay(tod)

    // tell the display to update its lighting
    G.TheDisplay!.setTimeOfDay(tod)
  }

  override setTeamColor(red: number, green: number, blue: number): void { W3DStatusCircle.setColor(red, green, blue) }

  /** temporary entry point for adjusting LOD for development testing. */
  override adjustLOD(adj: number): void {
    const TheGlobalData = G.TheWritableGlobalData
    if (TheGlobalData === null) return

    TheGlobalData.m_textureReductionFactor = (TheGlobalData.m_textureReductionFactor + adj) | 0

    if (TheGlobalData.m_textureReductionFactor > 4) TheGlobalData.m_textureReductionFactor = 4 // 16x less resolution is probably enough.
    if (TheGlobalData.m_textureReductionFactor < 0) TheGlobalData.m_textureReductionFactor = 0

    this.setTextureReduction(TheGlobalData.m_textureReductionFactor)
  }
  /** The part of adjustLOD that needs a graphics card. */
  protected setTextureReduction(factor: number): void {
    if (WW3D.Get_Texture_Reduction() === factor) return
    WW3D.Set_Texture_Reduction(factor, 32)
    G.TheGameLODManager!.setCurrentTextureReduction(factor)
    if (G.TheTerrainRenderObject) G.TheTerrainRenderObject.setTextureLOD(factor)
  }

  /** Tell the terrain that an object moved, so it can knock down trees or crush grass or whatever is appropriate. jba. */
  override notifyTerrainObjectMoved(obj: Object): void { G.TheTerrainRenderObject?.unitMoved(obj) }

  override setFrameRate(msecsPerFrame: number): void { W3DViewFile.TheW3DFrameLengthInMsec = toInt(msecsPerFrame) }

  override createGameDisplay(): Display { return new W3DDisplay() }
  override createInGameUI(): InGameUI { return new W3DInGameUI() }
  override createWindowManager(): GameWindowManager { return new W3DGameWindowManager() }
  override createFontLibrary(): FontLibrary { return new W3DFontLibrary() }
  override createDisplayStringManager(): DisplayStringManager { return new W3DDisplayStringManager() }
  override createVideoPlayer(): VideoPlayerInterface { return new BinkVideoPlayer() }
  override createTerrainVisual(): TerrainVisual { return new W3DTerrainVisual() }
  override createSnowManager(): SnowManager { return new W3DSnowManager() }
  override createKeyboard(): Keyboard | null { return new DirectInputKeyboard() }
  override createMouse(): Mouse {
    const mouse = new W3DMouse()
    WinMainFile.TheWin32Mouse = mouse // global cheat for the WndProc()
    return mouse
  }
}
