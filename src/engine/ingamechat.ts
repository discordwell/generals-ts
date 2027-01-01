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

// Translated to TypeScript and changed: InGameChat.cpp, and what GUICallbacks.h declares of it.
//
// Left out: the commands that begin with a slash, whose only one asks about GameSpy.

import {
  G, GadgetGameMessage, GadgetStaticTextSetText, GadgetTextEntryGetText, GadgetTextEntrySetText, type GameWindow, GameWindowMessage, KeyDefType, MAX_SLOTS, NAMEKEY, type Ref, Relationship,
  WindowMsgHandledType, ref, trim,
} from './all.ts'
import { WATCHERS } from '../net/protocol.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const InGameChatType = { INGAME_CHAT_ALLIES: 0, INGAME_CHAT_EVERYONE: 1, INGAME_CHAT_PLAYERS: 2 } as const
export type InGameChatType = (typeof InGameChatType)[keyof typeof InGameChatType]
const { INGAME_CHAT_ALLIES, INGAME_CHAT_EVERYONE, INGAME_CHAT_PLAYERS } = InGameChatType

export const InGameChatFile = {
  chatWindow: null as GameWindow | null,
  chatTextEntry: null as GameWindow | null,
  chatTypeStaticText: null as GameWindow | null,
  s_savedChat: '',
  inGameChatType: INGAME_CHAT_EVERYONE as InGameChatType,
  /** Of ToggleInGameChat: the key that sends a line comes there a second time. */
  justHid: false,
}
const file = InGameChatFile

export function ShowInGameChat(_immediate = true): void {
  if (G.TheGameLogic!.isInReplayGame()) return
  if (G.TheInGameUI!.isQuitMenuVisible()) return
  if (file.chatWindow) {
    file.chatWindow.winHide(false)
    file.chatWindow.winEnable(true)
    file.chatTextEntry!.winHide(false)
    file.chatTextEntry!.winEnable(true)
    GadgetTextEntrySetText(file.chatTextEntry, file.s_savedChat)
    file.s_savedChat = ''
  } else {
    file.chatWindow = G.TheWindowManager!.winCreateFromScript('InGameChat.wnd')
    file.chatTextEntry = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('InGameChat.wnd:TextEntryChat'))
    GadgetTextEntrySetText(file.chatTextEntry, '')
    file.chatTypeStaticText = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('InGameChat.wnd:StaticTextChatType'))
  }
  G.TheWindowManager!.winSetFocus(file.chatTextEntry)
  SetInGameChatType(INGAME_CHAT_EVERYONE)
}

export function ResetInGameChat(): void {
  if (file.chatWindow) G.TheWindowManager!.winDestroy(file.chatWindow)
  file.chatWindow = null
  file.chatTextEntry = null
  file.chatTypeStaticText = null
  file.s_savedChat = ''
}

export function HideInGameChat(_immediate = true): void {
  if (file.chatWindow) {
    file.s_savedChat = GadgetTextEntryGetText(file.chatTextEntry)
    file.chatWindow.winHide(true)
    file.chatWindow.winEnable(false)
    file.chatTextEntry!.winHide(true)
    file.chatTextEntry!.winEnable(false)
  }
  G.TheWindowManager!.winSetFocus(null)
}

export function SetInGameChatType(chatType: InGameChatType): void {
  file.inGameChatType = chatType
  if (!file.chatTypeStaticText) return
  const label = chatType === INGAME_CHAT_ALLIES ? 'Chat:Allies' : chatType === INGAME_CHAT_PLAYERS ? 'Chat:Players' : G.ThePlayerList!.getLocalPlayer()!.isPlayerActive() ? 'Chat:Everyone' : 'Chat:Observers'
  GadgetStaticTextSetText(file.chatTypeStaticText, G.TheGameText!.fetch(label))
}

export function IsInGameChatActive(): boolean {
  return file.chatWindow !== null && !file.chatWindow.winIsHidden()
}

/** The slots that a line of this kind goes to, and those who watch without one. */
function slotsOf(chatType: InGameChatType): number[] {
  const localPlayer = G.ThePlayerList!.getLocalPlayer()
  if (G.TheCrew) return [WATCHERS, ...Array(MAX_SLOTS).keys()]
  const slots = chatType === INGAME_CHAT_EVERYONE ? [WATCHERS] : []
  for (let i = 0; i < MAX_SLOTS; ++i) {
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))
    if (!player || !localPlayer) continue
    const isMeant =
      chatType === INGAME_CHAT_EVERYONE ? !G.TheGameInfo!.getConstSlot(i)!.isMuted()
      : player === localPlayer ? true
      : chatType === INGAME_CHAT_ALLIES && player.getRelationship(localPlayer.getDefaultTeam()) === Relationship.ALLIES && localPlayer.getRelationship(player.getDefaultTeam()) === Relationship.ALLIES
    if (isMeant) slots.push(i)
  }
  return slots
}

export function ToggleInGameChat(immediate = true): void {
  if (file.justHid) {
    file.justHid = false
    return
  }

  if (G.TheGameLogic!.isInReplayGame()) return
  if (!G.TheCrew && !G.TheGameInfo!.isMultiPlayer() && G.TheWritableGlobalData!.m_netMinPlayers) return

  if (!file.chatWindow || file.chatWindow.winIsHidden()) {
    ShowInGameChat(immediate)
    return
  }
  // Send what is there, clear it out, and hide the window
  const msg = trim(GadgetTextEntryGetText(file.chatTextEntry))
  if (msg !== '') {
    const line = ref(msg)
    G.TheLanguageFilter!.filterLine(line)
    G.TheNetwork?.sendChat(line.value, slotsOf(file.inGameChatType))
  }
  GadgetTextEntrySetText(file.chatTextEntry, '')
  HideInGameChat(immediate)
  file.justHid = true
}

export function InGameChatInput(_window: GameWindow, msg: number, mData1: unknown, _mData2: unknown): WindowMsgHandledType {
  if (msg !== GameWindowMessage.GWM_CHAR) return MSG_IGNORED
  if (((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) HideInGameChat()
  return MSG_HANDLED
}

export function InGameChatSystem(_window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GadgetGameMessage.GGM_FOCUS_CHANGE:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GEM_EDIT_DONE:
      ToggleInGameChat()
      break

    case GadgetGameMessage.GBM_SELECTED:
      if ((mData1 as GameWindow | null)?.winGetWindowId() === NAMEKEY('InGameChat.wnd:ButtonClear')) {
        if (file.chatTextEntry) GadgetTextEntrySetText(file.chatTextEntry, '')
        file.s_savedChat = ''
      }
      break

    default:
      return MSG_IGNORED
  }
  return MSG_HANDLED
}
