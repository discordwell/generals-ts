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

// Translated to TypeScript and changed: FunctionLexicon.h and FunctionLexicon.cpp.

import {
  BeaconWindowInput, ChallengeMenuInit, ChallengeMenuInput, ChallengeMenuShutdown, ChallengeMenuSystem, ChallengeMenuUpdate, ControlBarInput, ControlBarObserverSystem,
  ControlBarSystem, CreditsMenuInit, CreditsMenuInput, CreditsMenuShutdown, CreditsMenuSystem, CreditsMenuUpdate, DifficultySelectInit, DifficultySelectInput,
  DifficultySelectSystem, DiplomacyInput, DiplomacySystem, DisconnectControlInput, DisconnectControlSystem, DownloadMenuInit, DownloadMenuInput, DownloadMenuShutdown,
  DownloadMenuSystem, DownloadMenuUpdate, EstablishConnectionsControlInput, EstablishConnectionsControlSystem, ExtendedMessageBoxSystem, FunctionLexicon_TableIndex,
  GadgetCheckBoxInput, GadgetCheckBoxSystem, GadgetComboBoxInput, GadgetComboBoxSystem, GadgetHorizontalSliderInput, GadgetHorizontalSliderSystem, GadgetListBoxInput,
  GadgetListBoxMultiInput, GadgetListBoxSystem, GadgetProgressBarSystem, GadgetPushButtonInput, GadgetPushButtonSystem, GadgetRadioButtonInput, GadgetRadioButtonSystem,
  GadgetStaticTextInput, GadgetStaticTextSystem, GadgetTabControlInput, GadgetTabControlSystem, GadgetTextEntryInput, GadgetTextEntrySystem, GadgetVerticalSliderInput,
  GadgetVerticalSliderSystem, GameInfoWindowInit, GameInfoWindowSystem, GameSpyPlayerInfoOverlayInit, GameSpyPlayerInfoOverlayInput, GameSpyPlayerInfoOverlayShutdown,
  GameSpyPlayerInfoOverlaySystem, GameSpyPlayerInfoOverlayUpdate, GameWinBlockInput, GameWinDefaultInput, GameWinDefaultSystem, GameWinDefaultTooltip,
  GeneralsExpPointsInput, GeneralsExpPointsSystem, IMECandidateMainDraw, IMECandidateTextAreaDraw, IMECandidateWindowInput, IMECandidateWindowSystem, IdleWorkerSystem,
  InGameChatInput, InGameChatSystem, InGamePopupMessageInit, InGamePopupMessageInput, InGamePopupMessageSystem, KeyboardOptionsMenuInit, KeyboardOptionsMenuInput,
  KeyboardOptionsMenuShutdown, KeyboardOptionsMenuSystem, LanGameOptionsMenuInit, LanGameOptionsMenuInput, LanGameOptionsMenuShutdown, LanGameOptionsMenuSystem,
  LanGameOptionsMenuUpdate, LanLobbyMenuInit, LanLobbyMenuInput, LanLobbyMenuShutdown, LanLobbyMenuSystem, LanLobbyMenuUpdate, LanMapSelectMenuInit,
  LanMapSelectMenuInput, LanMapSelectMenuShutdown, LanMapSelectMenuSystem, LanMapSelectMenuUpdate, LeftHUDInput, MOTDSystem, MainMenuInit, MainMenuInput,
  MainMenuShutdown, MainMenuSystem, MainMenuUpdate, MapSelectMenuInit, MapSelectMenuInput, MapSelectMenuShutdown, MapSelectMenuSystem, MapSelectMenuUpdate,
  MessageBoxSystem, NameKeyType, NetworkDirectConnectInit, NetworkDirectConnectInput, NetworkDirectConnectShutdown, NetworkDirectConnectSystem,
  NetworkDirectConnectUpdate, OptionsMenuInit, OptionsMenuInput, OptionsMenuShutdown, OptionsMenuSystem, OptionsMenuUpdate, PassMessagesToParentSystem,
  PassSelectedButtonsToParentSystem, PopupBuddyNotificationSystem, PopupCommunicatorInit, PopupCommunicatorInput, PopupCommunicatorShutdown, PopupCommunicatorSystem,
  PopupHostGameInit, PopupHostGameInput, PopupHostGameSystem, PopupHostGameUpdate, PopupJoinGameInit, PopupJoinGameInput, PopupJoinGameSystem, PopupLadderSelectInit,
  PopupLadderSelectInput, PopupLadderSelectSystem, PopupReplayInit, PopupReplayInput, PopupReplayShutdown, PopupReplaySystem, PopupReplayUpdate, QuitMenuSystem,
  QuitMessageBoxSystem, RCGameDetailsMenuInit, RCGameDetailsMenuSystem, ReplayControlInput, ReplayControlSystem, ReplayMenuInit, ReplayMenuInput, ReplayMenuShutdown,
  ReplayMenuSystem, ReplayMenuUpdate, SaveLoadMenuFullScreenInit, SaveLoadMenuInit, SaveLoadMenuInput, SaveLoadMenuShutdown, SaveLoadMenuSystem, SaveLoadMenuUpdate,
  ScoreScreenInit, ScoreScreenInput, ScoreScreenShutdown, ScoreScreenSystem, ScoreScreenUpdate, SinglePlayerMenuInit, SinglePlayerMenuInput, SinglePlayerMenuShutdown,
  SinglePlayerMenuSystem, SinglePlayerMenuUpdate, SkirmishGameOptionsMenuInit, SkirmishGameOptionsMenuInput, SkirmishGameOptionsMenuShutdown,
  SkirmishGameOptionsMenuSystem, SkirmishGameOptionsMenuUpdate, SkirmishMapSelectMenuInit, SkirmishMapSelectMenuInput, SkirmishMapSelectMenuShutdown,
  SkirmishMapSelectMenuSystem, SkirmishMapSelectMenuUpdate, SubsystemInterface, WOLBuddyOverlayInit, WOLBuddyOverlayInput, WOLBuddyOverlayRCMenuInit,
  WOLBuddyOverlayRCMenuSystem, WOLBuddyOverlayShutdown, WOLBuddyOverlaySystem, WOLBuddyOverlayUpdate, WOLCustomScoreScreenInit, WOLCustomScoreScreenInput,
  WOLCustomScoreScreenShutdown, WOLCustomScoreScreenSystem, WOLCustomScoreScreenUpdate, WOLGameSetupMenuInit, WOLGameSetupMenuInput, WOLGameSetupMenuShutdown,
  WOLGameSetupMenuSystem, WOLGameSetupMenuUpdate, WOLLadderScreenInit, WOLLadderScreenInput, WOLLadderScreenShutdown, WOLLadderScreenSystem, WOLLadderScreenUpdate,
  WOLLobbyMenuInit, WOLLobbyMenuInput, WOLLobbyMenuShutdown, WOLLobbyMenuSystem, WOLLobbyMenuUpdate, WOLLocaleSelectInit, WOLLocaleSelectInput, WOLLocaleSelectShutdown,
  WOLLocaleSelectSystem, WOLLocaleSelectUpdate, WOLLoginMenuInit, WOLLoginMenuInput, WOLLoginMenuShutdown, WOLLoginMenuSystem, WOLLoginMenuUpdate, WOLMapSelectMenuInit,
  WOLMapSelectMenuInput, WOLMapSelectMenuShutdown, WOLMapSelectMenuSystem, WOLMapSelectMenuUpdate, WOLMessageWindowInit, WOLMessageWindowInput, WOLMessageWindowShutdown,
  WOLMessageWindowSystem, WOLMessageWindowUpdate, WOLQMScoreScreenInit, WOLQMScoreScreenInput, WOLQMScoreScreenShutdown, WOLQMScoreScreenSystem, WOLQMScoreScreenUpdate,
  WOLQuickMatchMenuInit, WOLQuickMatchMenuInput, WOLQuickMatchMenuShutdown, WOLQuickMatchMenuSystem, WOLQuickMatchMenuUpdate, WOLStatusMenuInit, WOLStatusMenuInput,
  WOLStatusMenuShutdown, WOLStatusMenuSystem, WOLStatusMenuUpdate, WOLWelcomeMenuInit, WOLWelcomeMenuInput, WOLWelcomeMenuShutdown, WOLWelcomeMenuSystem,
  WOLWelcomeMenuUpdate,
} from './all.ts'
import { G } from './globals.ts'

type Callback = ((...args: any[]) => any) | null

export interface FunctionLexicon_TableEntry {
  key: NameKeyType
  name: string
  func: Callback
}

/** A table without the empty entry at the end of the C++'s. Each function stands under its own name. */
export const functionTable = (functions: Record<string, Callback>): FunctionLexicon_TableEntry[] =>
  Object.entries(functions).map(([name, func]) => ({ key: NameKeyType.NAMEKEY_INVALID, name, func }))

const gameWinDrawTable = functionTable({
  IMECandidateMainDraw, IMECandidateTextAreaDraw,
})

const gameWinSystemTable = functionTable({
  PassSelectedButtonsToParentSystem, PassMessagesToParentSystem, GameWinDefaultSystem, GadgetPushButtonSystem, GadgetCheckBoxSystem, GadgetRadioButtonSystem,
  GadgetTabControlSystem, GadgetListBoxSystem, GadgetComboBoxSystem, GadgetHorizontalSliderSystem, GadgetVerticalSliderSystem, GadgetProgressBarSystem,
  GadgetStaticTextSystem, GadgetTextEntrySystem, MessageBoxSystem, QuitMessageBoxSystem, ExtendedMessageBoxSystem, MOTDSystem, MainMenuSystem, OptionsMenuSystem,
  SinglePlayerMenuSystem, QuitMenuSystem, MapSelectMenuSystem, ReplayMenuSystem, CreditsMenuSystem, LanLobbyMenuSystem, LanGameOptionsMenuSystem, LanMapSelectMenuSystem,
  SkirmishGameOptionsMenuSystem, SkirmishMapSelectMenuSystem, ChallengeMenuSystem, SaveLoadMenuSystem, PopupCommunicatorSystem, PopupBuddyNotificationSystem,
  PopupReplaySystem, KeyboardOptionsMenuSystem, WOLLadderScreenSystem, WOLLoginMenuSystem, WOLLocaleSelectSystem, WOLLobbyMenuSystem, WOLGameSetupMenuSystem,
  WOLMapSelectMenuSystem, WOLBuddyOverlaySystem, WOLBuddyOverlayRCMenuSystem, RCGameDetailsMenuSystem, GameSpyPlayerInfoOverlaySystem, WOLMessageWindowSystem,
  WOLQuickMatchMenuSystem, WOLWelcomeMenuSystem, WOLStatusMenuSystem, WOLQMScoreScreenSystem, WOLCustomScoreScreenSystem, NetworkDirectConnectSystem, PopupHostGameSystem,
  PopupJoinGameSystem, PopupLadderSelectSystem, InGamePopupMessageSystem, ControlBarSystem, ControlBarObserverSystem, IMECandidateWindowSystem, ReplayControlSystem,
  InGameChatSystem, DisconnectControlSystem, DiplomacySystem, GeneralsExpPointsSystem, DifficultySelectSystem, IdleWorkerSystem, EstablishConnectionsControlSystem,
  GameInfoWindowSystem, ScoreScreenSystem, DownloadMenuSystem,
})

const gameWinInputTable = functionTable({
  GameWinDefaultInput, GameWinBlockInput, GadgetPushButtonInput, GadgetCheckBoxInput, GadgetRadioButtonInput, GadgetTabControlInput, GadgetListBoxInput,
  GadgetListBoxMultiInput, GadgetComboBoxInput, GadgetHorizontalSliderInput, GadgetVerticalSliderInput, GadgetStaticTextInput, GadgetTextEntryInput, MainMenuInput,
  MapSelectMenuInput, OptionsMenuInput, SinglePlayerMenuInput, LanLobbyMenuInput, ReplayMenuInput, CreditsMenuInput, KeyboardOptionsMenuInput, PopupCommunicatorInput,
  LanGameOptionsMenuInput, LanMapSelectMenuInput, SkirmishGameOptionsMenuInput, SkirmishMapSelectMenuInput, ChallengeMenuInput, WOLLadderScreenInput, WOLLoginMenuInput,
  WOLLocaleSelectInput, WOLLobbyMenuInput, WOLGameSetupMenuInput, WOLMapSelectMenuInput, WOLBuddyOverlayInput, GameSpyPlayerInfoOverlayInput, WOLMessageWindowInput,
  WOLQuickMatchMenuInput, WOLWelcomeMenuInput, WOLStatusMenuInput, WOLQMScoreScreenInput, WOLCustomScoreScreenInput, NetworkDirectConnectInput, PopupHostGameInput,
  PopupJoinGameInput, PopupLadderSelectInput, InGamePopupMessageInput, ControlBarInput, ReplayControlInput, InGameChatInput, DisconnectControlInput, DiplomacyInput,
  EstablishConnectionsControlInput, LeftHUDInput, ScoreScreenInput, SaveLoadMenuInput, BeaconWindowInput, DifficultySelectInput, PopupReplayInput, GeneralsExpPointsInput,
  DownloadMenuInput, IMECandidateWindowInput,
})

const gameWinTooltipTable = functionTable({
  GameWinDefaultTooltip,
})

const winLayoutInitTable = functionTable({
  MainMenuInit, OptionsMenuInit, SaveLoadMenuInit, SaveLoadMenuFullScreenInit, PopupCommunicatorInit, KeyboardOptionsMenuInit, SinglePlayerMenuInit, MapSelectMenuInit,
  LanLobbyMenuInit, ReplayMenuInit, CreditsMenuInit, LanGameOptionsMenuInit, LanMapSelectMenuInit, SkirmishGameOptionsMenuInit, SkirmishMapSelectMenuInit,
  ChallengeMenuInit, WOLLadderScreenInit, WOLLoginMenuInit, WOLLocaleSelectInit, WOLLobbyMenuInit, WOLGameSetupMenuInit, WOLMapSelectMenuInit, WOLBuddyOverlayInit,
  WOLBuddyOverlayRCMenuInit, RCGameDetailsMenuInit, GameSpyPlayerInfoOverlayInit, WOLMessageWindowInit, WOLQuickMatchMenuInit, WOLWelcomeMenuInit, WOLStatusMenuInit,
  WOLQMScoreScreenInit, WOLCustomScoreScreenInit, NetworkDirectConnectInit, PopupHostGameInit, PopupJoinGameInit, PopupLadderSelectInit, InGamePopupMessageInit,
  GameInfoWindowInit, ScoreScreenInit, DownloadMenuInit, DifficultySelectInit, PopupReplayInit,
})

const winLayoutUpdateTable = functionTable({
  MainMenuUpdate, OptionsMenuUpdate, SinglePlayerMenuUpdate, MapSelectMenuUpdate, LanLobbyMenuUpdate, ReplayMenuUpdate, SaveLoadMenuUpdate, CreditsMenuUpdate,
  LanGameOptionsMenuUpdate, LanMapSelectMenuUpdate, SkirmishGameOptionsMenuUpdate, SkirmishMapSelectMenuUpdate, ChallengeMenuUpdate, WOLLadderScreenUpdate,
  WOLLoginMenuUpdate, WOLLocaleSelectUpdate, WOLLobbyMenuUpdate, WOLGameSetupMenuUpdate, PopupHostGameUpdate, WOLMapSelectMenuUpdate, WOLBuddyOverlayUpdate,
  GameSpyPlayerInfoOverlayUpdate, WOLMessageWindowUpdate, WOLQuickMatchMenuUpdate, WOLWelcomeMenuUpdate, WOLStatusMenuUpdate, WOLQMScoreScreenUpdate,
  WOLCustomScoreScreenUpdate, NetworkDirectConnectUpdate, ScoreScreenUpdate, DownloadMenuUpdate, PopupReplayUpdate,
})

const winLayoutShutdownTable = functionTable({
  MainMenuShutdown, OptionsMenuShutdown, SaveLoadMenuShutdown, PopupCommunicatorShutdown, KeyboardOptionsMenuShutdown, SinglePlayerMenuShutdown, MapSelectMenuShutdown,
  LanLobbyMenuShutdown, ReplayMenuShutdown, CreditsMenuShutdown, LanGameOptionsMenuShutdown, LanMapSelectMenuShutdown, SkirmishGameOptionsMenuShutdown,
  SkirmishMapSelectMenuShutdown, ChallengeMenuShutdown, WOLLadderScreenShutdown, WOLLoginMenuShutdown, WOLLocaleSelectShutdown, WOLLobbyMenuShutdown,
  WOLGameSetupMenuShutdown, WOLMapSelectMenuShutdown, WOLBuddyOverlayShutdown, GameSpyPlayerInfoOverlayShutdown, WOLMessageWindowShutdown, WOLQuickMatchMenuShutdown,
  WOLWelcomeMenuShutdown, WOLStatusMenuShutdown, WOLQMScoreScreenShutdown, WOLCustomScoreScreenShutdown, NetworkDirectConnectShutdown, ScoreScreenShutdown,
  DownloadMenuShutdown, PopupReplayShutdown,
})


/** Collection of functions, to find the callbacks of windows by their names. */
export class FunctionLexicon extends SubsystemInterface {
  /** the lookup tables */
  m_tables: (FunctionLexicon_TableEntry[] | null)[] = Array.from({ length: FunctionLexicon_TableIndex.MAX_FUNCTION_TABLES }, () => null)

  /** The names of a table get their numbers in the order of the table. */
  loadTable(table: FunctionLexicon_TableEntry[] | null, tableIndex: FunctionLexicon_TableIndex): void {
    if (table === null) return
    for (const entry of table) entry.key = G.TheNameKeyGenerator!.nameToKey(entry.name)
    this.m_tables[tableIndex] = table
  }

  /** Search the provided table for a function matching the key */
  keyToFunc(key: NameKeyType, table: FunctionLexicon_TableEntry[] | null): Callback {
    if (key === NameKeyType.NAMEKEY_INVALID || table === null) return null
    for (const entry of table) if (entry.key === key) return entry.func
    return null
  }

  /** TABLE_ANY searches all tables. */
  findFunction(key: NameKeyType, index: FunctionLexicon_TableIndex): Callback {
    let func: Callback = null
    if (key === NameKeyType.NAMEKEY_INVALID) return null

    if (index === FunctionLexicon_TableIndex.TABLE_ANY) {
      for (let i = 0; i < FunctionLexicon_TableIndex.MAX_FUNCTION_TABLES; i++) {
        func = this.keyToFunc(key, this.m_tables[i]!)
        if (func) break
      }
    } else {
      func = this.keyToFunc(key, this.m_tables[index]!)
    }
    return func
  }

  override destroy(): void {
    super.destroy()
  }

  override init(): void {
    this.loadTable(gameWinDrawTable, FunctionLexicon_TableIndex.TABLE_GAME_WIN_DRAW)
    this.loadTable(gameWinSystemTable, FunctionLexicon_TableIndex.TABLE_GAME_WIN_SYSTEM)
    this.loadTable(gameWinInputTable, FunctionLexicon_TableIndex.TABLE_GAME_WIN_INPUT)
    this.loadTable(gameWinTooltipTable, FunctionLexicon_TableIndex.TABLE_GAME_WIN_TOOLTIP)

    this.loadTable(winLayoutInitTable, FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_INIT)
    this.loadTable(winLayoutUpdateTable, FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_UPDATE)
    this.loadTable(winLayoutShutdownTable, FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_SHUTDOWN)

    this.validate()
  }

  /** nothing dynamically loaded, just reinit the tables */
  override reset(): void {
    this.init()
  }

  override update(): void {}

  /** Is each function there only once? */
  validate(): boolean {
    let valid = true
    for (let i = 0; i < FunctionLexicon_TableIndex.MAX_FUNCTION_TABLES; i++) {
      for (const sourceEntry of this.m_tables[i] ?? []) {
        if (!sourceEntry.func) continue
        for (let j = 0; j < FunctionLexicon_TableIndex.MAX_FUNCTION_TABLES; j++) {
          for (const lookAtEntry of this.m_tables[j] ?? []) {
            if (sourceEntry !== lookAtEntry && sourceEntry.func === lookAtEntry.func) valid = false
          }
        }
      }
    }
    return valid
  }

  getTable(index: FunctionLexicon_TableIndex): FunctionLexicon_TableEntry[] | null {
    return this.m_tables[index]!
  }

  gameWinSystemFunc(key: NameKeyType, index: FunctionLexicon_TableIndex = FunctionLexicon_TableIndex.TABLE_GAME_WIN_SYSTEM): Callback {
    return this.findFunction(key, index)
  }

  gameWinInputFunc(key: NameKeyType, index: FunctionLexicon_TableIndex = FunctionLexicon_TableIndex.TABLE_GAME_WIN_INPUT): Callback {
    return this.findFunction(key, index)
  }

  gameWinTooltipFunc(key: NameKeyType, index: FunctionLexicon_TableIndex = FunctionLexicon_TableIndex.TABLE_GAME_WIN_TOOLTIP): Callback {
    return this.findFunction(key, index)
  }

  gameWinDrawFunc(key: NameKeyType, index: FunctionLexicon_TableIndex = FunctionLexicon_TableIndex.TABLE_ANY): Callback {
    if (index === FunctionLexicon_TableIndex.TABLE_ANY) {
      // first search the device depended table then the device independent table
      return this.findFunction(key, FunctionLexicon_TableIndex.TABLE_GAME_WIN_DEVICEDRAW) ?? this.findFunction(key, FunctionLexicon_TableIndex.TABLE_GAME_WIN_DRAW)
    }
    return this.findFunction(key, index)
  }

  winLayoutInitFunc(key: NameKeyType, index: FunctionLexicon_TableIndex = FunctionLexicon_TableIndex.TABLE_ANY): Callback {
    if (index === FunctionLexicon_TableIndex.TABLE_ANY) {
      // first search the device depended table then the device independent table
      return this.findFunction(key, FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_DEVICEINIT) ?? this.findFunction(key, FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_INIT)
    }
    return this.findFunction(key, index)
  }

  winLayoutUpdateFunc(key: NameKeyType, index: FunctionLexicon_TableIndex = FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_UPDATE): Callback {
    return this.findFunction(key, index)
  }

  winLayoutShutdownFunc(key: NameKeyType, index: FunctionLexicon_TableIndex = FunctionLexicon_TableIndex.TABLE_WIN_LAYOUT_SHUTDOWN): Callback {
    return this.findFunction(key, index)
  }
}
