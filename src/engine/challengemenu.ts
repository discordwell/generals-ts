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

// Translated to TypeScript and changed: ChallengeMenu.cpp. General's Challenge Mode Menu.
//
// Left out: updateButtonSequence, which nobody calls.

import {
  AudioEventRTS, G, GAME_SINGLE_PLAYER, GadgetCheckBoxSetChecked, GadgetCheckBoxSetDisabledUncheckedBoxImage, GadgetCheckBoxSetEnabledImage, GadgetCheckBoxSetHiliteImage,
  GadgetCheckBoxSetHiliteUncheckedBoxImage, GadgetCheckBoxToggle, GadgetGameMessage, GadgetStaticTextGetText, GadgetStaticTextSetText, GameMessage_Type, GameSlot, type GameWindow,
  GameWindowMessage, InitRandom, KEY_STATE_UP, KeyDefType, LOGICFRAMES_PER_SECOND, NAMEKEY, NUM_GENERALS, NameKeyType, type Ref, SkirmishGameInfo, SlotState, WIN_STATUS_IMAGE,
  type WindowLayout, WindowMsgHandledType, WindowVideoManager, partWidth,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const TELETYPE_SKIP = 2

export const ChallengeMenuFile = {
  // window ids
  buttonPlayID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonBackID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonGeneralPositionID: new Array<NameKeyType>(NUM_GENERALS).fill(NameKeyType.NAMEKEY_INVALID),

  // window pointers
  parentMenu: null as GameWindow | null,
  buttonPlay: null as GameWindow | null,
  buttonBack: null as GameWindow | null,
  bioPortrait: null as GameWindow | null,
  /** The four lines, bioLine1Entry to bioLine4Entry in the C++. These windows have been repurposed: name, rank, branch, strategy. */
  bioLineEntry: new Array<GameWindow | null>(4).fill(null),
  buttonGeneralPosition: new Array<GameWindow | null>(NUM_GENERALS).fill(null),
  bioParent: null as GameWindow | null,

  wndVideoManager: null as WindowVideoManager | null,

  initialGadgetDelay: 2,
  justEntered: false,
  isShuttingDown: false,

  lastButtonIndex: -1,
  lastHilitedIndex: -1,
  isAutoSelecting: false,

  /** for use by the teletype style bio text display */
  bioLine: ['', '', '', ''],
  bioTextPosition: 0,
  bioTotalLength: 0,

  // audio
  lastSelectionSound: 0,
  lastPreviewSound: 0,
  introAudioMagicNumber: 0,
  hasPlayedIntroAudio: false,
}
const file = ChallengeMenuFile

/** returns the index of the General Position button selected, or -1 if not found */
export function findPositionButton(controlID: number): number {
  return file.buttonGeneralPositionID.indexOf(controlID as NameKeyType)
}

/** enable the appropriate buttons, make sure they aren't hidden, and set the correct images */
export function setEnabledButtons(): void {
  const generals = G.TheChallengeGenerals!.getChallengeGenerals()
  for (let i = 0; i < NUM_GENERALS; i++) {
    const button = file.buttonGeneralPosition[i]!
    button.winEnable(generals[i]!.isStartingEnabled())
    button.winHide(!generals[i]!.isStartingEnabled())

    const templateNum = G.ThePlayerTemplateStore!.getTemplateNumByName(generals[i]!.getPlayerTemplateName())
    const playerTemplate = G.ThePlayerTemplateStore!.getNthPlayerTemplate(templateNum)
    if (playerTemplate) {
      const enabledImage = G.TheMappedImageCollection!.findImageByName(playerTemplate.getMedallionNormal())
      GadgetCheckBoxSetEnabledImage(button, enabledImage)
      // image size keeps changing, so it'll drive the window size directly
      if (enabledImage) button.winSetSize(partWidth(enabledImage), partWidth(enabledImage))

      const selectedImage = G.TheMappedImageCollection!.findImageByName(playerTemplate.getMedallionSelected())
      GadgetCheckBoxSetHiliteUncheckedBoxImage(button, selectedImage)
      GadgetCheckBoxSetDisabledUncheckedBoxImage(button, selectedImage)

      const hilitedImage = G.TheMappedImageCollection!.findImageByName(playerTemplate.getMedallionHilite())
      GadgetCheckBoxSetHiliteImage(button, hilitedImage)
    }
  }
}

/** sets the appropriate campaign for the chosen general */
export function setGeneralCampaign(buttonIndex: number): void {
  if (buttonIndex < 0 || buttonIndex >= NUM_GENERALS) return

  // determine which general and player template is selected and store it
  const general = G.TheChallengeGenerals!.getChallengeGenerals()[buttonIndex]!
  G.TheCampaignManager!.setCampaign(general.getCampaign())
  const templateNum = G.ThePlayerTemplateStore!.getTemplateNumByName(general.getPlayerTemplateName())
  G.TheChallengeGenerals!.setCurrentPlayerTemplateNum(templateNum)

  // set up the skirmish games single player slot
  const slot = new GameSlot()
  const playerTemplate = G.ThePlayerTemplateStore!.getNthPlayerTemplate(templateNum)!
  slot.setState(SlotState.SLOT_PLAYER, playerTemplate.getDisplayName())
  slot.setPlayerTemplate(templateNum)
  G.TheChallengeGameInfo!.setSlot(0, slot)
}

/** set the appropriate bio for the given general and initialize the bio windows */
export function setGeneralBio(buttonIndex: number): void {
  if (buttonIndex < 0 || buttonIndex >= NUM_GENERALS) return

  // this is hidden until the a bio is set
  file.bioParent!.winHide(false)

  const general = G.TheChallengeGenerals!.getChallengeGenerals()[buttonIndex]!
  file.bioPortrait!.winSetEnabledImage(0, general.getBioPortraitSmall())
  file.bioPortrait!.winSetStatus(WIN_STATUS_IMAGE)

  file.bioTextPosition = 0
  file.bioLine = [general.getBioName(), general.getBioRank(), general.getBioBranch(), general.getBioStrategy()].map(label => G.TheGameText!.fetch(label))
  file.bioTotalLength = file.bioLine.join('').length

  // clear the bio readout text, because updateBio likes it that way
  for (const entry of file.bioLineEntry) GadgetStaticTextSetText(entry, '')
}

/**
 * update the general's bio, teletype style, call this as often as you want frames advanced
 * NOTE: static text windows must be initialized to empty before calling
 * accepts the number of frames to advance
 * returns TRUE if an update occurred (the update was necessary)
 */
export function updateBio(frames: number): boolean {
  let ret = false

  for (let i = 0; i < frames; i++) {
    if (file.bioTextPosition < file.bioTotalLength) {
      let line = 0
      let position = file.bioTextPosition
      while (position >= file.bioLine[line]!.length) position -= file.bioLine[line++]!.length

      const window = file.bioLineEntry[line]!
      GadgetStaticTextSetText(window, GadgetStaticTextGetText(window) + file.bioLine[line]![position])
      file.bioTextPosition++
      ret = true
    }
  }

  return ret
}

/** init the challenge mode menu */
export function ChallengeMenuInit(layout: WindowLayout, userData: unknown): void {
  if (!G.TheChallengeGameInfo) G.TheChallengeGameInfo = new SkirmishGameInfo()

  G.TheChallengeGameInfo.init()
  G.TheChallengeGameInfo.clearSlotList()
  G.TheChallengeGameInfo.reset()
  G.TheChallengeGameInfo.enterGame()

  G.TheShell!.showShellMap(true)

  // init window ids and pointers
  const TheWindowManager = G.TheWindowManager!
  const parentMenu = file.parentMenu = TheWindowManager.winGetWindowFromId(null, NAMEKEY('ChallengeMenu.wnd:ParentChallengeMenu'))
  const find = (name: string): GameWindow | null => TheWindowManager.winGetWindowFromId(parentMenu, NAMEKEY(name))
  file.buttonPlayID = NAMEKEY('ChallengeMenu.wnd:ButtonPlay')
  file.buttonPlay = TheWindowManager.winGetWindowFromId(parentMenu, file.buttonPlayID)
  file.buttonBackID = NAMEKEY('ChallengeMenu.wnd:ButtonBack')
  file.buttonBack = TheWindowManager.winGetWindowFromId(parentMenu, file.buttonBackID)
  file.bioPortrait = find('ChallengeMenu.wnd:BioPortrait')
  file.bioLineEntry[0] = find('ChallengeMenu.wnd:BioNameEntry')
  file.bioLineEntry[1] = find('ChallengeMenu.wnd:BioDOBEntry')
  file.bioLineEntry[2] = find('ChallengeMenu.wnd:BioBirthplaceEntry')
  file.bioLineEntry[3] = find('ChallengeMenu.wnd:BioStrategyEntry')
  file.bioParent = find('ChallengeMenu.wnd:GeneralsBioParent')

  for (let i = 0; i < NUM_GENERALS; i++) {
    file.buttonGeneralPositionID[i] = NAMEKEY(`ChallengeMenu.wnd:GeneralPosition${i}`)
    file.buttonGeneralPosition[i] = TheWindowManager.winGetWindowFromId(parentMenu, file.buttonGeneralPositionID[i]!)

    // start all buttons hidden, then expose them later if there is a general for this spot
    file.buttonGeneralPosition[i]!.winHide(true)
  }

  // set defaults
  file.bioParent!.winHide(true)
  file.buttonPlay!.winHide(true)
  file.isAutoSelecting = false
  setEnabledButtons()

  // show menu
  layout.hide(false)

  // set keyboard focus to main parent
  TheWindowManager.winSetFocus(parentMenu)
  file.justEntered = true
  file.initialGadgetDelay = 2
  const winGadgetParent = TheWindowManager.winGetWindowFromId(null, NAMEKEY('ChallengeMenu.wnd:GadgetParent'))
  if (winGadgetParent) winGadgetParent.winHide(true)
  file.isShuttingDown = false

  if (!file.wndVideoManager) file.wndVideoManager = new WindowVideoManager()
  file.wndVideoManager.init()

  file.lastSelectionSound = 0
  file.lastPreviewSound = 0
  file.hasPlayedIntroAudio = false
}

/** update the challenge mode menu */
export function ChallengeMenuUpdate(layout: WindowLayout, userData: unknown): void {
  if (file.justEntered) {
    if (file.initialGadgetDelay === 1) {
      G.TheTransitionHandler!.setGroup('ChallengeMenuFade')

      file.initialGadgetDelay = 2
      file.justEntered = false
    } else {
      file.initialGadgetDelay--
    }
  }

  // delay the voice for N updates after the transition is done
  if (!file.hasPlayedIntroAudio && G.TheTransitionHandler!.isFinished()) {
    file.introAudioMagicNumber++
    if (file.introAudioMagicNumber === 10) {
      // "Choose your general."
      G.TheAudio!.addAudioEvent(new AudioEventRTS('Taunts_GCAnnouncer01'))
      file.hasPlayedIntroAudio = true
    }
  }

  updateBio(TELETYPE_SKIP)

  if (file.isShuttingDown && G.TheShell!.isAnimFinished() && G.TheTransitionHandler!.isFinished()) {
    G.TheShell!.shutdownComplete(layout)
  }

  if (file.wndVideoManager) file.wndVideoManager.update()
}

/** shutdown the challenge mode menu */
export function ChallengeMenuShutdown(layout: WindowLayout, userData: Ref<boolean>): void {
  if (file.wndVideoManager) file.wndVideoManager.destroy()
  file.wndVideoManager = null

  file.lastButtonIndex = -1

  if (userData.value) {
    layout.hide(true)
    G.TheShell!.shutdownComplete(layout)
    return
  }

  G.TheTransitionHandler!.reverse('ChallengeMenuFade')
  file.isShuttingDown = true

  if (G.TheChallengeGameInfo) G.TheChallengeGameInfo.destroy()
  G.TheChallengeGameInfo = null

  G.TheAudio!.removeAudioEvent(file.lastSelectionSound)
  G.TheAudio!.removeAudioEvent(file.lastPreviewSound)
  file.lastSelectionSound = 0
  file.lastPreviewSound = 0
  file.introAudioMagicNumber = 0
}

/** challenge mode menu input callback */
export function ChallengeMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the back/exit button
    if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonBack, file.buttonBackID)

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** challenge mode menu window system callback */
export function ChallengeMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_MOUSE_ENTERING: {
      // preview the bio for this position
      const buttonIndex = findPositionButton((mData1 as GameWindow).winGetWindowId())
      if (buttonIndex !== -1 && buttonIndex !== file.lastButtonIndex) {
        setGeneralBio(buttonIndex)

        // special sound for Harvard
        G.TheAudio!.addAudioEvent(new AudioEventRTS('GUILogoMouseOver'))

        file.lastHilitedIndex = buttonIndex
      }
      break
    }

    case GadgetGameMessage.GBM_MOUSE_LEAVING: {
      // set the bio back to the selected one
      const buttonIndex = findPositionButton((mData1 as GameWindow).winGetWindowId())
      if (buttonIndex !== -1 && buttonIndex !== file.lastButtonIndex) setGeneralBio(file.lastButtonIndex)
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      // we don't need to handle these
      if (file.isAutoSelecting) {
        file.isAutoSelecting = false
        break
      }

      const buttonIndex = findPositionButton(controlID)
      if (buttonIndex !== -1) {
        // partial radio button behavior (I'm not using actual radio buttons
        // because it limits options on how the interface can work, which is a
        // bad thing when the design is constantly in flux.)
        // ...basically this just makes you have exactly one button selected
        // once the first choice has been made.
        if (file.lastButtonIndex !== -1) {
          file.isAutoSelecting = true
          const lastControl = G.TheWindowManager!.winGetWindowFromId(null, file.buttonGeneralPositionID[file.lastButtonIndex]!)
          GadgetCheckBoxToggle(lastControl)
        }

        // play audio to indicate selection
        G.TheAudio!.removeAudioEvent(file.lastSelectionSound)
        G.TheAudio!.removeAudioEvent(file.lastPreviewSound)
        const generals = G.TheChallengeGenerals!.getChallengeGenerals()
        file.lastPreviewSound = G.TheAudio!.addAudioEvent(new AudioEventRTS(generals[buttonIndex]!.getPreviewSound()))

        file.lastButtonIndex = buttonIndex

        file.buttonPlay!.winHide(false)
      } else if (controlID === file.buttonPlayID) {
        // If this is NULL, then we must be on the way back out of this menu.
        // Don't crash, just eat the button click message.
        if (G.TheChallengeGameInfo === null) return MSG_HANDLED

        setGeneralCampaign(file.lastButtonIndex)
        G.TheWritableGlobalData!.m_pendingFile = G.TheCampaignManager!.getCurrentMap()
        G.TheChallengeGameInfo.setMap(G.TheCampaignManager!.getCurrentMap())

        // turn off the last button so the screen will be pristine when the user returns
        file.isAutoSelecting = true
        const lastControl = G.TheWindowManager!.winGetWindowFromId(null, file.buttonGeneralPositionID[file.lastButtonIndex]!)
        GadgetCheckBoxSetChecked(lastControl, false)
        file.lastButtonIndex = -1

        if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData()

        // If the campaign has been reset, so has the campaign difficulty.  Restore it, just in case.
        if (G.TheChallengeGenerals) {
          G.TheCampaignManager!.setGameDifficulty(G.TheChallengeGenerals.getCurrentDifficulty())
          G.TheScriptEngine!.setGlobalDifficulty(G.TheChallengeGenerals.getCurrentDifficulty())
        }

        // put a request in the message stream for a new game
        const newGame = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
        newGame.appendIntegerArgument(GAME_SINGLE_PLAYER)
        newGame.appendIntegerArgument(G.TheCampaignManager!.getGameDifficulty())
        newGame.appendIntegerArgument(G.TheCampaignManager!.getRankPoints())

        // Added so that, even though a ChallengeGame is really a SkirmishGame in SinglePlayerGame's clothing,
        // GameEngine will still apply the default "FRAME CAP" as it does during "Solo Missions."
        newGame.appendIntegerArgument(LOGICFRAMES_PER_SECOND) // FPS limit

        InitRandom(0)
      } else if (controlID === file.buttonBackID) {
        G.TheShell!.pop()
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
