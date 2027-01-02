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

// Translated to TypeScript and changed: SkirmishGameOptionsMenu.cpp. SkirmishPreferences is in skirmishpreferences.ts.
//
// Nobody asks for a CD: CheckForCDAtGameStart and what belongs to it are left out, as in the reference.

import {
  BRUTAL, BRUTAL_CHOICE, whyNoBrutal,
  BATTLE_HONOR_AIR_WING, BATTLE_HONOR_APOCALYPSE, BATTLE_HONOR_BATTLE_TANK, BATTLE_HONOR_BLITZ10, BATTLE_HONOR_BLITZ5, BATTLE_HONOR_CAMPAIGN_CHINA, BATTLE_HONOR_CAMPAIGN_GLA,
  BATTLE_HONOR_CAMPAIGN_USA, BATTLE_HONOR_CHALLENGE_MODE, BATTLE_HONOR_DOMINATION, BATTLE_HONOR_ENDURANCE, BATTLE_HONOR_OFFICERSCLUB, BATTLE_HONOR_STREAK, BATTLE_HONOR_ULTIMATE,
  BattleHonorTooltip, Clock, type Coord3D, EnableSlotListUpdates, G, GAME_SINGLE_PLAYER, GAME_SKIRMISH, GadgetButtonSetText, GadgetCheckBoxIsChecked, GadgetCheckBoxSetChecked,
  GadgetComboBoxAddEntry, GadgetComboBoxGetItemData, GadgetComboBoxGetLength, GadgetComboBoxGetListBox, GadgetComboBoxGetSelectedPos, GadgetComboBoxGetText, GadgetComboBoxReset,
  GadgetComboBoxSetItemData, GadgetComboBoxSetSelectedPos, GadgetGameMessage, GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color, GadgetListBoxReset,
  GadgetSliderGetPosition, GadgetSliderSetPosition, GadgetStaticTextSetText, GadgetTextEntryGetText, GadgetTextEntrySetText, GameDifficulty, type GameInfo, GameMakeColor, GameMessage_Type,
  GameSlot, type GameWindow, GameWindowMessage, type GameWindows, GetUnsignedIntFromRegistry, HILONGTOSHORT, ICoord2D, InitGameLogicRandom, InsertBattleHonor, KEY_STATE_UP, KeyDefType,
  LOLONGTOSHORT, MAX_GLOBAL_GENERAL_TYPES, ROWS, type MapMetaData, MessageBoxOk, Money, Mouse_MouseCursor, NAMEKEY, NameKeyType, PLAYERTEMPLATE_MIN, ParseAsciiStringToGameInfo,
  PopulateColorComboBox, PopulatePlayerTemplateComboBox, PopulateStartingCashComboBox, PopulateTeamComboBox, type Ref, SHELL_SCRIPT_HOOK_SKIRMISH_CLOSED,
  SHELL_SCRIPT_HOOK_SKIRMISH_ENTERED_FROM_GAME, SHELL_SCRIPT_HOOK_SKIRMISH_OPENED, SUPPLY_TECH_SIZE, ShowUnderlyingGUIElements, SignalUIInteraction, SkirmishBattleHonors, SkirmishGameInfo,
  SkirmishPreferences, SlotState, TechAndSupplyImages, UpdateSlotList, WIN_STATUS_IMAGE, type WinInstanceData, type WindowLayout, WindowMsgHandledType, findDrawPositions, format,
  getMapPreviewImage, isForMany, isOwnMap, playerTemplateComboBoxTooltip, playerTemplateListBoxTooltip, ref, refTo, toInt, toLower, translate_AsciiString, RTS, sizeOfPart,
} from './all.ts'

const fround = Math.fround
const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

const windows = (): GameWindows => new Array<GameWindow | null>(ROWS).fill(null)
const windowIDs = (): NameKeyType[] => new Array<NameKeyType>(ROWS).fill(NameKeyType.NAMEKEY_INVALID)

export const SkirmishGameOptionsMenuFile = {
  // window ids
  parentSkirmishGameOptionsID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  textEntryPlayerNameID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  comboBoxPlayerID: windowIDs(),
  comboBoxColorID: windowIDs(),
  comboBoxPlayerTemplateID: windowIDs(),
  comboBoxTeamID: windowIDs(),
  buttonMapStartPositionID: windowIDs(),
  textEntryMapDisplayID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonExitID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonStartID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonSelectMapID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonResetID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  windowMapID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  sliderGameSpeedID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  staticTextGameSpeedID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  checkBoxLimitSuperweaponsID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  comboBoxStartingCashID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  // Window Pointers
  staticTextGameSpeed: null as GameWindow | null,
  parentSkirmishGameOptions: null as GameWindow | null,
  buttonExit: null as GameWindow | null,
  buttonStart: null as GameWindow | null,
  textEntryMapDisplay: null as GameWindow | null,
  windowMap: null as GameWindow | null,
  textEntryPlayerName: null as GameWindow | null,
  checkBoxLimitSuperweapons: null as GameWindow | null,
  comboBoxStartingCash: null as GameWindow | null,
  comboBoxPlayer: windows(),
  comboBoxColor: windows(),
  comboBoxPlayerTemplate: windows(),
  comboBoxTeam: windows(),
  buttonMapStartPosition: windows(),

  skirmishMapSelectLayout: null as WindowLayout | null,

  initialGadgetDelay: 2,
  justEntered: false,
  buttonPushed: false,
  /** Not in the C++: the page has a match of more than eight beside this menu. Asked when somebody presses the button that begins, and true when it is that match that he means (src/browser/page/largeseat.ts). */
  beginsElsewhere: null as (() => boolean) | null,
  stillNeedsToSetOptions: false,
  doUpdateSlotList: true,
}
const file = SkirmishGameOptionsMenuFile

const GREATER_NO_FPS_LIMIT = 60

/** The number that stands behind the chosen line of a combo box. */
function selectedData(combo: GameWindow | null): number {
  const selIndex = ref(0)
  GadgetComboBoxGetSelectedPos(combo, selIndex)
  return (GadgetComboBoxGetItemData(combo, selIndex.value) ?? 0) as number
}

function getNextSelectablePlayer(start: number): number {
  const game = G.TheSkirmishGameInfo!
  if (!game.amIHost()) return -1
  for (let j = start; j < ROWS; ++j) {
    const slot = game.getSlot(j)
    if (slot && slot.getStartPos() === -1 && (j === game.getLocalSlotNum() || slot.isAI())) return j
  }
  return -1
}

export function setFPSTextBox(sliderPos: number): void {
  const { staticTextGameSpeed } = file
  if (!staticTextGameSpeed) return
  staticTextGameSpeed.winEnable(true)
  if (sliderPos > GREATER_NO_FPS_LIMIT) {
    // set static text to --
    GadgetStaticTextSetText(staticTextGameSpeed, '--')
    return
  } else if (sliderPos === G.TheWritableGlobalData!.m_framesPerSecondLimit) {
    // set different color
    staticTextGameSpeed.winEnable(false)
  }
  GadgetStaticTextSetText(staticTextGameSpeed, format('%2d', sliderPos))
}

/** Frames a second at most, as the slider says it */
export function chosenSpeed(): number {
  const sliderGameSpeed = G.TheWindowManager!.winGetWindowFromId(file.parentSkirmishGameOptions, file.sliderGameSpeedID)
  const maxFPS = GadgetSliderGetPosition(sliderGameSpeed)
  return maxFPS > GREATER_NO_FPS_LIMIT ? 1000 : Math.max(maxFPS, 15)
}

export function reallyDoStart(): void {
  const game = G.TheSkirmishGameInfo!
  if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
  const maxFPS = chosenSpeed()

  G.TheWritableGlobalData!.m_mapName = game.getMap()
  game.startGame(0)
  InitGameLogicRandom(game.getSeed())

  let isSkirmish = true
  const md = G.TheMapCache!.findMap(game.getMap())
  if (md) isSkirmish = md.m_isMultiplayer // we can now select solo campaign maps in Skirmish.

  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
  msg.appendIntegerArgument(isSkirmish ? GAME_SKIRMISH : GAME_SINGLE_PLAYER)
  msg.appendIntegerArgument(GameDifficulty.DIFFICULTY_NORMAL) // not really used; just specified so we can add the game speed last
  msg.appendIntegerArgument(0) // not really used; just specified so we can add the game speed last
  msg.appendIntegerArgument(maxFPS) // FPS limit
}

function startPressed(): void {
  if (file.beginsElsewhere?.()) {
    file.buttonPushed = false
    return
  }
  const TheGameText = G.TheGameText!
  const playerCount = G.TheSkirmishGameInfo!.getNumPlayers()
  const mmd = G.TheMapCache!.get(toLower(G.TheSkirmishGameInfo!.getMap()))
  if (!mmd) {
    file.buttonPushed = false
    MessageBoxOk(TheGameText.fetch('GUI:ErrorStartingGame'), TheGameText.fetch('GUI:CantFindMap'), null)
    return // the reference's repair: the C++ goes on with a map that is not there
  }
  if (playerCount > mmd.m_numPlayers) {
    file.buttonPushed = false
    MessageBoxOk(TheGameText.fetch('GUI:ErrorStartingGame'), format(TheGameText.fetch('GUI:TooManyPlayers'), mmd.m_numPlayers), null)
    return
  }
  reallyDoStart()
}

/** shows tooltips for the tech buildings and supply depots */
export function MapSelectorTooltip(window: GameWindow, instData: WinInstanceData, mouse: number): void {
  const x = LOLONGTOSHORT(mouse)
  const y = HILONGTOSHORT(mouse)

  const pixel = new ICoord2D()
  window.winGetScreenPosition(refTo(pixel, 'x'), refTo(pixel, 'y'))
  const size = sizeOfPart(SUPPLY_TECH_SIZE)
  const isOver = (it: ICoord2D): boolean => x > pixel.x + it.x && x < pixel.x + it.x + size && y > pixel.y + it.y && y < pixel.y + it.y + size

  // Check to see if we mouse over a tech building
  if (G.TheMappedImageCollection!.findImageByName('TecBuilding') && TheSupplyAndTechImageLocations.m_techPosList.some(isOver)) {
    G.TheMouse!.setCursorTooltip(G.TheGameText!.fetch('TOOLTIP:TechBuilding'), -1, null)
    return
  }

  // Check to see if we mouse over a supply dock
  if (G.TheMappedImageCollection!.findImageByName('Cash') && TheSupplyAndTechImageLocations.m_supplyPosList.some(isOver)) {
    G.TheMouse!.setCursorTooltip(G.TheGameText!.fetch('TOOLTIP:SupplyDock'), -1, null)
  }
}

export const TheSupplyAndTechImageLocations = new TechAndSupplyImages()

const sizeOf = (win: GameWindow): ICoord2D => {
  const size = new ICoord2D()
  win.winGetSize(refTo(size, 'x'), refTo(size, 'y'))
  return size
}

/** Where a place of the map stands on its preview. `sizeX` and `sizeY` are the size of what marks it. */
function placeOnPreview(pos: Coord3D, mmd: MapMetaData, ul: ICoord2D, lr: ICoord2D, sizeX: number, sizeY: number): ICoord2D {
  const smallWidth = lr.x - ul.x
  const smallHeight = lr.y - ul.y
  const { lo, hi } = mmd.m_extent
  const place = new ICoord2D()

  // When we actually draw the map, save off it's screen position and use that instead of the map window's position/size
  let position = fround(fround(pos.x - lo.x) / fround(hi.x - lo.x))
  place.x = toInt(fround(fround(fround(position * smallWidth) - Math.trunc(sizeX / 2)) + ul.x))

  position = fround(fround(pos.y - lo.y) / fround(hi.y - lo.y))
  place.y = toInt(fround(fround(fround(fround(1 - position) * smallHeight) - Math.trunc(sizeY / 2)) + ul.y))
  return place
}

export function positionStartSpotControls(win: GameWindow | null, mapWindow: GameWindow | null, pos: Coord3D, mmd: MapMetaData | null, buttonMapStartPositions: GameWindows): void {
  if (!win || !mmd || !mapWindow || !buttonMapStartPositions) return
  const winMapSize = sizeOf(mapWindow)
  const gadgetSize = sizeOf(win)
  const ul = new ICoord2D()
  const lr = new ICoord2D()
  findDrawPositions(0, 0, winMapSize.x, winMapSize.y, mmd.m_extent, ul, lr)
  const gadgetPos = placeOnPreview(pos, mmd, ul, lr, gadgetSize.x, gadgetSize.y)

  // loop through and make sure we're not on top of anyone else
  for (let i = 0; i < ROWS; ++i) {
    if (buttonMapStartPositions[i] === win) break
    const tempPos = new ICoord2D()
    buttonMapStartPositions[i]!.winGetScreenPosition(refTo(tempPos, 'x'), refTo(tempPos, 'y'))
    // we're inside the other gadget
    if (gadgetPos.x > tempPos.x && gadgetPos.x < tempPos.x + gadgetSize.x && gadgetPos.y > tempPos.y && gadgetPos.y < tempPos.y + gadgetSize.y) {
      const closerRight = tempPos.x + gadgetSize.x - gadgetPos.x
      const closerBottom = tempPos.y + gadgetSize.y - gadgetPos.y
      // we're closer to the right then the bottom
      if (closerRight < closerBottom) gadgetPos.x = tempPos.x + gadgetSize.x + 1
      else if (closerBottom < closerRight) gadgetPos.y = tempPos.y + gadgetSize.y + 1
      else {
        gadgetPos.x = tempPos.x + gadgetSize.x + 1
        gadgetPos.y = tempPos.y + gadgetSize.y + 1
      }
    }
  }
  win.winSetPosition(gadgetPos.x, gadgetPos.y)
}

/** `force` changes nothing: the C++ means to remember the last map, and never does. */
export function positionAdditionalImages(mmd: MapMetaData | null, mapWindow: GameWindow | null, force: boolean): void {
  TheSupplyAndTechImageLocations.m_supplyPosList.length = 0
  TheSupplyAndTechImageLocations.m_techPosList.length = 0
  TheSupplyAndTechImageLocations.m_startPosList.length = 0

  if (!mmd || !mapWindow || mapWindow.winIsHidden()) return
  const winMapSize = sizeOf(mapWindow)

  const ul = new ICoord2D()
  const lr = new ICoord2D()
  findDrawPositions(0, 0, winMapSize.x, winMapSize.y, mmd.m_extent, ul, lr)
  if (isForMany(mmd)) {
    for (let i = 1; i <= mmd.m_numStarts; i++) TheSupplyAndTechImageLocations.m_startPosList.push(placeOnPreview(mmd.m_waypoints.get(`Player_${i}_Start`)!, mmd, ul, lr, 0, 0))
    return
  }

  for (const it of mmd.m_supplyPositions) {
    TheSupplyAndTechImageLocations.m_supplyPosList.unshift(placeOnPreview(it, mmd, ul, lr, sizeOfPart(SUPPLY_TECH_SIZE), sizeOfPart(SUPPLY_TECH_SIZE)))
  }

  for (const it of mmd.m_techPositions) {
    TheSupplyAndTechImageLocations.m_techPosList.unshift(placeOnPreview(it, mmd, ul, lr, sizeOfPart(SUPPLY_TECH_SIZE), sizeOfPart(SUPPLY_TECH_SIZE)))
  }
}

function showUnknownMap(mapWindow: GameWindow): void {
  const unknownImage = G.TheMappedImageCollection!.findImageByName('UnknownMap')
  if (unknownImage) {
    mapWindow.winSetStatus(WIN_STATUS_IMAGE)
    mapWindow.winSetEnabledImage(0, unknownImage)
  } else {
    mapWindow.winClearStatus(WIN_STATUS_IMAGE)
  }
}

export function positionStartSpots_AsciiString(mapName: string, buttonMapStartPositions: GameWindows, mapWindow: GameWindow | null): void {
  const mmd = G.TheMapCache!.get(toLower(mapName))
  if (!mmd) {
    mapWindow!.winSetUserData(null)

    showUnknownMap(mapWindow!)

    positionAdditionalImages(null, mapWindow, true)
    for (let i = 0; i < ROWS; ++i) {
      buttonMapStartPositions[i]?.winHide(true)
    }
  } else {
    const image = getMapPreviewImage(mapName)
    if (mapWindow !== null) {
      mapWindow.winSetUserData(G.TheMapCache!.findMap(mapName))
      if (image) {
        mapWindow.winSetStatus(WIN_STATUS_IMAGE)
        mapWindow.winSetEnabledImage(0, image)
      } else {
        showUnknownMap(mapWindow)
      }
    }

    positionAdditionalImages(mmd, mapWindow, true)

    let i = 0
    for (; i < mmd.m_numPlayers && mmd.m_isMultiplayer; ++i) {
      const pos = mmd.m_waypoints.get(`Player_${i + 1}_Start`) // start pos waypoints are 1-based
      if (pos && buttonMapStartPositions[i]) {
        positionStartSpotControls(buttonMapStartPositions[i], mapWindow, pos, mmd, buttonMapStartPositions)
        buttonMapStartPositions[i]?.winHide(false)
      }
    }
    // hide the rest
    for (; i < ROWS; ++i) {
      buttonMapStartPositions[i]?.winHide(true)
    }
  }
}

export function positionStartSpots(myGame: GameInfo, buttonMapStartPositions: GameWindows, mapWindow: GameWindow | null): void {
  let localMapFname = myGame.getMap()
  if (!myGame.isGameInProgress()) {
    const localIdx = myGame.getLocalSlotNum()
    if (localIdx === -1) localMapFname = ''
    else {
      if (!myGame.getConstSlot(localIdx)!.hasMap()) {
        localMapFname = ''
      }
    }
  }
  positionStartSpots_AsciiString(localMapFname, buttonMapStartPositions, mapWindow)
}

export function updateMapStartSpots(myGame: GameInfo, buttonMapStartPositions: GameWindows, onLoadScreen = false): void {
  const mmd = G.TheMapCache!.get(toLower(myGame.getMap()))
  if (!mmd) {
    for (let i = 0; i < ROWS; ++i) {
      buttonMapStartPositions[i]?.winHide(true)
    }
    return
  }

  for (let i = 0; i < ROWS; ++i) {
    const button = buttonMapStartPositions[i]
    if (button) {
      GadgetButtonSetText(button, '')
      if (!onLoadScreen) {
        button.winSetTooltip(G.TheGameText!.fetch('TOOLTIP:StartPosition'))
      }
    }
  }
  for (let i = 0; i < ROWS; ++i) {
    if (!buttonMapStartPositions[i]) continue

    const gs = myGame.getSlot(i)!
    if (onLoadScreen) {
      if (gs.getApparentStartPos() >= 0 && gs.getApparentStartPos() < Math.min(ROWS, mmd.m_numPlayers) && gs.getPlayerTemplate() > PLAYERTEMPLATE_MIN) {
        // A map for more than eight has places without a button.
        const button = buttonMapStartPositions[gs.getApparentStartPos()], displayNumber = `NUMBER:${i + 1}`
        if (button) GadgetButtonSetText(button, G.TheGameText!.fetch(displayNumber))
      }
    } else {
      if (gs.getStartPos() >= 0 && gs.getStartPos() < mmd.m_numPlayers && gs.getPlayerTemplate() > PLAYERTEMPLATE_MIN) {
        const button = buttonMapStartPositions[gs.getStartPos()], displayNumber = `NUMBER:${i + 1}`
        if (!button) continue
        GadgetButtonSetText(button, G.TheGameText!.fetch(displayNumber))
        const temp = format(G.TheGameText!.fetch('TOOLTIP:StartPositionN'), i + 1)
        button.winSetTooltip(temp)
      }
    }
  }
}

function handlePlayerSelection(index: number): void {
  if (index === 0 || index >= ROWS) return

  const combo = file.comboBoxPlayer[index]!
  const title = GadgetComboBoxGetText(combo)
  const playerType = selectedData(combo)
  const isNew = G.TheSkirmishGameInfo?.getSlot(index)?.getState() !== playerType
  G.TheSkirmishGameInfo?.getSlot(index)?.setState(playerType as SlotState, title)
  const why = whyNoBrutal(G.TheSkirmishGameInfo?.getRules() ?? 0)
  if (playerType === SlotState.SLOT_HARDEST_AI && isNew && why) MessageBoxOk(BRUTAL, why, null)
}

function handleColorSelection(index: number): void {
  const color = selectedData(file.comboBoxColor[index]!)
  const myGame = G.TheSkirmishGameInfo

  const slot = myGame?.getSlot(index)
  if (!slot || color === slot.getColor()) return

  if (color >= -1 && color < G.TheMultiplayerSettings!.getNumColors() && color !== -1) {
    for (let i = 0; i < ROWS; i++) {
      const checkSlot = myGame!.getSlot(i)
      if (checkSlot && color === checkSlot.getColor() && slot !== checkSlot) return
    }
  }
  slot.setColor(color)
}

function handlePlayerTemplateSelection(index: number): void {
  const playerTemplate = selectedData(file.comboBoxPlayerTemplate[index]!)

  const slot = G.TheSkirmishGameInfo?.getSlot(index)
  if (!slot || playerTemplate === slot.getPlayerTemplate()) return

  slot.setPlayerTemplate(playerTemplate)
}

function handleStartPositionSelection(index: number, position: number): void {
  const myGame = G.TheSkirmishGameInfo
  if (!myGame) return

  const slot = myGame.getSlot(index)!
  if (position === slot.getStartPos()) return
  if (position < 0) {
    slot.setStartPos(position)
    return
  }

  for (let i = 0; i < ROWS; ++i) {
    if (i !== index && myGame.getSlot(i)!.getStartPos() === position) return
  }
  slot.setStartPos(position)
}

function handleTeamSelection(index: number): void {
  const team = selectedData(file.comboBoxTeam[index]!)

  const slot = G.TheSkirmishGameInfo?.getSlot(index)
  if (!slot || team === slot.getTeamNumber()) return

  slot.setTeamNumber(team)
}

function handleStartingCashSelection(): void {
  if (!G.TheSkirmishGameInfo) return

  const startingCash = new Money()
  startingCash.deposit(selectedData(file.comboBoxStartingCash) >>> 0, false)
  G.TheSkirmishGameInfo.setStartingCash(startingCash)
}

function handleLimitSuperweaponsClick(): void {
  // At the moment, 1 and 0 are the only choices supported in the GUI, though the system could
  // support more.
  G.TheSkirmishGameInfo?.setSuperweaponRestriction(GadgetCheckBoxIsChecked(file.checkBoxLimitSuperweapons) ? 1 : 0)
}

/** Initialize the Gadgets Options Menu */
export function InitSkirmishGameGadgets(): void {
  const TheWindowManager = G.TheWindowManager!
  const TheGameText = G.TheGameText!
  const game = G.TheSkirmishGameInfo!
  const key = (name: string): NameKeyType => NAMEKEY(`SkirmishGameOptionsMenu.wnd:${name}`)

  // Initialize the gadget IDs
  file.parentSkirmishGameOptionsID = key('SkirmishGameOptionsMenuParent')
  file.buttonExitID = key('ButtonBack')
  file.buttonStartID = key('ButtonStart')
  file.textEntryMapDisplayID = key('TextEntryMapDisplay')
  file.buttonSelectMapID = key('ButtonSelectMap')
  file.buttonResetID = key('ButtonReset')
  file.windowMapID = key('MapWindow')
  file.staticTextGameSpeedID = key('StaticTextGameSpeed')
  file.checkBoxLimitSuperweaponsID = key('CheckboxLimitSuperweapons')
  file.comboBoxStartingCashID = key('ComboBoxStartingCash')

  // Initialize the pointers to our gadgets
  const parent = (file.parentSkirmishGameOptions = TheWindowManager.winGetWindowFromId(null, file.parentSkirmishGameOptionsID))
  file.buttonStart = TheWindowManager.winGetWindowFromId(parent, file.buttonStartID)
  file.buttonExit = TheWindowManager.winGetWindowFromId(parent, file.buttonExitID)
  file.textEntryMapDisplay = TheWindowManager.winGetWindowFromId(parent, file.textEntryMapDisplayID)
  file.staticTextGameSpeed = TheWindowManager.winGetWindowFromId(parent, file.staticTextGameSpeedID)
  file.checkBoxLimitSuperweapons = TheWindowManager.winGetWindowFromId(parent, file.checkBoxLimitSuperweaponsID)
  file.comboBoxStartingCash = TheWindowManager.winGetWindowFromId(parent, file.comboBoxStartingCashID)
  if (!RTS.GENERALS) PopulateStartingCashComboBox(file.comboBoxStartingCash, game)

  file.textEntryPlayerNameID = key('TextEntryPlayerName')
  file.textEntryPlayerName = TheWindowManager.winGetWindowFromId(null, file.textEntryPlayerNameID)

  file.windowMap = TheWindowManager.winGetWindowFromId(parent, file.windowMapID)

  file.windowMap!.winSetTooltipFunc(MapSelectorTooltip)

  const white = GameMakeColor(255, 255, 255, 255)
  for (let i = 0; i < ROWS; i++) {
    if (i === 0) {
      GadgetTextEntrySetText(file.textEntryPlayerName, TheGameText.fetch('GUI:Player'))
    } else {
      file.comboBoxPlayerID[i] = key(`ComboBoxPlayer${i}`)
      const combo = (file.comboBoxPlayer[i] = TheWindowManager.winGetWindowFromId(parent, file.comboBoxPlayerID[i]!))
      GadgetComboBoxReset(combo)

      const states: [string, SlotState][] = [
        ['GUI:Open', SlotState.SLOT_OPEN], ['GUI:Closed', SlotState.SLOT_CLOSED], ['GUI:EasyAI', SlotState.SLOT_EASY_AI], ['GUI:MediumAI', SlotState.SLOT_MED_AI], ['GUI:HardAI', SlotState.SLOT_BRUTAL_AI],
      ]
      states.forEach(([label, state], line) => {
        GadgetComboBoxAddEntry(combo, TheGameText.fetch(label), white)
        GadgetComboBoxSetItemData(combo, line, state)
      })
      GadgetComboBoxAddEntry(combo, BRUTAL_CHOICE, white)
      GadgetComboBoxSetItemData(combo, states.length, SlotState.SLOT_HARDEST_AI)
      GadgetComboBoxSetSelectedPos(combo, 0)
    }

    file.comboBoxColorID[i] = key(`ComboBoxColor${i}`)
    file.comboBoxColor[i] = TheWindowManager.winGetWindowFromId(parent, file.comboBoxColorID[i]!)

    file.comboBoxPlayerTemplateID[i] = key(`ComboBoxPlayerTemplate${i}`)
    file.comboBoxPlayerTemplate[i] = TheWindowManager.winGetWindowFromId(parent, file.comboBoxPlayerTemplateID[i]!)

    // add tooltips to the player template combobox and listbox. Generals has no texts for them.
    if (!RTS.GENERALS) {
      file.comboBoxPlayerTemplate[i]!.winSetTooltipFunc(playerTemplateComboBoxTooltip)
      GadgetComboBoxGetListBox(file.comboBoxPlayerTemplate[i]!)!.winSetTooltipFunc(playerTemplateListBoxTooltip)
    }

    file.comboBoxTeamID[i] = key(`ComboBoxTeam${i}`)
    file.comboBoxTeam[i] = TheWindowManager.winGetWindowFromId(parent, file.comboBoxTeamID[i]!)

    file.buttonMapStartPositionID[i] = key(`ButtonMapStartPosition${i}`)
    file.buttonMapStartPosition[i] = TheWindowManager.winGetWindowFromId(parent, file.buttonMapStartPositionID[i]!)
  }

  for (let i = 0; i < ROWS; ++i) {
    PopulateColorComboBox(i, file.comboBoxColor, game)
    GadgetComboBoxSetSelectedPos(file.comboBoxColor[i]!, 0)
    PopulatePlayerTemplateComboBox(i, file.comboBoxPlayerTemplate, game, false)
    PopulateTeamComboBox(i, file.comboBoxTeam, game)
  }

  populateSkirmishBattleHonors()
}

export function skirmishUpdateSlotList(): void {
  if (!file.doUpdateSlotList) return
  file.doUpdateSlotList = false

  const game = G.TheSkirmishGameInfo!
  const md = G.TheMapCache!.get(toLower(game.getMap()))
  if (md) GadgetStaticTextSetText(file.textEntryMapDisplay, md.m_displayName)
  GadgetTextEntrySetText(file.textEntryPlayerName, game.getSlot(0)!.getName())
  UpdateSlotList(game, file.comboBoxPlayer, file.comboBoxColor, file.comboBoxPlayerTemplate, file.comboBoxTeam, null, file.buttonStart, file.buttonMapStartPosition)
  updateMapStartSpots(game, file.buttonMapStartPosition, false)
  file.doUpdateSlotList = true
}

export function skirmishPositionStartSpots(): void {
  positionStartSpots(G.TheSkirmishGameInfo!, file.buttonMapStartPosition, file.windowMap)

  updateSkirmishGameOptions()
}

const layoutFilename = 'SkirmishGameOptionsMenu.wnd'
const parentName = 'SkirmishGameOptionsMenuParent'
const gadgetsToHide = ['TextEntryPlayerName', 'StaticTextPlayers', 'StaticTextColor', 'StaticTextTeam', 'StaticTextFaction']
const perPlayerGadgetsToHide = ['ComboBoxPlayer', 'ComboBoxTeam', 'ComboBoxColor', 'ComboBoxPlayerTemplate']

/** Update options on screen */
export function updateSkirmishGameOptions(): void {
  const game = G.TheSkirmishGameInfo!
  let isSkirmish = true
  const md = G.TheMapCache!.findMap(game.getMap())
  if (md) {
    isSkirmish = md.m_isMultiplayer // we can now select solo campaign maps in Skirmish.
    GadgetStaticTextSetText(file.textEntryMapDisplay, md.m_displayName)
  } else {
    GadgetStaticTextSetText(file.textEntryMapDisplay, translate_AsciiString(game.getMap()))
  }
  ShowUnderlyingGUIElements(isSkirmish, layoutFilename, parentName, gadgetsToHide, perPlayerGadgetsToHide)
  if (!isSkirmish) {
    for (let i = 1; i < ROWS; ++i) GadgetComboBoxSetSelectedPos(file.comboBoxPlayer[i]!, 0)
  }

  if (RTS.GENERALS) return
  GadgetCheckBoxSetChecked(file.checkBoxLimitSuperweapons, game.getSuperweaponRestriction() !== 0)
  const itemCount = GadgetComboBoxGetLength(file.comboBoxStartingCash)
  for (let index = 0; index < itemCount; index++) {
    if (GadgetComboBoxGetItemData(file.comboBoxStartingCash, index) === game.getStartingCash().countMoney()) {
      GadgetComboBoxSetSelectedPos(file.comboBoxStartingCash, index, true)
      break
    }
  }
}

function isPreorder(): boolean {
  const value = ref(0)
  GetUnsignedIntFromRegistry('', 'Preorder', value)
  return value.value !== 0
}

/** Initialize the Skirmish Game Options Menu */
export function SkirmishGameOptionsMenuInit(layout: WindowLayout, userData: unknown): void {
  if (G.TheGameEngine!.getQuitting()) return

  file.stillNeedsToSetOptions = false

  file.sliderGameSpeedID = NAMEKEY('SkirmishGameOptionsMenu.wnd:SliderGameSpeed')

  file.doUpdateSlotList = false
  if (!G.TheSkirmishGameInfo) {
    G.TheSkirmishGameInfo = new SkirmishGameInfo()
    SignalUIInteraction(SHELL_SCRIPT_HOOK_SKIRMISH_OPENED)
  } else if (G.TheSkirmishGameInfo.isInGame()) {
    G.TheSkirmishGameInfo.endGame()
  } else {
    SignalUIInteraction(SHELL_SCRIPT_HOOK_SKIRMISH_OPENED)
  }
  const game = G.TheSkirmishGameInfo
  game.init()
  game.clearSlotList()
  game.reset()
  game.setLocalIP(game.getSlot(0)!.getIP())

  game.enterGame()

  EnableSlotListUpdates(false)
  G.TheMultiplayerSettings!.dropColorsForMany()
  // initialize the gadgets
  InitSkirmishGameGadgets()
  EnableSlotListUpdates(true)

  const prefs = new SkirmishPreferences()
  const gSlot = new GameSlot()
  gSlot.setName(prefs.getUserName())
  gSlot.setState(SlotState.SLOT_PLAYER, prefs.getUserName())
  gSlot.setColor(prefs.getPreferredColor())
  gSlot.setPlayerTemplate(prefs.getPreferredFaction())
  game.setSlot(0, gSlot)

  const honors = new SkirmishBattleHonors()
  if (honors.getWins() > 10) gSlot.setState(SlotState.SLOT_BRUTAL_AI)
  else if (honors.getWins() > 5) gSlot.setState(SlotState.SLOT_MED_AI)
  else gSlot.setState(SlotState.SLOT_EASY_AI)
  game.setSlot(1, gSlot)

  ParseAsciiStringToGameInfo(game, prefs.getSlotList())
  game.setSeed(Clock.timeGetTime() | 0) // GetTickCount()

  if (isPreorder()) game.markPlayerAsPreorder(0)

  game.setStartingCash(prefs.getStartingCash())
  game.setSuperweaponRestriction(prefs.getSuperweaponRestricted() ? 1 : 0)
  game.setRules(prefs.getRules())
  game.setProRules(prefs.getProRules())
  game.setReach(prefs.getReach())
  game.setRepairs(null)

  game.setMap(prefs.getPreferredMap())
  const md = G.TheMapCache!.findMap(game.getMap())
  game.setMapCRC(md ? md.m_CRC : 0)
  game.setMapSize(md ? md.m_filesize : 0)
  if (md) GadgetStaticTextSetText(file.textEntryMapDisplay, md.m_displayName)

  skirmishPositionStartSpots()

  // set up the game speed slider
  const sliderGameSpeed = G.TheWindowManager!.winGetWindowFromId(file.parentSkirmishGameOptions, file.sliderGameSpeedID)
  const sliderPos = Math.max(15, Math.min(61, prefs.getInt('FPS', G.TheWritableGlobalData!.m_framesPerSecondLimit)))
  GadgetSliderSetPosition(sliderGameSpeed, sliderPos)
  setFPSTextBox(sliderPos)
  file.buttonStart!.winSetText(G.TheGameText!.fetch('GUI:Start'))

  for (let i = 0; i < ROWS; ++i) {
    file.comboBoxColor[i]!.winEnable(true)
    file.comboBoxPlayerTemplate[i]!.winEnable(true)
    file.comboBoxTeam[i]!.winEnable(true)
  }

  // Show the Menu
  layout.hide(false)

  // Set Keyboard to Main Parent
  G.TheWindowManager!.winSetFocus(file.parentSkirmishGameOptions)

  // animate controls
  G.TheShell!.showShellMap(true)
  file.doUpdateSlotList = true
  skirmishUpdateSlotList()
  file.justEntered = true
  file.initialGadgetDelay = 2
  G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('SkirmishGameOptionsMenu.wnd:SubParent'))?.winHide(true)
  file.buttonPushed = false
}

/** This is called when a shutdown is complete for this menu */
function shutdownComplete(layout: WindowLayout): void {
  // hide the layout
  layout.hide(true)
  G.TheShell!.shutdownComplete(layout)
}

/** Skirmish Game Options menu shutdown method */
export function SkirmishGameOptionsMenuShutdown(layout: WindowLayout, userData: unknown): void {
  SignalUIInteraction(SHELL_SCRIPT_HOOK_SKIRMISH_CLOSED)

  G.TheMouse!.setCursor(Mouse_MouseCursor.ARROW)
  G.TheMouse!.setMouseText('', null, null)
  // if we are shutting down for an immediate pop, skip the animations
  if ((userData as Ref<boolean>).value) {
    shutdownComplete(layout)
    return
  }

  G.TheShell!.reverseAnimatewindow()

  // our shutdown is complete
  G.TheTransitionHandler!.reverse('SkirmishGameOptionsMenuFade')
}

/** Skirmish Game Options menu update method */
export function SkirmishGameOptionsMenuUpdate(layout: WindowLayout, userData: unknown): void {
  if (G.TheGameLogic!.isInShellGame() && G.TheGameLogic!.getFrame() === 1) SignalUIInteraction(SHELL_SCRIPT_HOOK_SKIRMISH_ENTERED_FROM_GAME)

  if (file.justEntered) {
    if (file.initialGadgetDelay === 1) {
      file.stillNeedsToSetOptions = true
      G.TheWindowManager!.winSetFocus(file.parentSkirmishGameOptions)
      file.initialGadgetDelay = 2
      file.justEntered = false
    } else {
      file.initialGadgetDelay--
    }
  }

  // Coming back from a game, the shell map will be reloading,
  // in which case this transition isn't wanted until the load is done.
  if (file.stillNeedsToSetOptions && !G.TheGameLogic!.isLoadingMap()) {
    G.TheTransitionHandler!.setGroup('SkirmishGameOptionsMenuFade')
    file.stillNeedsToSetOptions = false
  }

  if (G.TheShell!.isAnimFinished() && G.TheTransitionHandler!.isFinished()) G.TheShell!.shutdownComplete(layout)
}

/** Skirmish Game Options menu input callback */
export function SkirmishGameOptionsMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the
    // back/exit button
    if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonExit, file.buttonExitID)
    // don't let key fall through anywhere else
    return MSG_HANDLED
  }
  return MSG_IGNORED
}

/** The slot that stands at start position `position`, or -1. */
function playerAtPosition(position: number): number {
  for (let j = 0; j < ROWS; ++j) {
    if (G.TheSkirmishGameInfo!.getSlot(j)?.getStartPos() === position) return j
  }
  return -1
}

/** it's one of my type */
const canMove = (playerIdx: number): boolean => {
  const game = G.TheSkirmishGameInfo!
  return playerIdx === game.getLocalSlotNum() || (game.amIHost() && game.getSlot(playerIdx)!.isAI())
}

function selectStartPosition(position: number): void {
  const playerIdxInPos = playerAtPosition(position)
  if (playerIdxInPos >= 0) {
    if (canMove(playerIdxInPos)) {
      // it's one of my type.  Try to change it.
      const nextPlayer = getNextSelectablePlayer(playerIdxInPos + 1)
      handleStartPositionSelection(playerIdxInPos, -1)
      if (nextPlayer >= 0) handleStartPositionSelection(nextPlayer, position)
    }
  } else {
    // nobody in the slot - put us in
    let nextPlayer = getNextSelectablePlayer(0)
    if (nextPlayer < 0) nextPlayer = G.TheSkirmishGameInfo!.getLocalSlotNum()
    handleStartPositionSelection(nextPlayer, position)
  }
  skirmishUpdateSlotList()
}

/** Skirmish Game Options menu window system callback */
export function SkirmishGameOptionsMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GCM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.comboBoxStartingCashID) {
        handleStartingCashSelection()
      } else {
        for (let i = 0; i < ROWS; i++) {
          if (controlID === file.comboBoxColorID[i]) handleColorSelection(i)
          else if (controlID === file.comboBoxPlayerTemplateID[i]) handlePlayerTemplateSelection(i)
          else if (controlID === file.comboBoxTeamID[i]) handleTeamSelection(i)
          else if (controlID === file.comboBoxPlayerID[i]) handlePlayerSelection(i)
        }
      }
      skirmishUpdateSlotList()
      break
    }

    case GadgetGameMessage.GSM_SLIDER_TRACK:
      if ((mData1 as GameWindow).winGetWindowId() === file.sliderGameSpeedID) setFPSTextBox(mData2 as number)
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (file.buttonPushed) break
      if (controlID === file.buttonExitID) {
        file.buttonPushed = true
        new SkirmishPreferences().write()
        destroySkirmishMapSelectLayout()
        G.TheShell!.pop()
        G.TheSkirmishGameInfo?.destroy()
        G.TheSkirmishGameInfo = null
      } else if (controlID === file.buttonSelectMapID) {
        const layout = (file.skirmishMapSelectLayout = G.TheWindowManager!.winCreateLayout('Menus/SkirmishMapSelectMenu.wnd')!)
        layout.runInit()
        layout.hide(false)
        layout.bringForward()
      } else if (controlID === file.buttonStartID) {
        file.buttonPushed = true
        new SkirmishPreferences().write()
        startPressed()
      } else if (controlID === file.buttonResetID) {
        const stats = new SkirmishBattleHonors()
        stats.clear()
        stats.write()
        populateSkirmishBattleHonors()
      } else if (controlID === file.checkBoxLimitSuperweaponsID) {
        handleLimitSuperweaponsClick()
      } else {
        const position = file.buttonMapStartPositionID.indexOf(controlID as NameKeyType)
        if (position >= 0) selectStartPosition(position)
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED_RIGHT: {
      const position = file.buttonMapStartPositionID.indexOf((mData1 as GameWindow).winGetWindowId() as NameKeyType)
      const playerIdxInPos = position >= 0 ? playerAtPosition(position) : -1
      if (playerIdxInPos >= 0) {
        // it's one of my type.  Remove it.
        if (canMove(playerIdxInPos)) handleStartPositionSelection(playerIdxInPos, -1)
        skirmishUpdateSlotList()
      }
      break
    }

    case GadgetGameMessage.GEM_EDIT_DONE:
    case GadgetGameMessage.GEM_UPDATE_TEXT:
      if ((mData1 as GameWindow).winGetWindowId() === file.textEntryPlayerNameID) {
        G.TheSkirmishGameInfo!.getSlot(0)!.setName(GadgetTextEntryGetText(file.textEntryPlayerName))
      }
      break

    default:
      return MSG_IGNORED
  }
  return MSG_HANDLED
}

export function destroySkirmishMapSelectLayout(): void {
  if (!file.skirmishMapSelectLayout) return
  file.skirmishMapSelectLayout.destroyWindows()
  file.skirmishMapSelectLayout.destroy()
  file.skirmishMapSelectLayout = null
}

function populateSkirmishBattleHonors(): void {
  const list = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('SkirmishGameOptionsMenu.wnd:ListboxInfo'))
  if (!list) return

  const stats = new SkirmishBattleHonors()

  list.winSetTooltipFunc(BattleHonorTooltip)
  GadgetListBoxReset(list)
  const honors = stats.getHonors()

  const show = (name: string, value: number): void => {
    const win = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(`SkirmishGameOptionsMenu.wnd:${name}`))
    if (win) GadgetStaticTextSetText(win, `${value}`)
  }
  show('StaticTextStreakValue', stats.getWinStreak())
  show('StaticTextBestStreakValue', stats.getBestWinStreak())
  show('StaticTextWinsValue', stats.getWins())
  show('StaticTextLossesValue', stats.getLosses())

  const row = ref(0)
  const column = ref(0)
  const insert = (image: string, enabled: boolean, itemData: number, extra?: number): void =>
    InsertBattleHonor(list, G.TheMappedImageCollection!.findImageByName(image), enabled, itemData, row, column, extra)
  const has = (honor: number): boolean => (honors & honor) !== 0
  const blank = (atRow: number): void => {
    GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color(list, null, atRow, 0, 10, 10, true, GameMakeColor(255, 255, 255, 255))
  }

  blank(0)

  // FIRST ROW OF HONORS
  row.value = 1
  column.value = 0

  const { DIFFICULTY_EASY, DIFFICULTY_NORMAL, DIFFICULTY_HARD } = GameDifficulty

  // CAMPAIGN HONORS (GOLD, SILVER, BRONZE or GREYED OUT)
  const insertCampaign = (side: string, isComplete: (difficulty: GameDifficulty) => boolean, honor: number): void => {
    if (RTS.GENERALS) insert(`HonorCampaign${side}`, has(honor), honor)
    else if (isComplete(DIFFICULTY_HARD)) insert(`${side}Campaign_G`, true, honor)
    else if (isComplete(DIFFICULTY_NORMAL)) insert(`${side}Campaign_S`, true, honor)
    else insert(`${side}Campaign_B`, isComplete(DIFFICULTY_EASY) || has(honor), honor)
  }
  insertCampaign('China', difficulty => stats.getCHINACampaignComplete(difficulty), BATTLE_HONOR_CAMPAIGN_CHINA)
  insertCampaign('GLA', difficulty => stats.getGLACampaignComplete(difficulty), BATTLE_HONOR_CAMPAIGN_GLA)
  insertCampaign('USA', difficulty => stats.getUSACampaignComplete(difficulty), BATTLE_HONOR_CAMPAIGN_USA)

  // TEST FOR GENERALS CHALLENGE HONOR (GOLD, SILVER, BRONZE or GREYED OUT)
  const completedOn = (difficulty: GameDifficulty): boolean => {
    for (let i = 0; i < MAX_GLOBAL_GENERAL_TYPES; ++i) if (stats.getChallengeCampaignComplete(i, difficulty)) return true
    return false
  }
  if (!RTS.GENERALS) {
    if (completedOn(DIFFICULTY_HARD)) insert('Challenge_Gold', true, BATTLE_HONOR_CHALLENGE_MODE)
    else if (completedOn(DIFFICULTY_NORMAL)) insert('Challenge_Silver', true, BATTLE_HONOR_CHALLENGE_MODE)
    else insert('Challenge_Bronz', completedOn(DIFFICULTY_EASY), BATTLE_HONOR_CHALLENGE_MODE)
  }

  insert('HonorAirWing', has(BATTLE_HONOR_AIR_WING), BATTLE_HONOR_AIR_WING)
  insert('HonorBattleTank', has(BATTLE_HONOR_BATTLE_TANK), BATTLE_HONOR_BATTLE_TANK)
  blank(2)

  // NEXT ROW OF HONORS
  row.value = 3
  column.value = 0

  // TEST FOR ENDURANCE HONOR (GOLD, SILVER, BRONZE or GREYED OUT)
  let missingEasy = false
  let missingMedium = false
  let missingBrutal = false
  // TEST FOR ULTIMATE HONOR
  let perfect = true
  for (const [name, md] of G.TheMapCache!) {
    if (!md.m_isOfficial || !md.m_isMultiplayer || isOwnMap(name)) continue

    const easy = stats.getEnduranceMedal(name, SlotState.SLOT_EASY_AI) !== 0
    const med = stats.getEnduranceMedal(name, SlotState.SLOT_MED_AI) !== 0
    const numBrutalOpponentsBeaten = stats.getEnduranceMedal(name, SlotState.SLOT_BRUTAL_AI)
    const hard = numBrutalOpponentsBeaten !== 0

    if (!easy && !med && !hard) missingEasy = true
    if (!med && !hard) missingMedium = true
    if (!hard) missingBrutal = true
    if (numBrutalOpponentsBeaten < md.m_numPlayers - 1) perfect = false
  }
  if (!missingBrutal) insert(RTS.GENERALS ? 'Challenge_Gold' : 'Endurance_G', true, BATTLE_HONOR_ENDURANCE)
  else if (!missingMedium) insert(RTS.GENERALS ? 'Challenge_Silver' : 'Endurance_S', true, BATTLE_HONOR_ENDURANCE)
  else insert(RTS.GENERALS ? 'Challenge_Bronz' : 'Endurance_B', !missingEasy, BATTLE_HONOR_ENDURANCE)

  insert('Apocalypse', has(BATTLE_HONOR_APOCALYPSE), BATTLE_HONOR_APOCALYPSE)

  // TEST FOR BLITZ HONOR
  if (has(BATTLE_HONOR_BLITZ5)) insert('HonorBlitz5', true, BATTLE_HONOR_BLITZ5)
  else insert('HonorBlitz10', has(BATTLE_HONOR_BLITZ10), BATTLE_HONOR_BLITZ10)

  // TEST FOR STREAK HONOR
  const streak = stats.getBestWinStreak()
  const [, streakImage] = ([[1000, '1000'], [500, '500'], [100, '100'], [25, 'G'], [10, 'S']] as const).find(([least]) => streak >= least && !(RTS.GENERALS && least > 25)) ?? [0, 'B']
  insert(`HonorStreak_${streakImage}`, streak >= 3, BATTLE_HONOR_STREAK, streak)

  if (!RTS.GENERALS) {
    // TEST FOR DOMINATION HONOR
    const totalWins = stats.getWins()
    insert(`Domination_${[10000, 1000, 500].find(least => totalWins >= least) ?? 100}`, totalWins >= 100, BATTLE_HONOR_DOMINATION, totalWins)

    insert('Ultimate', perfect, BATTLE_HONOR_ULTIMATE)
  }

  if (isPreorder()) insert('OfficersClub', true, BATTLE_HONOR_OFFICERSCLUB)
}
