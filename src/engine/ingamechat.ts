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

import {
  G, GadgetGameMessage, GadgetStaticTextSetText, GadgetTextEntryGetText, GadgetTextEntrySetText, type GameWindow, GameWindowMessage, InGameChatType, KeyDefType, MAX_SLOTS, NAMEKEY,
  type Ref, Relationship, StaticNameKey, WindowMsgHandledType, format, getQR2HostingStatus, isThreadHosting, nextToken, ref, toLower, translate_UnicodeString, trim,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const InGameChatFile = {
  chatWindow: null as GameWindow | null,
  chatTextEntry: null as GameWindow | null,
  chatTypeStaticText: null as GameWindow | null,
  s_savedChat: '',
  inGameChatType: InGameChatType.INGAME_CHAT_ALLIES as InGameChatType,

  textEntryChatID: new StaticNameKey('InGameChat.wnd:TextEntryChat'),
  chatTypeStaticTextID: new StaticNameKey('InGameChat.wnd:StaticTextChatType'),
  buttonClearID: new StaticNameKey('InGameChat.wnd:ButtonClear'),
  justHid: false,
}
const file = InGameChatFile

export function ShowInGameChat(immediate = true): void {
  if (G.TheGameLogic!.isInReplayGame()) return

  if (G.TheInGameUI!.isQuitMenuVisible()) return

  if (G.TheDisconnectMenu && G.TheDisconnectMenu.isScreenVisible()) return

  if (file.chatWindow) {
    file.chatWindow.winHide(false)
    file.chatWindow.winEnable(true)
    file.chatTextEntry!.winHide(false)
    file.chatTextEntry!.winEnable(true)
    GadgetTextEntrySetText(file.chatTextEntry, file.s_savedChat)
    file.s_savedChat = ''
  } else {
    file.chatWindow = G.TheWindowManager!.winCreateFromScript('InGameChat.wnd')

    file.chatTextEntry = G.TheWindowManager!.winGetWindowFromId(null, file.textEntryChatID.key())
    GadgetTextEntrySetText(file.chatTextEntry, '')

    file.chatTypeStaticText = G.TheWindowManager!.winGetWindowFromId(null, file.chatTypeStaticTextID.key())
  }
  G.TheWindowManager!.winSetFocus(file.chatTextEntry)
  SetInGameChatType(InGameChatType.INGAME_CHAT_EVERYONE)
}

export function ResetInGameChat(): void {
  if (file.chatWindow) G.TheWindowManager!.winDestroy(file.chatWindow)
  file.chatWindow = null
  file.chatTextEntry = null
  file.chatTypeStaticText = null
  file.s_savedChat = ''
}

export function HideInGameChat(immediate = true): void {
  if (file.chatWindow) {
    file.s_savedChat = GadgetTextEntryGetText(file.chatTextEntry)
    file.chatWindow.winHide(true)
    file.chatWindow.winEnable(false)
    file.chatTextEntry!.winHide(true)
    file.chatTextEntry!.winEnable(false)
    G.TheWindowManager!.winSetFocus(null)
  }
  G.TheWindowManager!.winSetFocus(null)
}

export function SetInGameChatType(chatType: InGameChatType): void {
  file.inGameChatType = chatType
  if (file.chatTypeStaticText) {
    switch (file.inGameChatType) {
      case InGameChatType.INGAME_CHAT_EVERYONE:
        if (G.ThePlayerList!.getLocalPlayer()!.isPlayerActive()) GadgetStaticTextSetText(file.chatTypeStaticText, G.TheGameText!.fetch('Chat:Everyone'))
        else GadgetStaticTextSetText(file.chatTypeStaticText, G.TheGameText!.fetch('Chat:Observers'))
        break
      case InGameChatType.INGAME_CHAT_ALLIES:
        GadgetStaticTextSetText(file.chatTypeStaticText, G.TheGameText!.fetch('Chat:Allies'))
        break
      case InGameChatType.INGAME_CHAT_PLAYERS:
        GadgetStaticTextSetText(file.chatTypeStaticText, G.TheGameText!.fetch('Chat:Players'))
        break
    }
  }
}

export function IsInGameChatActive(): boolean {
  if (file.chatWindow !== null) {
    if (file.chatWindow.winIsHidden() === false) {
      return true
    }
  }
  return false
}

// Slash commands
export function handleInGameSlashCommands(uText: string): boolean {
  const message = translate_UnicodeString(uText)

  if (message[0] !== '/') {
    return false // not a slash command
  }

  const remainder = ref(message.slice(1))
  const token = ref('')
  nextToken(remainder, token)
  token.value = toLower(token.value)

  if (token.value === 'host') {
    const s = format('Hosting qr2:%d thread:%d', getQR2HostingStatus(), isThreadHosting)
    G.TheInGameUI!.message(s)
    return true // was a slash command
  }

  return false // not a slash command
}

export function ToggleInGameChat(immediate = true): void {
  if (file.justHid) {
    file.justHid = false
    return
  }

  if (G.TheGameLogic!.isInReplayGame()) return

  // no chat without a GameInfo, as in the reference
  const TheGameInfo = G.TheGameInfo
  if (TheGameInfo === null || (!TheGameInfo.isMultiPlayer() && G.TheWritableGlobalData!.m_netMinPlayers !== 0)) return

  if (file.chatWindow) {
    const show = file.chatWindow.winIsHidden()
    if (show) ShowInGameChat(immediate)
    else {
      if (file.chatTextEntry) {
        // Send what is there, clear it out, and hide the window
        const msg = ref(trim(GadgetTextEntryGetText(file.chatTextEntry)))
        if (msg.value !== '' && !handleInGameSlashCommands(msg.value)) {
          const localPlayer = G.ThePlayerList!.getLocalPlayer()
          let playerMask = 0

          for (let i = 0; i < MAX_SLOTS; ++i) {
            const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))
            if (player && localPlayer) {
              switch (file.inGameChatType) {
                case InGameChatType.INGAME_CHAT_EVERYONE:
                  if (!TheGameInfo.getConstSlot(i)!.isMuted()) playerMask |= 1 << i
                  break
                case InGameChatType.INGAME_CHAT_ALLIES:
                  if (
                    (player.getRelationship(localPlayer.getDefaultTeam()) === Relationship.ALLIES &&
                      localPlayer.getRelationship(player.getDefaultTeam()) === Relationship.ALLIES) ||
                    player === localPlayer
                  ) {
                    playerMask |= 1 << i
                  }
                  break
                case InGameChatType.INGAME_CHAT_PLAYERS:
                  if (player === localPlayer) playerMask |= 1 << i
                  break
              }
            }
          }
          G.TheLanguageFilter!.filterLine(msg)
          G.TheNetwork!.sendChat(msg.value, playerMask)
        }
        GadgetTextEntrySetText(file.chatTextEntry, '')
        HideInGameChat(immediate)
        file.justHid = true
      }
    }
  } else {
    ShowInGameChat(immediate)
  }
}

export function InGameChatInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CHAR: {
      const key = (mData1 as number) & 0xff

      switch (key) {
        case KeyDefType.KEY_ESC: {
          HideInGameChat()
          return MSG_HANDLED
        }
      }

      return MSG_HANDLED
    }
  }

  return MSG_IGNORED
}

export function InGameChatSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GadgetGameMessage.GGM_FOCUS_CHANGE:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS: {
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true

      return MSG_HANDLED
    }

    case GadgetGameMessage.GEM_EDIT_DONE: {
      ToggleInGameChat()

      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      const control = mData1 as GameWindow | null
      const buttonClearID = file.buttonClearID.key()
      if (control && control.winGetWindowId() === buttonClearID) {
        if (file.chatTextEntry) GadgetTextEntrySetText(file.chatTextEntry, '')
        file.s_savedChat = ''
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
