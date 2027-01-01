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

// Translated to TypeScript and changed: LoadScreen.h and LoadScreen.cpp.
//
// Where the C++ shows a film or waits for a time, init() comes back at once and the engine goes round in that loop until it is over (GameEngine.waitWhile). Sleep() is left out.

import {
  AudioEventRTS, AudioHandleSpecialValues, Clock, G, GadgetProgressBarSetEnabledBarColor, GadgetProgressBarSetProgress, GadgetStaticTextGetText, GadgetStaticTextSetText,
  GameClient, type GameInfo, type GameWindow, type GeneralPersona, type Image, MAX_DISPLAYED_UNITS, MAX_OBJECTIVE_LINES, MAX_SLOTS, NAMEKEY, ROWS, type PlayerTemplate, type VideoBuffer,
  type VideoStreamInterface, WIN_STATUS_IMAGE, WindowVideoManager, WindowVideoPlayType, compareNoCase, getMapPreviewImage, playMovieAndWait, positionStartSpots,
  updateMapStartSpots, RTS, titleOfPack,
} from './all.ts'

const fround = Math.fround

const FRAME_TITLES_START = 20
const FRAME_TELETYPE_START = 24
const FRAME_FUDGE_ADD = 30
const FRAME_PORTRAITS_START = 35
const FRAME_OUTER_CIRCLE_ALPHA_SHOW = 63
const FRAME_INNER_CIRCLE_ALPHA_SHOW = 74
const FRAME_INNER_BACKDROP_ALPHA_SHOW = 80
const FRAME_VS_ANIM_START = 98
const FRAME_RIGHT_VOICE = 140

const TELETYPE_UPDATE_FREQ = 2 // how many frames between teletype updates

export const LoadScreenFile = {
  textPosBigNameRight: 0,
  textPosNameRight: 0,
  textPosBirthplaceRight: 0,
  textPosStrategyRight: 0,
  textPosBigNameLeft: 0,
  textPosNameLeft: 0,
  textPosBirthplaceLeft: 0,
  textPosStrategyLeft: 0,

  firstLoad: true,
}

const slots = (): (GameWindow | null)[] => new Array<GameWindow | null>(ROWS).fill(null)

/** One of the windows of a load screen, by its name. */
const winOf = (parent: GameWindow | null, name: string): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY(name))

/** The class LoadScreen is the parent class for each other kind of load screen. */
export abstract class LoadScreen {
  /** The GameWindow that is our loadscreen */
  m_loadScreen: GameWindow | null = null

  destroy(): void {
    if (this.m_loadScreen) G.TheWindowManager!.winDestroy(this.m_loadScreen)
    this.m_loadScreen = null
  }

  /** Init the loadscreen */
  abstract init(game: GameInfo | null): void
  /** Reset the system */
  abstract reset(): void
  /** Update the state of the slider bars */
  update_Int(percent: number): void {
    G.TheGameEngine!.serviceWindowsOS()
    if (G.TheGameEngine!.getQuitting()) return //don't bother with any of this if the player is exiting game.

    G.TheWindowManager!.update()
    G.TheDisplay!.update()
    // redraw all views, update the GUI
    G.TheDisplay!.draw()
  }
  abstract processProgress(playerId: number, percentage: number): void
  /**
   * Not in the C++, where a map took half a minute: whether somebody still says something here. Today a map is loaded in a second or two, and its opening, where the same general speaks again, came into the middle of his sentence, or cut it off.
   * Asked in each round behind the map, until nobody does.
   */
  isSpeaking(): boolean { return false }

  setLoadScreen(g: GameWindow | null): void { this.m_loadScreen = g }
}

/** What stands on the progress bar when `percent` of the map are loaded: the film before it has the first part. */
const percentAfterFilm = (percent: number): number => Math.trunc((percent + FRAME_FUDGE_ADD) / 1.3)

/** If we're min spec'ed don't play a movie: the voice alone, with a progress bar that goes to 30. `behind` is what follows the loop. */
function waitForVoice(progressBar: GameWindow | null, voiceLength: number, behind: () => void): void {
  const delay = Math.imul(voiceLength, 1000)
  const begin = Clock.timeGetTime() | 0
  G.TheGameEngine!.waitWhile(() => {
    const currTime = Clock.timeGetTime() | 0
    if (((begin + delay) | 0) <= currTime || GameClient.isMovieAbortRequested()) {
      behind()
      return false
    }
    const fudgeFactor = Math.trunc(fround(30 * fround(fround((currTime - begin) | 0) / fround(delay))))
    GadgetProgressBarSetProgress(progressBar, fudgeFactor)

    G.TheWindowManager!.update()
    G.TheDisplay!.draw()
    return true
  })
}

/** To be used only when we're loading a single player mission. */
export class SinglePlayerLoadScreen extends LoadScreen {
  /** Pointer to the Progress Bar on the window */
  m_progressBar: GameWindow | null = null
  m_percent: GameWindow | null = null

  m_objectiveWin: GameWindow | null = null
  readonly m_objectiveLines: (GameWindow | null)[] = new Array<GameWindow | null>(MAX_OBJECTIVE_LINES).fill(null)
  readonly m_unitDesc: (GameWindow | null)[] = new Array<GameWindow | null>(MAX_DISPLAYED_UNITS).fill(null)
  m_location: GameWindow | null = null

  m_currentObjectiveLine: number = 0
  m_currentObjectiveLineCharacter: number = 0
  m_finishedObjectiveText: boolean = false

  readonly m_unicodeObjectiveLines: string[] = new Array<string>(MAX_OBJECTIVE_LINES).fill('')

  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null

  readonly m_ambientLoop = new AudioEventRTS()
  m_ambientLoopHandle: number = 0

  override destroy(): void {
    this.m_progressBar = null
    this.m_percent = null
    this.m_objectiveWin = null
    this.m_objectiveLines.fill(null)
    if (this.m_videoBuffer) this.m_videoBuffer.destroy()
    this.m_videoBuffer = null

    if (this.m_videoStream) this.m_videoStream.close()
    this.m_videoStream = null

    G.TheAudio!.removeAudioEvent(this.m_ambientLoopHandle)
    this.m_ambientLoopHandle = 0

    super.destroy()
  }

  /** Only Generals calls it. */
  moveWindows(frame: number): void {
    const STATE_BEGIN = 250
    const STATE_SHOW_LOCATION = 251
    const STATE_BEGIN_BREIFING = 255
    const STATE_SHOW_CAMEO_1 = 434
    const STATE_BEGIN_ANIMATING_TEXT = 356
    const STATE_HIDE_CAMEO_1 = 459
    const STATE_SHOW_CAMEO_2 = 464
    const STATE_HIDE_CAMEO_2 = 492
    const STATE_SHOW_CAMEO_3 = 497
    const STATE_HIDE_CAMEO_3 = 524
    const STATE_END_ANIMATING_TEXT = 730
    const STATE_END = 730
    if (frame < STATE_BEGIN || frame > STATE_END) return

    if (frame === STATE_BEGIN_BREIFING) {
      // add sound support here
      G.TheAudio!.friend_forcePlayAudioEventRTS(G.TheCampaignManager!.getCurrentMission()!.m_briefingVoice)
    }

    if (frame === STATE_BEGIN_ANIMATING_TEXT) {
      this.m_objectiveWin!.winHide(false)
      // animate the text and stuff
    }

    if (frame > STATE_BEGIN_ANIMATING_TEXT && frame <= STATE_END_ANIMATING_TEXT && !this.m_finishedObjectiveText) {
      if (this.m_currentObjectiveLineCharacter >= this.m_unicodeObjectiveLines[this.m_currentObjectiveLine]!.length) {
        this.m_currentObjectiveLine++
        this.m_currentObjectiveLineCharacter = 0
      }
      if (this.m_currentObjectiveLine >= MAX_OBJECTIVE_LINES || this.m_unicodeObjectiveLines[this.m_currentObjectiveLine] === '') {
        this.m_finishedObjectiveText = true
      } else {
        const wChar = this.m_unicodeObjectiveLines[this.m_currentObjectiveLine]![this.m_currentObjectiveLineCharacter]!
        let text = GadgetStaticTextGetText(this.m_objectiveLines[this.m_currentObjectiveLine]!)
        text += wChar
        GadgetStaticTextSetText(this.m_objectiveLines[this.m_currentObjectiveLine]!, text)
      }
      this.m_currentObjectiveLineCharacter++
    }
    switch (frame) {
      case STATE_SHOW_LOCATION:
        this.m_location!.winHide(false)
        break
      case STATE_SHOW_CAMEO_1:
        this.m_unitDesc[0]!.winHide(false)
        break
      case STATE_HIDE_CAMEO_1:
        this.m_unitDesc[0]!.winHide(true)
        break
      case STATE_SHOW_CAMEO_2:
        this.m_unitDesc[1]!.winHide(false)
        break
      case STATE_HIDE_CAMEO_2:
        this.m_unitDesc[1]!.winHide(true)
        break
      case STATE_SHOW_CAMEO_3:
        this.m_unitDesc[2]!.winHide(false)
        break
      case STATE_HIDE_CAMEO_3:
        this.m_unitDesc[2]!.winHide(true)
        break
    }
  }

  override init(game: GameInfo | null): void {
    //No music in SinglePlayerLoadScreen

    // create the layout of the load screen
    const loadScreen = (this.m_loadScreen = G.TheWindowManager!.winCreateFromScript('Menus/SinglePlayerLoadScreen.wnd')!)
    loadScreen.winHide(false)
    loadScreen.winBringToTop()
    // Store the pointer to the progress bar on the loadscreen
    this.m_progressBar = winOf(loadScreen, 'SinglePlayerLoadScreen.wnd:ProgressLoad')
    GadgetProgressBarSetProgress(this.m_progressBar, 0)

    this.m_percent = winOf(loadScreen, 'SinglePlayerLoadScreen.wnd:Percent')
    GadgetStaticTextSetText(this.m_percent, '0%')
    this.m_percent!.winHide(true)

    this.m_objectiveWin = winOf(loadScreen, 'SinglePlayerLoadScreen.wnd:ObjectivesWin')
    this.m_objectiveWin!.winHide(true)

    const mission = G.TheCampaignManager!.getCurrentMission()!
    for (let i = 0; i < MAX_OBJECTIVE_LINES; ++i) {
      this.m_objectiveLines[i] = winOf(loadScreen, `SinglePlayerLoadScreen.wnd:StaticTextLine${i}`)
      GadgetStaticTextSetText(this.m_objectiveLines[i]!, '')

      // translate the objective lines
      if (mission.m_missionObjectivesLabel[i] !== '') this.m_unicodeObjectiveLines[i] = G.TheGameText!.fetch(mission.m_missionObjectivesLabel[i]!)
    }

    for (let i = 0; i < MAX_DISPLAYED_UNITS; ++i) {
      this.m_unitDesc[i] = winOf(loadScreen, `SinglePlayerLoadScreen.wnd:StaticTextCameoText${i}`)
      GadgetStaticTextSetText(this.m_unitDesc[i]!, G.TheGameText!.fetch(mission.m_unitNames[i]!))
      this.m_unitDesc[i]!.winHide(true)
    }
    this.m_location = winOf(loadScreen, 'SinglePlayerLoadScreen.wnd:StaticTextCameoText3')
    this.m_location!.winHide(true)
    GadgetStaticTextSetText(this.m_location, G.TheGameText!.fetch(mission.m_locationNameLabel))

    this.m_currentObjectiveLine = 0
    this.m_currentObjectiveLineCharacter = 0
    this.m_finishedObjectiveText = false

    this.m_ambientLoop.setEventName('LoadScreenAmbient')
    // create the new stream
    this.m_videoStream = G.TheVideoPlayer!.open(G.TheCampaignManager!.getCurrentMission()!.m_movieLabel)
    if (this.m_videoStream === null) {
      this.m_percent!.winHide(true)
      return
    }

    // Create the new buffer
    this.m_videoBuffer = G.TheDisplay!.createVideoBuffer()
    if (this.m_videoBuffer === null || !this.m_videoBuffer.allocate(this.m_videoStream.width(), this.m_videoStream.height())) {
      this.m_videoBuffer?.destroy()
      this.m_videoBuffer = null

      if (this.m_videoStream) this.m_videoStream.close()
      this.m_videoStream = null

      return
    }

    // format the progress bar: USA to blue, GLA to green, China to red
    // and set the background image
    const campaignName = G.TheCampaignManager!.getCurrentCampaign()!.m_name
    const backgroundWin = winOf(loadScreen, 'SinglePlayerLoadScreen.wnd:ParentSinglePlayerLoadScreen')!
    const TheMappedImageCollection = G.TheMappedImageCollection!
    if (RTS.GENERALS) {
      // Its film goes on behind the bar.
    } else if (compareNoCase(campaignName, 'USA') === 0) {
      backgroundWin.winSetEnabledImage(0, TheMappedImageCollection.findImageByName('MissionLoad_USA'))
      this.m_progressBar!.winSetEnabledImage(6, TheMappedImageCollection.findImageByName('LoadingBar_ProgressCenter2'))
    } else if (compareNoCase(campaignName, 'GLA') === 0) {
      backgroundWin.winSetEnabledImage(0, TheMappedImageCollection.findImageByName('MissionLoad_GLA'))
      this.m_progressBar!.winSetEnabledImage(6, TheMappedImageCollection.findImageByName('LoadingBar_ProgressCenter3'))
    } else if (compareNoCase(campaignName, 'China') === 0) {
      backgroundWin.winSetEnabledImage(0, TheMappedImageCollection.findImageByName('MissionLoad_China'))
      this.m_progressBar!.winSetEnabledImage(6, TheMappedImageCollection.findImageByName('LoadingBar_ProgressCenter1'))
    }
    // else leave the default background screen

    const behind = (): void => {
      G.TheDisplay!.draw()
      this.m_percent!.winHide(true)
      this.m_ambientLoopHandle = G.TheAudio!.addAudioEvent(this.m_ambientLoop)
    }

    if (G.TheGameLODManager && G.TheGameLODManager.didMemPass()) {
      const videoStream = this.m_videoStream
      const progressUpdateCount = Math.trunc(videoStream.frameCount() / FRAME_FUDGE_ADD)
      let shiftedPercent = -FRAME_FUDGE_ADD + 1
      playMovieAndWait(videoStream, this.m_videoBuffer, loadScreen, frame => {
        if (frame % progressUpdateCount === 0) {
          shiftedPercent++
          if (shiftedPercent > 0) shiftedPercent = 0
          const percent = percentAfterFilm(shiftedPercent)
          const per = `${percent}%`
          G.TheMouse!.setCursorTooltip('')
          GadgetProgressBarSetProgress(this.m_progressBar, percent)
          GadgetStaticTextSetText(this.m_percent, per)
        }
        if (RTS.GENERALS) this.moveWindows(frame - 1)
        G.TheWindowManager!.update()
      }, () => {
        if (RTS.GENERALS) return behind()
        // let the background image show through
        videoStream.close()
        this.m_videoStream = null
        loadScreen.winGetInstanceData().setVideoBuffer(null)
        behind()
      })
    } else {
      waitForVoice(this.m_progressBar, mission.m_voiceLength, () => {
        G.TheWindowManager!.update()
        behind()
      })
    }
  }

  override reset(): void {
    this.setLoadScreen(null)
    this.m_progressBar = null
  }

  override update_Int(percent: number): void {
    percent = percentAfterFilm(percent)
    const per = `${percent}%`
    G.TheMouse!.setCursorTooltip('')
    GadgetProgressBarSetProgress(this.m_progressBar, percent)
    GadgetStaticTextSetText(this.m_percent, per)

    // Do this last!
    super.update_Int(percent)
  }

  override processProgress(playerId: number, percentage: number): void {}
}

/**
 * accepts the number of chars to advance, the window we're concerned with, the total text for final display, and the current position of the readout
 * returns the updated position of the readout
 */
export function updateTeletypeText(num_chars: number, window: GameWindow | null, full_text: string, current_text_pos: number): number {
  let currentText = GadgetStaticTextGetText(window)
  for (let i = 0; i < num_chars; i++) {
    if (current_text_pos < full_text.length) {
      currentText += full_text[current_text_pos]!
      current_text_pos++
    }
  }
  GadgetStaticTextSetText(window, currentText)
  return current_text_pos
}

/** To be used only when we're loading a Generals' Challenge mission. The ages and the lines of the reticle are comments in the C++. */
export class ChallengeLoadScreen extends LoadScreen {
  /** Pointer to the Progress Bar on the window */
  m_progressBar: GameWindow | null = null

  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null

  m_wndVideoManager: WindowVideoManager | null = null

  readonly m_ambientLoop = new AudioEventRTS()
  m_ambientLoopHandle: number = 0
  /** What the other general says before the battle, for isSpeaking() */
  private m_taunt: { voice: number; length: number; ends: number | null } | null = null

  m_bioNameLeft: GameWindow | null = null
  m_bioBirthplaceLeft: GameWindow | null = null
  m_bioStrategyLeft: GameWindow | null = null
  m_bioBigNameEntryLeft: GameWindow | null = null
  m_bioNameEntryLeft: GameWindow | null = null
  m_bioBirthplaceEntryLeft: GameWindow | null = null
  m_bioStrategyEntryLeft: GameWindow | null = null
  m_bioNameRight: GameWindow | null = null
  m_bioBirthplaceRight: GameWindow | null = null
  m_bioStrategyRight: GameWindow | null = null
  m_bioBigNameEntryRight: GameWindow | null = null
  m_bioNameEntryRight: GameWindow | null = null
  m_bioBirthplaceEntryRight: GameWindow | null = null
  m_bioStrategyEntryRight: GameWindow | null = null

  m_portraitLeft: GameWindow | null = null
  m_portraitRight: GameWindow | null = null
  m_portraitMovieLeft: GameWindow | null = null
  m_portraitMovieRight: GameWindow | null = null

  m_overlayReticleCircleAlphaOuter: GameWindow | null = null
  m_overlayReticleCircleAlphaInner: GameWindow | null = null
  m_overlayVsBackdrop: GameWindow | null = null
  m_overlayVs: GameWindow | null = null

  /** The C++ also sets all windows to NULL, which nobody can see any more. */
  override destroy(): void {
    this.m_progressBar = null
    if (this.m_videoBuffer) this.m_videoBuffer.destroy()
    this.m_videoBuffer = null
    if (this.m_videoStream) this.m_videoStream.close()
    this.m_videoStream = null

    if (this.m_wndVideoManager) this.m_wndVideoManager.destroy()
    this.m_wndVideoManager = null

    G.TheAudio!.removeAudioEvent(this.m_ambientLoopHandle)
    this.m_ambientLoopHandle = 0

    super.destroy()
  }

  activatePieces(frame: number, generalPlayer: GeneralPersona, generalOpponent: GeneralPersona): void {
    const file = LoadScreenFile

    switch (frame) {
      case FRAME_TITLES_START:
        this.m_bioNameLeft!.winHide(false)
        this.m_bioBirthplaceLeft!.winHide(false)
        this.m_bioStrategyLeft!.winHide(false)
        this.m_bioNameRight!.winHide(false)
        this.m_bioBirthplaceRight!.winHide(false)
        this.m_bioStrategyRight!.winHide(false)

        break
      case FRAME_TELETYPE_START:
        // reinit the statics for each new load screen
        file.textPosBigNameRight = 0
        file.textPosNameRight = 0
        file.textPosBirthplaceRight = 0
        file.textPosStrategyRight = 0
        file.textPosBigNameLeft = 0
        file.textPosNameLeft = 0
        file.textPosBirthplaceLeft = 0
        file.textPosStrategyLeft = 0

        this.m_bioBigNameEntryLeft!.winHide(false)
        this.m_bioNameEntryLeft!.winHide(false)
        this.m_bioBirthplaceEntryLeft!.winHide(false)
        this.m_bioStrategyEntryLeft!.winHide(false)
        GadgetStaticTextSetText(this.m_bioBigNameEntryLeft, '')
        GadgetStaticTextSetText(this.m_bioNameEntryLeft, '')
        GadgetStaticTextSetText(this.m_bioBirthplaceEntryLeft, '')
        GadgetStaticTextSetText(this.m_bioStrategyEntryLeft, '')

        this.m_bioBigNameEntryRight!.winHide(false)
        this.m_bioNameEntryRight!.winHide(false)
        this.m_bioBirthplaceEntryRight!.winHide(false)
        this.m_bioStrategyEntryRight!.winHide(false)
        GadgetStaticTextSetText(this.m_bioBigNameEntryRight, '')
        GadgetStaticTextSetText(this.m_bioNameEntryRight, '')
        GadgetStaticTextSetText(this.m_bioBirthplaceEntryRight, '')
        GadgetStaticTextSetText(this.m_bioStrategyEntryRight, '')
        break
      case FRAME_PORTRAITS_START:
        this.m_wndVideoManager!.playMovie(this.m_portraitMovieLeft, generalPlayer.getPortraitMovieLeftName(), WindowVideoPlayType.WINDOW_PLAY_MOVIE_SHOW_LAST_FRAME)
        this.m_wndVideoManager!.playMovie(this.m_portraitMovieRight, generalOpponent.getPortraitMovieRightName(), WindowVideoPlayType.WINDOW_PLAY_MOVIE_SHOW_LAST_FRAME)
        this.m_portraitMovieLeft!.winHide(false)
        this.m_portraitMovieRight!.winHide(false)

        G.TheAudio!.addAudioEvent(new AudioEventRTS(generalPlayer.getNameSound()))

        break
      case FRAME_OUTER_CIRCLE_ALPHA_SHOW:
        this.m_overlayReticleCircleAlphaOuter!.winHide(false)
        break
      case FRAME_INNER_CIRCLE_ALPHA_SHOW:
        this.m_overlayReticleCircleAlphaInner!.winHide(false)
        break
      case FRAME_INNER_BACKDROP_ALPHA_SHOW:
        this.m_overlayVsBackdrop!.winHide(false)
        break
      case FRAME_VS_ANIM_START:
        // it's time to start the overlay movie
        this.m_overlayVsBackdrop!.winHide(false)
        this.m_overlayVs!.winHide(false)
        this.m_wndVideoManager!.playMovie(this.m_overlayVs, 'VSSmall', WindowVideoPlayType.WINDOW_PLAY_MOVIE_SHOW_LAST_FRAME)

        // "Verses"
        G.TheAudio!.addAudioEvent(new AudioEventRTS('Taunts_GCAnnouncer12'))

        break
      case FRAME_RIGHT_VOICE:
        G.TheAudio!.addAudioEvent(new AudioEventRTS(generalOpponent.getNameSound()))

        break
    }

    // update the teletype readout
    if (frame > FRAME_TELETYPE_START && frame % TELETYPE_UPDATE_FREQ === 0) {
      const TheGameText = G.TheGameText!
      file.textPosNameLeft = updateTeletypeText(1, this.m_bioNameEntryLeft, TheGameText.fetch(generalPlayer.getBioName()), file.textPosNameLeft)
      file.textPosBigNameLeft = updateTeletypeText(1, this.m_bioBigNameEntryLeft, TheGameText.fetch(generalPlayer.getBioName()), file.textPosBigNameLeft)
      file.textPosBirthplaceLeft = updateTeletypeText(1, this.m_bioBirthplaceEntryLeft, TheGameText.fetch(generalPlayer.getBioRank()), file.textPosBirthplaceLeft)
      file.textPosStrategyLeft = updateTeletypeText(1, this.m_bioStrategyEntryLeft, TheGameText.fetch(generalPlayer.getBioStrategy()), file.textPosStrategyLeft)

      file.textPosNameRight = updateTeletypeText(1, this.m_bioNameEntryRight, TheGameText.fetch(generalOpponent.getBioName()), file.textPosNameRight)
      file.textPosBigNameRight = updateTeletypeText(1, this.m_bioBigNameEntryRight, TheGameText.fetch(generalOpponent.getBioName()), file.textPosBigNameRight)
      file.textPosBirthplaceRight = updateTeletypeText(1, this.m_bioBirthplaceEntryRight, TheGameText.fetch(generalOpponent.getBioRank()), file.textPosBirthplaceRight)
      file.textPosStrategyRight = updateTeletypeText(1, this.m_bioStrategyEntryRight, TheGameText.fetch(generalOpponent.getBioStrategy()), file.textPosStrategyRight)
    }
  }

  activatePiecesMinSpec(generalPlayer: GeneralPersona, generalOpponent: GeneralPersona): void {
    const TheGameText = G.TheGameText!
    this.m_bioNameLeft!.winHide(false)
    this.m_bioBirthplaceLeft!.winHide(false)
    this.m_bioStrategyLeft!.winHide(false)
    this.m_bioNameRight!.winHide(false)
    this.m_bioBirthplaceRight!.winHide(false)
    this.m_bioStrategyRight!.winHide(false)
    this.m_bioBigNameEntryLeft!.winHide(false)
    this.m_bioNameEntryLeft!.winHide(false)
    this.m_bioBirthplaceEntryLeft!.winHide(false)
    this.m_bioStrategyEntryLeft!.winHide(false)
    GadgetStaticTextSetText(this.m_bioBigNameEntryLeft, TheGameText.fetch(generalPlayer.getBioName()))
    GadgetStaticTextSetText(this.m_bioNameEntryLeft, TheGameText.fetch(generalPlayer.getBioName()))
    GadgetStaticTextSetText(this.m_bioBirthplaceEntryLeft, TheGameText.fetch(generalPlayer.getBioRank()))
    GadgetStaticTextSetText(this.m_bioStrategyEntryLeft, TheGameText.fetch(generalPlayer.getBioStrategy()))
    this.m_bioBigNameEntryRight!.winHide(false)
    this.m_bioNameEntryRight!.winHide(false)
    this.m_bioBirthplaceEntryRight!.winHide(false)
    this.m_bioStrategyEntryRight!.winHide(false)
    GadgetStaticTextSetText(this.m_bioBigNameEntryRight, TheGameText.fetch(generalOpponent.getBioName()))
    GadgetStaticTextSetText(this.m_bioNameEntryRight, TheGameText.fetch(generalOpponent.getBioName()))
    GadgetStaticTextSetText(this.m_bioBirthplaceEntryRight, TheGameText.fetch(generalOpponent.getBioRank()))
    GadgetStaticTextSetText(this.m_bioStrategyEntryRight, TheGameText.fetch(generalOpponent.getBioStrategy()))
    this.m_portraitLeft!.winSetEnabledImage(0, generalPlayer.getBioPortraitLarge())
    this.m_portraitRight!.winSetEnabledImage(0, generalOpponent.getBioPortraitLarge())
    this.m_portraitLeft!.winHide(false)
    this.m_portraitRight!.winHide(false)
    this.m_overlayReticleCircleAlphaOuter!.winHide(false)
    this.m_overlayReticleCircleAlphaInner!.winHide(false)
    this.m_overlayVsBackdrop!.winHide(false)
    this.m_overlayVsBackdrop!.winHide(false)
    this.m_overlayVs!.winHide(false)
    this.m_wndVideoManager!.playMovie(this.m_overlayVs, 'VSSmall', WindowVideoPlayType.WINDOW_PLAY_MOVIE_SHOW_LAST_FRAME)
  }

  override init(game: GameInfo | null): void {
    const campaign = G.TheCampaignManager!.getCurrentCampaign()!
    const mission = G.TheCampaignManager!.getCurrentMission()!

    // the player general is tied to the campaign
    const generalPlayer = G.TheChallengeGenerals!.getPlayerGeneralByCampaignName(campaign.m_name)!

    // the opponent general is tied to the mission
    const generalOpponent = G.TheChallengeGenerals!.getGeneralByGeneralName(mission.m_generalName)!

    // create the layout of the load screen
    const loadScreen = (this.m_loadScreen = G.TheWindowManager!.winCreateFromScript('Menus/ChallengeLoadScreen.wnd')!)
    loadScreen.winHide(false)
    loadScreen.winBringToTop()

    // Store the pointer to the progress bar on the loadscreen
    this.m_progressBar = winOf(loadScreen, 'ChallengeLoadScreen.wnd:ProgressLoad')
    GadgetProgressBarSetProgress(this.m_progressBar, 0)

    this.m_ambientLoop.setEventName('LoadScreenAmbient')

    // create the new background video stream
    this.m_videoStream = G.TheVideoPlayer!.open(G.TheCampaignManager!.getCurrentMission()!.m_movieLabel)
    if (this.m_videoStream === null) return // as in the reference

    // Create the new buffer
    this.m_videoBuffer = G.TheDisplay!.createVideoBuffer()
    if (this.m_videoBuffer === null || !this.m_videoBuffer.allocate(this.m_videoStream.width(), this.m_videoStream.height())) {
      this.m_videoBuffer?.destroy()
      this.m_videoBuffer = null

      if (this.m_videoStream) this.m_videoStream.close()
      this.m_videoStream = null

      return
    }

    // init overlays
    this.m_portraitLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:PortraitLeft')
    this.m_portraitRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:PortraitRight')

    this.m_portraitMovieLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:PortraitMovieLeft')
    this.m_portraitMovieRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:PortraitMovieRight')

    this.m_overlayReticleCircleAlphaOuter = winOf(loadScreen, 'ChallengeLoadScreen.wnd:CircleAlphaOuter')
    this.m_overlayReticleCircleAlphaInner = winOf(loadScreen, 'ChallengeLoadScreen.wnd:CircleAlphaInner')
    this.m_overlayVsBackdrop = winOf(loadScreen, 'ChallengeLoadScreen.wnd:VersusBackdrop')
    this.m_overlayVs = winOf(loadScreen, 'ChallengeLoadScreen.wnd:OverlayVs')

    this.m_bioNameLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioNameLeft')
    this.m_bioBirthplaceLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioBirthplaceLeft')
    this.m_bioStrategyLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioStrategyLeft')
    this.m_bioBigNameEntryLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BigNameEntryLeft')
    this.m_bioNameEntryLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioNameEntryLeft')
    this.m_bioBirthplaceEntryLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioBirthplaceEntryLeft')
    this.m_bioStrategyEntryLeft = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioStrategyEntryLeft')
    this.m_bioNameRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioNameRight')
    this.m_bioBirthplaceRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioBirthplaceRight')
    this.m_bioStrategyRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioStrategyRight')
    this.m_bioBigNameEntryRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BigNameEntryRight')
    this.m_bioNameEntryRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioNameEntryRight')
    this.m_bioBirthplaceEntryRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioBirthplaceEntryRight')
    this.m_bioStrategyEntryRight = winOf(loadScreen, 'ChallengeLoadScreen.wnd:BioStrategyEntryRight')

    // make sure reticle stuff starts out hidden
    this.m_overlayReticleCircleAlphaOuter!.winHide(true)
    this.m_overlayReticleCircleAlphaInner!.winHide(true)
    this.m_overlayVsBackdrop!.winHide(true)
    this.m_overlayVs!.winHide(true)

    this.m_wndVideoManager = new WindowVideoManager()
    this.m_wndVideoManager.init()

    const wndVideoManager = this.m_wndVideoManager
    const behind = (): void => {
      const event = new AudioEventRTS(generalOpponent.getRandomTauntSound())
      const taunt = G.TheAudio!.addAudioEvent(event)

      this.m_ambientLoopHandle = G.TheAudio!.addAudioEvent(this.m_ambientLoop)
      G.TheAudio!.update()
      // Who has ended the film with Escape is in a hurry.
      if (isSeenToItsEnd()) this.m_taunt = { voice: taunt, length: G.TheAudio!.getAudioLengthMS(event), ends: null }
    }

    const videoStream = this.m_videoStream
    const isSeenToItsEnd = (): boolean => videoStream.frameIndex() >= videoStream.frameCount() - 1
    if (G.TheGameLODManager && G.TheGameLODManager.didMemPass()) {
      const progressUpdateCount = Math.trunc(videoStream.frameCount() / FRAME_FUDGE_ADD)
      let shiftedPercent = -FRAME_FUDGE_ADD + 1
      playMovieAndWait(videoStream, this.m_videoBuffer, loadScreen, frame => {
        if (frame % progressUpdateCount === 0) {
          shiftedPercent++
          if (shiftedPercent > 0) shiftedPercent = 0
          const percent = percentAfterFilm(shiftedPercent)
          G.TheMouse!.setCursorTooltip('')
          GadgetProgressBarSetProgress(this.m_progressBar, percent)
        }
        G.TheWindowManager!.update()

        this.activatePieces(frame, generalPlayer, generalOpponent)
        wndVideoManager.update()
        G.TheAudio!.update()
      }, behind)
    } else {
      // if we're min speced
      videoStream.frameGoto(videoStream.frameCount()) // zero based
      videoStream.frameDecompress()
      videoStream.frameRender(this.m_videoBuffer)
      if (this.m_videoBuffer) loadScreen.winGetInstanceData().setVideoBuffer(this.m_videoBuffer)

      this.activatePiecesMinSpec(generalPlayer, generalOpponent)

      waitForVoice(this.m_progressBar, mission.m_voiceLength, () => {
        wndVideoManager.update()
        G.TheWindowManager!.update()
        G.TheDisplay!.draw()
        behind()
      })
    }
  }

  override isSpeaking(): boolean {
    if (!this.m_taunt) return false
    const { voice, length } = this.m_taunt, now = Clock.timeGetTime()
    this.m_taunt.ends ??= now + length // A browser that plays no sound never comes to the end of one.
    if (!G.TheAudio!.isCurrentlyPlaying(voice) || now >= this.m_taunt.ends || GameClient.isMovieAbortRequested()) {
      this.m_taunt = null
      return false
    }
    this.m_wndVideoManager?.update()
    G.TheAudio!.update()
    return true
  }

  override reset(): void {
    this.setLoadScreen(null)
    this.m_progressBar = null
  }

  override update_Int(percent: number): void {
    percent = percentAfterFilm(percent)
    G.TheMouse!.setCursorTooltip('')
    GadgetProgressBarSetProgress(this.m_progressBar, percent)

    // Do this last!
    super.update_Int(percent)
  }

  override processProgress(playerId: number, percentage: number): void {}
}

/** To be used for the Shell Game loadscreen */
export class ShellGameLoadScreen extends LoadScreen {
  /** Pointer to the Progress Bar on the window */
  m_progressBar: GameWindow | null = null

  override destroy(): void {
    this.m_progressBar = null

    super.destroy()
  }

  override init(game: GameInfo | null): void {
    // create the layout of the load screen
    const loadScreen = (this.m_loadScreen = G.TheWindowManager!.winCreateFromScript('Menus/ShellGameLoadScreen.wnd')!)
    loadScreen.winHide(false)
    loadScreen.winBringToTop()

    // Store the pointer to the progress bar on the loadscreen
    this.m_progressBar = winOf(loadScreen, 'ShellGameLoadScreen.wnd:ProgressLoad')
    GadgetProgressBarSetProgress(this.m_progressBar, 0)
    this.m_progressBar!.winHide(true)

    if (loadScreen && LoadScreenFile.firstLoad && G.TheGameLODManager && G.TheGameLODManager.didMemPass()) {
      loadScreen.winSetEnabledImage(0, G.TheMappedImageCollection!.findImageByName('TitleScreen'))
      G.TheWritableGlobalData!.m_breakTheMovie = false

      const win = winOf(loadScreen, 'ShellGameLoadScreen.wnd:StaticTextLegal')
      if (win) win.winHide(false)
      LoadScreenFile.firstLoad = false

      // Electronic Arts' code waits here for three seconds. The reference does not, and neither does this: the clock may stand still.
    }
    this.m_progressBar!.winHide(false)
  }

  override reset(): void {
    this.setLoadScreen(null)
    this.m_progressBar = null
  }

  override update_Int(percent: number): void {
    G.TheMouse!.setCursorTooltip('')
    GadgetProgressBarSetProgress(this.m_progressBar, percent)

    // Do this last!
    super.update_Int(percent)
  }

  override processProgress(playerId: number, percentage: number): void {}
}

/** The template of the local player. An observer and, as in the reference, somebody without a slot has the observer's. */
function localPlayerTemplate(game: GameInfo): PlayerTemplate {
  // Whoever has come late sits where a computer began.
  const lSlot = game.getSlot(G.TheNetwork ? G.TheNetwork.getLocalPlayerID() : game.getLocalSlotNum())
  if (lSlot !== null && lSlot.getPlayerTemplate() >= 0) return G.ThePlayerTemplateStore!.getNthPlayerTemplate(lSlot.getPlayerTemplate())!
  return G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionObserver'))!
}

/** Portrait and name for the local player's general. The main original factions don't have associated generals. */
function localGeneralOf(pt: PlayerTemplate, america: string, gla: string, china: string): { portrait: Image | null; localName: string } {
  const localGeneral = G.TheChallengeGenerals ? G.TheChallengeGenerals.getGeneralByTemplateName(pt.getName()) : null
  if (localGeneral) return { portrait: localGeneral.getBioPortraitLarge(), localName: G.TheGameText!.fetch(localGeneral.getBioName()) }

  let portrait: Image | null = null
  if (pt.getName() === 'FactionAmerica') portrait = G.TheMappedImageCollection!.findImageByName(america)
  else if (pt.getName() === 'FactionGLA') portrait = G.TheMappedImageCollection!.findImageByName(gla)
  else if (pt.getName() === 'FactionChina') portrait = G.TheMappedImageCollection!.findImageByName(china)
  return { portrait, localName: pt.getDisplayName() }
}

const localGeneralFeatures = (pt: PlayerTemplate): string => {
  const features = pt.getGeneralFeatures()
  return G.TheGameText!.fetch(features === '' ? 'GUI:PlayerObserver' : features)
}

/** The bar in the colour of a player. */
function houseImageOf(apparentColor: number): Image | null {
  const houseImage = G.TheMappedImageCollection!.findImageByName(`LoadingBar_ProgressCenter${apparentColor}`)
  if (houseImage) return houseImage
  return G.TheMappedImageCollection!.findImageByName('LoadingBar_Progress')
}

function showMapPreview(game: GameInfo, buttonMapStartPosition: (GameWindow | null)[], mapPreview: GameWindow): void {
  const mmd = G.TheMapCache!.findMap(game.getMap())
  const image = getMapPreviewImage(game.getMap())
  mapPreview.winSetUserData(mmd)

  positionStartSpots(game, buttonMapStartPosition, mapPreview)
  updateMapStartSpots(game, buttonMapStartPosition, true)
  if (image) {
    mapPreview.winSetStatus(WIN_STATUS_IMAGE)
    mapPreview.winSetEnabledImage(0, image)
  } else {
    mapPreview.winClearStatus(WIN_STATUS_IMAGE)
  }
}

/** To be used for multiplayer communication on the loadscreens */
export class MultiPlayerLoadScreen extends LoadScreen {
  /** all the progress bars on the window */
  readonly m_progressBars = slots()
  /** all the static text player names on the window */
  readonly m_playerNames = slots()
  /** all the static text player sides */
  readonly m_playerSide = slots()
  /** lookup table to translate network slot info screen slot (to account for holes in the slot list) */
  readonly m_playerLookup: number[] = new Array<number>(MAX_SLOTS).fill(-1)
  m_mapPreview: GameWindow | null = null
  readonly m_buttonMapStartPosition = slots()
  m_portraitLocalGeneral: GameWindow | null = null
  m_featuresLocalGeneral: GameWindow | null = null
  m_nameLocalGeneral: GameWindow | null = null

  override destroy(): void {
    this.m_progressBars.fill(null)
    this.m_playerNames.fill(null)
    this.m_playerSide.fill(null)
    this.m_playerLookup.fill(-1)

    this.m_portraitLocalGeneral = null
    this.m_featuresLocalGeneral = null
    this.m_nameLocalGeneral = null

    G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusicFade)

    super.destroy()
  }

  override init(game: GameInfo | null): void {
    // create the layout of the load screen
    const loadScreen = (this.m_loadScreen = G.TheWindowManager!.winCreateFromScript('Menus/MultiplayerLoadScreen.wnd')!)
    loadScreen.winHide(false)
    loadScreen.winBringToTop()
    this.m_mapPreview = winOf(loadScreen, 'MultiplayerLoadScreen.wnd:WinMapPreview')
    const pt = localPlayerTemplate(game!)
    const ofPack = titleOfPack(game!.getBalance())
    if (ofPack) loadScreen.winSetEnabledImage(0, ofPack)

    if (RTS.GENERALS) {
      const loadScreenImage = G.TheMappedImageCollection!.findImageByName(pt.getLoadScreen())
      if (loadScreenImage && !ofPack) loadScreen.winSetEnabledImage(0, loadScreenImage)
    } else {
      // add portrait, features, and name for the local player's general
      const { portrait, localName } = localGeneralOf(pt, 'SAFactionLogoLg_US', 'SUFactionLogoLg_GLA', 'SNFactionLogoLg_China')
      this.m_portraitLocalGeneral = winOf(loadScreen, 'MultiplayerLoadScreen.wnd:LocalGeneralPortrait')
      this.m_portraitLocalGeneral!.winSetEnabledImage(0, portrait)
      this.m_featuresLocalGeneral = winOf(loadScreen, 'MultiplayerLoadScreen.wnd:LocalGeneralFeatures')
      GadgetStaticTextSetText(this.m_featuresLocalGeneral, localGeneralFeatures(pt))
      this.m_nameLocalGeneral = winOf(loadScreen, 'MultiplayerLoadScreen.wnd:LocalGeneralName')
      GadgetStaticTextSetText(this.m_nameLocalGeneral, localName)
    }

    const musicName = pt.getLoadScreenMusic()
    if (musicName !== '') {
      G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusicFade)
      const event = new AudioEventRTS(musicName)
      event.setShouldFade(true)

      G.TheAudio!.addAudioEvent(event)
      G.TheAudio!.update() //Since GameEngine::update() is suspended until after I am gone...
    }

    const teamWin = slots()

    let netSlot = 0
    // Loop through and make the loadscreen look all good.
    for (let i = 0; i < ROWS; ++i) {
      // Load the Progress Bar
      this.m_progressBars[i] = winOf(loadScreen, `MultiplayerLoadScreen.wnd:ProgressLoad${i}`)
      // set the progressbar to zero
      GadgetProgressBarSetProgress(this.m_progressBars[i]!, 0)

      // Load MapStart Positions
      this.m_buttonMapStartPosition[i] = winOf(loadScreen, `MultiplayerLoadScreen.wnd:ButtonMapStartPosition${i}`)

      // Load the Player's name
      this.m_playerNames[i] = winOf(loadScreen, `MultiplayerLoadScreen.wnd:StaticTextPlayer${i}`)

      // Load the Player's Side
      this.m_playerSide[i] = winOf(loadScreen, `MultiplayerLoadScreen.wnd:StaticTextSide${i}`)

      teamWin[i] = winOf(loadScreen, `MultiplayerLoadScreen.wnd:StaticTextTeam${i}`)

      // get the slot man!
      const slot = game!.getSlot(i)
      if (!slot || !slot.isOccupied()) continue

      const houseColor = G.TheMultiplayerSettings!.getColor(slot.getApparentColor())!.getColor()

      // format the progress bar to house colors
      if (RTS.GENERALS) GadgetProgressBarSetEnabledBarColor(this.m_progressBars[netSlot]!, houseColor)
      else this.m_progressBars[netSlot]!.winSetEnabledImage(6, houseImageOf(slot.getApparentColor()))

      const name = slot.getName()
      const playerName = this.m_playerNames[netSlot]!
      GadgetStaticTextSetText(playerName, name)
      playerName.winSetEnabledTextColors(houseColor, playerName.winGetEnabledTextBorderColor())

      const playerSide = this.m_playerSide[netSlot]!
      GadgetStaticTextSetText(playerSide, slot.getApparentPlayerTemplateDisplayName())
      playerSide.winSetEnabledTextColors(houseColor, playerSide.winGetEnabledTextBorderColor())

      if (slot.isAI() && this.m_progressBars[netSlot]) this.m_progressBars[netSlot]!.winHide(true)

      const team = teamWin[netSlot]
      if (team) {
        const teamStr = `Team:${slot.getTeamNumber() + 1}`
        GadgetStaticTextSetText(team, G.TheGameText!.fetch(teamStr))
        team.winSetEnabledTextColors(houseColor, playerName.winGetEnabledTextBorderColor())
      }

      this.m_playerLookup[i] = netSlot // save our mapping so we can update progress correctly

      netSlot++
    }

    for (let i = netSlot; i < ROWS; ++i) {
      this.m_progressBars[i]!.winHide(true)
      this.m_playerNames[i]!.winHide(true)
      this.m_playerSide[i]!.winHide(true)
      teamWin[i]!.winHide(true)
    }

    if (this.m_mapPreview) showMapPreview(game!, this.m_buttonMapStartPosition, this.m_mapPreview)
  }

  override reset(): void {
    this.setLoadScreen(null)
    this.m_progressBars.fill(null)
    this.m_playerNames.fill(null)
    this.m_playerSide.fill(null)
  }

  override update_Int(percent: number): void {
    if (percent <= 100) {
      if (G.TheNetwork) G.TheNetwork.updateLoadProgress(percent)
      else G.TheGameLogic!.processProgress(G.TheGameInfo!.getLocalSlotNum(), percent)
    }

    G.TheMouse!.setCursorTooltip('')

    // Do this last!
    super.update_Int(percent)
  }

  override processProgress(playerId: number, percentage: number): void {
    // Who has no place on the screen ends here, as in the reference.
    const progressBar = this.m_progressBars[this.m_playerLookup[playerId] ?? -1]
    if (progressBar) GadgetProgressBarSetProgress(progressBar, percentage)
  }
}
