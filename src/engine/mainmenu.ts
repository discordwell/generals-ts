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

// Translated to TypeScript and changed: MainMenu.cpp.
//
// Left out: what belongs to GameSpy, whose button leads to the list of rooms of our own (wollobbymenu.ts), and to the download of patches; the question for the CD, as in the reference.

import {
  G, GAME_SINGLE_PLAYER, GadgetGameMessage, GameDifficulty, GameMessage_Type, type GameWindow, GameWindowMessage, InitRandom, LANRoomFile, MSG_BOX_CANCEL, MSG_BOX_OK, MessageBoxOk, NAMEKEY,
  NameKeyType, OptionPreferences, OptionsMenuFile, QuitMessageBoxYesNo, type Ref, SHELL_SCRIPT_HOOK_MAIN_MENU_EXIT_HIGHLIGHTED, SHELL_SCRIPT_HOOK_MAIN_MENU_EXIT_SELECTED,
  SHELL_SCRIPT_HOOK_MAIN_MENU_EXIT_UNHIGHLIGHTED, SHELL_SCRIPT_HOOK_MAIN_MENU_NETWORK_SELECTED, SHELL_SCRIPT_HOOK_MAIN_MENU_ONLINE_SELECTED, SHELL_SCRIPT_HOOK_MAIN_MENU_OPTIONS_HIGHLIGHTED, SHELL_SCRIPT_HOOK_MAIN_MENU_OPTIONS_SELECTED,
  SHELL_SCRIPT_HOOK_MAIN_MENU_OPTIONS_UNHIGHLIGHTED, SHELL_SCRIPT_HOOK_MAIN_MENU_SKIRMISH_SELECTED, ScoreScreenFile, Shell, TheShellHookNames, type WindowLayout, WindowMsgHandledType, RTS, enterRoom,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const DROPDOWN_SINGLE = 1
const DROPDOWN_MULTIPLAYER = 2
const DROPDOWN_MAIN = 3
const DROPDOWN_LOADREPLAY = 4
const DROPDOWN_DIFFICULTY = 5
const DROPDOWN_COUNT = 6

const SHOW_NONE = 0
const SHOW_TRAINING = 1
const SHOW_USA = 2
const SHOW_GLA = 3
const SHOW_CHINA = 4
const SHOW_SKIRMISH = 5

/** Where the question about a new resolution stands. */
const CORNER = 10

const invalid = (): NameKeyType => NameKeyType.NAMEKEY_INVALID

export const MainMenuFile = {
  campaignSelected: false,

  // window ids
  skirmishID: invalid(),
  buttonCustomMissionID: invalid(),
  optionsID: invalid(),
  exitID: invalid(),
  worldBuilderID: invalid(),
  buttonChallengeID: invalid(),
  buttonUSAID: invalid(),
  buttonGLAID: invalid(),
  buttonChinaID: invalid(),
  buttonSinglePlayerID: invalid(),
  buttonMultiPlayerID: invalid(),
  buttonOnlineID: invalid(),
  buttonNetworkID: invalid(),
  buttonMultiBackID: invalid(),
  buttonSingleBackID: invalid(),
  buttonLoadReplayBackID: invalid(),
  buttonReplayID: invalid(),
  buttonLoadReplayID: invalid(),
  buttonLoadID: invalid(),
  buttonCreditsID: invalid(),
  buttonEasyID: invalid(),
  buttonMediumID: invalid(),
  buttonHardID: invalid(),
  buttonDiffBackID: invalid(),

  // window pointers
  parentMainMenu: null as GameWindow | null,
  dropDownWindows: new Array<GameWindow | null>(DROPDOWN_COUNT).fill(null),

  buttonPushed: false,
  isShuttingDown: false,
  startGame: false,
  initialGadgetDelay: 210,

  notShown: true,
  FirstTimeRunningTheGame: true,

  showLogo: false,
  showSide: SHOW_NONE,
  justEntered: false,
  launchChallengeMenu: false,

  dontAllowTransitions: false,

  /** The variables that MainMenuInput keeps to itself. They get their values at the first call. */
  mousePosX: null as number | null,
  mousePosY: 0,
}
const file = MainMenuFile

/** What stands behind a faction in the menu: the transition of its logo, the end of the names of the others, and its window. */
const sides: { [side: number]: { logo: string, name: string, window: string } } = {
  [SHOW_TRAINING]: { logo: 'MainMenuFactionTraining', name: 'Training', window: 'MainMenu.wnd:WinFactionTraining' },
  [SHOW_USA]: { logo: 'MainMenuFactionUS', name: 'US', window: 'MainMenu.wnd:WinFactionUS' },
  [SHOW_GLA]: { logo: 'MainMenuFactionGLA', name: 'GLA', window: 'MainMenu.wnd:WinFactionGLA' },
  [SHOW_CHINA]: { logo: 'MainMenuFactionChina', name: 'China', window: 'MainMenu.wnd:WinFactionChina' },
  [SHOW_SKIRMISH]: { logo: 'MainMenuFactionSkirmish', name: 'Skirmish', window: 'MainMenu.wnd:WinFactionSkirmish' },
}

const find = (name: string): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(file.parentMainMenu, NAMEKEY(name))

const signal = (hook: number): void => G.TheScriptEngine!.signalUIInteract(TheShellHookNames[hook]!)

function showSelectiveButtons(show: number): void {
  find('MainMenu.wnd:ButtonUSARecentSave')!.winHide(show !== SHOW_USA)
  find('MainMenu.wnd:ButtonUSALoadGame')!.winHide(show !== SHOW_USA)
  find('MainMenu.wnd:ButtonGLARecentSave')!.winHide(show !== SHOW_GLA)
  find('MainMenu.wnd:ButtonGLALoadGame')!.winHide(show !== SHOW_GLA)
  find('MainMenu.wnd:ButtonChinaRecentSave')!.winHide(show !== SHOW_CHINA)
  find('MainMenu.wnd:ButtonChinaLoadGame')!.winHide(show !== SHOW_CHINA)
}

function quitCallback(): void {
  file.buttonPushed = true
  signal(SHELL_SCRIPT_HOOK_MAIN_MENU_EXIT_SELECTED)
  G.TheShell!.pop()
  G.TheGameEngine!.setQuitting(true)

  if (G.TheGameLogic!.isInGame()) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
}

export function setupGameStart(mapName: string, diff: GameDifficulty): void {
  G.TheCampaignManager!.setGameDifficulty(diff)

  if (file.launchChallengeMenu) {
    if (G.TheChallengeGenerals) G.TheChallengeGenerals.setCurrentDifficulty(diff)

    file.campaignSelected = true
    G.TheShell!.push('Menus/ChallengeMenu.wnd')
    G.TheTransitionHandler!.reverse('MainMenuDifficultyMenuTraining')
  } else {
    file.startGame = true
    G.TheWritableGlobalData!.m_pendingFile = mapName
    G.TheShell!.reverseAnimatewindow()
    G.TheTransitionHandler!.setGroup('FadeWholeScreen')
  }
}

export function prepareCampaignGame(diff: GameDifficulty): void {
  file.dontAllowTransitions = true
  const pref = new OptionPreferences()
  pref.setCampaignDifficulty(diff)
  pref.write()
  G.TheScriptEngine!.setGlobalDifficulty(diff)

  file.buttonPushed = false
  G.TheTransitionHandler!.reverse('MainMenuDifficultyMenuBack')
  setupGameStart(G.TheCampaignManager!.getCurrentMap(), diff)
}

function doGameStart(): void {
  file.startGame = false

  if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData()

  // send a message to the logic for a new game
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
  msg.appendIntegerArgument(GAME_SINGLE_PLAYER)
  msg.appendIntegerArgument(G.TheCampaignManager!.getGameDifficulty())
  msg.appendIntegerArgument(G.TheCampaignManager!.getRankPoints())
  InitRandom(0)

  file.isShuttingDown = true
}

/** This is called when a shutdown is complete for this menu */
function shutdownComplete(layout: WindowLayout): void {
  file.isShuttingDown = false

  // hide the layout
  layout.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

export function initialHide(): void {
  find('MainMenu.wnd:WinGrowMarker')?.winHide(true)
  for (const { window } of Object.values(sides)) {
    find(window)?.winHide(true)
    find(window + 'Small')?.winHide(true)
    find(window + 'Medium')?.winHide(true)
  }
}

/** Initialize the main menu */
export function MainMenuInit(layout: WindowLayout, userData: unknown): void {
  const TheWindowManager = G.TheWindowManager!
  G.TheWritableGlobalData!.m_breakTheMovie = false

  G.TheShell!.showShellMap(true)
  G.TheMouse!.setVisibility(true)
  file.buttonPushed = false
  file.isShuttingDown = false
  file.startGame = false

  // get ids for our windows
  file.skirmishID = NAMEKEY('MainMenu.wnd:ButtonSkirmish')
  file.buttonCustomMissionID = NAMEKEY('MainMenu.wnd:ButtonCustomMission')
  file.optionsID = NAMEKEY('MainMenu.wnd:ButtonOptions')
  file.exitID = NAMEKEY('MainMenu.wnd:ButtonExit')
  file.worldBuilderID = NAMEKEY('MainMenu.wnd:ButtonWorldBuilder')
  file.buttonChallengeID = NAMEKEY(RTS.GENERALS ? 'MainMenu.wnd:ButtonTRAINING' : 'MainMenu.wnd:ButtonChallenge')
  file.buttonUSAID = NAMEKEY('MainMenu.wnd:ButtonUSA')
  file.buttonGLAID = NAMEKEY('MainMenu.wnd:ButtonGLA')
  file.buttonChinaID = NAMEKEY('MainMenu.wnd:ButtonChina')
  file.buttonSinglePlayerID = NAMEKEY('MainMenu.wnd:ButtonSinglePlayer')
  file.buttonMultiPlayerID = NAMEKEY('MainMenu.wnd:ButtonMultiplayer')
  file.buttonOnlineID = NAMEKEY('MainMenu.wnd:ButtonOnline')
  file.buttonNetworkID = NAMEKEY('MainMenu.wnd:ButtonNetwork')
  file.buttonMultiBackID = NAMEKEY('MainMenu.wnd:ButtonMultiBack')
  file.buttonSingleBackID = NAMEKEY('MainMenu.wnd:ButtonSingleBack')
  file.buttonLoadReplayBackID = NAMEKEY('MainMenu.wnd:ButtonLoadReplayBack')
  file.buttonReplayID = NAMEKEY('MainMenu.wnd:ButtonReplay')
  file.buttonLoadReplayID = NAMEKEY('MainMenu.wnd:ButtonLoadReplay')
  file.buttonLoadID = NAMEKEY('MainMenu.wnd:ButtonLoadGame')
  file.buttonCreditsID = NAMEKEY('MainMenu.wnd:ButtonCredits')

  file.buttonEasyID = NAMEKEY('MainMenu.wnd:ButtonEasy')
  file.buttonMediumID = NAMEKEY('MainMenu.wnd:ButtonMedium')
  file.buttonHardID = NAMEKEY('MainMenu.wnd:ButtonHard')
  file.buttonDiffBackID = NAMEKEY('MainMenu.wnd:ButtonDiffBack')

  // get pointers to the windows
  const parentMainMenu = file.parentMainMenu = TheWindowManager.winGetWindowFromId(null, NAMEKEY('MainMenu.wnd:MainMenuParent'))

  // not every page has a relay, and not every relay a list of its rooms
  find('MainMenu.wnd:ButtonOnline')?.winEnable(LANRoomFile.look !== null)
  find('MainMenu.wnd:ButtonNetwork')?.winEnable(LANRoomFile.enter !== null)

  file.dropDownWindows[DROPDOWN_SINGLE] = find('MainMenu.wnd:MapBorder')
  file.dropDownWindows[DROPDOWN_MULTIPLAYER] = find('MainMenu.wnd:MapBorder1')
  file.dropDownWindows[DROPDOWN_MAIN] = find('MainMenu.wnd:MapBorder2')
  file.dropDownWindows[DROPDOWN_LOADREPLAY] = find('MainMenu.wnd:MapBorder3')
  file.dropDownWindows[DROPDOWN_DIFFICULTY] = find('MainMenu.wnd:MapBorder4')
  for (let i = 1; i < DROPDOWN_COUNT; ++i) file.dropDownWindows[i]!.winHide(true)

  initialHide()

  showSelectiveButtons(SHOW_NONE)

  layout.hide(false)

  if (G.TheMapCache) G.TheMapCache.updateCache()

  G.TheShell!.loadScheme('MainMenu')

  const rule = find('MainMenu.wnd:MainMenuRuler')
  if (rule) rule.winHide(true)
  file.campaignSelected = false
  if (file.FirstTimeRunningTheGame) {
    G.TheMouse!.setVisibility(false)

    G.TheTransitionHandler!.reverse('FadeWholeScreen')
    file.FirstTimeRunningTheGame = false
  } else {
    file.justEntered = true
    file.initialGadgetDelay = 2
    if (rule) rule.winHide(false)
  }

  layout.bringForward()
  // set keyboard focus to main parent
  TheWindowManager.winSetFocus(parentMainMenu)
}

/** Main menu shutdown method */
export function MainMenuShutdown(layout: WindowLayout, userData: Ref<boolean>): void {
  if (!file.startGame) file.isShuttingDown = true

  // if we are shutting down for an immediate pop, skip the animations
  if (userData.value) {
    shutdownComplete(layout)
    return
  }

  if (!file.startGame) G.TheShell!.reverseAnimatewindow()
}

/** Keep new settings and bail with setting the display changed flag set to off */
function AcceptResolution(): void {
  OptionsMenuFile.dispChanged = false
}

/** Revert back to old resolution and reset all necessary parts of the shell */
function DeclineResolution(): void {
  const { xRes, yRes, bitDepth, windowed } = OptionsMenuFile.oldDispSettings
  if (!G.TheDisplay!.setDisplayMode(xRes, yRes, bitDepth, windowed)) return

  OptionsMenuFile.dispChanged = false

  G.TheWritableGlobalData!.m_xResolution = xRes
  G.TheWritableGlobalData!.m_yResolution = yRes

  G.TheHeaderTemplateManager!.headerNotifyResolutionChange()
  G.TheMouse!.mouseNotifyResolutionChange()

  const optionPref = new OptionPreferences()
  if (OptionsMenuFile.hadResolution) optionPref.set('Resolution', `${xRes} ${yRes}`)
  else optionPref.delete('Resolution')
  optionPref.write()

  // delete the shell
  G.TheShell!.destroy()
  G.TheShell = null

  // create the shell
  G.TheShell = new Shell()
  G.TheShell.init()

  G.TheInGameUI!.recreateControlBar()

  G.TheShell.push('Menus/MainMenu.wnd')
}

/** Bring up a dialog to accept the resolution chosen in the options menu */
export function DoResolutionDialog(): void {
  const { xRes, yRes } = OptionsMenuFile.newDispSettings
  const title = G.TheGameText!.fetch('GUI:Resolution')
  G.TheWindowManager!.gogoMessageBox(CORNER, CORNER, -1, -1, MSG_BOX_OK | MSG_BOX_CANCEL, title, `${title}: ${xRes}x${yRes}\n`, null, null, AcceptResolution, DeclineResolution)
}

/** Main menu update method */
export function MainMenuUpdate(layout: WindowLayout, userData: unknown): void {
  if (G.TheGameLogic!.isInGame() && !G.TheGameLogic!.isInShellGame()) return

  if (ScoreScreenFile.DontShowMainMenu) file.justEntered = false

  const TheTransitionHandler = G.TheTransitionHandler!
  if (file.justEntered) {
    if (file.initialGadgetDelay === 1) {
      TheTransitionHandler.setGroup('MainMenuDefaultMenuLogoFade')
      G.TheWindowManager!.winSetFocus(file.parentMainMenu)
      file.initialGadgetDelay = 2
      file.justEntered = false
    } else {
      file.initialGadgetDelay--
    }
  }

  if (file.dontAllowTransitions && TheTransitionHandler.isFinished()) file.dontAllowTransitions = false

  if (file.showLogo && !file.dontAllowTransitions) {
    if (sides[file.showSide]) TheTransitionHandler.setGroup(sides[file.showSide]!.logo)
    file.showLogo = false
  }

  if (file.startGame && G.TheShell!.isAnimFinished() && TheTransitionHandler.isFinished()) doGameStart()

  // We'll only be successful if we've requested to
  if (file.isShuttingDown && G.TheShell!.isAnimFinished() && TheTransitionHandler.isFinished()) shutdownComplete(layout)
}

/** Main menu input callback: the menu comes with the first move of the mouse or the first key */
export function MainMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (!file.notShown) return MSG_IGNORED

  if (msg === GameWindowMessage.GWM_MOUSE_POS) {
    const x = (mData1 as number) & 0xffff
    const y = (mData1 as number) >>> 16
    if (x === 0 && y === 0) return MSG_IGNORED

    if (file.mousePosX === null) {
      file.mousePosX = x
      file.mousePosY = y
    }
    if (Math.abs(x - file.mousePosX) <= 20 && Math.abs(y - file.mousePosY) <= 20) return MSG_IGNORED
  } else if (msg !== GameWindowMessage.GWM_CHAR) {
    return MSG_IGNORED
  }

  file.initialGadgetDelay = 1
  file.dropDownWindows[DROPDOWN_MAIN]!.winHide(false)
  G.TheTransitionHandler!.setGroup('MainMenuFade', true)
  G.TheTransitionHandler!.setGroup('MainMenuDefaultMenu')
  G.TheMouse!.setVisibility(true)
  file.notShown = false
  return MSG_HANDLED
}

/** The side whose logo comes when the mouse is over this button */
function sideOfButton(controlID: number): number {
  switch (controlID) {
    case file.buttonChallengeID: return SHOW_TRAINING // we'll just use the training logo anim for now
    case file.skirmishID: return SHOW_SKIRMISH
    case file.buttonUSAID: return SHOW_USA
    case file.buttonGLAID: return SHOW_GLA
    case file.buttonChinaID: return SHOW_CHINA
  }
  return SHOW_NONE
}

/** From the main menu into the menu of a drop down window */
function openMenu(dropDown: number, group: string): void {
  if (file.dontAllowTransitions) return
  file.dontAllowTransitions = true
  file.buttonPushed = false
  file.dropDownWindows[dropDown]!.winHide(false)
  G.TheTransitionHandler!.remove('MainMenuDefaultMenu')
  G.TheTransitionHandler!.reverse('MainMenuDefaultMenuBack')
  G.TheTransitionHandler!.setGroup(group)
}

/** And back */
function closeMenu(group: string, back: string): void {
  if (file.dontAllowTransitions) return
  file.dontAllowTransitions = true
  file.buttonPushed = false
  file.dropDownWindows[DROPDOWN_MAIN]!.winHide(false)
  G.TheTransitionHandler!.remove(group)
  G.TheTransitionHandler!.reverse(back)
  G.TheTransitionHandler!.setGroup('MainMenuDefaultMenu')
}

/** The room is there, or it is not. */
export function leaveMultiPlayerMenu(isInRoom: boolean): void {
  file.buttonPushed = isInRoom
  const window = file.dropDownWindows[DROPDOWN_MULTIPLAYER]
  if (!isInRoom || !window || window.winIsHidden()) return
  file.dontAllowTransitions = true
  G.TheTransitionHandler!.reverse('MainMenuMultiPlayerMenuTransitionToNext')
}

/** From the menu of loading and replays to another screen */
function leaveLoadReplay(screen: string): void {
  if (file.dontAllowTransitions) return
  file.dontAllowTransitions = true
  file.buttonPushed = true
  file.dropDownWindows[DROPDOWN_LOADREPLAY]!.winHide(false)
  G.TheTransitionHandler!.reverse('MainMenuLoadReplayMenuBackTransition')
  G.TheShell!.push(screen)
}

/** A campaign is chosen, the difficulty comes next */
function selectCampaign(campaign: string, side: number): void {
  if (file.campaignSelected || file.dontAllowTransitions) return
  const { logo, name, window } = sides[side]!
  G.TheCampaignManager!.setCampaign(campaign)
  G.TheTransitionHandler!.setGroup(logo)
  G.TheTransitionHandler!.remove(logo, true)
  find(window)?.winHide(true)
  G.TheTransitionHandler!.reverse('MainMenuSinglePlayerMenuBack' + name)
  G.TheTransitionHandler!.setGroup('MainMenuDifficultyMenu' + name)
  file.campaignSelected = true
  file.showLogo = false
  file.showSide = side
}

/** Main menu window system callback */
export function MainMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  const TheTransitionHandler = G.TheTransitionHandler!

  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_MOUSE_ENTERING: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.optionsID) {
        signal(SHELL_SCRIPT_HOOK_MAIN_MENU_OPTIONS_HIGHLIGHTED)
      } else if (controlID === file.exitID) {
        signal(SHELL_SCRIPT_HOOK_MAIN_MENU_EXIT_HIGHLIGHTED)
      } else {
        const side = sideOfButton(controlID)
        if (side === SHOW_NONE) break

        if (file.dontAllowTransitions && !file.campaignSelected) {
          file.showLogo = true
          file.showSide = side
        }
        if (file.campaignSelected || file.dontAllowTransitions) break

        TheTransitionHandler.setGroup(sides[side]!.logo)
      }
      break
    }

    case GadgetGameMessage.GBM_MOUSE_LEAVING: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.optionsID) {
        signal(SHELL_SCRIPT_HOOK_MAIN_MENU_OPTIONS_UNHIGHLIGHTED)
      } else if (controlID === file.exitID) {
        signal(SHELL_SCRIPT_HOOK_MAIN_MENU_EXIT_UNHIGHLIGHTED)
      } else {
        const side = sideOfButton(controlID)
        if (side === SHOW_NONE) break

        if (file.dontAllowTransitions && !file.campaignSelected && file.showLogo) {
          file.showLogo = false
          file.showSide = SHOW_NONE
        }
        if (file.campaignSelected || file.dontAllowTransitions) break

        TheTransitionHandler.reverse(sides[side]!.logo)
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (file.buttonPushed) break

      // don't allow mouse click slop that occurs during transitions to unset this flag
      if (TheTransitionHandler.isFinished() && controlID !== file.buttonEasyID && controlID !== file.buttonMediumID && controlID !== file.buttonHardID) {
        // this toggle must only be reset if one of these buttons have not been pressed
        // ...the difficulty selection behavior must have a chance to act upon this toggle
        file.launchChallengeMenu = false
      }

      switch (controlID) {
        case file.buttonSinglePlayerID:
          openMenu(DROPDOWN_SINGLE, 'MainMenuSinglePlayerMenu')
          break
        case file.buttonSingleBackID:
          if (!file.campaignSelected) closeMenu('MainMenuSinglePlayerMenu', 'MainMenuSinglePlayerMenuBack')
          break
        case file.buttonMultiPlayerID:
          openMenu(DROPDOWN_MULTIPLAYER, 'MainMenuMultiPlayerMenu')
          break
        case file.buttonOnlineID:
          if (file.dontAllowTransitions) break
          leaveMultiPlayerMenu(true)
          signal(SHELL_SCRIPT_HOOK_MAIN_MENU_ONLINE_SELECTED)
          G.TheShell!.push('Menus/WOLCustomLobby.wnd')
          break
        case file.buttonNetworkID:
          // The room goes on to the next screen when the relay has answered.
          if (file.dontAllowTransitions) break
          file.buttonPushed = true
          signal(SHELL_SCRIPT_HOOK_MAIN_MENU_NETWORK_SELECTED)
          enterRoom('')
          break
        case file.buttonMultiBackID:
          closeMenu('MainMenuMultiPlayerMenu', 'MainMenuMultiPlayerMenuReverse')
          break
        case file.buttonLoadReplayID:
          openMenu(DROPDOWN_LOADREPLAY, 'MainMenuLoadReplayMenu')
          break
        case file.buttonLoadReplayBackID:
          closeMenu('MainMenuLoadReplayMenu', 'MainMenuLoadReplayMenuBack')
          break
        case file.buttonCreditsID:
          if (file.dontAllowTransitions) break
          file.dontAllowTransitions = true
          file.buttonPushed = true
          G.TheShell!.push('Menus/CreditsMenu.wnd')
          file.dropDownWindows[DROPDOWN_MAIN]!.winHide(false)
          TheTransitionHandler.reverse('MainMenuDefaultMenu')
          break
        case file.buttonLoadID:
          leaveLoadReplay('Menus/SaveLoad.wnd')
          break
        case file.buttonReplayID:
          leaveLoadReplay('Menus/ReplayMenu.wnd')
          break
        case file.skirmishID:
          if (file.campaignSelected || file.dontAllowTransitions) break
          file.buttonPushed = true
          file.campaignSelected = true
          file.dropDownWindows[DROPDOWN_SINGLE]!.winHide(false)
          TheTransitionHandler.remove('MainMenuFactionSkirmish')

          TheTransitionHandler.reverse('MainMenuSinglePlayerMenuBackSkirmish')
          G.TheShell!.push('Menus/SkirmishGameOptionsMenu.wnd')
          signal(SHELL_SCRIPT_HOOK_MAIN_MENU_SKIRMISH_SELECTED)
          break
        case file.buttonCustomMissionID: {
          // The last patch of the game brought this button. Electronic Arts' release has nothing for it, this is the reference's.
          if (file.campaignSelected || file.dontAllowTransitions) break
          file.buttonPushed = true
          file.campaignSelected = true
          file.dropDownWindows[DROPDOWN_SINGLE]!.winHide(false)
          TheTransitionHandler.remove('MainMenuFactionSkirmish')

          const back = 'MainMenuSinglePlayerMenuBackCustomMission'
          TheTransitionHandler.reverse(TheTransitionHandler.findGroup(back) ? back : 'MainMenuSinglePlayerMenuBackSkirmish')
          G.TheShell!.push('Menus/MapSelectMenu.wnd')
          break
        }
        case file.optionsID: {
          if (file.dontAllowTransitions) break
          file.dontAllowTransitions = true
          signal(SHELL_SCRIPT_HOOK_MAIN_MENU_OPTIONS_SELECTED)

          // load the options menu
          const optLayout = G.TheShell!.getOptionsLayout(true)!
          optLayout.runInit()
          optLayout.hide(false)
          optLayout.bringForward()
          break
        }
        case file.worldBuilderID:
          // the C++ starts a program here, and says this when it is not there
          MessageBoxOk(G.TheGameText!.fetch('GUI:WorldBuilder'), G.TheGameText!.fetch('GUI:WorldBuilderLoadFailed'), null)
          break
        case file.exitID:
          if (G.TheWritableGlobalData!.m_windowed) quitCallback()
          else QuitMessageBoxYesNo(G.TheGameText!.fetch('GUI:QuitPopupTitle'), G.TheGameText!.fetch('GUI:QuitPopupMessage'), quitCallback, null)
          break
        case file.buttonChallengeID:
          if (file.campaignSelected || file.dontAllowTransitions) break

          // set up for the difficulty select into challenge menu
          if (RTS.GENERALS) G.TheCampaignManager!.setCampaign('TRAINING')
          TheTransitionHandler.setGroup('MainMenuFactionTraining')
          if (RTS.GENERALS) TheTransitionHandler.remove('MainMenuFactionTraining', true)
          find('MainMenu.wnd:WinFactionTraining')?.winHide(true)
          TheTransitionHandler.reverse('MainMenuSinglePlayerMenuBackTraining')
          TheTransitionHandler.setGroup('MainMenuDifficultyMenuTraining')
          file.campaignSelected = true
          file.showLogo = false
          file.showSide = SHOW_TRAINING
          file.launchChallengeMenu = !RTS.GENERALS
          break
        case file.buttonUSAID:
          selectCampaign('USA', SHOW_USA)
          break
        case file.buttonGLAID:
          selectCampaign('GLA', SHOW_GLA)
          break
        case file.buttonChinaID:
          selectCampaign('China', SHOW_CHINA)
          break
        case file.buttonEasyID:
          if (!file.dontAllowTransitions) prepareCampaignGame(GameDifficulty.DIFFICULTY_EASY)
          break
        case file.buttonMediumID:
          if (!file.dontAllowTransitions) prepareCampaignGame(GameDifficulty.DIFFICULTY_NORMAL)
          break
        case file.buttonHardID:
          if (!file.dontAllowTransitions) prepareCampaignGame(GameDifficulty.DIFFICULTY_HARD)
          break
        case file.buttonDiffBackID:
          if (file.dontAllowTransitions) break
          file.dontAllowTransitions = true
          G.TheCampaignManager!.setCampaign('')
          diffReverseSide()
          file.campaignSelected = false
          break
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

export function diffReverseSide(): void {
  switch (file.showSide) {
    case SHOW_TRAINING:
      G.TheTransitionHandler!.reverse('MainMenuDifficultyMenuTrainingBack')
      G.TheTransitionHandler!.setGroup('MainMenuSinglePlayerTrainingMenuFromDiff')
      break
    case SHOW_USA:
      G.TheTransitionHandler!.reverse('MainMenuDifficultyMenuUSBack')
      G.TheTransitionHandler!.setGroup('MainMenuSinglePlayerUSAMenuFromDiff')
      break
    case SHOW_GLA:
      G.TheTransitionHandler!.reverse('MainMenuDifficultyMenuGLABack')
      G.TheTransitionHandler!.setGroup('MainMenuSinglePlayerGLAMenuFromDiff')
      break
    case SHOW_CHINA:
      G.TheTransitionHandler!.reverse('MainMenuDifficultyMenuChinaBack')
      G.TheTransitionHandler!.setGroup('MainMenuSinglePlayerChinaMenuFromDiff')
      break
  }
}
