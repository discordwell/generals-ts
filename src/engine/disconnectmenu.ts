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

// Translated to TypeScript and changed: DisconnectMenu.cpp and DisconnectMenu.h, DisconnectWindow.cpp, and the two functions of DisconnectManager.cpp that say which row belongs to which slot.
//
// Left out: what the original says of the machine that passes the packets on. The room (room.ts) says for whom the others wait, for how long and what happens then, and hears the votes.

import {
  G, GadgetGameMessage, GadgetListBoxAddEntryText, GadgetListBoxReset, GadgetStaticTextSetText, GadgetTextEntryGetText, GadgetTextEntrySetText, GameMakeColor, type GameWindow, HideDiplomacy,
  HideInGameChat, HideQuitMenu, NAMEKEY, type WindowLayout, WindowMsgHandledType, ref, trim,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const chatNormalColor = GameMakeColor(255, 0, 0, 255)

/** The window has rows for the seven others. */
const ROWS = 7

const windowOf = (name: string): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(`DisconnectScreen.wnd:${name}`))

export const DisconnectWindowFile = {
  disconnectMenuLayout: null as WindowLayout | null,
}
const file = DisconnectWindowFile

export class DisconnectMenu {
  private m_isVisible = false
  /** The slot in each row. */
  private readonly m_slots: number[] = []

  showScreen(): void {
    HideDiplomacy()
    HideInGameChat()
    HideQuitMenu()
    ShowDisconnectWindow()
    for (const name of ['StaticPacketRouterTimeout', 'StaticPacketRouterTimeoutLabel']) windowOf(name)?.winHide(true)
    if (!this.m_isVisible) for (let row = 1; row <= ROWS; row++) widen(windowOf(`StaticPlayer${row}Timeout`))
    this.m_isVisible = true
  }

  hideScreen(): void {
    if (this.m_isVisible) HideDisconnectWindow()
    this.m_isVisible = false
  }

  isScreenVisible(): boolean { return this.m_isVisible }

  /** Those for whom the others wait: for how long yet and what happens then, and how many want to go on without them. */
  setPlayers(players: readonly { slot: number; name: string; time: string; votes: number; isVoted: boolean }[]): void {
    this.m_slots.length = 0
    for (let row = 1; row <= ROWS; row++) {
      const player = players[row - 1]
      const button = windowOf(`ButtonKickPlayer${row}`)
      for (const control of [windowOf(`StaticPlayer${row}Name`), windowOf(`StaticPlayer${row}Timeout`), windowOf(`StaticPlayer${row}Votes`), button]) control?.winHide(!player)
      if (!player) continue
      this.m_slots.push(player.slot)
      GadgetStaticTextSetText(windowOf(`StaticPlayer${row}Name`), player.name)
      GadgetStaticTextSetText(windowOf(`StaticPlayer${row}Timeout`), player.time)
      GadgetStaticTextSetText(windowOf(`StaticPlayer${row}Votes`), String(player.votes))
      button?.winEnable(!player.isVoted)
    }
  }

  showChat(text: string): void {
    const displayControl = windowOf('ListboxTextDisplay')
    if (displayControl) GadgetListBoxAddEntryText(displayControl, text, chatNormalColor, -1, -1)
  }

  sendChat(text: string): void { G.TheLAN?.RequestChat(text) }
  quitGame(): void { G.TheLAN?.QuitGame() }
  voteForPlayer(row: number): void {
    const slot = this.m_slots[row]
    if (slot !== undefined) G.TheLAN?.RequestGoOnWithout(slot)
  }
}

/** The original has only the seconds there. */
function widen(control: GameWindow | null): void {
  const width = ref(0), height = ref(0)
  control?.winGetSize(width, height)
  control?.winSetSize(width.value * 3, height.value)
}

/** Show the Disconnect Screen */
function ShowDisconnectWindow(): void {
  if (file.disconnectMenuLayout === null) {
    // load layout from disk
    file.disconnectMenuLayout = G.TheWindowManager!.winCreateLayout('Menus/DisconnectScreen.wnd')
    GadgetTextEntrySetText(windowOf('TextEntry'), '')
    G.TheWindowManager!.winSetFocus(windowOf('TextEntry'))
  }
  file.disconnectMenuLayout!.hide(false)
  windowOf('ButtonQuitGame')?.winEnable(true)
  file.disconnectMenuLayout!.bringForward()

  const textDisplayWindow = windowOf('ListboxTextDisplay')
  GadgetListBoxReset(textDisplayWindow)
}

/** Hide the Disconnect Screen. With the game its windows go. */
function HideDisconnectWindow(): void {
  file.disconnectMenuLayout?.destroyWindows()
  file.disconnectMenuLayout?.destroy()
  file.disconnectMenuLayout = null
}

/** Input callback for the control bar parent */
export function DisconnectControlInput(_window: GameWindow, _msg: number, _mData1: unknown, _mData2: unknown): WindowMsgHandledType {
  return MSG_IGNORED
}

/** System callback for the control bar parent */
export function DisconnectControlSystem(_window: GameWindow, msg: number, mData1: unknown, _mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GadgetGameMessage.GBM_SELECTED: {
      const control = mData1 as GameWindow
      if (control === windowOf('ButtonQuitGame')) {
        control.winEnable(false)
        G.TheDisconnectMenu?.quitGame()
        break
      }
      for (let row = 0; row < ROWS; row++) {
        if (control !== windowOf(`ButtonKickPlayer${row + 1}`)) continue
        control.winEnable(false)
        G.TheDisconnectMenu?.voteForPlayer(row)
      }
      break
    }

    case GadgetGameMessage.GEM_EDIT_DONE: {
      const textEntryWindow = windowOf('TextEntry')
      if (mData1 !== textEntryWindow) break
      // Take the user's input and send it to the others
      const txtInput = trim(GadgetTextEntryGetText(textEntryWindow))
      GadgetTextEntrySetText(textEntryWindow, '')
      if (txtInput !== '') G.TheDisconnectMenu?.sendChat(txtInput)
      break
    }

    default:
      return MSG_IGNORED
  }
  return MSG_HANDLED
}
