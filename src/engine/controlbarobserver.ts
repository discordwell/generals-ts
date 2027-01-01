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

// Translated to TypeScript and changed: ControlBarObserver.cpp. All things related to the Observer Control bar, are in here.

import {
  ControlBar, format, G, GadgetButtonGetData, GadgetButtonSetData, GadgetButtonSetEnabledImage, GadgetGameMessage, GadgetStaticTextSetText, GameMakeColor, type GameWindow, GameWindowMessage,
  KINDOFMASK_NONE, KindOfType, MAKE_KINDOF_MASK, MAX_PLAYER_COUNT, MAX_SLOTS, ROWS, mixin, NAMEKEY, NameKeyType, type Player, PlayerType, WIN_STATUS_USE_OVERLAY_STATES, WindowMsgHandledType,
} from './all.ts'
import { readable } from './manycolours.ts'

const MAX_BUTTONS = 8

const units = MAKE_KINDOF_MASK(KindOfType.KINDOF_SCORE)
const structures = MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE)
const buildings = [KindOfType.KINDOF_SCORE, KindOfType.KINDOF_SCORE_CREATE, KindOfType.KINDOF_SCORE_DESTROY].map((kind) => MAKE_KINDOF_MASK(kind, KindOfType.KINDOF_STRUCTURE))

export const ControlBarObserverFile = {
  buttonPlayerID: new Array<NameKeyType>(MAX_BUTTONS).fill(NameKeyType.NAMEKEY_INVALID),
  staticTextPlayerID: new Array<NameKeyType>(MAX_BUTTONS).fill(NameKeyType.NAMEKEY_INVALID),
  ObserverPlayerInfoWindow: null as GameWindow | null,
  ObserverPlayerListWindow: null as GameWindow | null,
  buttonPlayer: new Array<GameWindow | null>(MAX_BUTTONS).fill(null),
  staticTextPlayer: new Array<GameWindow | null>(MAX_BUTTONS).fill(null),
  buttonCancelID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  winFlag: null as GameWindow | null,
  winGeneralPortrait: null as GameWindow | null,
  staticTextNumberOfUnits: null as GameWindow | null,
  staticTextNumberOfBuildings: null as GameWindow | null,
  staticTextNumberOfUnitsKilled: null as GameWindow | null,
  staticTextNumberOfUnitsLost: null as GameWindow | null,
  staticTextPlayerName: null as GameWindow | null,
}
const file = ControlBarObserverFile

/** System callback for the ControlBarObserverSystem */
export function ControlBarObserverSystem(window: GameWindow | null, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  const bar = G.TheControlBar!
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GadgetGameMessage.GBM_MOUSE_ENTERING:
    case GadgetGameMessage.GBM_MOUSE_LEAVING:
      break

    case GadgetGameMessage.GBM_SELECTED:
    case GadgetGameMessage.GBM_SELECTED_RIGHT: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.buttonCancelID) {
        bar.setObserverLookAtPlayer(null)
        file.ObserverPlayerInfoWindow!.winHide(true)
        file.ObserverPlayerListWindow!.winHide(false)
        bar.populateObserverList()
      }
      const i = file.buttonPlayerID.indexOf(controlID)
      if (i >= 0) {
        file.ObserverPlayerInfoWindow!.winHide(false)
        file.ObserverPlayerListWindow!.winHide(true)
        bar.setObserverLookAtPlayer(GadgetButtonGetData(file.buttonPlayer[i]!) as Player | null)
        if (bar.getObserverLookAtPlayer()) bar.populateObserverInfoWindow()
      }
      break
    }

    default:
      return WindowMsgHandledType.MSG_IGNORED
  }

  return WindowMsgHandledType.MSG_HANDLED
}

/** The functions of ControlBar that stand in ControlBarObserver.cpp. */
export class ControlBar_Observer {
  /** Initialize the Observer controls. Must be called after we've already loaded the window. */
  initObserverControls(this: ControlBar): void {
    const manager = G.TheWindowManager!
    file.ObserverPlayerInfoWindow = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ObserverPlayerInfoWindow'))
    file.ObserverPlayerListWindow = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ObserverPlayerListWindow'))

    for (let i = 0; i < MAX_BUTTONS; i++) {
      file.buttonPlayerID[i] = NAMEKEY(format('ControlBar.wnd:ButtonPlayer%d', i))
      file.buttonPlayer[i] = manager.winGetWindowFromId(file.ObserverPlayerListWindow, file.buttonPlayerID[i]!)
      file.staticTextPlayerID[i] = NAMEKEY(format('ControlBar.wnd:StaticTextPlayer%d', i))
      file.staticTextPlayer[i] = manager.winGetWindowFromId(file.ObserverPlayerListWindow, file.staticTextPlayerID[i]!)
    }

    file.staticTextNumberOfUnits = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfUnits'))
    file.staticTextNumberOfBuildings = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfBuildings'))
    file.staticTextNumberOfUnitsKilled = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfUnitsKilled'))
    file.staticTextNumberOfUnitsLost = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfUnitsLost'))
    file.staticTextPlayerName = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextPlayerName'))
    file.winFlag = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:WinFlag'))
    file.winGeneralPortrait = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:WinGeneralPortrait'))

    file.buttonCancelID = NAMEKEY('ControlBar.wnd:ButtonCancel')
  }

  populateObserverList(this: ControlBar): void {
    const { buttonPlayer, staticTextPlayer } = file
    let currentButton = 0

    const showPlayer = (p: Player): GameWindow => {
      const button = buttonPlayer[currentButton]!
      GadgetButtonSetData(button, p)
      GadgetButtonSetEnabledImage(button, p.getPlayerTemplate()!.getEnabledImage())
      button.winSetTooltip(p.getPlayerDisplayName())
      button.winHide(false)
      button.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      return staticTextPlayer[currentButton]!
    }
    const showText = (staticText: GameWindow, p: Player): void => {
      const playerColor = p.getPlayerColor()
      const backColor = GameMakeColor(0, 0, 0, 255)
      staticText.winSetEnabledTextColors(playerColor, backColor)
      staticText.winHide(false)
    }

    if (G.TheRecorder!.isMultiplayer()) {
      for (let i = 0; i < MAX_SLOTS && currentButton < MAX_BUTTONS; ++i) {
        const p = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(format('player%d', i)))
        if (p) {
          if (p.isPlayerObserver()) continue
          const staticText = showPlayer(p)

          // As in the reference. The C++ takes slot currentButton: with an observer or an empty slot before it, the team is that of another player.
          const slot = G.TheGameInfo!.getConstSlot(i)!
          showText(staticText, p)
          let teamStr = format('Team:%d', slot.getTeamNumber() + 1)
          if (slot.isAI() && slot.getTeamNumber() === -1) teamStr = 'Team:AI'

          const text = format(G.TheGameText!.fetch('CONTROLBAR:ObsPlayerLabel'), p.getPlayerDisplayName(), G.TheGameText!.fetch(teamStr))

          GadgetStaticTextSetText(staticText, text)

          ++currentButton
        }
      }
    } else {
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        const p = G.ThePlayerList!.getNthPlayer(i)
        if (p && !p.isPlayerObserver() && p.getPlayerType() === PlayerType.PLAYER_HUMAN) {
          const staticText = showPlayer(p)

          showText(staticText, p)
          GadgetStaticTextSetText(staticText, p.getPlayerDisplayName())

          ++currentButton
          break
        }
      }
    }
    for (; currentButton < MAX_BUTTONS; ++currentButton) {
      buttonPlayer[currentButton]!.winHide(true)
      staticTextPlayer[currentButton]!.winHide(true)
    }
  }

  populateObserverInfoWindow(this: ControlBar): void {
    if (file.ObserverPlayerInfoWindow!.winIsHidden()) return

    const player = this.m_observerLookAtPlayer
    if (!player) {
      file.ObserverPlayerInfoWindow!.winHide(true)
      file.ObserverPlayerListWindow!.winHide(false)
      this.populateObserverList()
      return
    }

    const numUnits = player.countObjects(units, structures)
    GadgetStaticTextSetText(file.staticTextNumberOfUnits, format('%d', numUnits))

    let numBuildings = 0
    for (const mask of buildings) numBuildings += player.countObjects(mask, KINDOFMASK_NONE)
    GadgetStaticTextSetText(file.staticTextNumberOfBuildings, format('%d', numBuildings))
    GadgetStaticTextSetText(file.staticTextNumberOfUnitsKilled, format('%d', player.getScoreKeeper().getTotalUnitsDestroyed()))
    GadgetStaticTextSetText(file.staticTextNumberOfUnitsLost, format('%d', player.getScoreKeeper().getTotalUnitsLost()))
    GadgetStaticTextSetText(file.staticTextPlayerName, player.getPlayerDisplayName())
    // Not in the C++: of the colors for many some are too dark for this bar.
    file.staticTextPlayerName!.winSetEnabledTextColors(MAX_SLOTS > ROWS ? readable(player.getPlayerColor()) : player.getPlayerColor(), GameMakeColor(0, 0, 0, 255))
    file.winFlag!.winSetEnabledImage(0, player.getPlayerTemplate()!.getFlagWaterMarkImage())
    file.winGeneralPortrait!.winHide(false)
  }
}
mixin(ControlBar, ControlBar_Observer)
