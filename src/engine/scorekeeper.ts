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

// Translated to TypeScript and changed: ScoreKeeper.cpp and ScoreKeeper.h.

import {
  G, KINDOFMASK_NONE, KindOfMaskType, KindOfType, MAX_PLAYER_COUNT, type Object, ObjectStatusTypes, ref, refTo, Snapshot, type ThingTemplate, type Xfer, XferMode,
} from './all.ts'

/** The variables of the file. */
export const ScoreKeeperFile = {
  scoringBuildingMask: new KindOfMaskType(),
  scoringBuildingDestroyMask: new KindOfMaskType(),
  scoringBuildingCreateMask: new KindOfMaskType(),
}

type ObjectCountMap = Map<ThingTemplate, number>

function addToMap(map: ObjectCountMap, thingTemplate: ThingTemplate, number: number): void {
  const existingCount = map.get(thingTemplate) ?? 0
  map.set(thingTemplate, existingCount + number)
}

export class ScoreKeeper extends Snapshot {
  /** The total money that was harvested, refined, received in crates */
  m_totalMoneyEarned: number = 0
  /** The total money spent on units, buildings, repairs */
  m_totalMoneySpent: number = 0
  /** The total number of enimies that we've killed */
  readonly m_totalUnitsDestroyed: Int32Array = new Int32Array(MAX_PLAYER_COUNT)
  /** The total number of units we've created (created meaning that we built from a building) */
  m_totalUnitsBuilt: number = 0
  /** The total number of our units lost */
  m_totalUnitsLost: number = 0
  /** The total number of Buildings we've destroyed */
  readonly m_totalBuildingsDestroyed: Int32Array = new Int32Array(MAX_PLAYER_COUNT)
  /** The total number of buildings we've constructed */
  m_totalBuildingsBuilt: number = 0
  /** The total number of our buildings lost */
  m_totalBuildingsLost: number = 0
  /** The total number of tech buildings captured */
  m_totalTechBuildingsCaptured: number = 0
  /** The total number of faction buildings captured */
  m_totalFactionBuildingsCaptured: number = 0
  /** Based off the stats, this is the current score */
  m_currentScore: number = 0
  /** We need to not score kills on ourselves... so we need to know who we are */
  m_myPlayerIdx: number = 0
  /** How many and what kinds of objects did we build */
  readonly m_objectsBuilt: ObjectCountMap = new Map()
  /** How many and what kinds and who's did we kill */
  readonly m_objectsDestroyed: readonly ObjectCountMap[] = Array.from({ length: MAX_PLAYER_COUNT }, () => new Map())
  /** how many and what kinds of objects did we loose */
  readonly m_objectsLost: ObjectCountMap = new Map()
  readonly m_objectsCaptured: ObjectCountMap = new Map()

  constructor() {
    super()
    this.reset(0)
  }

  /** Zero out the variables */
  reset(playerIdx: number): void {
    const { scoringBuildingMask, scoringBuildingCreateMask, scoringBuildingDestroyMask } = ScoreKeeperFile
    scoringBuildingMask.set(KindOfType.KINDOF_STRUCTURE)
    scoringBuildingMask.set(KindOfType.KINDOF_SCORE)

    scoringBuildingCreateMask.set(KindOfType.KINDOF_STRUCTURE)
    scoringBuildingCreateMask.set(KindOfType.KINDOF_SCORE_CREATE)

    scoringBuildingDestroyMask.set(KindOfType.KINDOF_STRUCTURE)
    scoringBuildingDestroyMask.set(KindOfType.KINDOF_SCORE_DESTROY)

    this.m_totalMoneyEarned = this.m_totalMoneySpent = 0
    this.m_totalUnitsLost = this.m_totalUnitsBuilt = 0
    this.m_totalBuildingsLost = this.m_totalBuildingsBuilt = 0
    this.m_totalFactionBuildingsCaptured = this.m_totalTechBuildingsCaptured = 0
    this.m_currentScore = 0
    this.m_objectsBuilt.clear()
    this.m_objectsCaptured.clear()
    this.m_objectsLost.clear()
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      this.m_objectsDestroyed[i]!.clear()
      this.m_totalBuildingsDestroyed[i] = this.m_totalUnitsDestroyed[i] = 0
    }
    this.m_myPlayerIdx = playerIdx
  }

  /** Adds money to the amount spent */
  addMoneySpent(money: number): void { this.m_totalMoneySpent = (this.m_totalMoneySpent + money) | 0 }
  /** Adds money to the earned amount */
  addMoneyEarned(money: number): void { this.m_totalMoneyEarned = (this.m_totalMoneyEarned + money) | 0 }

  addObjectBuilt(o: Object | null): void {
    let addToCount = false

    if (G.TheGameLogic!.isScoringEnabled() === false) return

    const tt = o!.getTemplate()!
    if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingMask, KINDOFMASK_NONE)) {
      ++this.m_totalBuildingsBuilt
      addToCount = true
    } else if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingCreateMask, KINDOFMASK_NONE)) {
      ++this.m_totalBuildingsBuilt
      addToCount = true
    } else if (tt.isKindOf(KindOfType.KINDOF_INFANTRY) || tt.isKindOf(KindOfType.KINDOF_VEHICLE)) {
      if (tt.isKindOf(KindOfType.KINDOF_SCORE) || tt.isKindOf(KindOfType.KINDOF_SCORE_CREATE)) {
        ++this.m_totalUnitsBuilt
        addToCount = true
      }
    }

    if (addToCount) addToMap(this.m_objectsBuilt, tt, 1)
  }

  /** for battle honor calculation.  done once at the end of each online game */
  getTotalUnitsBuilt_KindOfMaskType_KindOfMaskType(validMask: KindOfMaskType, invalidMask: KindOfMaskType): number {
    let count = 0
    for (const [theTemplate, numBuilt] of this.m_objectsBuilt) {
      if (theTemplate.isKindOfMulti(validMask, invalidMask)) count = (count + numBuilt) | 0
    }
    return count
  }

  /** Counts the kinds of objects built that match a specific thing template, and not the objects, as in the original. */
  getTotalObjectsBuilt(pTemplate: ThingTemplate | null): number {
    let count = 0
    for (const theTemplate of this.m_objectsBuilt.keys()) {
      if (theTemplate.isEquivalentTo(pTemplate)) ++count
    }
    return count
  }

  removeObjectBuilt(o: Object | null): void {
    if (G.TheGameLogic!.isScoringEnabled() === false) return

    let removeFromCount = false
    const tt = o!.getTemplate()!
    if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingMask, KINDOFMASK_NONE)) {
      --this.m_totalBuildingsBuilt
      removeFromCount = true
    } else if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingCreateMask, KINDOFMASK_NONE)) {
      --this.m_totalBuildingsBuilt
      removeFromCount = true
    } else if (tt.isKindOf(KindOfType.KINDOF_INFANTRY) || tt.isKindOf(KindOfType.KINDOF_VEHICLE)) {
      if (tt.isKindOf(KindOfType.KINDOF_SCORE) || tt.isKindOf(KindOfType.KINDOF_SCORE_CREATE)) {
        --this.m_totalUnitsBuilt
        removeFromCount = true
      }
    }

    if (removeFromCount) addToMap(this.m_objectsBuilt, tt, -1)
  }

  addObjectCaptured(o: Object | null): void {
    if (G.TheGameLogic!.isScoringEnabled() === false) return

    let addToCount = false
    const tt = o!.getTemplate()!
    if (tt.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      if (tt.isKindOf(KindOfType.KINDOF_SCORE)) ++this.m_totalFactionBuildingsCaptured
      else ++this.m_totalTechBuildingsCaptured
      addToCount = true
    }

    if (addToCount) addToMap(this.m_objectsCaptured, tt, 1)
  }

  addObjectDestroyed(o: Object | null): void {
    if (G.TheGameLogic!.isScoringEnabled() === false) return

    const playerIdx = o!.getControllingPlayer()!.getPlayerIndex()

    let addToCount = false
    const tt = o!.getTemplate()!
    if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingMask, KINDOFMASK_NONE)) {
      if (!o!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
        ++this.m_totalBuildingsDestroyed[playerIdx]!
        addToCount = true
      }
    } else if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingDestroyMask, KINDOFMASK_NONE)) {
      if (!o!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
        ++this.m_totalBuildingsDestroyed[playerIdx]!
        addToCount = true
      }
    } else if (tt.isKindOf(KindOfType.KINDOF_INFANTRY) || tt.isKindOf(KindOfType.KINDOF_VEHICLE)) {
      if (tt.isKindOf(KindOfType.KINDOF_SCORE) || tt.isKindOf(KindOfType.KINDOF_SCORE_DESTROY)) {
        if (!o!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
          ++this.m_totalUnitsDestroyed[playerIdx]!
          addToCount = true
        }
      }
    }

    if (addToCount) addToMap(this.m_objectsDestroyed[playerIdx]!, tt, 1)
  }

  addObjectLost(o: Object | null): void {
    if (G.TheGameLogic!.isScoringEnabled() === false) return

    let addToCount = false
    const tt = o!.getTemplate()!
    if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingMask, KINDOFMASK_NONE)) {
      if (!o!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
        ++this.m_totalBuildingsLost
        addToCount = true
      }
    } else if (tt.isKindOfMulti(ScoreKeeperFile.scoringBuildingDestroyMask, KINDOFMASK_NONE)) {
      if (!o!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
        ++this.m_totalBuildingsLost
        addToCount = true
      }
    } else if (tt.isKindOf(KindOfType.KINDOF_INFANTRY) || tt.isKindOf(KindOfType.KINDOF_VEHICLE)) {
      if (tt.isKindOf(KindOfType.KINDOF_SCORE) || tt.isKindOf(KindOfType.KINDOF_SCORE_DESTROY)) {
        if (!o!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
          ++this.m_totalUnitsLost
          addToCount = true
        }
      }
    }

    if (addToCount) addToMap(this.m_objectsLost, tt, 1)
  }

  /** Performs the equation to calculate the score */
  calculateScore(): number {
    let score = 0
    score = (score + this.m_totalUnitsBuilt * 100) | 0
    score = (score + this.m_totalMoneyEarned) | 0
    score = (score + this.m_totalBuildingsBuilt * 100) | 0
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      if (i === this.m_myPlayerIdx) continue
      score = (score + this.m_totalUnitsDestroyed[i]! * 100) | 0
      score = (score + this.m_totalBuildingsDestroyed[i]! * 100) | 0
    }

    this.m_currentScore = score
    return this.m_currentScore
  }

  getTotalMoneyEarned(): number { return this.m_totalMoneyEarned }
  getTotalMoneySpent(): number { return this.m_totalMoneySpent }
  getTotalUnitsBuilt(): number { return this.m_totalUnitsBuilt }
  getTotalUnitsLost(): number { return this.m_totalUnitsLost }
  getTotalBuildingsBuilt(): number { return this.m_totalBuildingsBuilt }
  getTotalBuildingsLost(): number { return this.m_totalBuildingsLost }
  getTotalTechBuildingsCaptured(): number { return this.m_totalTechBuildingsCaptured }
  getTotalFactionBuildingsCaptured(): number { return this.m_totalFactionBuildingsCaptured }

  /** Design change, display even if we killed our own */
  getTotalBuildingsDestroyed(): number {
    let count = 0
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) count = (count + this.m_totalBuildingsDestroyed[i]!) | 0
    return count
  }

  /** Design change, display even if we killed our own */
  getTotalUnitsDestroyed(): number {
    let count = 0
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) count = (count + this.m_totalUnitsDestroyed[i]!) | 0
    return count
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Xfer of an object count map
   * Version Info:
   * 1: Initial version
   */
  xferObjectCountMap(xfer: Xfer, map: ObjectCountMap | null): void {
    // sanity
    if (map === null) throw new Error('SC_INVALID_DATA')

    // version info
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // size of the map
    const mapSize = ref(map.size & 0xffff)
    xfer.xferUnsignedShort(mapSize)

    // map data
    const count = ref(0)
    const thingTemplateName = ref('')
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // The C++ goes by the addresses of the templates. docs/order.md: by their names, and by the numbers where a map has changed a template and both forms of it are here.
      const byName = Array.from(map, ([thingTemplate, number]) => ({ name: thingTemplate.getName(), number })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.number - b.number))

      // save all entries
      for (const it of byName) {
        // thing template
        thingTemplateName.value = it.name
        xfer.xferAsciiString(thingTemplateName)

        // the count
        count.value = it.number
        xfer.xferInt(count)
      }
    } else {
      // read all entries
      for (let i = 0; i < mapSize.value; ++i) {
        // read thing template name
        xfer.xferAsciiString(thingTemplateName)
        const thingTemplate = G.TheThingFactory!.findTemplate(thingTemplateName.value)
        if (thingTemplate === null) throw new Error(`SC_INVALID_DATA: Unknown thing template '${thingTemplateName.value}'`)

        // read count
        xfer.xferInt(count)

        // add to map
        map.set(thingTemplate, count.value)
      }
    }
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // money earned
    xfer.xferInt(refTo(this, 'm_totalMoneyEarned'))

    // money spent
    xfer.xferInt(refTo(this, 'm_totalMoneySpent'))

    // units destroyed
    xfer.xferUser(this.m_totalUnitsDestroyed, 4 * MAX_PLAYER_COUNT)

    // units built
    xfer.xferInt(refTo(this, 'm_totalUnitsBuilt'))

    // units lost
    xfer.xferInt(refTo(this, 'm_totalUnitsLost'))

    // buildings destroyed
    xfer.xferUser(this.m_totalBuildingsDestroyed, 4 * MAX_PLAYER_COUNT)

    // buildings built
    xfer.xferInt(refTo(this, 'm_totalBuildingsBuilt'))

    // buildings lost
    xfer.xferInt(refTo(this, 'm_totalBuildingsLost'))

    // tech buildings captured
    xfer.xferInt(refTo(this, 'm_totalTechBuildingsCaptured'))

    // faction buildings captured
    xfer.xferInt(refTo(this, 'm_totalFactionBuildingsCaptured'))

    // current score
    xfer.xferInt(refTo(this, 'm_currentScore'))

    // player index
    xfer.xferInt(refTo(this, 'm_myPlayerIdx'))

    // objects built
    this.xferObjectCountMap(xfer, this.m_objectsBuilt)

    // objects destroyed
    const destroyedArraySize = ref<number>(MAX_PLAYER_COUNT)
    xfer.xferUnsignedShort(destroyedArraySize)
    if (destroyedArraySize.value !== MAX_PLAYER_COUNT) throw new Error('SC_INVALID_DATA: size of objects destroyed array has changed')
    for (let i = 0; i < destroyedArraySize.value; ++i) {
      // xfer map data
      this.xferObjectCountMap(xfer, this.m_objectsDestroyed[i]!)
    }

    // objects lost
    this.xferObjectCountMap(xfer, this.m_objectsLost)

    // objects captured
    this.xferObjectCountMap(xfer, this.m_objectsCaptured)
  }

  override loadPostProcess(): void {}
}
