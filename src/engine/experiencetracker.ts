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

// Translated to TypeScript and changed: ExperienceTracker.cpp and ExperienceTracker.h.

import { G, type Object, ObjectID, Relationship, Snapshot, VeterancyLevel, type Xfer, XferType, ref, refTo, Pro } from './all.ts'

const fround = Math.fround

/** Keeps track of experience points so Veterance levels can be gained */
export class ExperienceTracker extends Snapshot {
  /** Object I am owned by */
  declare m_parent: Object | null
  /** Level of experience */
  m_currentLevel: VeterancyLevel = VeterancyLevel.LEVEL_REGULAR
  /** Number of experience points */
  m_currentExperience: number = 0
  /** ID of object I have pledged my experience point gains to */
  m_experienceSink: ObjectID = ObjectID.INVALID_ID
  /** Scales any experience gained by this multiplier. */
  m_experienceScalar: number = 1

  constructor(parent: Object | null) {
    super()
    this.m_parent = parent
  }

  getVeterancyLevel(): VeterancyLevel { return this.m_currentLevel }
  getExperienceScalar(): number { return this.m_experienceScalar }
  setExperienceScalar(scalar: number): void { this.m_experienceScalar = scalar }

  /** How much do give for being killed */
  getExperienceValue(killer: Object | null): number {
    // No experience for killing an ally, cheater.
    if (killer!.getRelationship(this.m_parent) === Relationship.ALLIES) return 0

    return this.m_parent!.getTemplate()!.getExperienceValue(this.m_currentLevel)
  }

  isTrainable(): boolean {
    const parent = this.m_parent!
    // A closed fault: a worker on a motorcycle gets a rank. It is the rider's, so he has to be able to have one.
    const contain = Pro.repairs ? parent.getContain() : null
    const rider = contain?.isRiderChangeContain() ? contain.getContainedItemsList()?.[0] : null
    return (rider ?? parent).getTemplate()!.isTrainable()
  }

  /** Either I am trainable, or I have a Sink set up */
  isAcceptingExperiencePoints(): boolean {
    return this.isTrainable() || this.m_experienceSink !== ObjectID.INVALID_ID
  }

  /** My experience actually goes to this person (loose couple) */
  setExperienceSink(sink: ObjectID): void {
    this.m_experienceSink = sink
  }

  getExperienceSink(): ObjectID { return this.m_experienceSink }

  /** Set Level to AT LEAST this... if we are already >= this level, do nothing. */
  setMinVeterancyLevel(newLevel: VeterancyLevel): void {
    // This does not check for IsTrainable, because this function is for explicit setting,
    // so the setter is assumed to know what they are doing.  The game function
    // of addExperiencePoints cares about Trainability.
    if (this.m_currentLevel < newLevel) {
      const oldLevel = this.m_currentLevel
      this.m_currentLevel = newLevel
      this.m_currentExperience = this.m_parent!.getTemplate()!.getExperienceRequired(this.m_currentLevel) //Minimum for this level
      if (this.m_parent) this.m_parent.onVeterancyLevelChanged(oldLevel, newLevel, false) // Nobody is in his place yet: in the C++ the star rises in the corner of the map.
    }
  }

  setVeterancyLevel(newLevel: VeterancyLevel, provideFeedback: boolean = true): void {
    // This does not check for IsTrainable either.
    if (this.m_currentLevel !== newLevel) {
      const oldLevel = this.m_currentLevel
      this.m_currentLevel = newLevel
      this.m_currentExperience = this.m_parent!.getTemplate()!.getExperienceRequired(this.m_currentLevel) //Minimum for this level
      if (this.m_parent) this.m_parent.onVeterancyLevelChanged(oldLevel, newLevel, provideFeedback)
    }
  }

  /** Gain enough exp to gain a level. return false if can't gain a level. */
  gainExpForLevel(levelsToGain: number, canScaleForBonus: boolean = true): boolean {
    let newLevel = (this.m_currentLevel + levelsToGain) | 0
    if (newLevel > VeterancyLevel.LEVEL_LAST) newLevel = VeterancyLevel.LEVEL_LAST
    // gain what levels we can, even if we can't use 'em all
    if (newLevel > this.m_currentLevel) {
      const experienceNeeded = (this.m_parent!.getTemplate()!.getExperienceRequired(newLevel) - this.m_currentExperience) | 0
      this.addExperiencePoints(experienceNeeded, canScaleForBonus)
      return true
    }
    return false
  }

  /** return same value as gainExpForLevel, but don't change anything */
  canGainExpForLevel(levelsToGain: number): boolean {
    let newLevel = (this.m_currentLevel + levelsToGain) | 0
    // return true if we can gain levels, even if we can't gain ALL the levels requested
    if (newLevel > VeterancyLevel.LEVEL_LAST) newLevel = VeterancyLevel.LEVEL_LAST
    return newLevel > this.m_currentLevel
  }

  addExperiencePoints(experienceGain: number, canScaleForBonus: boolean = true): void {
    if (this.m_experienceSink !== ObjectID.INVALID_ID) {
      // I have been set up to give my experience to someone else
      const sinkPointer = G.TheGameLogic!.findObjectByID(this.m_experienceSink)
      if (sinkPointer) {
        // Not a fatal failure if not valid, he died when I was in the air.
        sinkPointer.getExperienceTracker()!.addExperiencePoints(fround(fround(experienceGain) * this.m_experienceScalar) | 0, canScaleForBonus)
        return
      }
    }

    if (!this.isTrainable()) return //safety

    const oldLevel = this.m_currentLevel

    let amountToGain = experienceGain
    if (canScaleForBonus) amountToGain = fround(fround(amountToGain) * this.m_experienceScalar) | 0

    this.m_currentExperience = (this.m_currentExperience + amountToGain) | 0

    let levelIndex = 0
    while (levelIndex + 1 < VeterancyLevel.LEVEL_COUNT && this.m_currentExperience >= this.m_parent!.getTemplate()!.getExperienceRequired(levelIndex + 1)) {
      // If there is a higher level to qualify for, and I qualify for it, advance the index
      levelIndex++
    }

    this.m_currentLevel = levelIndex as VeterancyLevel

    if (oldLevel !== this.m_currentLevel) {
      // Edge trigger special level gain effects.
      this.m_parent!.onVeterancyLevelChanged(oldLevel, this.m_currentLevel)
    }
  }

  setExperienceAndLevel(experienceIn: number, provideFeedback: boolean = true): void {
    if (this.m_experienceSink !== ObjectID.INVALID_ID) {
      // I have been set up to give my experience to someone else
      const sinkPointer = G.TheGameLogic!.findObjectByID(this.m_experienceSink)
      if (sinkPointer) {
        // Not a fatal failure if not valid, he died when I was in the air.
        sinkPointer.getExperienceTracker()!.setExperienceAndLevel(experienceIn, provideFeedback)
        return
      }
    }

    if (!this.isTrainable()) return //safety

    const oldLevel = this.m_currentLevel

    this.m_currentExperience = experienceIn

    let levelIndex = 0
    while (levelIndex + 1 < VeterancyLevel.LEVEL_COUNT && this.m_currentExperience >= this.m_parent!.getTemplate()!.getExperienceRequired(levelIndex + 1)) {
      // If there is a level to qualify for, and I qualify for it, advance the index
      levelIndex++
    }

    this.m_currentLevel = levelIndex as VeterancyLevel

    if (oldLevel !== this.m_currentLevel) {
      // Edge trigger special level gain effects.
      this.m_parent!.onVeterancyLevelChanged(oldLevel, this.m_currentLevel, provideFeedback) //<<== paradox! this may be a level lost!
    }
  }

  override crc(xfer: Xfer): void {
    xfer.xferInt(refTo(this, 'm_currentExperience'))
    xfer.xferUser_Ref(refTo(this, 'm_currentLevel'), XferType.Enum)
  }

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // no need to save the m_parent pointer, it is connected on allocation time

    // current level
    xfer.xferUser_Ref(refTo(this, 'm_currentLevel'), XferType.Enum)

    // current experience
    xfer.xferInt(refTo(this, 'm_currentExperience'))

    // experience sink
    xfer.xferObjectID(refTo(this, 'm_experienceSink'))

    // experience scalar
    xfer.xferReal(refTo(this, 'm_experienceScalar'))
  }

  override loadPostProcess(): void {}
}
