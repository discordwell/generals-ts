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

// Translated to TypeScript and changed: Diplomacy.cpp and Diplomacy.h, and what GUICallbacks.h declares of Diplomacy.cpp.

import {
  AnimTypes, AnimateWindowManager, G, GadgetGameMessage, GadgetListBoxAddEntryText, GadgetListBoxGetNumEntries, GadgetListBoxReset, GadgetRadioSetSelection,
  GadgetStaticTextSetText, GameMakeColor, type GameWindow, GameWindowMessage, HideQuitMenu, KeyDefType, MAX_SLOTS, NAMEKEY, NameKeyType, ROWS, type Ref, RowSlider, StaticNameKey, type WindowLayout,
  WindowMsgHandledType,
} from './all.ts'
import { onDark } from './manycolours.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const keys = (): NameKeyType[] => new Array<NameKeyType>(MAX_SLOTS).fill(NameKeyType.NAMEKEY_INVALID)
const windows = (): (GameWindow | null)[] => new Array<GameWindow | null>(ROWS).fill(null)

export const DiplomacyFile = {
  staticTextPlayerID: keys(),
  staticTextSideID: keys(),
  staticTextTeamID: keys(),
  staticTextStatusID: keys(),
  buttonMuteID: keys(),
  buttonUnMuteID: keys(),
  radioButtonInGameID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonBuddiesID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  radioButtonInGame: null as GameWindow | null,
  radioButtonBuddies: null as GameWindow | null,
  winInGameID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  winBuddiesID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  winSoloID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  winInGame: null as GameWindow | null,
  winBuddies: null as GameWindow | null,
  winSolo: null as GameWindow | null,
  staticTextPlayer: windows(),
  staticTextSide: windows(),
  staticTextTeam: windows(),
  staticTextStatus: windows(),
  buttonMute: windows(),
  buttonUnMute: windows(),
  slotNumInRow: new Array<number>(ROWS).fill(0),
  /** When more play than there are rows */
  slider: null as RowSlider | null,

  theLayout: null as WindowLayout | null,
  theWindow: null as GameWindow | null,
  theAnimateWindowManager: null as AnimateWindowManager | null,
  theBriefingList: [] as string[],

  buttonHideID: new StaticNameKey('Diplomacy.wnd:ButtonHide'),
}
const file = DiplomacyFile

function grabWindowPointers(): void {
  const TheWindowManager = G.TheWindowManager!
  for (let i = 0; i < ROWS; ++i) {
    file.staticTextPlayerID[i] = NAMEKEY(`Diplomacy.wnd:StaticTextPlayer${i}`)
    file.staticTextSideID[i] = NAMEKEY(`Diplomacy.wnd:StaticTextSide${i}`)
    file.staticTextTeamID[i] = NAMEKEY(`Diplomacy.wnd:StaticTextTeam${i}`)
    file.staticTextStatusID[i] = NAMEKEY(`Diplomacy.wnd:StaticTextStatus${i}`)
    file.buttonMuteID[i] = NAMEKEY(`Diplomacy.wnd:ButtonMute${i}`)
    file.buttonUnMuteID[i] = NAMEKEY(`Diplomacy.wnd:ButtonUnMute${i}`)

    file.staticTextPlayer[i] = TheWindowManager.winGetWindowFromId(file.theWindow, file.staticTextPlayerID[i]!)
    file.staticTextSide[i] = TheWindowManager.winGetWindowFromId(file.theWindow, file.staticTextSideID[i]!)
    file.staticTextTeam[i] = TheWindowManager.winGetWindowFromId(file.theWindow, file.staticTextTeamID[i]!)
    file.staticTextStatus[i] = TheWindowManager.winGetWindowFromId(file.theWindow, file.staticTextStatusID[i]!)
    file.buttonMute[i] = TheWindowManager.winGetWindowFromId(file.theWindow, file.buttonMuteID[i]!)
    file.buttonUnMute[i] = TheWindowManager.winGetWindowFromId(file.theWindow, file.buttonUnMuteID[i]!)

    file.slotNumInRow[i] = -1
  }
}

function releaseWindowPointers(): void {
  for (let i = 0; i < ROWS; ++i) {
    file.staticTextPlayer[i] = null
    file.staticTextSide[i] = null
    file.staticTextTeam[i] = null
    file.staticTextStatus[i] = null
    file.buttonMute[i] = null
    file.buttonUnMute[i] = null

    file.slotNumInRow[i] = -1
  }
}

function updateFunc(layout: WindowLayout, param: unknown): void {
  const theAnimateWindowManager = file.theAnimateWindowManager
  if (theAnimateWindowManager && G.TheWritableGlobalData!.m_animateWindows) {
    const wasFinished = theAnimateWindowManager.isFinished()
    theAnimateWindowManager.update()
    if (theAnimateWindowManager.isFinished() && !wasFinished && theAnimateWindowManager.isReversed()) file.theWindow!.winHide(true)
  }
}

/** The list itself. */
export function GetBriefingTextList(): string[] {
  return file.theBriefingList
}

export function UpdateDiplomacyBriefingText(newText: string, clear: boolean): void {
  const listboxSolo = G.TheWindowManager!.winGetWindowFromId(file.theWindow, NAMEKEY('Diplomacy.wnd:ListboxSolo'))

  if (clear) {
    file.theBriefingList.length = 0
    if (listboxSolo) GadgetListBoxReset(listboxSolo)
  }

  if (newText === '') return

  if (file.theBriefingList.includes(newText)) return

  file.theBriefingList.push(newText)
  if (!listboxSolo) return

  const translated = G.TheGameText!.fetch(newText)

  const numEntries = GadgetListBoxGetNumEntries(listboxSolo)
  GadgetListBoxAddEntryText(listboxSolo, translated, G.TheInGameUI!.getMessageColor(numEntries % 2 !== 0), -1)
}

export function ShowDiplomacy(immediate = true): void {
  if (!G.TheInGameUI!.getInputEnabled() || G.TheGameLogic!.isIntroMoviePlaying() || G.TheGameLogic!.isLoadingMap()) return

  if (G.TheInGameUI!.isQuitMenuVisible()) return

  if (file.theWindow) {
    file.theWindow.winHide(false)
    file.theWindow.winEnable(true)
  } else {
    const TheWindowManager = G.TheWindowManager!
    file.theLayout = TheWindowManager.winCreateLayout('Diplomacy.wnd')
    file.theWindow = file.theLayout!.getFirstWindow()
    file.theLayout!.setUpdate(updateFunc)
    file.theAnimateWindowManager = new AnimateWindowManager()
    file.radioButtonInGameID = NAMEKEY('Diplomacy.wnd:RadioButtonInGame')
    file.radioButtonBuddiesID = NAMEKEY('Diplomacy.wnd:RadioButtonBuddies')
    file.radioButtonInGame = TheWindowManager.winGetWindowFromId(null, file.radioButtonInGameID)
    file.radioButtonBuddies = TheWindowManager.winGetWindowFromId(null, file.radioButtonBuddiesID)
    file.winInGameID = NAMEKEY('Diplomacy.wnd:InGameParent')
    file.winBuddiesID = NAMEKEY('Diplomacy.wnd:BuddiesParent')
    file.winSoloID = NAMEKEY('Diplomacy.wnd:SoloParent')
    file.winInGame = TheWindowManager.winGetWindowFromId(null, file.winInGameID)
    file.winBuddies = TheWindowManager.winGetWindowFromId(null, file.winBuddiesID)
    file.winSolo = TheWindowManager.winGetWindowFromId(null, file.winSoloID)

    if (!G.TheRecorder!.isMultiplayer()) {
      const listboxSolo = TheWindowManager.winGetWindowFromId(file.theWindow, NAMEKEY('Diplomacy.wnd:ListboxSolo'))
      if (listboxSolo) {
        for (const it of file.theBriefingList) {
          const translated = G.TheGameText!.fetch(it)
          const numEntries = GadgetListBoxGetNumEntries(listboxSolo)
          GadgetListBoxAddEntryText(listboxSolo, translated, G.TheInGameUI!.getMessageColor(numEntries % 2 !== 0), -1)
        }
      }
    }
  }
  file.theLayout!.hide(false)

  file.radioButtonInGame!.winHide(true)
  file.radioButtonBuddies!.winHide(true)
  GadgetRadioSetSelection(file.radioButtonInGame, false)
  if (G.TheRecorder!.isMultiplayer()) {
    file.winInGame!.winHide(false)
    file.winBuddies!.winHide(true)
    file.winSolo!.winHide(true)
  } else {
    file.winInGame!.winHide(true)
    file.winBuddies!.winHide(true)
    file.winSolo!.winHide(false)
  }

  file.theAnimateWindowManager!.reset()
  if (!immediate && G.TheWritableGlobalData!.m_animateWindows) {
    file.theAnimateWindowManager!.registerGameWindow(file.theWindow, AnimTypes.WIN_ANIMATION_SLIDE_TOP, true, 200)
  }

  G.TheInGameUI!.registerWindowLayout(file.theLayout!)
  grabWindowPointers()
  PopulateInGameDiplomacyPopup()
}

export function ResetDiplomacy(): void {
  if (file.theLayout) {
    G.TheInGameUI!.unregisterWindowLayout(file.theLayout)
    file.theLayout.destroyWindows()
    file.theLayout.destroy()
  }
  file.theLayout = null
  file.theWindow = null
  file.slider = null
  if (file.theAnimateWindowManager) file.theAnimateWindowManager.destroy()
  file.theAnimateWindowManager = null
}

export function HideDiplomacy(immediate = true): void {
  releaseWindowPointers()
  if (file.theWindow) {
    if (immediate || !G.TheWritableGlobalData!.m_animateWindows) {
      file.theWindow.winHide(true)
      file.theWindow.winEnable(false)
    } else {
      if (file.theAnimateWindowManager!.isFinished()) file.theAnimateWindowManager!.reverseAnimateWindow()
    }
  }
}

export function ToggleDiplomacy(immediate = true): void {
  // If we bring this up, let's hide the quit menu
  HideQuitMenu()

  if (file.theWindow) {
    const show = file.theWindow.winIsHidden()
    if (show) ShowDiplomacy(immediate)
    else HideDiplomacy(immediate)
  } else {
    ShowDiplomacy(immediate)
  }
}

export function DiplomacyInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CHAR: {
      const key = (mData1 as number) & 0xff

      switch (key) {
        case KeyDefType.KEY_ESC: {
          HideDiplomacy()
          return MSG_HANDLED
        }
      }

      return MSG_HANDLED
    }

    case GameWindowMessage.GWM_WHEEL_UP:
    case GameWindowMessage.GWM_WHEEL_DOWN:
      if (!file.slider) break
      file.slider.by(msg === GameWindowMessage.GWM_WHEEL_UP ? -1 : 1)
      return MSG_HANDLED
  }

  return MSG_IGNORED
}

export function DiplomacySystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GadgetGameMessage.GGM_FOCUS_CHANGE:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS: {
      // if we're given the opportunity to take the keyboard focus we must say we don't want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = false

      return MSG_HANDLED
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const control = mData1 as GameWindow
      const controlID = control.winGetWindowId()
      const buttonHideID = file.buttonHideID.key()
      if (controlID === buttonHideID) {
        HideDiplomacy(false)
      } else if (controlID === file.radioButtonInGameID) {
        file.winInGame!.winHide(false)
        file.winBuddies!.winHide(true)
      } else if (controlID === file.radioButtonBuddiesID) {
        file.winInGame!.winHide(true)
        file.winBuddies!.winHide(false)
      }

      for (let i = 0; i < ROWS; ++i) {
        if (controlID === file.buttonMuteID[i] && file.slotNumInRow[i]! >= 0) {
          G.TheGameInfo!.getSlot(file.slotNumInRow[i]!)!.mute(true)
          PopulateInGameDiplomacyPopup()
          break
        }
        if (controlID === file.buttonUnMuteID[i] && file.slotNumInRow[i]! >= 0) {
          G.TheGameInfo!.getSlot(file.slotNumInRow[i]!)!.mute(false)
          PopulateInGameDiplomacyPopup()
          break
        }
      }
      break
    }

    case GadgetGameMessage.GSM_SLIDER_TRACK:
      file.slider?.track(mData1, mData2 as number)
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

export function PopulateInGameDiplomacyPopup(): void {
  const TheGameInfo = G.TheGameInfo
  if (!TheGameInfo) return

  const { staticTextPlayer, staticTextSide, staticTextTeam, staticTextStatus, buttonMute, buttonUnMute } = file
  const TheGameText = G.TheGameText!

  const count = TheGameInfo.getNumPlayers(), top = staticTextStatus[0]
  if (count > ROWS && !file.slider && top) file.slider = new RowSlider(file.theWindow!, top.winGetParent()!, top, staticTextStatus[ROWS - 1]!, 5, ROWS, count, PopulateInGameDiplomacyPopup)

  let rowNum = 0
  let passed = 0
  for (let slotNum = 0; slotNum < MAX_SLOTS && rowNum < ROWS; ++slotNum) {
    const slot = TheGameInfo.getConstSlot(slotNum)
    if (slot && slot.isOccupied() && passed++ >= (file.slider?.first ?? 0)) {
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slotNum}`))!
      // Note - for skirmish, TheNetwork == NULL.  jba.
      const isInGame = slot.isAI() || !G.TheNetwork || G.TheNetwork.isPlayerConnected(slotNum)
      const isAlive = !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(player)
      const isObserver = player.isPlayerObserver()

      if (slot.isHuman() && TheGameInfo.getLocalSlotNum() !== slotNum && isInGame) {
        // show mute button
        buttonMute[rowNum]?.winHide(slot.isMuted())
        buttonUnMute[rowNum]?.winHide(!slot.isMuted())
      } else {
        // can't mute self, AI players, or MIA humans
        buttonMute[rowNum]?.winHide(true)
        buttonUnMute[rowNum]?.winHide(true)
      }

      const color = G.TheMultiplayerSettings!.getColor(slot.getApparentColor())!.getColor(), playerColor = count > ROWS ? onDark(color) : color
      const backColor = GameMakeColor(0, 0, 0, 255)
      const aliveColor = GameMakeColor(0, 255, 0, 255)
      const deadColor = GameMakeColor(255, 0, 0, 255)
      const observerInGameColor = GameMakeColor(255, 255, 255, 255)
      const goneColor = GameMakeColor(196, 0, 0, 255)
      const observerGoneColor = GameMakeColor(196, 196, 196, 255)

      const textPlayer = staticTextPlayer[rowNum]
      if (textPlayer) {
        textPlayer.winSetEnabledTextColors(playerColor, backColor)
        // Of many computers all of one kind have the same name, so there each has his number.
        GadgetStaticTextSetText(textPlayer, count <= ROWS ? slot.getName() : slot.isAI() ? `${slotNum + 1}` : `${slotNum + 1}, ${slot.getName()}`)
      }
      const textSide = staticTextSide[rowNum]
      if (textSide) {
        textSide.winSetEnabledTextColors(playerColor, backColor)
        GadgetStaticTextSetText(textSide, count > ROWS ? player.getPlayerTemplate()!.getDisplayName() : slot.getApparentPlayerTemplateDisplayName())
      }
      const textTeam = staticTextTeam[rowNum]
      if (textTeam) {
        textTeam.winSetEnabledTextColors(playerColor, backColor)
        let teamStr = `Team:${slot.getTeamNumber() + 1}`
        if (slot.isAI() && slot.getTeamNumber() === -1) teamStr = 'Team:AI'
        GadgetStaticTextSetText(textTeam, TheGameText.fetch(teamStr))
      }
      const textStatus = staticTextStatus[rowNum]
      if (textStatus) {
        textStatus.winHide(false)
        if (!isInGame) {
          textStatus.winSetEnabledTextColors(isObserver ? observerGoneColor : goneColor, backColor)
          GadgetStaticTextSetText(textStatus, TheGameText.fetch(isObserver ? 'GUI:PlayerObserverGone' : 'GUI:PlayerGone'))
        } else if (isAlive) {
          textStatus.winSetEnabledTextColors(aliveColor, backColor)
          GadgetStaticTextSetText(textStatus, TheGameText.fetch('GUI:PlayerAlive'))
        } else if (isObserver) {
          textStatus.winSetEnabledTextColors(observerInGameColor, backColor)
          GadgetStaticTextSetText(textStatus, TheGameText.fetch('GUI:PlayerObserver'))
        } else {
          textStatus.winSetEnabledTextColors(deadColor, backColor)
          GadgetStaticTextSetText(textStatus, TheGameText.fetch('GUI:PlayerDead'))
        }
      }

      file.slotNumInRow[rowNum++] = slotNum
    }
  }

  while (rowNum < ROWS) {
    file.slotNumInRow[rowNum] = -1
    staticTextPlayer[rowNum]?.winHide(true)
    staticTextSide[rowNum]?.winHide(true)
    staticTextTeam[rowNum]?.winHide(true)
    staticTextStatus[rowNum]?.winHide(true)
    buttonMute[rowNum]?.winHide(true)
    buttonUnMute[rowNum]?.winHide(true)

    ++rowNum
  }
}
