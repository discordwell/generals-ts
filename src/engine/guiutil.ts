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

// Translated to TypeScript and changed: GUIUtil.h and GUIUtil.cpp.

import {
  G, GadgetButtonSetEnabledColor, GadgetComboBoxAddEntry, GadgetComboBoxGetItemData, GadgetComboBoxGetLength, GadgetComboBoxGetEditBox, GadgetComboBoxGetText, GadgetComboBoxHideList, GadgetComboBoxReset,
  GadgetComboBoxSetItemData, GadgetComboBoxSetSelectedPos, GadgetComboBoxSetText, type GameInfo, GameMakeColor, type GameWindow, MAX_SLOTS, type Money, NAMEKEY, PLAYERTEMPLATE_OBSERVER, ROWS,
  PLAYERTEMPLATE_RANDOM, WIN_STATUS_ENABLED, WIN_STATUS_IMAGE, WouldMapTransfer, format,
} from './all.ts'

export type GameWindows = (GameWindow | null)[]

/** LANAPICallbacks.cpp */
const acceptTrueColor = GameMakeColor(0, 255, 0, 255)
const acceptFalseColor = GameMakeColor(255, 0, 0, 255)

export const GUIUtilFile = {
  winInitialized: false,
}

export function EnableSlotListUpdates(val: boolean): void {
  GUIUtilFile.winInitialized = val
}

export function AreSlotListUpdatesEnabled(): boolean {
  return GUIUtilFile.winInitialized
}

export function EnableAcceptControls(
  Enabled: boolean, myGame: GameInfo, comboPlayer: GameWindows, comboColor: GameWindows, comboPlayerTemplate: GameWindows, comboTeam: GameWindows, buttonAccept: GameWindows | null,
  buttonStart: GameWindow | null, buttonMapStartPosition: GameWindows, slotNum = -1,
): void {
  if (slotNum === -1 || slotNum >= MAX_SLOTS) slotNum = myGame.getLocalSlotNum()

  const isObserver = myGame.getConstSlot(slotNum)!.getPlayerTemplate() === PLAYERTEMPLATE_OBSERVER

  if (!myGame.amIHost()) buttonStart?.winEnable(Enabled)
  if (comboColor[slotNum]) {
    if (isObserver) GadgetComboBoxHideList(comboColor[slotNum]!)
    comboColor[slotNum]!.winEnable(Enabled && !isObserver)
  }
  comboPlayerTemplate[slotNum]?.winEnable(Enabled)
  if (comboTeam[slotNum]) {
    if (isObserver) GadgetComboBoxHideList(comboTeam[slotNum]!)
    comboTeam[slotNum]!.winEnable(Enabled && !isObserver)
  }

  let canChooseStartSpot = !isObserver
  for (let i = 0; i < MAX_SLOTS && !canChooseStartSpot && myGame.amIHost(); ++i) {
    if (myGame.getConstSlot(i)?.isAI()) canChooseStartSpot = true
  }

  if (slotNum === myGame.getLocalSlotNum()) {
    const enable = myGame.getConstSlot(myGame.getLocalSlotNum())!.hasMap() && Enabled && canChooseStartSpot
    for (let i = 0; i < MAX_SLOTS; ++i) buttonMapStartPosition[i]?.winEnable(enable)
  }
}

export function ShowUnderlyingGUIElements(show: boolean, layoutFilename: string, parentName: string, gadgetsToHide: readonly string[], perPlayerGadgetsToHide: readonly string[]): void {
  const parent = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(`${layoutFilename}:${parentName}`))
  if (!parent) return

  // hide some GUI elements of the screen underneath
  for (const text of gadgetsToHide) {
    G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY(`${layoutFilename}:${text}`))?.winHide(!show)
  }

  for (const text of perPlayerGadgetsToHide) {
    for (let player = 0; player < MAX_SLOTS; ++player) {
      G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY(`${layoutFilename}:${text}${player}`))?.winHide(!show)
    }
  }
}

/** Adds a line whose data is `data`. */
function addEntry(comboBox: GameWindow | null, text: string, color: number, data: number): number {
  const newIndex = GadgetComboBoxAddEntry(comboBox, text, color)
  GadgetComboBoxSetItemData(comboBox, newIndex, data)
  return newIndex
}

export function PopulateColorComboBox(comboBox: number, comboArray: GameWindows, myGame: GameInfo, isObserver = false): void {
  const TheMultiplayerSettings = G.TheMultiplayerSettings!
  const TheGameText = G.TheGameText!
  const numColors = TheMultiplayerSettings.getNumColors()
  const availableColors = new Array<boolean>(numColors).fill(true)

  for (let i = 0; i < MAX_SLOTS; i++) {
    const slot = myGame.getSlot(i)
    if (slot && i !== comboBox && slot.getColor() >= 0 && slot.getColor() < numColors) availableColors[slot.getColor()] = false
  }

  const combo = comboArray[comboBox]!
  const wasObserver = GadgetComboBoxGetLength(combo) === 1
  GadgetComboBoxReset(combo)

  addEntry(combo, isObserver ? TheGameText.fetch('GUI:None') : TheGameText.fetch('GUI:???'), TheMultiplayerSettings.getColor(PLAYERTEMPLATE_RANDOM)!.getColor(), -1)

  if (isObserver) {
    GadgetComboBoxSetSelectedPos(combo, 0)
    return
  }

  for (let c = 0; c < numColors; ++c) {
    const def = TheMultiplayerSettings.getColor(c)
    if (!def || !availableColors[c]) continue

    addEntry(combo, TheGameText.fetch(def.getTooltipName()), def.getColor(), c)
  }
  if (wasObserver) GadgetComboBoxSetSelectedPos(combo, 0)
}

export function PopulatePlayerTemplateComboBox(comboBox: number, comboArray: GameWindows, myGame: GameInfo, allowObservers: boolean): void {
  const TheMultiplayerSettings = G.TheMultiplayerSettings!
  const TheGameText = G.TheGameText!
  const numPlayerTemplates = G.ThePlayerTemplateStore!.getPlayerTemplateCount()

  const combo = comboArray[comboBox]!
  GadgetComboBoxReset(combo)

  let def = TheMultiplayerSettings.getColor(PLAYERTEMPLATE_RANDOM)!
  addEntry(combo, TheGameText.fetch('GUI:Random'), def.getColor(), PLAYERTEMPLATE_RANDOM)

  const seenSides = new Set<string>()

  for (let c = 0; c < numPlayerTemplates; ++c) {
    const fac = G.ThePlayerTemplateStore!.getNthPlayerTemplate(c)
    if (!fac) continue

    if (fac.getStartingBuilding() === '') continue

    if (myGame.oldFactionsOnly() && !fac.isOldFaction()) continue

    // Prevent players from selecting the disabled Generals for use.
    // This is also enforced at game loading (GameLogic.cpp and UserPreferences.cpp).
    const general = G.TheChallengeGenerals?.getGeneralByTemplateName(fac.getName()) ?? null
    if (general && !general.isStartingEnabled()) continue

    const side = `SIDE:${fac.getSide()}`
    if (seenSides.has(side)) continue

    seenSides.add(side)

    addEntry(combo, TheGameText.fetch(side), def.getColor(), c)
  }

  // disabling observers for Multiplayer test
  if (allowObservers) {
    def = TheMultiplayerSettings.getColor(PLAYERTEMPLATE_OBSERVER)!
    addEntry(combo, TheGameText.fetch('GUI:Observer'), def.getColor(), PLAYERTEMPLATE_OBSERVER)
  }
  GadgetComboBoxSetSelectedPos(combo, 0)
}

export function PopulateTeamComboBox(comboBox: number, comboArray: GameWindows, myGame: GameInfo, isObserver = false): void {
  const TheGameText = G.TheGameText!
  const numTeams = ROWS / 2

  const combo = comboArray[comboBox]!
  GadgetComboBoxReset(combo)

  const def = G.TheMultiplayerSettings!.getColor(PLAYERTEMPLATE_RANDOM)!
  addEntry(combo, TheGameText.fetch('Team:0'), def.getColor(), -1)

  if (isObserver) {
    GadgetComboBoxSetSelectedPos(combo, 0)
    return
  }

  for (let c = 0; c < numTeams; ++c) addEntry(combo, TheGameText.fetch(`Team:${c + 1}`), def.getColor(), c)
  GadgetComboBoxSetSelectedPos(combo, 0)
}

const formatMoneyForStartingCashComboBox = (moneyAmount: Money): string => format(G.TheGameText!.fetch('GUI:StartingMoneyFormat'), moneyAmount.countMoney())

export function PopulateStartingCashComboBox(comboBox: GameWindow | null, myGame: GameInfo): void {
  GadgetComboBoxReset(comboBox)

  // The original takes the dark red of a box that cannot be used when it happens to be shut just then, and the list keeps it. A shut box is drawn darker anyway.
  const color = comboBox!.winGetEnabledTextColor()
  let currentSelectionIndex = -1

  for (const money of G.TheMultiplayerSettings!.getStartingMoneyList()) {
    const newIndex = addEntry(comboBox, formatMoneyForStartingCashComboBox(money), color, money.countMoney())

    if (myGame.getStartingCash().amountEqual(money)) currentSelectionIndex = newIndex
  }

  if (currentSelectionIndex === -1) {
    // the C++ takes the data from behind the end of the list, which the reference repairs
    currentSelectionIndex = addEntry(comboBox, formatMoneyForStartingCashComboBox(myGame.getStartingCash()), color, myGame.getStartingCash().countMoney())
  }

  GadgetComboBoxSetSelectedPos(comboBox, currentSelectionIndex)
}

/** Selects the line whose data is `data`. */
function selectEntry(comboBox: GameWindow | null | undefined, data: number): void {
  if (!comboBox) return
  const max = GadgetComboBoxGetLength(comboBox)
  for (let idx = 0; idx < max; ++idx) {
    if (GadgetComboBoxGetItemData(comboBox, idx) === data) {
      GadgetComboBoxSetSelectedPos(comboBox, idx, true)
      break
    }
  }
}

/** The line of a box whose number is this one. Brutal stands behind Hard in it, and its number does not. */
function lineOf(combo: GameWindow, state: number): number {
  for (let line = 0, count = GadgetComboBoxGetLength(combo); line < count; line++) if (GadgetComboBoxGetItemData(combo, line) === state) return line
  return state
}
/** The slot list displaying function */
export function UpdateSlotList(
  myGame: GameInfo, comboPlayer: GameWindows, comboColor: GameWindows, comboPlayerTemplate: GameWindows, comboTeam: GameWindows, buttonAccept: GameWindows | null,
  buttonStart: GameWindow | null, buttonMapStartPosition: GameWindows,
): void {
  if (!AreSlotListUpdatesEnabled()) return

  const mapData = G.TheMapCache!.findMap(myGame.getMap())
  const willTransfer = mapData ? !mapData.m_isOfficial : WouldMapTransfer(myGame.getMap())

  const enable = (enabled: boolean, slotNum?: number): void =>
    EnableAcceptControls(enabled, myGame, comboPlayer, comboColor, comboPlayerTemplate, comboTeam, buttonAccept, buttonStart, buttonMapStartPosition, slotNum)

  for (let i = 0; i < MAX_SLOTS; i++) {
    const slot = myGame.getSlot(i)!
    const combo = comboPlayer[i] ?? null
    // if i'm host, enable the controls for AI
    if (myGame.amIHost() && slot.isAI()) {
      enable(true, i)
    } else if (myGame.getLocalSlotNum() === i) {
      if (slot.isAccepted() && !myGame.amIHost()) enable(false)
      else enable(slot.hasMap() || willTransfer)
    } else if (myGame.amIHost()) {
      enable(false, i)
    }

    const accept = buttonAccept?.[i]
    if (slot.isHuman()) {
      const newName = slot.getName()
      // Whoever writes his own name there goes on writing, also when somebody else comes or chooses meanwhile.
      const focus = G.TheWindowManager!.winGetFocus()
      const isWritten = combo !== null && focus !== null && i === myGame.getLocalSlotNum() && (focus === combo || focus === GadgetComboBoxGetEditBox(combo))
      if (combo && !isWritten && newName !== GadgetComboBoxGetText(combo)) GadgetComboBoxSetText(combo, newName)
      if (accept) {
        accept.winHide(i === myGame.getHostSlotNum())
        // Color In the little accepted boxes
        if (accept.winGetStatus() & WIN_STATUS_IMAGE) accept.winEnable(slot.isAccepted())
        else GadgetButtonSetEnabledColor(accept, slot.isAccepted() ? acceptTrueColor : acceptFalseColor)
      }
    } else {
      if (combo) GadgetComboBoxSetSelectedPos(combo, lineOf(combo, slot.getState()), true) // In a room for many the menu has boxes for the first eight alone.
      accept?.winHide(true)
    }
    if (!myGame.amIHost()) combo?.winEnable(false)

    const color = comboColor[i]
    if (color && color.winGetStatus() & WIN_STATUS_ENABLED) PopulateColorComboBox(i, comboColor, myGame, slot.getPlayerTemplate() === PLAYERTEMPLATE_OBSERVER)
    selectEntry(color, slot.getColor())
    selectEntry(comboTeam[i], slot.getTeamNumber())
    selectEntry(comboPlayerTemplate[i], slot.getPlayerTemplate())
  }
}
