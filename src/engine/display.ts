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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Display.h. Take this line away when the file is translated.

import { CellShroudStatus, Coord3D, DebugDisplayInterface, DisplayString, Display_DrawImageMode, GameFont, IRegion2D, Image, type Int, RGBColor, type Real, type Ref, StaticGameLODLevel, SubsystemInterface, TimeOfDay, type UnsignedInt, VideoBuffer, VideoStreamInterface, View, untranslated } from './all.ts'

export class ShroudLevel {
  m_currentShroud: number = 0
  m_activeShroudLevel: number = 0
}

export class Display extends SubsystemInterface {
  m_width: number = 0
  m_height: number = 0
  m_bitDepth: number = 0
  m_windowed: boolean = false
  m_viewList: View | null = null
  m_cinematicText: string = ''
  m_cinematicFont: GameFont | null = null
  m_cinematicTextFrames: number = 0
  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null
  m_currentlyPlayingMovie: string = ''
  m_debugDisplay: DebugDisplayInterface | null = null
  m_debugDisplayCallback: ((...args: any[]) => any) | null = null
  m_debugDisplayUserData: void | null = null
  m_letterBoxFadeLevel: number = 0
  m_letterBoxEnabled: boolean = false
  m_letterBoxFadeStartTime: number = 0
  m_movieHoldTime: number = 0
  m_copyrightHoldTime: number = 0
  m_elapsedMovieTime: number = 0
  m_elapsedCopywriteTime: number = 0
  m_copyrightDisplayString: DisplayString | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('Display::~Display') }
  override init(): void { return untranslated('Display::init') }
  override reset(): void { return untranslated('Display::reset') }
  override update(): void { return untranslated('Display::update') }
  setWidth(width: number): void { return untranslated('Display::setWidth') }
  setHeight(height: number): void { return untranslated('Display::setHeight') }
  getWidth(): number { return untranslated('Display::getWidth') }
  getHeight(): number { return untranslated('Display::getHeight') }
  setBitDepth(bitDepth: number): void { return untranslated('Display::setBitDepth') }
  getBitDepth(): number { return untranslated('Display::getBitDepth') }
  setWindowed(windowed: boolean): void { return untranslated('Display::setWindowed') }
  getWindowed(): boolean { return untranslated('Display::getWindowed') }
  setDisplayMode(xres: number, yres: number, bitdepth: number, windowed: boolean): boolean { return untranslated('Display::setDisplayMode') }
  getDisplayModeCount(): number { return untranslated('Display::getDisplayModeCount') }
  getDisplayModeDescription(modeIndex: number, xres: Ref<number> | null, yres: Ref<number> | null, bitDepth: Ref<number> | null): void { return untranslated('Display::getDisplayModeDescription') }
  setGamma(gamma: number, bright: number, contrast: number, calibrate: boolean): void { return untranslated('Display::setGamma') }
  testMinSpecRequirements(videoPassed: Ref<boolean> | null, cpuPassed: Ref<boolean> | null, memPassed: Ref<boolean> | null, idealVideoLevel?: StaticGameLODLevel | null, cpuTime?: Ref<number> | null): boolean { return untranslated('Display::testMinSpecRequirements') }
  doSmartAssetPurgeAndPreload(usageFileName: string | null): void { return untranslated('Display::doSmartAssetPurgeAndPreload = 0') }
  attachView(view: View | null): void { return untranslated('Display::attachView') }
  getFirstView(): View | null { return untranslated('Display::getFirstView') }
  getNextView(view: View | null): View | null { return untranslated('Display::getNextView') }
  drawViews(): void { return untranslated('Display::drawViews') }
  updateViews(): void { return untranslated('Display::updateViews') }
  createVideoBuffer(): VideoBuffer | null { return untranslated('Display::createVideoBuffer = 0') }
  setClipRegion(region: IRegion2D | null): void { return untranslated('Display::setClipRegion = 0') }
  isClippingEnabled(): boolean { return untranslated('Display::isClippingEnabled = 0') }
  enableClipping(onoff: boolean): void { return untranslated('Display::enableClipping = 0') }
  override draw(): void { return untranslated('Display::draw') }
  setTimeOfDay(tod: TimeOfDay): void { return untranslated('Display::setTimeOfDay = 0') }
  createLightPulse(pos: Coord3D | null, color: RGBColor | null, innerRadius: number, attenuationWidth: number, increaseFrameTime: number, decayFrameTime: number): void { return untranslated('Display::createLightPulse = 0') }
  drawLine(startX: number, startY: number, endX: number, endY: number, lineWidth: number, lineColor: number): void { return untranslated('Display::drawLine = 0') }
  drawLine_Int_Int_Int_Int_Real_UnsignedInt_UnsignedInt(startX: number, startY: number, endX: number, endY: number, lineWidth: number, lineColor1: number, lineColor2: number): void { return untranslated('Display::drawLine(Int, Int, Int, Int, Real, UnsignedInt, UnsignedInt) = 0') }
  drawOpenRect(startX: number, startY: number, width: number, height: number, lineWidth: number, lineColor: number): void { return untranslated('Display::drawOpenRect = 0') }
  drawFillRect(startX: number, startY: number, width: number, height: number, color: number): void { return untranslated('Display::drawFillRect = 0') }
  drawRectClock(startX: number, startY: number, width: number, height: number, percent: number, color: number): void { return untranslated('Display::drawRectClock = 0') }
  drawRemainingRectClock(startX: number, startY: number, width: number, height: number, percent: number, color: number): void { return untranslated('Display::drawRemainingRectClock = 0') }
  drawImage(image: Image | null, startX: number, startY: number, endX: number, endY: number, color?: number, mode?: Display_DrawImageMode): void { return untranslated('Display::drawImage = 0') }
  drawVideoBuffer(buffer: VideoBuffer | null, startX: number, startY: number, endX: number, endY: number): void { return untranslated('Display::drawVideoBuffer = 0') }
  playLogoMovie(movieName: string, minMovieLength: number, minCopyrightLength: number): void { return untranslated('Display::playLogoMovie') }
  playMovie(movieName: string): void { return untranslated('Display::playMovie') }
  stopMovie(): void { return untranslated('Display::stopMovie') }
  isMoviePlaying(): boolean { return untranslated('Display::isMoviePlaying') }
  setDebugDisplayCallback(callback: ((...args: any[]) => any) | null, userData?: void | null): void { return untranslated('Display::setDebugDisplayCallback') }
  getDebugDisplayCallback(): ((...args: any[]) => any) | null { return untranslated('Display::getDebugDisplayCallback') }
  setShroudLevel(x: number, y: number, setting: CellShroudStatus): void { return untranslated('Display::setShroudLevel = 0') }
  clearShroud(): void { return untranslated('Display::clearShroud = 0') }
  setBorderShroudLevel(level: number): void { return untranslated('Display::setBorderShroudLevel = 0') }
  preloadModelAssets(model: string): void { return untranslated('Display::preloadModelAssets = 0') }
  preloadTextureAssets(texture: string): void { return untranslated('Display::preloadTextureAssets = 0') }
  takeScreenShot(): void { return untranslated('Display::takeScreenShot = 0') }
  toggleMovieCapture(): void { return untranslated('Display::toggleMovieCapture = 0') }
  toggleLetterBox(): void { return untranslated('Display::toggleLetterBox = 0') }
  enableLetterBox(enable: boolean): void { return untranslated('Display::enableLetterBox = 0') }
  isLetterBoxFading(): boolean { return untranslated('Display::isLetterBoxFading') }
  isLetterBoxed(): boolean { return untranslated('Display::isLetterBoxed') }
  setCinematicText(string: string): void { return untranslated('Display::setCinematicText') }
  setCinematicFont(font: GameFont | null): void { return untranslated('Display::setCinematicFont') }
  setCinematicTextFrames(frames: number): void { return untranslated('Display::setCinematicTextFrames') }
  getAverageFPS(): number { return untranslated('Display::getAverageFPS = 0') }
  getLastFrameDrawCalls(): number { return untranslated('Display::getLastFrameDrawCalls = 0') }
  deleteViews(): void { return untranslated('Display::deleteViews') }
}

export class _DisplaySettings {
  xRes: number = 0
  yRes: number = 0
  bitDepth: number = 0
  windowed: boolean = false
}

export function StatDebugDisplay(dd: DebugDisplayInterface | null, arg1: void | null, fp?: unknown): void { return untranslated('StatDebugDisplay') }
