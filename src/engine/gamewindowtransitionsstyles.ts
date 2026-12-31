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

// Translated to TypeScript and changed: GameWindowTransitionsStyles.cpp and the transitions of GameWindowTransitions.h.
//
// Taken over from the reference: a transition whose window is not there, or dies while the transition runs, is finished. In Electronic Arts' code most of them follow the null pointer,
// and the others wait forever. Not taken over: the three transitions of the main menu do not run backward there when their window is hidden, which it is after they ran forward.

import {
  atoi, AudioEventRTS, type DisplayString, format, G, GadgetButtonGetLeftEnabledImage, GadgetButtonGetMiddleEnabledImage, GadgetButtonGetRightEnabledImage, GadgetStaticTextGetText,
  GadgetStaticTextSetText, GameMakeColor, type GameWindow, ICoord2D, type Image, IRegion2D, ref, type _TextData, toInt, translate_UnicodeString, WIN_STATUS_DESTROYED,
  WIN_STATUS_WRAP_CENTERED,
  TextOnFrameTransition_TEXTONFRAMETRANSITION_START as TEXTONFRAMETRANSITION_START, TextOnFrameTransition_TEXTONFRAMETRANSITION_END as TEXTONFRAMETRANSITION_END,
  ReverseSoundTransition_REVERSESOUNDTRANSITION_START as REVERSESOUNDTRANSITION_START, ReverseSoundTransition_REVERSESOUNDTRANSITION_FIRESOUND as REVERSESOUNDTRANSITION_FIRESOUND,
  ReverseSoundTransition_REVERSESOUNDTRANSITION_END as REVERSESOUNDTRANSITION_END, FullFadeTransition_FULLFADETRANSITION_START as FULLFADETRANSITION_START,
  FullFadeTransition_FULLFADETRANSITION_END as FULLFADETRANSITION_END, ControlBarArrowTransition_CONTROLBARARROWTRANSITION_START as CONTROLBARARROWTRANSITION_START,
  ControlBarArrowTransition_CONTROLBARARROWTRANSITION_BEGIN_FADE as CONTROLBARARROWTRANSITION_BEGIN_FADE, ControlBarArrowTransition_CONTROLBARARROWTRANSITION_END as CONTROLBARARROWTRANSITION_END,
  ScreenFadeTransition_SCREENFADETRANSITION_START as SCREENFADETRANSITION_START, ScreenFadeTransition_SCREENFADETRANSITION_END as SCREENFADETRANSITION_END,
  CountUpTransition_COUNTUPTRANSITION_START as COUNTUPTRANSITION_START, CountUpTransition_COUNTUPTRANSITION_END as COUNTUPTRANSITION_END, CountUpTransition_COUNT_ONES as COUNT_ONES,
  CountUpTransition_COUNT_100S as COUNT_100S, CountUpTransition_COUNT_1000S as COUNT_1000S, TextTypeTransition_TEXTTYPETRANSITION_START as TEXTTYPETRANSITION_START,
  TextTypeTransition_TEXTTYPETRANSITION_END as TEXTTYPETRANSITION_END, MainMenuScaleUpTransition_MAINMENUSCALEUPTRANSITION_START as MAINMENUSCALEUPTRANSITION_START,
  MainMenuScaleUpTransition_MAINMENUSCALEUPTRANSITION_END as MAINMENUSCALEUPTRANSITION_END,
  MainMenuMediumScaleUpTransition_MAINMENUMEDIUMSCALEUPTRANSITION_START as MAINMENUMEDIUMSCALEUPTRANSITION_START,
  MainMenuMediumScaleUpTransition_MAINMENUMEDIUMSCALEUPTRANSITION_END as MAINMENUMEDIUMSCALEUPTRANSITION_END,
  MainMenuSmallScaleDownTransition_MAINMENUSMALLSCALEDOWNTRANSITION_START as MAINMENUSMALLSCALEDOWNTRANSITION_START,
  MainMenuSmallScaleDownTransition_MAINMENUSMALLSCALEDOWNTRANSITION_1 as MAINMENUSMALLSCALEDOWNTRANSITION_1,
  MainMenuSmallScaleDownTransition_MAINMENUSMALLSCALEDOWNTRANSITION_2 as MAINMENUSMALLSCALEDOWNTRANSITION_2,
  MainMenuSmallScaleDownTransition_MAINMENUSMALLSCALEDOWNTRANSITION_3 as MAINMENUSMALLSCALEDOWNTRANSITION_3,
  MainMenuSmallScaleDownTransition_MAINMENUSMALLSCALEDOWNTRANSITION_4 as MAINMENUSMALLSCALEDOWNTRANSITION_4,
  MainMenuSmallScaleDownTransition_MAINMENUSMALLSCALEDOWNTRANSITION_5 as MAINMENUSMALLSCALEDOWNTRANSITION_5,
  MainMenuSmallScaleDownTransition_MAINMENUSMALLSCALEDOWNTRANSITION_END as MAINMENUSMALLSCALEDOWNTRANSITION_END, ScaleUpTransition_SCALEUPTRANSITION_START as SCALEUPTRANSITION_START,
  ScaleUpTransition_SCALEUPTRANSITION_1 as SCALEUPTRANSITION_1, ScaleUpTransition_SCALEUPTRANSITION_2 as SCALEUPTRANSITION_2, ScaleUpTransition_SCALEUPTRANSITION_3 as SCALEUPTRANSITION_3,
  ScaleUpTransition_SCALEUPTRANSITION_4 as SCALEUPTRANSITION_4, ScaleUpTransition_SCALEUPTRANSITION_5 as SCALEUPTRANSITION_5, ScaleUpTransition_SCALEUPTRANSITION_END as SCALEUPTRANSITION_END,
  ScoreScaleUpTransition_SCORESCALEUPTRANSITION_START as SCORESCALEUPTRANSITION_START, ScoreScaleUpTransition_SCORESCALEUPTRANSITION_1 as SCORESCALEUPTRANSITION_1,
  ScoreScaleUpTransition_SCORESCALEUPTRANSITION_2 as SCORESCALEUPTRANSITION_2, ScoreScaleUpTransition_SCORESCALEUPTRANSITION_3 as SCORESCALEUPTRANSITION_3,
  ScoreScaleUpTransition_SCORESCALEUPTRANSITION_4 as SCORESCALEUPTRANSITION_4, ScoreScaleUpTransition_SCORESCALEUPTRANSITION_5 as SCORESCALEUPTRANSITION_5,
  ScoreScaleUpTransition_SCORESCALEUPTRANSITION_END as SCORESCALEUPTRANSITION_END, FadeTransition_FADETRANSITION_START as FADETRANSITION_START,
  FadeTransition_FADETRANSITION_FADE_IN_1 as FADETRANSITION_FADE_IN_1, FadeTransition_FADETRANSITION_FADE_IN_2 as FADETRANSITION_FADE_IN_2,
  FadeTransition_FADETRANSITION_FADE_IN_3 as FADETRANSITION_FADE_IN_3, FadeTransition_FADETRANSITION_FADE_IN_4 as FADETRANSITION_FADE_IN_4,
  FadeTransition_FADETRANSITION_FADE_IN_5 as FADETRANSITION_FADE_IN_5, FadeTransition_FADETRANSITION_FADE_IN_6 as FADETRANSITION_FADE_IN_6,
  FadeTransition_FADETRANSITION_FADE_IN_7 as FADETRANSITION_FADE_IN_7, FadeTransition_FADETRANSITION_FADE_IN_8 as FADETRANSITION_FADE_IN_8,
  FadeTransition_FADETRANSITION_FADE_IN_9 as FADETRANSITION_FADE_IN_9, FadeTransition_FADETRANSITION_END as FADETRANSITION_END, FlashTransition_FLASHTRANSITION_START as FLASHTRANSITION_START,
  FlashTransition_FLASHTRANSITION_FADE_IN_1 as FLASHTRANSITION_FADE_IN_1, FlashTransition_FLASHTRANSITION_FADE_IN_2 as FLASHTRANSITION_FADE_IN_2,
  FlashTransition_FLASHTRANSITION_FADE_IN_3 as FLASHTRANSITION_FADE_IN_3, FlashTransition_FLASHTRANSITION_FADE_TO_BACKGROUND_1 as FLASHTRANSITION_FADE_TO_BACKGROUND_1,
  FlashTransition_FLASHTRANSITION_FADE_TO_BACKGROUND_2 as FLASHTRANSITION_FADE_TO_BACKGROUND_2, FlashTransition_FLASHTRANSITION_FADE_TO_BACKGROUND_3 as FLASHTRANSITION_FADE_TO_BACKGROUND_3,
  FlashTransition_FLASHTRANSITION_FADE_TO_BACKGROUND_4 as FLASHTRANSITION_FADE_TO_BACKGROUND_4, FlashTransition_FLASHTRANSITION_END as FLASHTRANSITION_END,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_START as BUTTONFLASHTRANSITION_START, ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_IN_1 as BUTTONFLASHTRANSITION_FADE_IN_1,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_IN_2 as BUTTONFLASHTRANSITION_FADE_IN_2, ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_IN_3 as BUTTONFLASHTRANSITION_FADE_IN_3,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_1 as BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_1,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_2 as BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_2,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_3 as BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_3,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_4 as BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_4,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_1 as BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_1,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_2 as BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_2,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_1 as BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_1,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_2 as BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_2,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_3 as BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_3,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_4 as BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_4, ButtonFlashTransition_BUTTONFLASHTRANSITION_END as BUTTONFLASHTRANSITION_END,
  ButtonFlashTransition_BUTTONFLASHTRANSITION_SHOW_BACKGROUND as BUTTONFLASHTRANSITION_SHOW_BACKGROUND,
} from './all.ts'

const fround = Math.fround

const s_x = ref(0)
const s_y = ref(0)
/** win->winGetSize( &size.x, &size.y ) */
function getSize(win: GameWindow, size: ICoord2D): void {
  win.winGetSize(s_x, s_y)
  size.set_Int_Int(s_x.value, s_y.value)
}
/** win->winGetScreenPosition( &pos.x, &pos.y ) */
function getScreenPosition(win: GameWindow, pos: ICoord2D): void {
  win.winGetScreenPosition(s_x, s_y)
  pos.set_Int_Int(s_x.value, s_y.value)
}

/** base class for the transitions */
export abstract class Transition {
  /** how many frames does this thing take. */
  m_frameLength: number = 0
  /** when we finish we set this */
  m_isFinished: boolean = false
  m_isForward: boolean = false
  /** when we reverse we set this */
  m_isReversed: boolean = false
  m_win: GameWindow | null = null

  destroy(): void {}

  abstract init(win: GameWindow | null): void
  abstract update(frame: number): void
  abstract reverse(): void
  abstract draw(): void
  abstract skip(): void

  isFinished(): boolean { return this.m_isFinished }
  getFrameLength(): number { return this.m_frameLength }

  /** Of the reference: the window is being destroyed. */
  unlinkGameWindow(win: GameWindow): void {
    if (this.m_win === win) this.m_win = null
  }
}

export class FlashTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0

  constructor() {
    super()
    this.m_frameLength = FLASHTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    this.m_isForward = false
    this.update(FLASHTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < FLASHTRANSITION_START || frame > FLASHTRANSITION_END) return
    switch (frame) {
      case FLASHTRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case FLASHTRANSITION_FADE_IN_1:
        if (this.m_isForward) G.TheAudio?.addAudioEvent(new AudioEventRTS('GUIBoarderFadeIn'))
        // falls through
      case FLASHTRANSITION_FADE_IN_2:
      case FLASHTRANSITION_FADE_IN_3:
        this.m_win.winHide(true)
        this.m_drawState = frame
        break
      case FLASHTRANSITION_FADE_TO_BACKGROUND_1:
      case FLASHTRANSITION_FADE_TO_BACKGROUND_2:
      case FLASHTRANSITION_FADE_TO_BACKGROUND_3:
      case FLASHTRANSITION_FADE_TO_BACKGROUND_4:
        this.m_win.winHide(false)
        this.m_drawState = frame
        break
      case FLASHTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
        break
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win) return
    switch (this.m_drawState) {
      case FLASHTRANSITION_FADE_IN_1:
        G.TheDisplay!.drawOpenRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, 1, GameMakeColor(255, 255, 255, 100))
        G.TheDisplay!.drawFillRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, GameMakeColor(255, 255, 255, 33))
        break
      case FLASHTRANSITION_FADE_IN_2:
        G.TheDisplay!.drawOpenRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, 1, GameMakeColor(255, 255, 255, 150))
        G.TheDisplay!.drawFillRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, GameMakeColor(255, 255, 255, 66))
        break
      case FLASHTRANSITION_FADE_IN_3:
        G.TheDisplay!.drawOpenRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, 1, GameMakeColor(255, 255, 255, 200))
        G.TheDisplay!.drawFillRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, GameMakeColor(255, 255, 255, 99))
        break
      case FLASHTRANSITION_FADE_TO_BACKGROUND_1:
        G.TheDisplay!.drawOpenRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, GameMakeColor(255, 255, 255, 75))
        break
      case FLASHTRANSITION_FADE_TO_BACKGROUND_2:
        G.TheDisplay!.drawOpenRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, GameMakeColor(255, 255, 255, 50))
        break
      case FLASHTRANSITION_FADE_TO_BACKGROUND_3:
        G.TheDisplay!.drawOpenRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, GameMakeColor(255, 255, 255, 25))
        break
      case FLASHTRANSITION_FADE_TO_BACKGROUND_4:
        G.TheDisplay!.drawOpenRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x + 1, this.m_pos.y + 1, this.m_size.x - 2, this.m_size.y, GameMakeColor(255, 255, 255, 10))
        break
    }
  }

  override skip(): void {
    this.update(FLASHTRANSITION_END)
  }
}

export class ButtonFlashTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_gradient: Image | null = null

  constructor() {
    super()
    this.m_frameLength = BUTTONFLASHTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    this.m_isForward = false
    this.update(BUTTONFLASHTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_gradient = G.TheMappedImageCollection!.findImageByName('Gradient')
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < BUTTONFLASHTRANSITION_START || frame > BUTTONFLASHTRANSITION_END) return
    switch (frame) {
      case BUTTONFLASHTRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case BUTTONFLASHTRANSITION_FADE_IN_1:
        this.m_win.winHide(true)
        if (this.m_isForward) {
          G.TheAudio?.addAudioEvent(new AudioEventRTS('GUIButtonsFadeIn'))
          this.m_drawState = frame
        } else {
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_4
        }
        break
      case BUTTONFLASHTRANSITION_FADE_IN_2:
        this.m_win.winHide(true)
        if (this.m_isForward) {
          this.m_drawState = frame
        } else {
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_3
        }
        break
      case BUTTONFLASHTRANSITION_FADE_IN_3:
        this.m_win.winHide(true)
        if (this.m_isForward) {
          this.m_drawState = frame
        } else {
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_2
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_1:
        this.m_win.winHide(true)
        if (this.m_isForward) {
          this.m_drawState = frame
        } else {
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_1
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_2:
        this.m_win.winHide(true)
        if (this.m_isForward) {
          this.m_drawState = frame
        } else {
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_IN_3
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_3:
        this.m_win.winHide(true)
        if (this.m_isForward) {
          this.m_drawState = frame
        } else {
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_IN_2
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_4:
        this.m_win.winHide(true)
        if (this.m_isForward) {
          this.m_drawState = frame
        } else {
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_IN_1
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_1:
        if (this.m_isForward) {
          this.m_win.winHide(false)
          this.m_drawState = frame
        } else {
          this.m_win.winHide(true)
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_4
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_2:
        if (this.m_isForward) {
          this.m_win.winHide(false)
          this.m_drawState = frame
        } else {
          this.m_win.winHide(true)
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_3
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_1:
        if (this.m_isForward) {
          this.m_win.winHide(false)
          this.m_drawState = frame
        } else {
          this.m_win.winHide(true)
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_2
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_2:
        if (this.m_isForward) {
          this.m_win.winHide(false)
          this.m_drawState = frame
        } else {
          this.m_win.winHide(true)
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_1
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_3:
        if (this.m_isForward) {
          this.m_win.winHide(false)
          this.m_drawState = frame
        } else {
          this.m_win.winHide(false)
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_2
        }
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_4:
        if (this.m_isForward) {
          this.m_win.winHide(false)
          this.m_drawState = frame
        } else {
          this.m_win.winHide(false)
          this.m_drawState = BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_1
        }
        break
      case BUTTONFLASHTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
        break
    }
    if (frame > BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_4 && frame < BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_1) this.m_drawState = BUTTONFLASHTRANSITION_SHOW_BACKGROUND
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win) return
    switch (this.m_drawState) {
      case BUTTONFLASHTRANSITION_FADE_IN_1:
        G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(255, 255, 255, 100))
        G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(255, 255, 255, 75))
        break
      case BUTTONFLASHTRANSITION_FADE_IN_2:
        G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(255, 255, 255, 150))
        G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(255, 255, 255, 150))
        break
      case BUTTONFLASHTRANSITION_FADE_IN_3:
        G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(255, 255, 255, 200))
        G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(255, 255, 255, 200))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_1:
        PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(255, 255, 255, 150))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_2:
        PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(255, 255, 255, 100))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_3:
        PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(255, 255, 255, 50))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_BACKGROUND_4:
        PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(255, 255, 255, 250))
        G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(255, 255, 255, 15))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_1:
        if (this.m_isForward) PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawImage(this.m_gradient, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 100))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_IN_2:
        G.TheDisplay!.drawImage(this.m_gradient, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 200))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_1:
        if (!this.m_isForward) PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawImage(this.m_gradient, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 150))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_2:
        if (!this.m_isForward) PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawImage(this.m_gradient, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 100))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_3:
        if (!this.m_isForward) PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawImage(this.m_gradient, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 50))
        break
      case BUTTONFLASHTRANSITION_FADE_TO_GRADE_OUT_4:
        if (!this.m_isForward) PushButtonImageDrawThree(this.m_win, 255)
        G.TheDisplay!.drawImage(this.m_gradient, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 17))
        break
      case BUTTONFLASHTRANSITION_SHOW_BACKGROUND:
        PushButtonImageDrawThree(this.m_win, 255)
        break
    }
  }

  override skip(): void {
    this.update(BUTTONFLASHTRANSITION_END)
  }
}

export class FadeTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0

  constructor() {
    super()
    this.m_frameLength = FADETRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    this.m_isForward = false
    this.update(FADETRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < FADETRANSITION_START || frame > FADETRANSITION_END) return
    switch (frame) {
      case FADETRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case FADETRANSITION_FADE_IN_1:
      case FADETRANSITION_FADE_IN_2:
      case FADETRANSITION_FADE_IN_3:
      case FADETRANSITION_FADE_IN_4:
      case FADETRANSITION_FADE_IN_5:
      case FADETRANSITION_FADE_IN_6:
      case FADETRANSITION_FADE_IN_7:
      case FADETRANSITION_FADE_IN_8:
      case FADETRANSITION_FADE_IN_9:
        this.m_win.winHide(true)
        this.m_drawState = frame
        break
      case FADETRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win) return
    if (this.m_drawState <= FADETRANSITION_START || this.m_drawState >= FADETRANSITION_END) return
    const image = this.m_win.winGetEnabledImage(0)
    switch (this.m_drawState) {
      case FADETRANSITION_FADE_IN_1:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 25))
        break
      case FADETRANSITION_FADE_IN_2:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 50))
        break
      case FADETRANSITION_FADE_IN_3:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 75))
        break
      case FADETRANSITION_FADE_IN_4:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 100))
        break
      case FADETRANSITION_FADE_IN_5:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 125))
        break
      case FADETRANSITION_FADE_IN_6:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 150))
        break
      case FADETRANSITION_FADE_IN_7:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 175))
        break
      case FADETRANSITION_FADE_IN_8:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 200))
        break
      case FADETRANSITION_FADE_IN_9:
        G.TheDisplay!.drawImage(image, this.m_pos.x, this.m_pos.y, this.m_pos.x + this.m_size.x, this.m_pos.y + this.m_size.y, GameMakeColor(255, 255, 255, 225))
    }
  }

  override skip(): void {
    this.update(FADETRANSITION_END)
  }
}

export class ScaleUpTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_centerPos: ICoord2D = new ICoord2D()
  m_incrementSize: ICoord2D = new ICoord2D()

  constructor() {
    super()
    this.m_frameLength = SCALEUPTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    this.m_isForward = false
    this.update(SCALEUPTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_centerPos.x = (this.m_pos.x + toInt(this.m_size.x / 2)) | 0
    this.m_centerPos.y = (this.m_pos.y + toInt(this.m_size.y / 2)) | 0
    this.m_incrementSize.x = toInt(this.m_size.x / SCALEUPTRANSITION_END)
    this.m_incrementSize.y = toInt(this.m_size.y / SCALEUPTRANSITION_END)
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < SCALEUPTRANSITION_START || frame > SCALEUPTRANSITION_END) return
    switch (frame) {
      case SCALEUPTRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case SCALEUPTRANSITION_1:
        if (this.m_isForward) G.TheAudio?.addAudioEvent(new AudioEventRTS('GUILogoMouseOver'))
        // falls through
      case SCALEUPTRANSITION_2:
      case SCALEUPTRANSITION_3:
      case SCALEUPTRANSITION_4:
      case SCALEUPTRANSITION_5:
        this.m_win.winHide(true)
        this.m_drawState = frame
        break
      case SCALEUPTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win) return
    if (this.m_drawState <= SCALEUPTRANSITION_START || this.m_drawState >= SCALEUPTRANSITION_END) return
    const image = this.m_win.winGetEnabledImage(0)
    const x = (this.m_centerPos.x - toInt((this.m_incrementSize.x * this.m_drawState) / 2)) | 0
    const y = (this.m_centerPos.y - toInt((this.m_incrementSize.y * this.m_drawState) / 2)) | 0
    const x1 = (x + this.m_incrementSize.x * this.m_drawState) | 0
    const y1 = (y + this.m_incrementSize.y * this.m_drawState) | 0
    G.TheDisplay!.drawImage(image, x, y, x1, y1)
  }

  override skip(): void {
    this.update(SCALEUPTRANSITION_END)
  }
}

export class ScoreScaleUpTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_centerPos: ICoord2D = new ICoord2D()
  m_incrementSize: ICoord2D = new ICoord2D()

  constructor() {
    super()
    this.m_frameLength = SCORESCALEUPTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    this.m_isForward = false
    this.update(SCORESCALEUPTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_centerPos.x = (this.m_pos.x + toInt(this.m_size.x / 2)) | 0
    this.m_centerPos.y = (this.m_pos.y + toInt(this.m_size.y / 2)) | 0
    this.m_incrementSize.x = toInt(this.m_size.x / SCORESCALEUPTRANSITION_END)
    this.m_incrementSize.y = toInt(this.m_size.y / SCORESCALEUPTRANSITION_END)
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < SCORESCALEUPTRANSITION_START || frame > SCORESCALEUPTRANSITION_END) return
    switch (frame) {
      case SCORESCALEUPTRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case SCORESCALEUPTRANSITION_1:
        if (this.m_isForward) G.TheAudio?.addAudioEvent(new AudioEventRTS('GUIScoreScreenPictures'))
        // falls through
      case SCORESCALEUPTRANSITION_2:
      case SCORESCALEUPTRANSITION_3:
      case SCORESCALEUPTRANSITION_4:
      case SCORESCALEUPTRANSITION_5:
        this.m_win.winHide(true)
        this.m_drawState = frame
        break
      case SCORESCALEUPTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win) return
    if (this.m_drawState <= SCORESCALEUPTRANSITION_START || this.m_drawState >= SCORESCALEUPTRANSITION_END) return
    const image = this.m_win.winGetEnabledImage(0)
    const x = (this.m_centerPos.x - toInt((this.m_incrementSize.x * this.m_drawState) / 2)) | 0
    const y = (this.m_centerPos.y - toInt((this.m_incrementSize.y * this.m_drawState) / 2)) | 0
    const x1 = (x + this.m_incrementSize.x * this.m_drawState) | 0
    const y1 = (y + this.m_incrementSize.y * this.m_drawState) | 0
    G.TheDisplay!.drawImage(image, x, y, x1, y1)
  }

  override skip(): void {
    this.update(SCORESCALEUPTRANSITION_END)
  }
}

export class MainMenuScaleUpTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_growPos: ICoord2D = new ICoord2D()
  m_growSize: ICoord2D = new ICoord2D()
  m_incrementPos: ICoord2D = new ICoord2D()
  m_incrementSize: ICoord2D = new ICoord2D()
  m_growWin: GameWindow | null = null

  constructor() {
    super()
    this.m_frameLength = MAINMENUSCALEUPTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (win) {
      getSize(win, this.m_size)
      getScreenPosition(win, this.m_pos)
    }
    this.m_growWin = G.TheWindowManager!.winGetWindowFromId(null, G.TheNameKeyGenerator!.nameToKey('MainMenu.wnd:WinGrowMarker'))
    if (!this.m_win || !this.m_growWin) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_growWin, this.m_growSize)
    getScreenPosition(this.m_growWin, this.m_growPos)
    this.m_isForward = false
    this.update(MAINMENUSCALEUPTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_incrementPos.x = toInt((this.m_growPos.x - this.m_pos.x) / MAINMENUSCALEUPTRANSITION_END)
    this.m_incrementPos.y = toInt((this.m_growPos.y - this.m_pos.y) / MAINMENUSCALEUPTRANSITION_END)
    this.m_incrementSize.x = toInt((this.m_growSize.x - this.m_size.x) / MAINMENUSCALEUPTRANSITION_END)
    this.m_incrementSize.y = toInt((this.m_growSize.y - this.m_size.y) / MAINMENUSCALEUPTRANSITION_END)
    const image = this.m_win.winGetDisabledImage(0)
    this.m_growWin.winSetEnabledImage(0, image)
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win || !this.m_growWin) {
      this.m_isFinished = true
      return
    }
    if (frame < MAINMENUSCALEUPTRANSITION_START || frame > MAINMENUSCALEUPTRANSITION_END) return
    switch (frame) {
      case MAINMENUSCALEUPTRANSITION_START:
        if (this.m_isForward) break
        this.m_growWin.winHide(true)
        this.m_isFinished = true
        break
      case MAINMENUSCALEUPTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(true)
        this.m_growWin.winHide(false)
        this.m_isFinished = true
    }
    if (frame === 1) G.TheAudio?.addAudioEvent(new AudioEventRTS('GUILogoSelect'))
    if (frame > MAINMENUSCALEUPTRANSITION_START && frame < MAINMENUSCALEUPTRANSITION_END) {
      this.m_win.winHide(true)
      this.m_growWin.winHide(true)
      this.m_drawState = frame
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win || !this.m_growWin
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win || !this.m_growWin) return
    if (this.m_drawState <= MAINMENUSCALEUPTRANSITION_START || this.m_drawState >= MAINMENUSCALEUPTRANSITION_END) return
    const image = this.m_growWin.winGetEnabledImage(0)
    const x = (this.m_pos.x + this.m_incrementPos.x * this.m_drawState) | 0
    const y = (this.m_pos.y + this.m_incrementPos.y * this.m_drawState) | 0
    const x1 = (x + this.m_size.x + this.m_incrementSize.x * this.m_drawState) | 0
    const y1 = (y + this.m_size.y + this.m_incrementSize.y * this.m_drawState) | 0
    G.TheDisplay!.drawImage(image, x, y, x1, y1)
  }

  override skip(): void {
    this.update(MAINMENUSCALEUPTRANSITION_END)
  }
}

export class MainMenuMediumScaleUpTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_growPos: ICoord2D = new ICoord2D()
  m_growSize: ICoord2D = new ICoord2D()
  m_incrementSize: ICoord2D = new ICoord2D()
  m_growWin: GameWindow | null = null

  constructor() {
    super()
    this.m_frameLength = MAINMENUMEDIUMSCALEUPTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    const growWinName = this.m_win.winGetInstanceData()!.m_decoratedNameString + 'Medium'
    this.m_growWin = G.TheWindowManager!.winGetWindowFromId(null, G.TheNameKeyGenerator!.nameToKey(growWinName))
    if (!this.m_growWin) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_growWin, this.m_growSize)
    getScreenPosition(this.m_growWin, this.m_growPos)
    this.m_isForward = false
    this.update(MAINMENUMEDIUMSCALEUPTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_incrementSize.x = toInt((this.m_growSize.x - this.m_size.x) / MAINMENUMEDIUMSCALEUPTRANSITION_END)
    this.m_incrementSize.y = toInt((this.m_growSize.y - this.m_size.y) / MAINMENUMEDIUMSCALEUPTRANSITION_END)
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win || !this.m_growWin) {
      this.m_isFinished = true
      return
    }
    if (frame < MAINMENUMEDIUMSCALEUPTRANSITION_START || frame > MAINMENUMEDIUMSCALEUPTRANSITION_END) return
    switch (frame) {
      case MAINMENUMEDIUMSCALEUPTRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(false)
        this.m_growWin.winHide(true)
        this.m_isFinished = true
        break
      case MAINMENUMEDIUMSCALEUPTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(true)
        this.m_growWin.winHide(false)
        this.m_isFinished = true
    }
    if (frame > MAINMENUMEDIUMSCALEUPTRANSITION_START && frame < MAINMENUMEDIUMSCALEUPTRANSITION_END) {
      if (frame === 1 && this.m_isForward) G.TheAudio?.addAudioEvent(new AudioEventRTS('GUILogoMouseOver'))
      this.m_win.winHide(true)
      this.m_growWin.winHide(true)
      this.m_drawState = frame
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win || !this.m_growWin
    this.m_isForward = false
    if (this.m_win && this.m_growWin) {
      this.m_win.winHide(true)
      this.m_growWin.winHide(true)
    }
  }

  override draw(): void {
    if (!this.m_win || !this.m_growWin) return
    if (this.m_drawState <= MAINMENUMEDIUMSCALEUPTRANSITION_START || this.m_drawState >= MAINMENUMEDIUMSCALEUPTRANSITION_END) return
    const image = this.m_win.winGetEnabledImage(0)
    const x = (this.m_pos.x - toInt((this.m_incrementSize.x * this.m_drawState) / 2)) | 0
    const y = (this.m_pos.y - toInt((this.m_incrementSize.y * this.m_drawState) / 2)) | 0
    const x1 = (this.m_pos.x + this.m_size.x + toInt((this.m_incrementSize.x * this.m_drawState) / 2)) | 0
    const y1 = (this.m_pos.y + this.m_size.y + toInt((this.m_incrementSize.y * this.m_drawState) / 2)) | 0
    G.TheDisplay!.drawImage(image, x, y, x1, y1)
  }

  override skip(): void {
    this.update(MAINMENUMEDIUMSCALEUPTRANSITION_END)
  }
}

export class MainMenuSmallScaleDownTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_growPos: ICoord2D = new ICoord2D()
  m_growSize: ICoord2D = new ICoord2D()
  m_incrementSize: ICoord2D = new ICoord2D()
  m_growWin: GameWindow | null = null

  constructor() {
    super()
    this.m_frameLength = MAINMENUSMALLSCALEDOWNTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    const growWinName = this.m_win.winGetInstanceData()!.m_decoratedNameString + 'Small'
    this.m_growWin = G.TheWindowManager!.winGetWindowFromId(null, G.TheNameKeyGenerator!.nameToKey(growWinName))
    if (!this.m_growWin) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_growWin, this.m_growSize)
    getScreenPosition(this.m_growWin, this.m_growPos)
    this.m_isForward = false
    this.update(MAINMENUSMALLSCALEDOWNTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_incrementSize.x = toInt((this.m_growSize.x - this.m_size.x) / MAINMENUSMALLSCALEDOWNTRANSITION_END)
    this.m_incrementSize.y = toInt((this.m_growSize.y - this.m_size.y) / MAINMENUSMALLSCALEDOWNTRANSITION_END)
    const image = this.m_win.winGetEnabledImage(0)
    this.m_growWin.winSetEnabledImage(0, image)
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win || !this.m_growWin) {
      this.m_isFinished = true
      return
    }
    if (frame < MAINMENUSMALLSCALEDOWNTRANSITION_START || frame > MAINMENUSMALLSCALEDOWNTRANSITION_END) return
    switch (frame) {
      case MAINMENUSMALLSCALEDOWNTRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(false)
        this.m_growWin.winHide(true)
        this.m_isFinished = true
        break
      case MAINMENUSMALLSCALEDOWNTRANSITION_1:
      case MAINMENUSMALLSCALEDOWNTRANSITION_2:
      case MAINMENUSMALLSCALEDOWNTRANSITION_3:
      case MAINMENUSMALLSCALEDOWNTRANSITION_4:
      case MAINMENUSMALLSCALEDOWNTRANSITION_5:
        this.m_win.winHide(true)
        this.m_growWin.winHide(true)
        this.m_drawState = frame
        break
      case MAINMENUSMALLSCALEDOWNTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(true)
        this.m_growWin.winHide(false)
        this.m_isFinished = true
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win || !this.m_growWin
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win || !this.m_growWin) return
    if (this.m_drawState <= MAINMENUSMALLSCALEDOWNTRANSITION_START || this.m_drawState >= MAINMENUSMALLSCALEDOWNTRANSITION_END) return
    const image = this.m_win.winGetEnabledImage(0)
    const x = (this.m_pos.x - toInt((this.m_incrementSize.x * this.m_drawState) / 2)) | 0
    const y = (this.m_pos.y - toInt((this.m_incrementSize.y * this.m_drawState) / 2)) | 0
    const x1 = (this.m_pos.x + this.m_size.x + toInt((this.m_incrementSize.x * this.m_drawState) / 2)) | 0
    const y1 = (this.m_pos.y + this.m_size.y + toInt((this.m_incrementSize.y * this.m_drawState) / 2)) | 0
    G.TheDisplay!.drawImage(image, x, y, x1, y1)
  }

  override skip(): void {
    this.update(MAINMENUSMALLSCALEDOWNTRANSITION_END)
  }
}

export class TextTypeTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_fullText: string = ''
  m_partialText: string = ''
  m_dStr: DisplayString | null = null

  constructor() {
    super()
    this.m_frameLength = TEXTTYPETRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
    this.m_dStr = null
  }

  override destroy(): void {
    this.m_win = null
    if (this.m_dStr) G.TheDisplayStringManager!.freeDisplayString(this.m_dStr)
    this.m_dStr = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    this.m_isForward = false
    this.update(TEXTTYPETRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_dStr = G.TheDisplayStringManager!.newDisplayString()
    this.m_fullText = GadgetStaticTextGetText(this.m_win)
    const length = this.m_fullText.length
    this.m_frameLength = Math.min(length, TEXTTYPETRANSITION_END)
  }

  /** A text of fewer letters than TEXTTYPETRANSITION_END never gets to that frame, so it is shown in full but never finished. That is in the original. */
  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < TEXTTYPETRANSITION_START || frame > TEXTTYPETRANSITION_END) return
    switch (frame) {
      case TEXTTYPETRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case TEXTTYPETRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
    }
    if (frame >= this.m_frameLength) this.m_win.winHide(false)
    if (frame > TEXTTYPETRANSITION_START && frame < this.m_frameLength) {
      this.m_win.winHide(true)
      this.m_drawState = frame
      G.TheAudio?.addAudioEvent(new AudioEventRTS('GUITypeText'))
      if (this.m_isForward) {
        this.m_partialText += this.m_fullText.charAt(frame - 1)
      } else {
        this.m_partialText = this.m_partialText.slice(0, -1)
      }
    }
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win
    this.m_isForward = false
    this.m_partialText = this.m_fullText
  }

  override draw(): void {
    if (!this.m_win || !this.m_dStr) return
    if (this.m_drawState > TEXTTYPETRANSITION_START && this.m_drawState < this.m_frameLength) {
      this.m_dStr.setText(this.m_partialText)
      drawTypeText(this.m_win, this.m_dStr)
    }
  }

  override skip(): void {
    this.update(TEXTTYPETRANSITION_END)
  }
}

export class CountUpTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_drawState: number = 0
  m_fullText: string = ''
  m_partialText: string = ''
  m_intValue: number = 0
  m_currentValue: number = 0
  m_countState: number = 0

  constructor() {
    super()
    this.m_frameLength = COUNTUPTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    if (this.m_win.winIsHidden()) {
      this.m_isForward = true
      this.m_isFinished = true
      this.m_frameLength = 0
      return
    }
    this.m_fullText = GadgetStaticTextGetText(this.m_win)
    this.m_isForward = false
    this.update(COUNTUPTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_intValue = atoi(translate_UnicodeString(this.m_fullText))
    if (this.m_intValue < COUNTUPTRANSITION_END) {
      this.m_countState = COUNT_ONES
      this.m_frameLength = Math.min(this.m_intValue, COUNTUPTRANSITION_END)
    } else if (toInt(this.m_intValue / 100) < COUNTUPTRANSITION_END) {
      this.m_countState = COUNT_100S
      this.m_frameLength = Math.min(toInt(this.m_intValue / 100), COUNTUPTRANSITION_END)
    } else {
      this.m_countState = COUNT_1000S
      this.m_frameLength = Math.min(toInt(this.m_intValue / 1000), COUNTUPTRANSITION_END)
    }
    this.m_currentValue = 0
    GadgetStaticTextSetText(this.m_win, format('%d', this.m_currentValue))
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < COUNTUPTRANSITION_START || frame > COUNTUPTRANSITION_END) return
    switch (frame) {
      case COUNTUPTRANSITION_START:
        if (this.m_isForward) break
        this.m_currentValue = 0
        GadgetStaticTextSetText(this.m_win, format('%d', this.m_currentValue))
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case COUNTUPTRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
    }
    if (frame >= this.m_frameLength) this.m_win.winHide(false)
    if (frame > COUNTUPTRANSITION_START && frame < this.m_frameLength) {
      this.m_win.winHide(false)
      this.m_drawState = frame
      G.TheAudio?.addAudioEvent(new AudioEventRTS('GUIScoreScreenTick'))
      this.m_currentValue = (this.m_currentValue + this.m_countState) | 0
      if (this.m_currentValue > this.m_intValue) this.m_currentValue = this.m_intValue
      GadgetStaticTextSetText(this.m_win, format('%d', this.m_currentValue))
    }
    if (frame === this.m_frameLength) {
      GadgetStaticTextSetText(this.m_win, this.m_fullText)
      this.m_isFinished = true
    }
  }

  override reverse(): void {
    if (!this.m_win || this.m_win.winIsHidden()) {
      this.m_isForward = false
      this.m_isFinished = true
      this.m_frameLength = 0
      return
    }
    this.m_isFinished = false
    this.m_isForward = false
  }

  override draw(): void {}

  override skip(): void {
    if (!this.m_isFinished) this.update(COUNTUPTRANSITION_END)
  }
}

export class ScreenFadeTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_percent: number = 0
  m_drawState: number = 0

  constructor() {
    super()
    this.m_frameLength = SCREENFADETRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_isForward = false
    this.update(SCREENFADETRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_percent = fround(1 / (SCREENFADETRANSITION_END - 1))
    this.m_pos.y = this.m_pos.x = 0
    this.m_size.x = G.TheDisplay!.getWidth()
    this.m_size.y = G.TheDisplay!.getHeight()
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (frame < SCREENFADETRANSITION_START || frame > SCREENFADETRANSITION_END) return
    switch (frame) {
      case SCREENFADETRANSITION_START:
        this.m_isFinished = true
        break
      case SCREENFADETRANSITION_END:
        this.m_isFinished = true
    }
    this.m_drawState = frame
  }

  override reverse(): void {
    this.m_isFinished = false
    this.m_isForward = false
  }

  override draw(): void {
    let alpha = toInt(fround(fround(this.m_percent * 255) * this.m_drawState))
    if (alpha > 255) alpha = 255
    G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(0, 0, 0, alpha))
  }

  override skip(): void {
    this.update(SCREENFADETRANSITION_END)
  }
}

export class ControlBarArrowTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_incrementPos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_percent: number = 0
  m_fadePercent: number = 0
  m_drawState: number = 0
  m_arrowImage: Image | null = null

  constructor() {
    super()
    this.m_frameLength = CONTROLBARARROWTRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
    this.m_arrowImage = null
  }

  override destroy(): void {
    this.m_win = null
    this.m_arrowImage = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_isForward = false
    this.update(CONTROLBARARROWTRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_percent = fround(1 / CONTROLBARARROWTRANSITION_BEGIN_FADE)
    this.m_fadePercent = fround(1 / (CONTROLBARARROWTRANSITION_END - CONTROLBARARROWTRANSITION_BEGIN_FADE))
    this.m_arrowImage = G.TheControlBar!.getArrowImage()
    const twin = G.TheWindowManager!.winGetWindowFromId(null, G.TheNameKeyGenerator!.nameToKey('ControlBar.wnd:ButtonGeneral'))
    if (!twin || !this.m_arrowImage) {
      this.m_isFinished = true
      return
    }
    const screenPos = new ICoord2D()
    const screenSize = new ICoord2D()
    getScreenPosition(twin, screenPos)
    getSize(twin, screenSize)
    this.m_incrementPos.x = 0
    this.m_incrementPos.y = toInt(fround(screenPos.y * this.m_percent))
    this.m_pos.y = (0 - this.m_arrowImage.getImageHeight() + 20) | 0
    this.m_pos.x = (screenPos.x + toInt(screenSize.x / 2) - toInt(this.m_arrowImage.getImageWidth() / 2)) | 0
    this.m_size.x = this.m_arrowImage.getImageWidth()
    this.m_size.y = this.m_arrowImage.getImageHeight()
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (frame < CONTROLBARARROWTRANSITION_START || frame > CONTROLBARARROWTRANSITION_END) return
    switch (frame) {
      case CONTROLBARARROWTRANSITION_START:
        this.m_isFinished = true
        break
      case CONTROLBARARROWTRANSITION_END:
        this.m_isFinished = true
    }
    this.m_drawState = frame
  }

  override reverse(): void {
    this.m_isFinished = false
    this.m_isForward = false
  }

  override draw(): void {
    if (this.m_drawState < CONTROLBARARROWTRANSITION_START) return
    if (this.m_drawState < CONTROLBARARROWTRANSITION_BEGIN_FADE) {
      const yPos = this.m_pos.y + this.m_incrementPos.y * this.m_drawState
      G.TheDisplay!.drawImage(this.m_arrowImage, this.m_pos.x, yPos, this.m_pos.x + this.m_size.x, yPos + this.m_size.y)
    } else {
      let alpha = toInt(fround(fround(1 - fround(this.m_fadePercent * (this.m_drawState - CONTROLBARARROWTRANSITION_BEGIN_FADE))) * 255))
      if (alpha > 255) alpha = 255
      const yPos = this.m_pos.y + this.m_incrementPos.y * (CONTROLBARARROWTRANSITION_BEGIN_FADE - 1)
      G.TheDisplay!.drawImage(this.m_arrowImage, this.m_pos.x, yPos, this.m_pos.x + this.m_size.x, yPos + this.m_size.y, GameMakeColor(255, 255, 255, alpha))
    }
  }

  override skip(): void {
    this.update(CONTROLBARARROWTRANSITION_END)
  }
}

export class FullFadeTransition extends Transition {
  m_pos: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_percent: number = 0
  m_drawState: number = 0

  constructor() {
    super()
    this.m_frameLength = FULLFADETRANSITION_END
    this.m_win = null
    this.m_drawState = -1
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    getSize(this.m_win, this.m_size)
    getScreenPosition(this.m_win, this.m_pos)
    this.m_isForward = false
    this.update(FULLFADETRANSITION_START)
    this.m_isFinished = false
    this.m_isForward = true
    this.m_percent = fround(1 / (FULLFADETRANSITION_END / 2))
  }

  override update(frame: number): void {
    this.m_drawState = -1
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < FULLFADETRANSITION_START || frame > FULLFADETRANSITION_END) return
    switch (frame) {
      case FULLFADETRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case FULLFADETRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
    }
    if (frame === FULLFADETRANSITION_END / 2) {
      if (this.m_isForward) this.m_win.winHide(false)
      else this.m_win.winHide(true)
    }
    this.m_drawState = frame
  }

  override reverse(): void {
    this.m_isFinished = !this.m_win
    this.m_isForward = false
  }

  override draw(): void {
    if (!this.m_win) return
    let alpha: number
    if (this.m_drawState > (FULLFADETRANSITION_END / 2)) {
      alpha = toInt(fround(fround(this.m_percent * 255) * (FULLFADETRANSITION_END - this.m_drawState)))
    } else {
      alpha = toInt(fround(fround(this.m_percent * 255) * this.m_drawState))
    }
    if (alpha > 255) alpha = 255
    G.TheDisplay!.drawFillRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, GameMakeColor(0, 0, 0, alpha))
    G.TheDisplay!.drawOpenRect(this.m_pos.x, this.m_pos.y, this.m_size.x, this.m_size.y, 1, GameMakeColor(60, 60, 180, alpha))
  }

  override skip(): void {
    this.update(FULLFADETRANSITION_END)
  }
}

export class TextOnFrameTransition extends Transition {
  constructor() {
    super()
    this.m_frameLength = TEXTONFRAMETRANSITION_END
    this.m_win = null
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_win = win
    if (!this.m_win || this.m_win.winIsHidden()) {
      this.m_isFinished = true
      this.m_isForward = true
      this.m_frameLength = 0
    } else {
      this.m_isForward = false
      this.update(TEXTONFRAMETRANSITION_START)
      this.m_isFinished = false
      this.m_isForward = true
    }
  }

  override update(frame: number): void {
    if (!this.m_win) {
      this.m_isFinished = true
      return
    }
    if (frame < TEXTONFRAMETRANSITION_START || frame > TEXTONFRAMETRANSITION_END) return
    switch (frame) {
      case TEXTONFRAMETRANSITION_START:
        if (this.m_isForward) break
        this.m_win.winHide(true)
        this.m_isFinished = true
        break
      case TEXTONFRAMETRANSITION_END:
        if (!this.m_isForward) break
        this.m_win.winHide(false)
        this.m_isFinished = true
    }
  }

  override reverse(): void {
    this.m_isFinished = false
    this.m_isForward = false
    if (!this.m_win || this.m_win.winIsHidden()) {
      this.m_isFinished = true
      this.m_frameLength = 0
    }
  }

  override draw(): void {}

  override skip(): void {
    if (!this.m_isFinished) this.update(TEXTONFRAMETRANSITION_END)
  }
}

export class ReverseSoundTransition extends Transition {
  constructor() {
    super()
    this.m_frameLength = REVERSESOUNDTRANSITION_END
    this.m_win = null
    this.m_isForward = true
  }

  override destroy(): void {
    this.m_win = null
    super.destroy()
  }

  override init(win: GameWindow | null): void {
    this.m_isFinished = true
    this.m_isForward = true
  }

  override update(frame: number): void {
    if (frame < REVERSESOUNDTRANSITION_START || frame > REVERSESOUNDTRANSITION_END) return
    switch (frame) {
      case REVERSESOUNDTRANSITION_START:
        if (this.m_isForward) break
        this.m_isFinished = true
        break
      case REVERSESOUNDTRANSITION_FIRESOUND:
        G.TheAudio?.addAudioEvent(new AudioEventRTS('GUITransitionFade'))
        // falls through
      case REVERSESOUNDTRANSITION_END:
        if (!this.m_isForward) break
        this.m_isFinished = true
    }
  }

  override reverse(): void {
    this.m_isFinished = false
    this.m_isForward = false
  }

  override draw(): void {}

  override skip(): void {
    if (!this.m_isFinished) this.update(REVERSESOUNDTRANSITION_END)
  }
}

export function PushButtonImageDrawThree(window: GameWindow | null, alpha: number): void {
  if (window === null) return
  if (window.winGetStatus() & WIN_STATUS_DESTROYED) return

  const instData = window.winGetInstanceData()!
  const origin = new ICoord2D()
  const size = new ICoord2D()
  const start = new ICoord2D()
  const end = new ICoord2D()
  const color = GameMakeColor(255, 255, 255, alpha)
  // get screen position and size
  getScreenPosition(window, origin)
  getSize(window, size)

  // get image offset
  const xOffset = instData.m_imageOffset.x
  const yOffset = instData.m_imageOffset.y

  const leftImage = GadgetButtonGetLeftEnabledImage(window)
  const rightImage = GadgetButtonGetRightEnabledImage(window)
  const centerImage = GadgetButtonGetMiddleEnabledImage(window)

  // sanity, we need to have these images to make it look right
  if (leftImage === null || rightImage === null || centerImage === null) return

  // get image sizes for the ends
  const leftSize = new ICoord2D()
  const rightSize = new ICoord2D()
  leftSize.x = leftImage.getImageWidth()
  leftSize.y = leftImage.getImageHeight()
  rightSize.x = rightImage.getImageWidth()
  rightSize.y = rightImage.getImageHeight()

  // get two key points used in the end drawing
  const leftEnd = new ICoord2D()
  const rightStart = new ICoord2D()
  leftEnd.x = (origin.x + leftSize.x + xOffset) | 0
  leftEnd.y = (origin.y + size.y + yOffset) | 0
  rightStart.x = (origin.x + size.x - rightSize.x + xOffset) | 0
  rightStart.y = (origin.y + yOffset) | 0

  // draw the center repeating bar
  // get width we have to draw our repeating center in
  let centerWidth = (rightStart.x - leftEnd.x) | 0

  if (centerWidth <= 0) {
    // draw left end
    start.x = (origin.x + xOffset) | 0
    start.y = (origin.y + yOffset) | 0
    end.y = leftEnd.y
    end.x = (origin.x + xOffset + toInt(size.x / 2)) | 0
    G.TheDisplay!.drawImage(leftImage, start.x, start.y, end.x, end.y, color)

    // draw right end
    start.y = rightStart.y
    start.x = end.x
    end.x = (origin.x + size.x) | 0
    end.y = (start.y + size.y) | 0
    G.TheDisplay!.drawImage(rightImage, start.x, start.y, end.x, end.y, color)
  } else {
    // how many whole repeating pieces will fit in that width
    const pieces = toInt(centerWidth / centerImage.getImageWidth())

    // draw the pieces
    start.x = leftEnd.x
    start.y = (origin.y + yOffset) | 0
    end.y = (start.y + size.y + yOffset) | 0
    for (let i = 0; i < pieces; i++) {
      end.x = (start.x + centerImage.getImageWidth()) | 0
      G.TheDisplay!.drawImage(centerImage, start.x, start.y, end.x, end.y, color)
      start.x = (start.x + centerImage.getImageWidth()) | 0
    }

    // we will draw the image but clip the parts we don't want to show
    const reg = new IRegion2D()
    reg.lo.x = start.x
    reg.lo.y = start.y
    reg.hi.x = rightStart.x
    reg.hi.y = end.y
    centerWidth = (rightStart.x - start.x) | 0
    if (centerWidth > 0) {
      G.TheDisplay!.setClipRegion(reg)
      end.x = (start.x + centerImage.getImageWidth()) | 0
      G.TheDisplay!.drawImage(centerImage, start.x, start.y, end.x, end.y, color)
      G.TheDisplay!.enableClipping(false)
    }

    // draw left end
    start.x = (origin.x + xOffset) | 0
    start.y = (origin.y + yOffset) | 0
    end.set(leftEnd)
    G.TheDisplay!.drawImage(leftImage, start.x, start.y, end.x, end.y, color)

    // draw right end
    start.set(rightStart)
    end.x = (start.x + rightSize.x) | 0
    end.y = (start.y + size.y) | 0
    G.TheDisplay!.drawImage(rightImage, start.x, start.y, end.x, end.y, color)
  }
}

function drawTypeText(window: GameWindow, str: DisplayString): void {
  const tData = window.winGetUserData() as unknown as _TextData
  const textColor = window.winGetEnabledTextColor()
  const textDropColor = window.winGetEnabledTextBorderColor()
  const text = tData.text
  const origin = new ICoord2D()
  const size = new ICoord2D()
  const textPos = new ICoord2D()
  const clipRegion = new IRegion2D()
  // sanity
  if (text === null || text.getTextLength() === 0) return
  const font = text.getFont()

  str.setFont(font)

  // get window position and size
  getScreenPosition(window, origin)
  getSize(window, size)

  // Set the text Wrap width
  const wordWrap = (size.x - 10) | 0
  text.setWordWrap(wordWrap)
  str.setWordWrap(wordWrap)
  if (window.winGetStatus() & WIN_STATUS_WRAP_CENTERED) {
    str.setWordWrapCentered(true)
    text.setWordWrapCentered(true)
  } else {
    text.setWordWrapCentered(false)
    str.setWordWrapCentered(false)
  }

  // how much space will this text take up
  text.getSize(s_x, s_y)
  const textHeight = s_y.value
  const textWidth = s_x.value

  //Init the clip region
  clipRegion.lo.x = origin.x
  clipRegion.lo.y = origin.y
  clipRegion.hi.x = (origin.x + size.x) | 0
  clipRegion.hi.y = (origin.y + size.y) | 0

  if (tData.centered) {
    textPos.x = (origin.x + toInt(size.x / 2) - toInt(textWidth / 2)) | 0
    textPos.y = (origin.y + toInt(size.y / 2) - toInt(textHeight / 2)) | 0
    str.setClipRegion(clipRegion)
    str.draw(textPos.x, textPos.y, textColor, textDropColor)
  } else {
    // draw the text
    textPos.x = (origin.x + 7) | 0
    textPos.y = (origin.y + toInt(size.y / 2) - toInt(textHeight / 2)) | 0
    str.setClipRegion(clipRegion)
    str.draw(textPos.x, textPos.y, textColor, textDropColor)
  }
}
