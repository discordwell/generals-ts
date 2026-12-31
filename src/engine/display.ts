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

// Translated to TypeScript and changed: Display.h and Display.cpp.

import {
  type CellShroudStatus, Clock, type Coord3D, type DebugDisplayInterface, type DisplayString, type Display_DrawImageMode, G, type GameFont, type IRegion2D, type Image, type RGBColor, type Ref,
  type StaticGameLODLevel, SubsystemInterface, type TimeOfDay, type VideoBuffer, type VideoStreamInterface, type View, ref, toInt, untranslated,
} from './all.ts'

const fround = Math.fround

export class ShroudLevel {
  m_currentShroud: number = 0
  m_activeShroudLevel: number = 0
}

export abstract class Display extends SubsystemInterface {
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
  m_debugDisplayUserData: unknown = null
  m_letterBoxFadeLevel: number = 0
  m_letterBoxEnabled: boolean = false
  m_letterBoxFadeStartTime: number = 0
  m_movieHoldTime: number = 0
  m_copyrightHoldTime: number = 0
  m_elapsedMovieTime: number = 0
  m_elapsedCopywriteTime: number = 0
  m_copyrightDisplayString: DisplayString | null = null
  constructor() {
    super()
    this.m_movieHoldTime = -1
    this.m_copyrightHoldTime = -1
  }
  override destroy(): void {
    Display.prototype.stopMovie.call(this)
    // delete all our views if present
    Display.prototype.deleteViews.call(this)
    super.destroy()
  }
  override init(): void {}
  override reset(): void {
    // Remove letterbox border that may have been enabled by a script
    this.m_letterBoxFadeLevel = 0
    this.m_letterBoxEnabled = false
    this.stopMovie()

    // Reset all views that need resetting
    for (let v = this.m_viewList; v; v = v.getNextView()) v.reset()
  }
  override update(): void {
    if (this.m_videoStream && this.m_videoBuffer) {
      if (this.m_videoStream.isFrameReady()) {
        this.m_videoStream.frameDecompress()
        this.m_videoStream.frameRender(this.m_videoBuffer)
        if (this.m_videoStream.frameIndex() !== this.m_videoStream.frameCount() - 1) this.m_videoStream.frameNext()
        else if (this.m_copyrightHoldTime >= 0 || this.m_movieHoldTime >= 0) {
          if (this.m_elapsedCopywriteTime === 0) {
            // display the copyrighttext;
            if (this.m_copyrightDisplayString) this.m_copyrightDisplayString.destroy()
            this.m_copyrightDisplayString = G.TheDisplayStringManager!.newDisplayString()!
            this.m_copyrightDisplayString.setText(G.TheGameText!.fetch('GUI:EACopyright'))
            const TheGlobalLanguageData = G.TheGlobalLanguageData!
            if (TheGlobalLanguageData && TheGlobalLanguageData.m_copyrightFont.name !== '') {
              const fontdesc = TheGlobalLanguageData.m_copyrightFont
              this.m_copyrightDisplayString.setFont(G.TheFontLibrary!.getFont(fontdesc.name, TheGlobalLanguageData.adjustFontSize(fontdesc.size), fontdesc.bold))
            } else this.m_copyrightDisplayString.setFont(G.TheFontLibrary!.getFont('Courier', TheGlobalLanguageData.adjustFontSize(12), true))
            this.m_elapsedCopywriteTime = Clock.timeGetTime()
          }
          if (
            (this.m_movieHoldTime + this.m_elapsedMovieTime) >>> 0 < Clock.timeGetTime() &&
            (this.m_copyrightHoldTime + this.m_elapsedCopywriteTime) >>> 0 < Clock.timeGetTime()
          ) {
            this.m_movieHoldTime = -1
            this.m_elapsedMovieTime = 0
            this.m_elapsedCopywriteTime = 0
            this.m_copyrightHoldTime = -1
          }
        } else {
          this.stopMovie()
        }
      }
    }
  }
  setWidth(width: number): void {
    // set the new width
    this.m_width = width

    // set the new mouse limits
    if (G.TheMouse) G.TheMouse.setMouseLimits()
  }
  setHeight(height: number): void {
    // se the new height
    this.m_height = height

    // set the new mouse limits
    if (G.TheMouse) G.TheMouse.setMouseLimits()
  }
  getWidth(): number { return this.m_width }
  getHeight(): number { return this.m_height }
  setBitDepth(bitDepth: number): void { this.m_bitDepth = bitDepth }
  getBitDepth(): number { return this.m_bitDepth }
  setWindowed(windowed: boolean): void { this.m_windowed = windowed }
  getWindowed(): boolean { return this.m_windowed }
  setDisplayMode(xres: number, yres: number, bitdepth: number, windowed: boolean): boolean {
    // Get old values
    const oldDisplayHeight = this.getHeight()
    const oldDisplayWidth = this.getWidth()
    const TheTacticalView = G.TheTacticalView!
    const oldViewWidth = TheTacticalView.getWidth()
    const oldViewHeight = TheTacticalView.getHeight()
    const oldViewOriginX = ref(0)
    const oldViewOriginY = ref(0)
    TheTacticalView.getOrigin(oldViewOriginX, oldViewOriginY)

    this.setWidth(xres)
    this.setHeight(yres)

    // Adjust view to match previous proportions
    TheTacticalView.setWidth(toInt(fround(fround(fround(oldViewWidth) / fround(oldDisplayWidth)) * fround(xres))))
    TheTacticalView.setHeight(toInt(fround(fround(fround(oldViewHeight) / fround(oldDisplayHeight)) * fround(yres))))
    TheTacticalView.setOrigin(
      toInt(fround(fround(fround(oldViewOriginX.value) / fround(oldDisplayWidth)) * fround(xres))),
      toInt(fround(fround(fround(oldViewOriginY.value) / fround(oldDisplayHeight)) * fround(yres))),
    )
    return true
  }
  getDisplayModeCount(): number { return 0 }
  getDisplayModeDescription(modeIndex: number, xres: Ref<number> | null, yres: Ref<number> | null, bitDepth: Ref<number> | null): void {}
  setGamma(gamma: number, bright: number, contrast: number, calibrate: boolean): void {}
  testMinSpecRequirements(videoPassed: Ref<boolean> | null, cpuPassed: Ref<boolean> | null, memPassed: Ref<boolean> | null, idealVideoLevel?: StaticGameLODLevel | null, cpuTime?: Ref<number> | null): boolean {
    memPassed!.value = true
    cpuPassed!.value = true
    videoPassed!.value = true
    return true
  }
  abstract doSmartAssetPurgeAndPreload(usageFileName: string | null): void
  attachView(view: View | null): void {
    // prepend to head of list
    this.m_viewList = view!.prependViewToList(this.m_viewList)
  }
  getFirstView(): View | null { return this.m_viewList }
  getNextView(view: View | null): View | null {
    if (view) return view.getNextView()
    return null
  }
  drawViews(): void { for (let v = this.m_viewList; v; v = v.getNextView()) v.drawView() }
  updateViews(): void { for (let v = this.m_viewList; v; v = v.getNextView()) v.updateView() }
  abstract createVideoBuffer(): VideoBuffer | null
  abstract setClipRegion(region: IRegion2D | null): void
  abstract isClippingEnabled(): boolean
  abstract enableClipping(onoff: boolean): void
  override draw(): void {
    // redraw all views
    this.drawViews()
  }
  /** The same picture again between two frames of the logic, for FramePacer. */
  drawBetween(): void {}
  abstract setTimeOfDay(tod: TimeOfDay): void
  abstract createLightPulse(pos: Coord3D | null, color: RGBColor | null, innerRadius: number, attenuationWidth: number, increaseFrameTime: number, decayFrameTime: number): void
  abstract drawLine(startX: number, startY: number, endX: number, endY: number, lineWidth: number, lineColor: number): void
  abstract drawLine_Int_Int_Int_Int_Real_UnsignedInt_UnsignedInt(startX: number, startY: number, endX: number, endY: number, lineWidth: number, lineColor1: number, lineColor2: number): void
  abstract drawOpenRect(startX: number, startY: number, width: number, height: number, lineWidth: number, lineColor: number): void
  abstract drawFillRect(startX: number, startY: number, width: number, height: number, color: number): void
  abstract drawRectClock(startX: number, startY: number, width: number, height: number, percent: number, color: number): void
  abstract drawRemainingRectClock(startX: number, startY: number, width: number, height: number, percent: number, color: number): void
  abstract drawImage(image: Image | null, startX: number, startY: number, endX: number, endY: number, color?: number, mode?: Display_DrawImageMode): void
  abstract drawVideoBuffer(buffer: VideoBuffer | null, startX: number, startY: number, endX: number, endY: number): void
  playLogoMovie(movieName: string, minMovieLength: number, minCopyrightLength: number): void {
    this.stopMovie()

    this.m_videoStream = G.TheVideoPlayer!.open(movieName)

    if (this.m_videoStream === null) {
      return
    }

    this.m_currentlyPlayingMovie = movieName
    this.m_movieHoldTime = minMovieLength
    this.m_copyrightHoldTime = minCopyrightLength
    this.m_elapsedMovieTime = Clock.timeGetTime() // we're using time get time becuase legal want's actual "Seconds"

    this.m_videoBuffer = this.createVideoBuffer()
    if (this.m_videoBuffer === null || !this.m_videoBuffer.allocate(this.m_videoStream.width(), this.m_videoStream.height())) {
      this.stopMovie()
    }
  }
  playMovie(movieName: string): void {
    this.stopMovie()

    this.m_videoStream = G.TheVideoPlayer!.open(movieName)

    if (this.m_videoStream === null) {
      return
    }

    this.m_currentlyPlayingMovie = movieName

    this.m_videoBuffer = this.createVideoBuffer()
    if (this.m_videoBuffer === null || !this.m_videoBuffer.allocate(this.m_videoStream.width(), this.m_videoStream.height())) {
      this.stopMovie()
    }
  }
  stopMovie(): void {
    this.m_videoBuffer?.destroy()
    this.m_videoBuffer = null

    if (this.m_videoStream) {
      this.m_videoStream.close()
      this.m_videoStream = null
    }

    this.m_currentlyPlayingMovie = ''
    if (this.m_copyrightDisplayString) {
      G.TheDisplayStringManager!.freeDisplayString(this.m_copyrightDisplayString)
      this.m_copyrightDisplayString = null
    }
    this.m_copyrightHoldTime = -1
    this.m_movieHoldTime = -1
  }
  isMoviePlaying(): boolean { return this.m_videoStream !== null && this.m_videoBuffer !== null }
  setDebugDisplayCallback(callback: ((...args: any[]) => any) | null, userData: unknown = null): void {
    this.m_debugDisplayCallback = callback
    this.m_debugDisplayUserData = userData
  }
  getDebugDisplayCallback(): ((...args: any[]) => any) | null { return this.m_debugDisplayCallback }
  abstract setShroudLevel(x: number, y: number, setting: CellShroudStatus): void
  abstract clearShroud(): void
  abstract setBorderShroudLevel(level: number): void
  abstract preloadModelAssets(model: string): void
  abstract preloadTextureAssets(texture: string): void
  abstract takeScreenShot(): void
  abstract toggleMovieCapture(): void
  abstract toggleLetterBox(): void
  abstract enableLetterBox(enable: boolean): void
  isLetterBoxFading(): boolean { return false }
  isLetterBoxed(): boolean { return false }
  setCinematicText(string: string): void { this.m_cinematicText = string }
  setCinematicFont(font: GameFont | null): void { this.m_cinematicFont = font }
  setCinematicTextFrames(frames: number): void { this.m_cinematicTextFrames = frames }
  abstract getAverageFPS(): number
  abstract getLastFrameDrawCalls(): number
  deleteViews(): void {
    let next: View | null

    for (let v = this.m_viewList; v; v = next) {
      next = v.getNextView()
      v.destroy()
    }
    this.m_viewList = null
  }
}

export class _DisplaySettings {
  xRes: number = 0
  yRes: number = 0
  bitDepth: number = 0
  windowed: boolean = false
}

export function StatDebugDisplay(dd: DebugDisplayInterface | null, arg1: void | null, fp?: unknown): void { return untranslated('StatDebugDisplay') }
