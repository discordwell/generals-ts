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

// Translated to TypeScript and changed: SkirmishPreferences.h, with the bodies from SkirmishGameOptionsMenu.cpp: those that the class shares with LANPreferences are in userpreferences.ts, the menu itself is in skirmishgameoptionsmenu.ts.

import {
  G, GadgetSliderGetPosition, GameInfoToAsciiString, GameOptionsPreferences, SkirmishGameOptionsMenuFile, UnicodeStringToQuotedPrintable, format,
} from './all.ts'

/** Saving/Loading of skirmish preferences */
export class SkirmishPreferences extends GameOptionsPreferences {
  constructor() {
    super()
    // note, the superclass will put this in the right dir automatically, this is just a leaf name
    this.load('Skirmish.ini')
  }

  getSlotList(): string {
    return this.getAsciiString('SlotList', '')
  }

  setSlotList(): void {
    this.setAsciiString('SlotList', GameInfoToAsciiString(G.TheSkirmishGameInfo))
  }

  override write(): boolean {
    if (!G.TheSkirmishGameInfo) return false

    this.set('Color', format('%d', G.TheSkirmishGameInfo.getConstSlot(0)!.getColor()))

    this.set('PlayerTemplate', format('%d', G.TheSkirmishGameInfo.getConstSlot(0)!.getPlayerTemplate()))

    this.set('Map', G.TheSkirmishGameInfo.getMap())

    this.set('UserName', UnicodeStringToQuotedPrintable(G.TheSkirmishGameInfo.getConstSlot(0)!.getName()))

    this.setStartingCash(G.TheSkirmishGameInfo.getStartingCash())
    this.setSuperweaponRestricted(G.TheSkirmishGameInfo.getSuperweaponRestriction() !== 0)
    this.setRules(G.TheSkirmishGameInfo.getRules())
    this.setProRules(G.TheSkirmishGameInfo.getProRules())
    this.setReach(G.TheSkirmishGameInfo.getReach())

    this.setSlotList()

    const { parentSkirmishGameOptions, sliderGameSpeedID } = SkirmishGameOptionsMenuFile
    const sliderGameSpeed = G.TheWindowManager!.winGetWindowFromId(parentSkirmishGameOptions, sliderGameSpeedID)
    const maxFPS = GadgetSliderGetPosition(sliderGameSpeed)
    this.setInt('FPS', maxFPS)

    return super.write()
  }
}
