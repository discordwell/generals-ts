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

// Translated to TypeScript and changed: SkirmishPreferences.h, with the bodies from SkirmishGameOptionsMenu.cpp. The menu itself is not here.

import {
  G, GadgetSliderGetPosition, GameInfoToAsciiString, type GameWindow, IPEnumeration, Money, NameKeyType, PLAYERTEMPLATE_MIN, PLAYERTEMPLATE_RANDOM, QuotedPrintableToAsciiString,
  QuotedPrintableToUnicodeString, UnicodeStringToQuotedPrintable, UserPreferences, atoi, compareNoCase, format, getDefaultMap, isValidMap, strtoul, translate_AsciiString, trim,
} from './all.ts'

/** The two variables of the menu that write() reads. The menu sets them when it opens. */
export const SkirmishGameOptionsMenuFile = {
  parentSkirmishGameOptions: null as GameWindow | null,
  sliderGameSpeedID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
}

const superweaponRestrictionKey = 'SuperweaponRestrict'
const startingCashKey = 'StartingCash'

/** Saving/Loading of skirmish preferences */
export class SkirmishPreferences extends UserPreferences {
  constructor() {
    super()
    // note, the superclass will put this in the right dir automatically, this is just a leaf name
    this.load('Skirmish.ini')
  }

  override destroy(): void {
    super.destroy()
  }

  getSlotList(): string {
    return this.getAsciiString('SlotList', '')
  }

  setSlotList(): void {
    this.setAsciiString('SlotList', GameInfoToAsciiString(G.TheSkirmishGameInfo))
  }

  getUserName(): string {
    const it = this.get('UserName')
    if (it === undefined) return translate_AsciiString(new IPEnumeration().getMachineName())

    const ret = trim(QuotedPrintableToUnicodeString(it))
    if (ret === '') return translate_AsciiString(new IPEnumeration().getMachineName())

    return ret
  }

  getPreferredColor(): number {
    const it = this.get('Color')
    if (it === undefined) return -1

    let ret = atoi(it)
    if (ret < -1 || ret >= G.TheMultiplayerSettings!.getNumColors()) ret = -1

    return ret
  }

  getPreferredFaction(): number {
    const it = this.get('PlayerTemplate')
    if (it === undefined) return PLAYERTEMPLATE_RANDOM

    let ret = atoi(it)
    if (ret < PLAYERTEMPLATE_MIN || ret >= G.ThePlayerTemplateStore!.getPlayerTemplateCount()) ret = PLAYERTEMPLATE_RANDOM

    if (ret >= 0) {
      const fac = G.ThePlayerTemplateStore!.getNthPlayerTemplate(ret)
      if (!fac) ret = PLAYERTEMPLATE_RANDOM
      else if (fac.getStartingBuilding() === '') ret = PLAYERTEMPLATE_RANDOM
    }

    return ret
  }

  usesSystemMapDir(): boolean {
    const it = this.get('UseSystemMapDir')
    if (it === undefined) return true

    return compareNoCase(it, 'yes') === 0
  }

  getPreferredMap(): string {
    const it = this.get('Map')
    if (it === undefined) return getDefaultMap(true)

    // write() does not encode the name, so one with an underscore may come out as another.
    const ret = trim(QuotedPrintableToAsciiString(it))
    if (ret === '' || !isValidMap(ret, true)) return getDefaultMap(true)

    return ret
  }

  getSuperweaponRestricted(): boolean {
    const it = this.get(superweaponRestrictionKey)
    if (it === undefined) return false

    return compareNoCase(it, 'yes') === 0
  }

  setSuperweaponRestricted(superweaponRestricted: boolean): void {
    this.set(superweaponRestrictionKey, superweaponRestricted ? 'Yes' : 'No')
  }

  getStartingCash(): Money {
    const it = this.get(startingCashKey)
    if (it === undefined) return new Money().set(G.TheMultiplayerSettings!.getDefaultStartingMoney())

    const money = new Money()
    money.deposit(strtoul(it), false)

    return money
  }

  setStartingCash(startingCash: Money): void {
    this.set(startingCashKey, format('%d', startingCash.countMoney()))
  }

  override write(): boolean {
    if (!G.TheSkirmishGameInfo) return false

    this.set('Color', format('%d', G.TheSkirmishGameInfo.getConstSlot(0)!.getColor()))

    this.set('PlayerTemplate', format('%d', G.TheSkirmishGameInfo.getConstSlot(0)!.getPlayerTemplate()))

    this.set('Map', G.TheSkirmishGameInfo.getMap())

    this.set('UserName', UnicodeStringToQuotedPrintable(G.TheSkirmishGameInfo.getConstSlot(0)!.getName()))

    this.setStartingCash(G.TheSkirmishGameInfo.getStartingCash())
    this.setSuperweaponRestricted(G.TheSkirmishGameInfo.getSuperweaponRestriction() !== 0)

    this.setSlotList()

    const { parentSkirmishGameOptions, sliderGameSpeedID } = SkirmishGameOptionsMenuFile
    const sliderGameSpeed = G.TheWindowManager!.winGetWindowFromId(parentSkirmishGameOptions, sliderGameSpeedID)
    const maxFPS = GadgetSliderGetPosition(sliderGameSpeed)
    this.setInt('FPS', maxFPS)

    return super.write()
  }
}
