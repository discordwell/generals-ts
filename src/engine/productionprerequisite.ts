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

// Translated to TypeScript and changed: ProductionPrerequisite.h and ProductionPrerequisite.cpp.

import {
  G, type Player, ProductionPrerequisite_MAX_PREREQ as MAX_PREREQ, ProductionPrerequisite_UNIT_OR_WITH_PREV as UNIT_OR_WITH_PREV, type ScienceType, type ThingTemplate,
} from './all.ts'

// Arrays on the stack in the C++. None of the functions that use them calls another one of them.
const tmpls: (ThingTemplate | null)[] = []
const ownCount: number[] = []

export class ProductionPrerequisite {
  m_prereqUnits: ProductionPrerequisite_PrereqUnitRec[] = []
  m_prereqSciences: ScienceType[] = []

  constructor() {
    this.init()
  }

  destroy(): void {}

  /** What the C++ does when it copies a list of these. */
  clone(): ProductionPrerequisite {
    const prereq = new ProductionPrerequisite()
    prereq.m_prereqUnits = this.m_prereqUnits.map(rec => globalThis.Object.assign(new ProductionPrerequisite_PrereqUnitRec(), rec))
    prereq.m_prereqSciences = [...this.m_prereqSciences]
    return prereq
  }

  /** init to safe default values. */
  init(): void {
    this.m_prereqUnits.length = 0
    this.m_prereqSciences.length = 0
  }

  resetSciences(): void { this.m_prereqSciences.length = 0 }
  addSciencePrereq(science: ScienceType): void { this.m_prereqSciences.push(science) }

  resetUnits(): void { this.m_prereqUnits.length = 0 }

  /** called after all ThingTemplates have been loaded. */
  resolveNames(): void {
    for (let i = 0; i < this.m_prereqUnits.length; i++) {
      // note that this will find the template at the "top most" level (not override
      // sub-temlates), which is what we want ... we conceptually only have one
      // template for any given thing, it's only the *data* that is overridden
      if (this.m_prereqUnits[i]!.name !== '') {
        this.m_prereqUnits[i]!.unit = G.TheThingFactory!.findTemplate(this.m_prereqUnits[i]!.name) // might be null

        this.m_prereqUnits[i]!.name = '' // we're done with it
      }
    }
  }

  calcNumPrereqUnitsOwned(player: Player | null, counts: number[]): number {
    let cnt = this.m_prereqUnits.length
    if (cnt > MAX_PREREQ) cnt = MAX_PREREQ
    for (let i = 0; i < cnt; i++) tmpls[i] = this.m_prereqUnits[i]!.unit
    player!.countObjectsByThingTemplate(cnt, tmpls, false, counts)
    return cnt
  }

  getAllPossibleBuildFacilityTemplates(tmpls: (ThingTemplate | null)[], maxtmpls: number): number {
    let count = 0
    for (let i = 0; i < this.m_prereqUnits.length; i++) {
      if (i > 0 && !(this.m_prereqUnits[i]!.flags & UNIT_OR_WITH_PREV)) break
      if (count >= maxtmpls) break
      tmpls[count++] = this.m_prereqUnits[i]!.unit
    }
    return count
  }

  /** Null if this needs no build facility, or if the player has none. */
  getExistingBuildFacilityTemplate(player: Player | null): ThingTemplate | null {
    if (this.m_prereqUnits.length) {
      const cnt = this.calcNumPrereqUnitsOwned(player, ownCount)
      for (let i = 0; i < cnt; i++) {
        if (i > 0 && !(this.m_prereqUnits[i]!.flags & UNIT_OR_WITH_PREV)) break
        if (ownCount[i]) return this.m_prereqUnits[i]!.unit
      }
    }
    return null
  }

  isSatisfied(player: Player | null): boolean {
    if (!player) return false

    // gotta have all the prereq sciences.
    for (let i = 0; i < this.m_prereqSciences.length; i++) {
      if (!player.hasScience(this.m_prereqSciences[i]!)) return false
    }

    // the player must have at least one instance of each prereq unit.
    const cnt = this.calcNumPrereqUnitsOwned(player, ownCount)

    // fix up the "or" cases. (start at 1!)
    for (let i = 1; i < cnt; i++) {
      if (this.m_prereqUnits[i]!.flags & UNIT_OR_WITH_PREV) {
        ownCount[i] = ownCount[i]! + ownCount[i - 1]! // lump 'em together for prereq purposes
        ownCount[i - 1] = -1 // flag for "ignore me"
      }
    }

    for (let i = 0; i < cnt; i++) {
      if (ownCount[i] === -1) continue // the magic "ignore me" flag
      if (ownCount[i] === 0) return false // everything not ignored, is required
    }

    return true
  }

  /**
   * Add a unit prerequisite, if 'orWithPrevious' is set then this unit is said
   * to be an alternate prereq to the previously added unit, otherwise this becomes
   * a new 'block' and is required in ADDDITION to other entries.
   */
  addUnitPrereq(unit: string, orUnitWithPrevious: boolean): void {
    const info = new ProductionPrerequisite_PrereqUnitRec()
    info.name = unit
    info.flags = orUnitWithPrevious ? UNIT_OR_WITH_PREV : 0
    info.unit = null
    this.m_prereqUnits.push(info)
  }

  addUnitPrereq_std_vector(units: string[]): void {
    let orWithPrevious = false
    for (let i = 0; i < units.length; ++i) {
      this.addUnitPrereq(units[i]!, orWithPrevious)
      orWithPrevious = true
    }
  }

  /** returns a list of all the prerequisites not satisfied yet */
  getRequiresList(player: Player | null): string {
    // if player is invalid, return empty string
    if (!player) return ''

    let requiresList = ''

    // check the prerequired units
    const cnt = this.calcNumPrereqUnitsOwned(player, ownCount)

    const orRequirements: boolean[] = new Array(MAX_PREREQ).fill(false)

    // account for the "or" unit cases, start for loop at 1
    for (let i = 1; i < cnt; i++) {
      if (this.m_prereqUnits[i]!.flags & UNIT_OR_WITH_PREV) {
        orRequirements[i] = true // set the flag for this unit to be "ored" with previous
        ownCount[i] = ownCount[i]! + ownCount[i - 1]! // lump 'em together for prereq purposes
        ownCount[i - 1] = -1 // flag for "ignore me"
      }
    }

    // check to see if anything is required
    let firstRequirement = true
    for (let i = 0; i < cnt; i++) {
      // we have an unfulfilled requirement
      if (ownCount[i] === 0) {
        if (orRequirements[i]) {
          let unitName = this.m_prereqUnits[i - 1]!.unit!.getDisplayName()
          unitName += ' '
          unitName += G.TheGameText!.fetch('CONTROLBAR:OrRequirement', null)
          unitName += ' '
          requiresList += unitName
        }

        // get the requirement and then its name
        let unitName = this.m_prereqUnits[i]!.unit!.getDisplayName()

        // format name appropriately with 'returns' if necessary
        if (firstRequirement) firstRequirement = false
        else unitName += '\n'

        // add it to the list
        requiresList += unitName
      }
    }

    let hasSciences = true
    // gotta have all the prereq sciences.
    for (let i = 0; i < this.m_prereqSciences.length; i++) {
      if (!player.hasScience(this.m_prereqSciences[i]!)) hasSciences = false
    }

    // The C++ adds a line break to unitName here if this is not the first requirement, but nobody reads that name any more.
    if (!hasSciences) requiresList += G.TheGameText!.fetch('CONTROLBAR:GeneralsPromotion', null)

    // return final list
    return requiresList
  }
}

export class ProductionPrerequisite_PrereqUnitRec {
  unit: ThingTemplate | null = null
  /** UNIT_OR_WITH_PREV: this unit is "or-ed" with the previous one, so that either one's presence satisfies */
  flags: number = 0
  name: string = ''
}
