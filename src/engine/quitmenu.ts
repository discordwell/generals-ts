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

// Translated to TypeScript and changed: QuitMenu.cpp, and what GUICallbacks.h declares of it.
//
// Of the reference: a mission of the Generals Challenge that is begun anew gets its player back when the slot is gone, and destroyQuitMenu() tells TheInGameUI that the menu is no longer there.

import {
  G, GadgetButtonSetText, GadgetGameMessage, GameMessage_Type, GameSlot, type GameWindow, GameWindowMessage, HideDiplomacy, HideInGameChat, InitRandom, MessageBoxYesNo, Mouse_MouseCursor,
  NameKeyType, QuitMessageBoxYesNo, RecorderModeType, SkirmishGameInfo, SlotState, type WindowLayout, type WindowMsgData, WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const QuitMenuFile = {
  quitMenuLayout: null as WindowLayout | null,
  fullQuitMenuLayout: null as WindowLayout | null,
  noSaveLoadQuitMenuLayout: null as WindowLayout | null,

  isVisible: false,

  quitConfirmationWindow: null as GameWindow | null,

  saveLoadMenuLayout: null as WindowLayout | null,

  buttonRestartWin: null as GameWindow | null,
  buttonSaveLoadWin: null as GameWindow | null,
  buttonOptionsWin: null as GameWindow | null,
  buttonExitWin: null as GameWindow | null,

  buttonExit: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonRestart: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonReturn: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonOptions: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSaveLoad: NameKeyType.NAMEKEY_INVALID as NameKeyType,
}
const file = QuitMenuFile

const nameToKey = (name: string): NameKeyType => G.TheNameKeyGenerator!.nameToKey(name)
const windowOf = (id: NameKeyType): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(null, id)

function initGadgetsFullQuit(): void {
  file.buttonExit = nameToKey('QuitMenu.wnd:ButtonExit')
  file.buttonRestart = nameToKey('QuitMenu.wnd:ButtonRestart')
  file.buttonReturn = nameToKey('QuitMenu.wnd:ButtonReturn')
  file.buttonOptions = nameToKey('QuitMenu.wnd:ButtonOptions')
  file.buttonSaveLoad = nameToKey('QuitMenu.wnd:ButtonSaveLoad')

  file.buttonRestartWin = windowOf(file.buttonRestart)
  file.buttonSaveLoadWin = windowOf(file.buttonSaveLoad)
  file.buttonOptionsWin = windowOf(file.buttonOptions)
  file.buttonExitWin = windowOf(file.buttonExit)
}

function initGadgetsNoSaveQuit(): void {
  file.buttonExit = nameToKey('QuitNoSave.wnd:ButtonExit')
  file.buttonRestart = nameToKey('QuitNoSave.wnd:ButtonRestart')
  file.buttonReturn = nameToKey('QuitNoSave.wnd:ButtonReturn')
  file.buttonOptions = nameToKey('QuitNoSave.wnd:ButtonOptions')
  file.buttonSaveLoad = NameKeyType.NAMEKEY_INVALID

  file.buttonRestartWin = windowOf(file.buttonRestart)
  file.buttonOptionsWin = windowOf(file.buttonOptions)
  file.buttonSaveLoadWin = null
  file.buttonExitWin = windowOf(file.buttonExit)
}

export function destroyQuitMenu(): void {
  // destroy the quit menu
  file.quitConfirmationWindow = null
  if (file.fullQuitMenuLayout) {
    file.fullQuitMenuLayout.destroyWindows()
    file.fullQuitMenuLayout.destroy()
  }
  file.fullQuitMenuLayout = null
  if (file.noSaveLoadQuitMenuLayout) {
    file.noSaveLoadQuitMenuLayout.destroyWindows()
    file.noSaveLoadQuitMenuLayout.destroy()
  }
  file.noSaveLoadQuitMenuLayout = null
  file.quitMenuLayout = null
  file.isVisible = false
  G.TheInGameUI!.setQuitMenuVisible(false)
}

/** quits the program */
function exitQuitMenu(): void {
  // destroy the quit menu
  destroyQuitMenu()

  // clear out all the game data
  if (G.TheGameLogic!.isInMultiplayerGame() && !G.TheGameLogic!.isInSkirmishGame() && !G.TheGameInfo!.isSandbox()) {
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_SELF_DESTRUCT)
    msg.appendBooleanArgument(true)
  }
  G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
  if (!G.TheGameLogic!.isInMultiplayerGame()) G.TheGameLogic!.setGamePaused(false)
  G.TheInGameUI!.setClientQuiet(true)
}

function noExitQuitMenu(): void {
  file.quitConfirmationWindow = null
}

/** Nobody calls it since the button for it is gone. */
export function quitToDesktopQuitMenu(): void {
  // destroy the quit menu
  destroyQuitMenu()

  if (G.TheGameLogic!.isInGame()) {
    if (G.TheRecorder!.getMode() === RecorderModeType.RECORDERMODETYPE_RECORD) G.TheRecorder!.stopRecording()
    G.TheGameLogic!.clearGameData()
  }
  G.TheGameEngine!.setQuitting(true)
  G.TheInGameUI!.setClientQuiet(true)
}

function surrenderQuitMenu(): void {
  // destroy the quit menu
  destroyQuitMenu()

  if (G.TheVictoryConditions!.isLocalAlliedVictory()) return

  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_SELF_DESTRUCT)
  msg.appendBooleanArgument(true)

  G.TheInGameUI!.setClientQuiet(true)
}

function restartMissionMenu(): void {
  // destroy the quit menu
  destroyQuitMenu()

  const gameMode = G.TheGameLogic!.getGameMode()
  let mapName = G.TheWritableGlobalData!.m_mapName

  //
  // if the map name was from a save game it will have "Save/" at the front of it,
  // we want to go back to the original pristine map string for the map name when restarting
  //
  if (G.TheGameState!.isInSaveDirectory(mapName)) mapName = G.TheGameState!.getPristineMapName()

  // End the current game
  const replayFile = G.TheRecorder!.getCurrentReplayFilename()
  if (G.TheRecorder!.getMode() === RecorderModeType.RECORDERMODETYPE_RECORD) G.TheRecorder!.stopRecording()

  const rankPointsStartedWith = G.TheGameLogic!.getRankPointsToAddAtGameStart() // must write down before reset
  const diff = G.TheScriptEngine!.getGlobalDifficulty()
  const fps = G.TheGameEngine!.getFramesPerSecondLimit()

  G.TheGameLogic!.clearGameData(false)
  G.TheGameEngine!.setQuitting(false)

  if (G.TheCampaignManager?.getCurrentCampaign()?.isChallengeCampaign() && !G.TheChallengeGameInfo?.getConstSlot(0)!.isOccupied()) {
    const info = (G.TheChallengeGameInfo ??= new SkirmishGameInfo())
    info.init()
    info.clearSlotList()
    info.reset()
    info.enterGame()
    info.setMap(mapName)

    const templateNum = G.TheChallengeGenerals ? G.TheChallengeGenerals.getCurrentPlayerTemplateNum() : 0
    const playerTemplate = G.ThePlayerTemplateStore!.getNthPlayerTemplate(templateNum)
    const slot = new GameSlot()
    slot.setState(SlotState.SLOT_PLAYER, playerTemplate ? playerTemplate.getDisplayName() : '')
    slot.setPlayerTemplate(templateNum)
    info.setSlot(0, slot)
  }

  if (replayFile !== '') {
    G.TheRecorder!.playbackFile(replayFile)
  } else {
    // send a message to the logic for a new game
    G.TheWritableGlobalData!.m_pendingFile = mapName
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
    msg.appendIntegerArgument(gameMode)
    msg.appendIntegerArgument(diff)
    msg.appendIntegerArgument(rankPointsStartedWith)
    msg.appendIntegerArgument(fps)
    InitRandom(0)
  }
  G.TheInGameUI!.setClientQuiet(true)
}

export function HideQuitMenu(): void {
  // Note: This is called as a safety a lot, without checking for the prescence of the quit menu.
  // So don't do anything that counts on that menu actually being here.
  if (!file.isVisible) return
  if (file.quitMenuLayout && file.quitMenuLayout === file.noSaveLoadQuitMenuLayout) G.TheTransitionHandler!.reverse('QuitNoSaveBack')
  else if (file.quitMenuLayout && file.quitMenuLayout === file.fullQuitMenuLayout) G.TheTransitionHandler!.reverse('QuitFullBack')

  G.TheInGameUI!.setQuitMenuVisible(false)
  file.isVisible = false
  if (file.quitConfirmationWindow) G.TheWindowManager!.winDestroy(file.quitConfirmationWindow)
  file.quitConfirmationWindow = null
  if (!G.TheGameLogic!.isInMultiplayerGame()) G.TheGameLogic!.setGamePaused(false)
}

/** Toggle visibility of the quit menu */
export function ToggleQuitMenu(): void {
  const TheGameLogic = G.TheGameLogic!
  const TheWindowManager = G.TheWindowManager!
  const TheTransitionHandler = G.TheTransitionHandler!

  if (TheGameLogic.isIntroMoviePlaying() || TheGameLogic.isLoadingMap() || G.TheScriptEngine!.isGameEnding()) return

  // BGC- If we are currently in the disconnect screen, don't let the quit menu come up.
  if (G.TheDisconnectMenu !== null) {
    if (G.TheDisconnectMenu.isScreenVisible() === true) return
  }

  // BGC- this is kind of hackish, but its the safest way to do it I think.
  // Basically we're seeing if either the save/load window or the options window is up
  // and if one of them is, we quit out of them rather than toggle the quit menu.
  const optLayout = G.TheShell!.getOptionsLayout(false)
  if (optLayout !== null) {
    const optionsParent = optLayout.getFirstWindow()
    const optionsBack = TheWindowManager.winGetWindowFromId(optionsParent, nameToKey('OptionsMenu.wnd:ButtonBack'))
    TheWindowManager.winSendSystemMsg(optionsParent, GadgetGameMessage.GBM_SELECTED, optionsBack, 0)
    return
  }
  if (file.saveLoadMenuLayout !== null && file.saveLoadMenuLayout.isHidden() === false) {
    const saveLoadParent = file.saveLoadMenuLayout.getFirstWindow()
    const saveLoadBack = TheWindowManager.winGetWindowFromId(saveLoadParent, nameToKey('PopupSaveLoad.wnd:ButtonBack'))
    TheWindowManager.winSendSystemMsg(saveLoadParent, GadgetGameMessage.GBM_SELECTED, saveLoadBack, 0)
    file.saveLoadMenuLayout = null
    return
  }

  if (file.isVisible && file.quitMenuLayout) {
    // if we're visable hide our quit menu
    file.isVisible = false

    // Bug: When Toggling the quit menu off, the quit confirmation should also go away
    if (file.quitConfirmationWindow) TheWindowManager.winDestroy(file.quitConfirmationWindow)
    file.quitConfirmationWindow = null

    if (!TheGameLogic.isInMultiplayerGame()) TheGameLogic.setGamePaused(false)
    if (file.quitMenuLayout === file.noSaveLoadQuitMenuLayout) TheTransitionHandler.reverse('QuitNoSaveBack')
    else if (file.quitMenuLayout === file.fullQuitMenuLayout) TheTransitionHandler.reverse('QuitFullBack')
  } else {
    // Added to compensate for the quit confirmation window pop-up
    G.TheMouse!.setCursor(Mouse_MouseCursor.ARROW)

    G.TheControlBar!.hidePurchaseScience()
    if (TheGameLogic.isInMultiplayerGame() || TheGameLogic.isInReplayGame()) {
      // we don't want to show the save load button.
      if (!file.noSaveLoadQuitMenuLayout) file.noSaveLoadQuitMenuLayout = TheWindowManager.winCreateLayout('Menus/QuitNoSave.wnd')
      file.quitMenuLayout = file.noSaveLoadQuitMenuLayout
      initGadgetsNoSaveQuit()
      TheTransitionHandler.remove('QuitNoSave')
      TheTransitionHandler.setGroup('QuitNoSave')
    } else {
      if (!file.fullQuitMenuLayout) file.fullQuitMenuLayout = TheWindowManager.winCreateLayout('Menus/QuitMenu.wnd')
      file.quitMenuLayout = file.fullQuitMenuLayout
      initGadgetsFullQuit()
      TheTransitionHandler.remove('QuitFull')
      TheTransitionHandler.setGroup('QuitFull')
    }

    // load the quit menu from the layout file if needed
    if (file.quitMenuLayout === null) {
      file.isVisible = false
      G.TheInGameUI!.setQuitMenuVisible(false)
      return
    }

    const { buttonSaveLoadWin, buttonOptionsWin, buttonRestartWin, buttonExitWin } = file

    // if we are watching a cinematic, we need to disable the save/load button
    // because the save load window doesn't fit in the screen in letterbox mode.
    if (G.TheInGameUI!.getInputEnabled() === false) {
      if (buttonSaveLoadWin) buttonSaveLoadWin.winEnable(false)
      buttonOptionsWin!.winEnable(false)
    } else if (buttonSaveLoadWin) {
      buttonSaveLoadWin.winEnable(true)
      buttonOptionsWin!.winEnable(true)
    }

    // Disable the restart, load, save, etc buttons in network games
    if (TheGameLogic.isInMultiplayerGame() || TheGameLogic.isInSkirmishGame()) {
      buttonRestartWin!.winEnable(true)
      if (TheGameLogic.isInSkirmishGame() === false) GadgetButtonSetText(buttonRestartWin, G.TheGameText!.fetch('GUI:Surrender'))

      if (TheGameLogic.isInSkirmishGame() === true) TheGameLogic.setGamePaused(true)

      if ((!G.ThePlayerList!.getLocalPlayer()!.isPlayerActive() || G.TheVictoryConditions!.isLocalAlliedVictory()) && TheGameLogic.isInSkirmishGame() === false) {
        buttonRestartWin!.winEnable(false) // can't surrender when you're dead
      }
    } else {
      buttonRestartWin!.winEnable(true)
      if (!TheGameLogic.isInReplayGame()) {
        GadgetButtonSetText(buttonRestartWin, G.TheGameText!.fetch('GUI:RestartMission'))
        GadgetButtonSetText(buttonExitWin, G.TheGameText!.fetch('GUI:ExitMission'))
      }
      // if we're not in a multiplayer game, pause the game
      TheGameLogic.setGamePaused(true)
    }

    if (file.quitConfirmationWindow) TheWindowManager.winDestroy(file.quitConfirmationWindow)
    file.quitConfirmationWindow = null
    HideDiplomacy()
    HideInGameChat()
    G.TheControlBar!.hidePurchaseScience()
    file.isVisible = true
  }

  G.TheInGameUI!.setQuitMenuVisible(file.isVisible)
}

/** Quit menu window system callback */
export function QuitMenuSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      const fetch = (label: string): string => G.TheGameText!.fetch(label)

      if (controlID === file.buttonSaveLoad) {
        const layout = (file.saveLoadMenuLayout = G.TheShell!.getSaveLoadMenuLayout())
        layout!.runInit()
        layout!.hide(false)
        layout!.bringForward()
      } else if (controlID === file.buttonExit) {
        file.quitConfirmationWindow = QuitMessageBoxYesNo(fetch('GUI:QuitPopupTitle'), fetch('GUI:QuitPopupMessage'), exitQuitMenu, noExitQuitMenu)
      } else if (controlID === file.buttonReturn) {
        // hide this menu
        ToggleQuitMenu()
      } else if (file.buttonOptions === controlID) {
        const optLayout = G.TheShell!.getOptionsLayout(true)
        optLayout!.runInit()
        optLayout!.hide(false)
        optLayout!.bringForward()
      } else if (controlID === file.buttonRestart) {
        if (G.TheGameLogic!.isInMultiplayerGame()) {
          // we really want to surrender
          file.quitConfirmationWindow = MessageBoxYesNo(fetch('GUI:SurrenderConfirmationTitle'), fetch('GUI:SurrenderConfirmation'), surrenderQuitMenu, noExitQuitMenu)
        } else {
          // we really want to restart
          file.quitConfirmationWindow = MessageBoxYesNo(fetch('GUI:RestartConfirmationTitle'), fetch('GUI:RestartConfirmation'), restartMissionMenu, noExitQuitMenu)
        }
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
