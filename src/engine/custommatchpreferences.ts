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

// Translated to TypeScript and changed: UserPreferences.cpp and CustomMatchPreferences.h.

import {
  AsciiStringToQuotedPrintable, G, GetRegistryLanguage, Money, PLAYERTEMPLATE_MIN, PLAYERTEMPLATE_OBSERVER, PLAYERTEMPLATE_RANDOM, QuotedPrintableToAsciiString,
  UserPreferences, atoi, compareNoCase, format, getDefaultOfficialMap, isOfficialMap, isValidMap, stricmp, strtoul, trim,
} from './all.ts'

const superweaponRestrictionKey = 'SuperweaponRestrict'
const startingCashKey = 'StartingCash'
const limitFactionsKey = 'LimitArmies'
const useStatsKey = 'UseStats'

export class CustomMatchPreferences extends UserPreferences {
  constructor() {
    super()
    const localProfile = G.TheGameSpyInfo?.getLocalProfileID() ?? 0
    const userPrefFilename = format('GeneralsOnline\\CustomPref%d.ini', localProfile)
    this.load(userPrefFilename)
  }
  override destroy(): void { super.destroy() }

  setLastLadder(addr: string, port: number): void {
    const strVal = format('%d', port)
    this.set('LastLadderAddr', addr)
    this.set('LastLadderPort', strVal)
  }

  getLastLadderAddr(): string {
    const it = this.get('LastLadderAddr')
    if (it === undefined) return ''
    return it
  }

  getLastLadderPort(): number {
    const it = this.get('LastLadderPort')
    if (it === undefined) return 0
    return atoi(it) & 0xffff
  }

  getPreferredColor(): number {
    const it = this.get('Color')
    if (it === undefined) return -1

    let ret = atoi(it)
    if (ret < -1 || ret >= G.TheMultiplayerSettings!.getNumColors()) ret = -1

    return ret
  }

  setPreferredColor(val: number): void {
    this.set('Color', format('%d', val))
  }

  getChatSizeSlider(): number {
    const it = this.get('ChatSlider')
    if (it === undefined) return 45

    let ret = atoi(it)
    if (ret < 0 || ret > 100) ret = 45

    return ret
  }

  setChatSizeSlider(val: number): void {
    this.set('ChatSlider', format('%d', val))
  }

  getPreferredFaction(): number {
    const it = this.get('PlayerTemplate')
    if (it === undefined) return PLAYERTEMPLATE_RANDOM

    let ret = atoi(it)
    if (ret === PLAYERTEMPLATE_OBSERVER || ret < PLAYERTEMPLATE_MIN || ret >= G.ThePlayerTemplateStore!.getPlayerTemplateCount()) ret = PLAYERTEMPLATE_RANDOM

    if (ret >= 0) {
      const fac = G.ThePlayerTemplateStore!.getNthPlayerTemplate(ret)
      if (!fac) ret = PLAYERTEMPLATE_RANDOM
      else if (fac.getStartingBuilding() === '') ret = PLAYERTEMPLATE_RANDOM
      else if (G.TheGameInfo && G.TheGameInfo.oldFactionsOnly() && !fac.isOldFaction()) ret = PLAYERTEMPLATE_RANDOM
      else {
        // Prevent from loading the disabled Generals, in case you had previously selected one as your preferred faction.
        // This is also enforced at GUI setup (GUIUtil.cpp and GameLogic.cpp).
        const disallowLockedGenerals = true
        const general = G.TheChallengeGenerals ? G.TheChallengeGenerals.getGeneralByTemplateName(fac.getName()) : null
        const startsLocked = general ? !general.isStartingEnabled() : false
        if (disallowLockedGenerals && startsLocked) ret = PLAYERTEMPLATE_RANDOM
      }
    }

    return ret
  }

  setPreferredFaction(val: number): void {
    this.set('PlayerTemplate', format('%d', val))
  }

  usesSystemMapDir(): boolean {
    const it = this.get('UseSystemMapDir')
    if (it === undefined) return true

    if (stricmp(it, '1') === 0) return true
    return false
  }

  setUsesSystemMapDir(val: boolean): void {
    this.set('UseSystemMapDir', format('%d', val))
  }

  /** What the C++ has behind this return, a look at "UseLongGameList", never runs. */
  usesLongGameList(): boolean { return true }

  setUsesLongGameList(val: boolean): void {
    this.set('UseLongGameList', format('%d', val))
  }

  allowsObservers(): boolean {
    const it = this.get('AllowObservers')
    if (it === undefined) return true

    if (stricmp(it, '1') === 0) return true
    return false
  }

  setAllowsObserver(val: boolean): void {
    this.set('AllowObservers', format('%d', val))
  }

  getDisallowAsianText(): boolean {
    const it = this.get('DisallowAsianText')
    if (it === undefined) {
      // since English Win98 machines don't have a Unicode font installed by default,
      // we're forced to disable asian chat by default for English builds.
      if (compareNoCase(GetRegistryLanguage(), 'chinese') === 0 || compareNoCase(GetRegistryLanguage(), 'korean') === 0) return false
      else return true
    }

    if (stricmp(it, '1') === 0) return true
    return false
  }

  setDisallowAsianText(val: boolean): void {
    this.set('DisallowAsianText', format('%d', val))
  }

  getDisallowNonAsianText(): boolean {
    const it = this.get('DisallowNonAsianText')
    if (it === undefined) return false

    if (stricmp(it, '1') === 0) return true
    return false
  }

  setDisallowNonAsianText(val: boolean): void {
    this.set('DisallowNonAsianText', format('%d', val))
  }

  getPreferredMap(): string {
    let ret: string
    const it = this.get('Map')
    if (it === undefined) {
      ret = getDefaultOfficialMap()
      return ret
    }

    ret = QuotedPrintableToAsciiString(it)
    ret = trim(ret)
    if (ret === '' || !isValidMap(ret, true)) {
      ret = getDefaultOfficialMap()
      return ret
    }

    //can only use official maps if recording stats
    if (this.getUseStats() && !isOfficialMap(ret)) ret = getDefaultOfficialMap()
    return ret
  }

  setPreferredMap(val: string): void {
    this.set('Map', AsciiStringToQuotedPrintable(val))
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
    const option = format('%d', startingCash.countMoney())

    this.set(startingCashKey, option)
  }

  /** Prefers to only use the original 3 sides, not USA Air Force General, GLA Toxin General, et al */
  getFactionsLimited(): boolean {
    const it = this.get(limitFactionsKey)
    if (it === undefined) return false // The default

    return compareNoCase(it, 'yes') === 0
  }

  setFactionsLimited(factionsLimited: boolean): void {
    this.set(limitFactionsKey, factionsLimited ? 'Yes' : 'No')
  }

  getUseStats(): boolean {
    const it = this.get(useStatsKey)
    if (it === undefined) return true // The default

    return compareNoCase(it, 'yes') === 0
  }

  setUseStats(useStats: boolean): void {
    this.set(useStatsKey, useStats ? 'Yes' : 'No')
  }
}
