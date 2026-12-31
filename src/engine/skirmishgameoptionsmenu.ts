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

// Translated in part to TypeScript and changed: SkirmishGameOptionsMenu.cpp. Here is what the load screens and the other menus use of it: the marks on the preview of a map.
// The menu itself still has its skeletons in guicallbacks.ts.

import {
  type Coord3D, G, GadgetButtonSetText, type GameInfo, type GameWindow, ICoord2D, MAX_SLOTS, type MapMetaData, PLAYERTEMPLATE_MIN, SUPPLY_TECH_SIZE, TechAndSupplyImages, WIN_STATUS_IMAGE,
  findDrawPositions, format, getMapPreviewImage, refTo, toInt, toLower,
} from './all.ts'

const fround = Math.fround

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

export function positionStartSpotControls(win: GameWindow | null, mapWindow: GameWindow | null, pos: Coord3D, mmd: MapMetaData | null, buttonMapStartPositions: (GameWindow | null)[]): void {
  if (!win || !mmd || !mapWindow || !buttonMapStartPositions) return
  const winMapSize = sizeOf(mapWindow)
  const gadgetSize = sizeOf(win)
  const ul = new ICoord2D()
  const lr = new ICoord2D()
  findDrawPositions(0, 0, winMapSize.x, winMapSize.y, mmd.m_extent, ul, lr)
  const gadgetPos = placeOnPreview(pos, mmd, ul, lr, gadgetSize.x, gadgetSize.y)

  // loop through and make sure we're not on top of anyone else
  for (let i = 0; i < MAX_SLOTS; ++i) {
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

  if (!mmd || !mapWindow || mapWindow.winIsHidden()) return
  const winMapSize = sizeOf(mapWindow)

  const ul = new ICoord2D()
  const lr = new ICoord2D()
  findDrawPositions(0, 0, winMapSize.x, winMapSize.y, mmd.m_extent, ul, lr)

  for (const it of mmd.m_supplyPositions) {
    TheSupplyAndTechImageLocations.m_supplyPosList.unshift(placeOnPreview(it, mmd, ul, lr, SUPPLY_TECH_SIZE, SUPPLY_TECH_SIZE))
  }

  for (const it of mmd.m_techPositions) {
    TheSupplyAndTechImageLocations.m_techPosList.unshift(placeOnPreview(it, mmd, ul, lr, SUPPLY_TECH_SIZE, SUPPLY_TECH_SIZE))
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

export function positionStartSpots_AsciiString(mapName: string, buttonMapStartPositions: (GameWindow | null)[], mapWindow: GameWindow | null): void {
  const mmd = G.TheMapCache!.get(toLower(mapName))
  if (!mmd) {
    mapWindow!.winSetUserData(null)

    showUnknownMap(mapWindow!)

    positionAdditionalImages(null, mapWindow, true)
    for (let i = 0; i < MAX_SLOTS; ++i) {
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
      if (pos) {
        positionStartSpotControls(buttonMapStartPositions[i]!, mapWindow, pos, mmd, buttonMapStartPositions)
        buttonMapStartPositions[i]?.winHide(false)
      }
    }
    // hide the rest
    for (; i < MAX_SLOTS; ++i) {
      buttonMapStartPositions[i]?.winHide(true)
    }
  }
}

export function positionStartSpots(myGame: GameInfo, buttonMapStartPositions: (GameWindow | null)[], mapWindow: GameWindow | null): void {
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

export function updateMapStartSpots(myGame: GameInfo, buttonMapStartPositions: (GameWindow | null)[], onLoadScreen = false): void {
  const mmd = G.TheMapCache!.get(toLower(myGame.getMap()))
  if (!mmd) {
    for (let i = 0; i < MAX_SLOTS; ++i) {
      buttonMapStartPositions[i]?.winHide(true)
    }
    return
  }

  for (let i = 0; i < MAX_SLOTS; ++i) {
    const button = buttonMapStartPositions[i]
    if (button) {
      GadgetButtonSetText(button, '')
      if (!onLoadScreen) {
        button.winSetTooltip(G.TheGameText!.fetch('TOOLTIP:StartPosition'))
      }
    }
  }
  for (let i = 0; i < MAX_SLOTS; ++i) {
    if (!buttonMapStartPositions[i]) continue

    const gs = myGame.getSlot(i)!
    if (onLoadScreen) {
      if (gs.getApparentStartPos() >= 0 && gs.getApparentStartPos() < mmd.m_numPlayers && gs.getPlayerTemplate() > PLAYERTEMPLATE_MIN) {
        const displayNumber = `NUMBER:${i + 1}`
        GadgetButtonSetText(buttonMapStartPositions[gs.getApparentStartPos()]!, G.TheGameText!.fetch(displayNumber))
      }
    } else {
      if (gs.getStartPos() >= 0 && gs.getStartPos() < mmd.m_numPlayers && gs.getPlayerTemplate() > PLAYERTEMPLATE_MIN) {
        const displayNumber = `NUMBER:${i + 1}`
        GadgetButtonSetText(buttonMapStartPositions[gs.getStartPos()]!, G.TheGameText!.fetch(displayNumber))
        const temp = format(G.TheGameText!.fetch('TOOLTIP:StartPositionN'), i + 1)
        buttonMapStartPositions[gs.getStartPos()]!.winSetTooltip(temp)
      }
    }
  }
}
