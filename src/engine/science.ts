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

// Translated to TypeScript and changed: Science.cpp and Science.h.

import { G, INI, INILoadType, NAMEKEY, Overridable, type FieldParse, type Player, type Ref, ScienceType, SubsystemInterface, theTypeTable } from './all.ts'

export class ScienceInfo extends Overridable {
  m_science: ScienceType = ScienceType.SCIENCE_INVALID
  m_name: string = ''
  m_description: string = ''
  /** this is calced at runtime, NOT read from INI */
  m_rootSciences: ScienceType[] = []
  m_prereqSciences: ScienceType[] = []
  /** 0 means "cannot be purchased" */
  m_sciencePurchasePointCost: number = 0
  m_grantable: boolean = true

  /** operator=, which copies m_nextOverride and m_isOverride too */
  set(that: ScienceInfo): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_science = that.m_science
    this.m_name = that.m_name
    this.m_description = that.m_description
    this.m_rootSciences = that.m_rootSciences.slice()
    this.m_prereqSciences = that.m_prereqSciences.slice()
    this.m_sciencePurchasePointCost = that.m_sciencePurchasePointCost
    this.m_grantable = that.m_grantable
    return this
  }

  addRootSciences(v: ScienceType[]): void {
    if (this.m_prereqSciences.length === 0) {
      // we're a root. add ourselves.
      if (!v.includes(this.m_science)) v.push(this.m_science)
    } else {
      // we're not a root. add the roots of all our prereqs.
      for (const it of this.m_prereqSciences) {
        const si = G.TheScienceStore!.findScienceInfo(it)
        if (si) si.addRootSciences(v)
      }
    }
  }
}

const myFieldParse: readonly FieldParse<ScienceInfo>[] = [
  ['PrerequisiteSciences', INI.parseScienceVector, null, 'm_prereqSciences'],
  ['SciencePurchasePointCost', INI.parseInt, null, 'm_sciencePurchasePointCost'],
  ['IsGrantable', INI.parseBool, null, 'm_grantable'],
  ['DisplayName', INI.parseAndTranslateLabel, null, 'm_name'],
  ['Description', INI.parseAndTranslateLabel, null, 'm_description'],
  [null, null, null, 0],
]

export class ScienceStore extends SubsystemInterface {
  m_sciences: ScienceInfo[] = []

  override destroy(): void {
    // go through all sciences and delete any overrides
    for (const si of this.m_sciences) si.destroy()
    super.destroy()
  }

  override init(): void {
    this.m_sciences.length = 0
  }

  override reset(): void {
    // go through all sciences and delete any overrides
    for (let it = 0; it < this.m_sciences.length; /*++it*/) {
      const si = this.m_sciences[it]!
      const temp = si.deleteOverrides()
      if (!temp) this.m_sciences.splice(it, 1)
      else ++it
    }
  }

  override update(): void {}

  getScienceFromInternalName(name: string): ScienceType {
    if (name === '') return ScienceType.SCIENCE_INVALID
    return G.TheNameKeyGenerator!.nameToKey(name)
  }

  getInternalNameForScience(science: ScienceType): string {
    if (science === ScienceType.SCIENCE_INVALID) return ''
    return G.TheNameKeyGenerator!.keyToName(science)
  }

  /** return a vector of all the currently-known science names. Only for the editor of maps. */
  friend_getScienceNames(): string[] {
    const v: string[] = []
    for (const it of this.m_sciences) {
      const si = it.getFinalOverride() as ScienceInfo
      v.push(G.TheNameKeyGenerator!.keyToName(si.m_science))
    }
    return v
  }

  findScienceInfo(st: ScienceType): ScienceInfo | null {
    for (const it of this.m_sciences) {
      const si = it.getFinalOverride() as ScienceInfo
      if (si.m_science === st) return si
    }
    return null
  }

  static friend_parseScienceDefinition(ini: INI): void {
    const c = ini.getNextToken()
    const st: ScienceType = NAMEKEY(c)

    if (G.TheScienceStore) {
      let info: ScienceInfo | null = null

      // see if the science already exists.
      for (const it of G.TheScienceStore.m_sciences) {
        // note that we don't use getFinalOverride here. this is correct and as-desired.
        if (it.m_science === st) {
          info = it
          break
        }
      }

      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
        const newInfo = new ScienceInfo()

        if (info === null) {
          // only add if it's not overriding an existing one.
          info = newInfo
          info.markAsOverride() // yep, so we will get cleared on reset()
          G.TheScienceStore.m_sciences.push(info)
        } else {
          // copy data from final override to 'newInfo' as a set of initial default values
          info = info.friend_getFinalOverride() as ScienceInfo

          newInfo.set(info)
          info.setNextOverride(newInfo)
          newInfo.markAsOverride() // must do AFTER the copy

          // use the newly created override for us to set values with etc
          info = newInfo
        }
      } else {
        if (info !== null) throw new Error(`INI_INVALID_DATA: duplicate science ${c}`)
        info = new ScienceInfo()
        G.TheScienceStore.m_sciences.push(info)
      }

      ini.initFromINI(info, myFieldParse)
      info.m_science = st
      info.addRootSciences(info.m_rootSciences)
    }
  }

  getSciencePurchaseCost(st: ScienceType): number {
    const si = this.findScienceInfo(st)
    if (si) return si.m_sciencePurchasePointCost
    else return 0
  }

  isScienceGrantable(st: ScienceType): boolean {
    const si = this.findScienceInfo(st)
    if (si) return si.m_grantable
    else return false
  }

  getNameAndDescription(st: ScienceType, name: Ref<string>, description: Ref<string>): boolean {
    const si = this.findScienceInfo(st)
    if (si) {
      name.value = si.m_name
      description.value = si.m_description
      return true
    } else return false
  }

  playerHasPrereqsForScience(player: Player | null, st: ScienceType): boolean {
    const si = this.findScienceInfo(st)
    if (si) {
      for (const it2 of si.m_prereqSciences) if (!player!.hasScience(it2)) return false
      return true
    } else return false
  }

  /**
   * this is a subtle call, and should ALMOST NEVER be called by external code...
   * this is used to determine if you have the "root" requirements for a given science,
   * and thus could *potentially* obtain it if you got extra prereqs.
   *
   * Generally, you should call getPurchasableSciences() instead of this!
   */
  playerHasRootPrereqsForScience(player: Player | null, st: ScienceType): boolean {
    const si = this.findScienceInfo(st)
    if (si) {
      for (const it2 of si.m_rootSciences) if (!player!.hasScience(it2)) return false
      return true
    } else return false
  }

  /**
   * return a list of the sciences the given player can purchase now, and a list he might be able to purchase in the future,
   * but currently lacks prereqs or points for. (either might be an empty list)
   */
  getPurchasableSciences(player: Player | null, purchasable: ScienceType[], potentiallyPurchasable: ScienceType[]): void {
    purchasable.length = 0
    potentiallyPurchasable.length = 0
    for (const it of this.m_sciences) {
      const si = it.getFinalOverride() as ScienceInfo

      // 0 means "cannot be purchased"
      if (si.m_sciencePurchasePointCost === 0) continue

      if (player!.hasScience(si.m_science)) continue

      if (this.playerHasPrereqsForScience(player, si.m_science)) purchasable.push(si.m_science)
      else if (this.playerHasRootPrereqsForScience(player, si.m_science)) potentiallyPurchasable.push(si.m_science)
    }
  }

  /** this is intended ONLY for use by INI::scanScience. */
  friend_lookupScience(scienceName: string): ScienceType {
    const st: ScienceType = NAMEKEY(scienceName)
    if (!this.isValidScience(st)) throw new Error(`INI_INVALID_DATA: Science name ${scienceName} not known! (Did you define it in Science.ini?)`)
    return st
  }

  isValidScience(st: ScienceType): boolean {
    const si = this.findScienceInfo(st)
    return si !== null
  }
}

/** INI::parseScienceDefinition */
theTypeTable.Science = ScienceStore.friend_parseScienceDefinition
