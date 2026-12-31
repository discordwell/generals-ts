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


// Translated to TypeScript and changed: CrateSystem.cpp and CrateSystem.h.

import {
  type FieldParse, G, INI, INILoadType, KindOfMaskType, Overridable, ScienceType, SubsystemInterface, TheVeterancyNames, VeterancyLevel,
} from './all.ts'

export class crateCreationEntry {
  crateName: string = ''
  crateChance: number = 0

  clone(): crateCreationEntry {
    const entry = new crateCreationEntry()
    entry.crateName = this.crateName
    entry.crateChance = this.crateChance
    return entry
  }
}

/** A CrateTemplate is a ini defined set of conditions plus a ThingTemplate that is the Object containing the correct CrateCollide module. */
export class CrateTemplate extends Overridable {
  m_name: string = ''

  /** Condition for random percentage chance of creating */
  m_creationChance: number = 0
  /** Condition specifing level of killed unit */
  m_veterancyLevel: VeterancyLevel = VeterancyLevel.LEVEL_INVALID
  /** Must be killed by something with all these bits set */
  m_killedByTypeKindof: KindOfMaskType = new KindOfMaskType()
  /** Must be killed by something posessing this science */
  m_killerScience: ScienceType = ScienceType.SCIENCE_INVALID
  /** CreationChance is for this CrateData to succeed, this list controls one-of-n crates created on success */
  m_possibleCrates: crateCreationEntry[] = []
  /** Design needs crates to be owned sometimes. */
  m_isOwnedByMaker: boolean = false

  /** operator=, which copies m_nextOverride and m_isOverride too */
  set(that: CrateTemplate): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_name = that.m_name
    this.m_creationChance = that.m_creationChance
    this.m_veterancyLevel = that.m_veterancyLevel
    this.m_killedByTypeKindof.assign(that.m_killedByTypeKindof)
    this.m_killerScience = that.m_killerScience
    this.m_possibleCrates = that.m_possibleCrates.map(entry => entry.clone())
    this.m_isOwnedByMaker = that.m_isOwnedByMaker
    return this
  }

  override destroy(): void {
    this.m_possibleCrates.length = 0
    super.destroy()
  }

  setName(name: string): void { this.m_name = name }
  getName(): string { return this.m_name }

  getFieldParse(): readonly FieldParse<CrateTemplate>[] { return CrateTemplate.TheCrateTemplateFieldParseTable }

  static parseCrateCreationEntry(ini: INI, self: CrateTemplate, store: unknown, userData: unknown): void {
    const crateName = ini.getNextToken()

    const crateValue = INI.scanReal(ini.getNextToken())

    const newEntry = new crateCreationEntry()
    newEntry.crateName = crateName
    newEntry.crateChance = crateValue

    self.m_possibleCrates.push(newEntry)
  }

  /** the parse table for INI definition */
  static readonly TheCrateTemplateFieldParseTable: readonly FieldParse<CrateTemplate>[] = [
    ['CreationChance', INI.parseReal, null, 'm_creationChance'],
    ['VeterancyLevel', INI.parseIndexList, TheVeterancyNames, 'm_veterancyLevel'],
    ['KilledByType', KindOfMaskType.parseFromINI, null, 'm_killedByTypeKindof'],
    ['CrateObject', CrateTemplate.parseCrateCreationEntry, null, 0],
    ['KillerScience', INI.parseScience, null, 'm_killerScience'],
    ['OwnedByMaker', INI.parseBool, null, 'm_isOwnedByMaker'],
    [null, null, null, 0],
  ]
}

/** System responsible for Crates as code objects - ini, new/delete etc */
export class CrateSystem extends SubsystemInterface {
  m_crateTemplateVector: (CrateTemplate | null)[] = []

  override destroy(): void {
    for (const currentTemplate of this.m_crateTemplateVector) {
      if (currentTemplate) currentTemplate.destroy()
    }
    this.m_crateTemplateVector.length = 0
    super.destroy()
  }

  override init(): void {
    this.reset()
  }

  override reset(): void {
    // clean up overrides
    for (let it = 0; it !== this.m_crateTemplateVector.length;) {
      const currentTemplate = this.m_crateTemplateVector[it]!
      if (currentTemplate) {
        const tempCrateTemplate = currentTemplate.deleteOverrides()
        if (!tempCrateTemplate) {
          // base dude was an override - kill it from the vector
          this.m_crateTemplateVector.splice(it, 1)
        } else {
          ++it
        }
      } else {
        this.m_crateTemplateVector.splice(it, 1)
      }
    }
  }

  override update(): void {}

  static parseCrateTemplateDefinition(ini: INI): void {
    // read the crateTemplate name
    const name = ini.getNextToken()

    let crateTemplate = G.TheCrateSystem!.friend_findCrateTemplate(name)
    if (crateTemplate === null) {
      crateTemplate = G.TheCrateSystem!.newCrateTemplate(name)

      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
        crateTemplate!.markAsOverride()
      }
    } else if (ini.getLoadType() !== INILoadType.INI_LOAD_CREATE_OVERRIDES) {
      // A duplicate: the lines that follow go into the crate that is there.
    } else {
      crateTemplate = G.TheCrateSystem!.newCrateTemplateOverride(crateTemplate)
    }

    // parse the ini weapon definition
    ini.initFromINI(crateTemplate, crateTemplate!.getFieldParse())
  }

  newCrateTemplate(name: string): CrateTemplate | null {
    // sanity
    if (name === '') return null

    // allocate a new weapon
    const ct = new CrateTemplate()

    // if the default template is present, get it and copy over any data to the new template
    const defaultCT = this.findCrateTemplate('DefaultCrate')
    if (defaultCT) {
      ct.set(defaultCT)
    }

    ct.setName(name)
    this.m_crateTemplateVector.push(ct)

    return ct
  }

  newCrateTemplateOverride(crateToOverride: CrateTemplate | null): CrateTemplate | null {
    if (!crateToOverride) {
      return null
    }

    const newOverride = new CrateTemplate()
    newOverride.set(crateToOverride)

    newOverride.markAsOverride()

    crateToOverride.setNextOverride(newOverride)
    return newOverride
  }

  findCrateTemplate(name: string): CrateTemplate | null {
    // search weapon list for name
    for (let i = 0; i < this.m_crateTemplateVector.length; i++) {
      if (this.m_crateTemplateVector[i]!.getName() === name) return this.m_crateTemplateVector[i]!.getFinalOverride() as CrateTemplate
    }

    return null
  }

  friend_findCrateTemplate(name: string): CrateTemplate | null {
    // search weapon list for name
    for (let i = 0; i < this.m_crateTemplateVector.length; i++) {
      if (this.m_crateTemplateVector[i]!.getName() === name) return this.m_crateTemplateVector[i]!.getFinalOverride() as CrateTemplate
    }
    return null
  }
}
