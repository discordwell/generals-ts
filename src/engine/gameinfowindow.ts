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

// Translated to TypeScript and changed: GameInfoWindow.h and GameInfoWindow.cpp. Only the menus of a local network show this window.

import {
  G, GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color, GadgetListBoxAddEntryText, GadgetListBoxReset, GadgetStaticTextSetText, type GameInfo, GameMakeColor,
  type GameWindow, GameWindowMessage, MAX_SLOTS, NAMEKEY, NameKeyType, PLAYERTEMPLATE_OBSERVER, type Ref, SlotState, type WindowLayout, WindowMsgHandledType, ref, toLower,
  translate_AsciiString,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const GameInfoWindowFile = {
  parent: null as GameWindow | null,
  staticTextGameName: null as GameWindow | null,
  staticTextMapName: null as GameWindow | null,
  listBoxPlayers: null as GameWindow | null,

  gameInfoWindowLayout: null as WindowLayout | null,
}
const file = GameInfoWindowFile

export function CreateLANGameInfoWindow(sizeAndPosWin: GameWindow | null): void {
  const layout = (file.gameInfoWindowLayout ??= G.TheWindowManager!.winCreateLayout('Menus/GameInfoWindow.wnd')!)

  layout.runInit()
  layout.bringForward()
  layout.hide(true)

  if (!file.parent || !sizeAndPosWin) return
  const x = ref(0)
  const y = ref(0)
  sizeAndPosWin.winGetScreenPosition(x, y)
  file.parent.winSetPosition(x.value, y.value)

  const width = ref(0)
  const height = ref(0)
  sizeAndPosWin.winGetSize(width, height)
  file.parent.winSetSize(width.value, height.value)
}

export function DestroyGameInfoWindow(): void {
  if (!file.gameInfoWindowLayout) return
  file.gameInfoWindowLayout.destroyWindows()
  file.gameInfoWindowLayout.destroy()
  file.gameInfoWindowLayout = null
}

const computerNames = new Map<SlotState, string>([[SlotState.SLOT_EASY_AI, 'GUI:EasyAI'], [SlotState.SLOT_MED_AI, 'GUI:MediumAI'], [SlotState.SLOT_BRUTAL_AI, 'GUI:HardAI']])

export function RefreshGameInfoWindow(gameInfo: GameInfo | null, gameName: string): void {
  if (!file.gameInfoWindowLayout || !gameInfo) return
  const { parent, listBoxPlayers } = file

  parent!.winHide(false)
  parent!.winBringToTop()

  // Set the game name
  const host = gameInfo.getSlot(0)!
  GadgetStaticTextSetText(file.staticTextGameName, host.isHuman() ? host.getName() : '')
  // set the map name
  const asciiMap = gameInfo.getMap()
  const md = G.TheMapCache!.get(toLower(asciiMap))
  // can happen if the map will have to be transferred... so use the leaf name (srj)
  GadgetStaticTextSetText(file.staticTextMapName, md ? md.m_displayName : translate_AsciiString(asciiMap.slice(asciiMap.lastIndexOf('\\') + 1)))

  // fill in the player list
  GadgetListBoxReset(listBoxPlayers)

  const numColors = G.TheMultiplayerSettings!.getNumColors()
  const white = GameMakeColor(255, 255, 255, 255)
  for (let i = 0; i < MAX_SLOTS; i++) {
    const slot = gameInfo.getSlot(i)
    if (!slot || !slot.isOccupied()) continue
    const color = slot.getColor()
    const playerColor = color > -1 && color < numColors ? G.TheMultiplayerSettings!.getColor(color)!.getColor() : white
    const computerName = computerNames.get(slot.getState())
    const addedRow = GadgetListBoxAddEntryText(listBoxPlayers, computerName === undefined ? slot.getName() : G.TheGameText!.fetch(computerName), playerColor, -1, 1)

    const playerTemplate = slot.getPlayerTemplate()
    let icon = G.TheMappedImageCollection!.findImageByName('GameinfoRANDOM')
    if (playerTemplate === PLAYERTEMPLATE_OBSERVER) icon = G.TheMappedImageCollection!.findImageByName('GameinfoOBSRVR')
    else if (playerTemplate >= 0 && playerTemplate < G.ThePlayerTemplateStore!.getPlayerTemplateCount()) icon = G.ThePlayerTemplateStore!.getNthPlayerTemplate(playerTemplate)!.getSideIconImage()
    GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color(listBoxPlayers, icon, addedRow, 0, 22, 25)
  }
}

export function HideGameInfoWindow(hide: boolean): void {
  file.parent?.winHide(hide)
}

/** Initialize the GameInfoWindow */
export function GameInfoWindowInit(layout: WindowLayout, userData: unknown): void {
  const key = (name: string): NameKeyType => NAMEKEY(`GameInfoWindow.wnd:${name}`)
  const TheWindowManager = G.TheWindowManager!

  const parent = (file.parent = TheWindowManager.winGetWindowFromId(null, key('ParentGameInfo')))
  file.staticTextGameName = TheWindowManager.winGetWindowFromId(parent, key('StaticTextGameName'))
  file.staticTextMapName = TheWindowManager.winGetWindowFromId(parent, key('StaticTextMapName'))
  file.listBoxPlayers = TheWindowManager.winGetWindowFromId(parent, key('ListBoxPlayers'))

  GadgetStaticTextSetText(file.staticTextGameName, '')
  GadgetStaticTextSetText(file.staticTextMapName, '')
  GadgetListBoxReset(file.listBoxPlayers)
}

/** GameInfo window system callback */
export function GameInfoWindowSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      return MSG_HANDLED

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      return MSG_HANDLED
  }
  return MSG_IGNORED
}
