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

// Translated to TypeScript and changed: what is left of W3DGameClient, W3DDisplay, W3DTerrainVisual, W3DInGameUI and W3DSnow without a screen, with GameWindowDummy and GameWindowManagerDummy of the reference.
//
// GameClient of the reference stays W3DGameClient when it runs without a screen (-headless), but its scenes, water, shadows, trees and shroud are null. What each function does then is written here.
// The dummies of the other parts stand beside their classes: DisplayStringManagerDummy, FontLibraryDummy, MouseDummy, ViewDummy, RadarDummy.

import {
  Clock, Coord3D, Display, type DisplayStringManager, DisplayStringManagerDummy, Drawable, DrawableStatus, type FontLibrary, FontLibraryDummy, G, GameClient, GameWindow, GameWindowManager, InGameUI, type Keyboard,
  type Mouse, MouseDummy, type Object, type Scorches, SnowManager, TerrainVisual, type ThingTemplate, type TimeOfDay, type VideoBuffer, VideoPlayer, type VideoPlayerInterface, type View, ViewDummy,
  WindowLayoutInfo, WindowMsgHandledType, untranslated,
} from './all.ts'

const fround = Math.fround

/** A GameWindow that does nothing. */
export class GameWindowDummy extends GameWindow {
  override winDrawBorder(): void {}
  override winGetUserData(): null { return null }
}

function DummyWindowSystem(): WindowMsgHandledType {
  return WindowMsgHandledType.MSG_IGNORED
}

/** A GameWindowManager without files of windows: each layout is one empty window. */
export class GameWindowManagerDummy extends GameWindowManager {
  override isDummy(): boolean { return true }

  override winGetWindowFromId(window: GameWindow | null, id: number): GameWindow | null {
    window = super.winGetWindowFromId(window, id)
    if (window !== null) return window

    // Just return any window, callers expect this to be non-null
    return this.m_windowList
  }

  override winCreateFromScript(filenameString: string, info: WindowLayoutInfo | null = null): GameWindow | null {
    const dummyWindow = this.winCreate(null, 0, 0, 0, 100, 100, DummyWindowSystem, null)
    if (info) {
      const scriptInfo = new WindowLayoutInfo()
      info.version = scriptInfo.version
      info.init = scriptInfo.init
      info.update = scriptInfo.update
      info.shutdown = scriptInfo.shutdown
      info.initNameString = scriptInfo.initNameString
      info.updateNameString = scriptInfo.updateNameString
      info.shutdownNameString = scriptInfo.shutdownNameString
      info.windows = [dummyWindow!]
    }
    return dummyWindow
  }

  override allocateNewWindow(): GameWindow { return new GameWindowDummy() }

  override getPushButtonImageDrawFunc(): null { return null }
  override getPushButtonDrawFunc(): null { return null }
  override getCheckBoxImageDrawFunc(): null { return null }
  override getCheckBoxDrawFunc(): null { return null }
  override getRadioButtonImageDrawFunc(): null { return null }
  override getRadioButtonDrawFunc(): null { return null }
  override getTabControlImageDrawFunc(): null { return null }
  override getTabControlDrawFunc(): null { return null }
  override getListBoxImageDrawFunc(): null { return null }
  override getListBoxDrawFunc(): null { return null }
  override getComboBoxImageDrawFunc(): null { return null }
  override getComboBoxDrawFunc(): null { return null }
  override getHorizontalSliderImageDrawFunc(): null { return null }
  override getHorizontalSliderDrawFunc(): null { return null }
  override getVerticalSliderImageDrawFunc(): null { return null }
  override getVerticalSliderDrawFunc(): null { return null }
  override getProgressBarImageDrawFunc(): null { return null }
  override getProgressBarDrawFunc(): null { return null }
  override getStaticTextImageDrawFunc(): null { return null }
  override getStaticTextDrawFunc(): null { return null }
  override getTextEntryImageDrawFunc(): null { return null }
  override getTextEntryDrawFunc(): null { return null }
}

/** W3DDisplay without a screen. Its width and height stay 0, as in the reference. */
export class DisplayDummy extends Display {
  m_averageFPS: number = G.TheWritableGlobalData!.m_framesPerSecondLimit

  override draw(): void {}

  override doSmartAssetPurgeAndPreload(): void {}
  override createVideoBuffer(): VideoBuffer | null { return null }
  override setClipRegion(): void {}
  override isClippingEnabled(): boolean { return false }
  override enableClipping(): void {}
  override setTimeOfDay(): void {}
  override createLightPulse(): void {}
  override drawLine(): void {}
  override drawLine_Int_Int_Int_Int_Real_UnsignedInt_UnsignedInt(): void {}
  override drawOpenRect(): void {}
  override drawFillRect(): void {}
  override drawRectClock(): void {}
  override drawRemainingRectClock(): void {}
  override drawImage(): void {}
  override drawVideoBuffer(): void {}
  override setShroudLevel(): void {}
  override clearShroud(): void {}
  override setBorderShroudLevel(): void {}
  override preloadModelAssets(): void {}
  override preloadTextureAssets(): void {}
  override takeScreenShot(): void {}
  override toggleMovieCapture(): void {}

  /** toggles the letterbox */
  override toggleLetterBox(): void {
    this.m_letterBoxEnabled = !this.m_letterBoxEnabled
    this.m_letterBoxFadeStartTime = Clock.timeGetTime()
    if (G.TheTacticalView) {
      G.TheTacticalView.setZoomLimited(!this.m_letterBoxEnabled)
    }
  }

  override enableLetterBox(enable: boolean): void {
    if (enable) {
      if (!this.m_letterBoxEnabled) {
        // letterbox mode not previously enabled
        this.m_letterBoxEnabled = true
        this.m_letterBoxFadeStartTime = Clock.timeGetTime()
        if (G.TheTacticalView) {
          G.TheTacticalView.setZoomLimited(false)
        }
      }
    } else {
      if (this.m_letterBoxEnabled) {
        // letterbox mode no previously disabled
        this.m_letterBoxEnabled = false
        this.m_letterBoxFadeStartTime = Clock.timeGetTime()
        if (G.TheTacticalView) {
          G.TheTacticalView.setZoomLimited(true)
        }
      }
    }
  }

  /** The level of the fade changes only while the display draws. */
  override isLetterBoxFading(): boolean {
    if (this.m_letterBoxEnabled && this.m_letterBoxFadeLevel !== 1) return true
    if (!this.m_letterBoxEnabled && this.m_letterBoxFadeLevel !== 0) return true
    return false
  }

  override isLetterBoxed(): boolean { return this.m_letterBoxEnabled }

  override getAverageFPS(): number { return this.m_averageFPS }
  override getLastFrameDrawCalls(): number { return 0 }
}

/** W3DTerrainVisual without water, trees, props, tracks and the ground under buildings. */
export class TerrainVisualDummy extends TerrainVisual {
  override isXferEnabled(): boolean { return false }

  override load(filename: string): boolean { return untranslated('W3DTerrainVisual::load') }
  override getTerrainColorAt(): void { return untranslated('W3DTerrainVisual::getTerrainColorAt') }
  override getTerrainTile(): null { return untranslated('W3DTerrainVisual::getTerrainTile') }
  override setRawMapHeight(): void { return untranslated('W3DTerrainVisual::setRawMapHeight') }
  override getRawMapHeight(): number { return untranslated('W3DTerrainVisual::getRawMapHeight') }

  override enableWaterGrid(): void {}
  override setWaterGridHeightClamps(): void {}
  override setWaterAttenuationFactors(): void {}
  override setWaterTransform(): void {}
  override setWaterTransform_Matrix3D(): void {}
  override getWaterTransform(): void {}
  override setWaterGridResolution(): void {}
  override getWaterGridResolution(): void {}
  override changeWaterHeight(): void {}
  override addWaterVelocity(): void {}
  override getWaterGridHeight(): boolean { return false }
  override setTerrainTracksDetail(): void {}
  override setShoreLineDetail(): void {}
  override addFactionBib(): void {}
  override removeFactionBib(): void {}
  override addFactionBibDrawable(): void {}
  override removeFactionBibDrawable(): void {}
  override removeAllBibs(): void {}
  override removeBibHighlighting(): void {}
  override removeTreesAndPropsForConstruction(): void {}
  override addProp(): void {}
  override replaceSkyboxTextures(): void {}
}

export class SnowManagerDummy extends SnowManager {
  override update(): void {}
}

/** W3DInGameUI without what it draws. */
export class HeadlessInGameUI extends InGameUI {
  override draw(): void {}
  override createView(): View { return new ViewDummy() }
}

export class HeadlessGameClient extends GameClient {
  override init(): void {
    G.TheWritableGlobalData!.m_headless = true
    super.init()
  }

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

    // tell the display to update its lighting
    G.TheDisplay!.setTimeOfDay(tod)
  }

  override adjustLOD(adj: number): void {
    const TheGlobalData = G.TheWritableGlobalData
    if (TheGlobalData === null) return

    TheGlobalData.m_textureReductionFactor = (TheGlobalData.m_textureReductionFactor + adj) | 0

    if (TheGlobalData.m_textureReductionFactor > 4) TheGlobalData.m_textureReductionFactor = 4 // 16x less resolution is probably enough.
    if (TheGlobalData.m_textureReductionFactor < 0) TheGlobalData.m_textureReductionFactor = 0
  }

  override addScorch(pos: Coord3D, radius: number, type: Scorches): void {}
  override setTeamColor(red: number, green: number, blue: number): void {}
  /** Tells the trees and the grass that an object moved. */
  override notifyTerrainObjectMoved(obj: Object): void {}
  override setFrameRate(msecsPerFrame: number): void {}

  override createGameDisplay(): Display { return new DisplayDummy() }
  override createInGameUI(): InGameUI { return new HeadlessInGameUI() }
  override createWindowManager(): GameWindowManager { return new GameWindowManagerDummy() }
  override createFontLibrary(): FontLibrary { return new FontLibraryDummy() }
  override createDisplayStringManager(): DisplayStringManager { return new DisplayStringManagerDummy() }
  /** Without films. */
  override createVideoPlayer(): VideoPlayerInterface { return new VideoPlayer() }
  override createTerrainVisual(): TerrainVisual { return new TerrainVisualDummy() }
  override createKeyboard(): Keyboard | null { return null }
  override createMouse(): Mouse { return new MouseDummy() }
  override createSnowManager(): SnowManager { return new SnowManagerDummy() }
}
