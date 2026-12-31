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

// Translated to TypeScript and changed: SpecialPower.cpp and SpecialPower.h. The names of SpecialPowerMaskType stand in bitflags.ts and enums.ts.

import {
  AcademyClassificationType, AudioEventRTS, type FieldParse, G, INI, INILoadType, LOGICFRAMES_PER_SECOND, type Object, Overridable, ScienceType, SpecialPowerMaskType, SpecialPowerType,
  SubsystemInterface, TheAcademyClassificationTypeNames,
} from './all.ts'

const DEFAULT_DEFECTION_DETECTION_PROTECTION_TIME_LIMIT = LOGICFRAMES_PER_SECOND * 10

export function TEST_SPECIALPOWERMASK(m: SpecialPowerMaskType, t: SpecialPowerType): boolean { return m.test(t) }

export function TEST_SPECIALPOWERMASK_ANY(m: SpecialPowerMaskType, mask: SpecialPowerMaskType): boolean { return m.anyIntersectionWith(mask) }

export function TEST_SPECIALPOWERMASK_MULTI(m: SpecialPowerMaskType, mustBeSet: SpecialPowerMaskType, mustBeClear: SpecialPowerMaskType): boolean { return m.testSetAndClear(mustBeSet, mustBeClear) }

export function SPECIALPOWERMASK_ANY_SET(m: SpecialPowerMaskType): boolean { return m.any() }

export function CLEAR_SPECIALPOWERMASK(m: SpecialPowerMaskType): void { m.clear() }

export function SET_SPECIALPOWERMASK(m: SpecialPowerMaskType, t: SpecialPowerType, val: number = 1): void { m.set(t, val) }

export function SET_ALL_SPECIALPOWERMASK_BITS(m: SpecialPowerMaskType): void {
  m.clear()
  m.flip()
}

export function FLIP_SPECIALPOWERMASK(m: SpecialPowerMaskType): void { m.flip() }

export class SpecialPowerTemplate extends Overridable {
  m_name: string = ''
  /** unique identifier */
  m_id: number = 0
  /** enum allowing for fast type checking for ability processing. */
  m_type: SpecialPowerType = SpecialPowerType.SPECIAL_INVALID
  /** (frames) after using special power, how long it takes to use again */
  m_reloadTime: number = 0
  /** science required (if any) to actually execute this power */
  m_requiredScience: ScienceType = ScienceType.SCIENCE_INVALID
  /** sound to play when initiated */
  m_initiateSound: AudioEventRTS = new AudioEventRTS()
  /** sound to play at target location (if any) */
  m_initiateAtLocationSound: AudioEventRTS = new AudioEventRTS()
  /** A value used by the academy to evaluate advice based on what players do. The C++'s constructor does not set it. */
  m_academyClassificationType: AcademyClassificationType = AcademyClassificationType.ACT_NONE
  /** (frames) after using infiltration power (defection, etc.), how long it takes for ex comrades to realize it on their own */
  m_detectionTime: number = DEFAULT_DEFECTION_DETECTION_PROTECTION_TIME_LIMIT
  /** Lifetime of a looking object we slap down so you can watch the effect */
  m_viewObjectDuration: number = 0
  /** And how far that object can see. */
  m_viewObjectRange: number = 0
  /** size of radius cursor, if any */
  m_radiusCursorRadius: number = 0
  /** display a countdown timer for this special power for all to see */
  m_publicTimer: boolean = false
  /** If true, this is a special that is shared between all of a player's command centers */
  m_sharedNSync: boolean = false
  /** Is this shortcut power capable of being fired by the side panel? */
  m_shortcutPower: boolean = false

  static readonly m_specialPowerFieldParse: readonly FieldParse<SpecialPowerTemplate>[] = [
    ['ReloadTime', INI.parseDurationUnsignedInt, null, 'm_reloadTime'],
    ['RequiredScience', INI.parseScience, null, 'm_requiredScience'],
    ['InitiateSound', INI.parseAudioEventRTS, null, 'm_initiateSound'],
    ['InitiateAtLocationSound', INI.parseAudioEventRTS, null, 'm_initiateAtLocationSound'],
    ['PublicTimer', INI.parseBool, null, 'm_publicTimer'],
    ['Enum', INI.parseIndexList, SpecialPowerMaskType.getBitNames(), 'm_type'],
    ['DetectionTime', INI.parseDurationUnsignedInt, null, 'm_detectionTime'],
    ['SharedSyncedTimer', INI.parseBool, null, 'm_sharedNSync'],
    ['ViewObjectDuration', INI.parseDurationUnsignedInt, null, 'm_viewObjectDuration'],
    ['ViewObjectRange', INI.parseReal, null, 'm_viewObjectRange'],
    ['RadiusCursorRadius', INI.parseReal, null, 'm_radiusCursorRadius'],
    ['ShortcutPower', INI.parseBool, null, 'm_shortcutPower'],
    ['AcademyClassify', INI.parseIndexList, TheAcademyClassificationTypeNames, 'm_academyClassificationType'],
    [null, null, null, 0],
  ]

  /** operator=, which copies m_nextOverride and m_isOverride too */
  set(that: SpecialPowerTemplate): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_name = that.m_name
    this.m_id = that.m_id
    this.m_type = that.m_type
    this.m_reloadTime = that.m_reloadTime
    this.m_requiredScience = that.m_requiredScience
    this.m_initiateSound.set(that.m_initiateSound)
    this.m_initiateAtLocationSound.set(that.m_initiateAtLocationSound)
    this.m_academyClassificationType = that.m_academyClassificationType
    this.m_detectionTime = that.m_detectionTime
    this.m_viewObjectDuration = that.m_viewObjectDuration
    this.m_viewObjectRange = that.m_viewObjectRange
    this.m_radiusCursorRadius = that.m_radiusCursorRadius
    this.m_publicTimer = that.m_publicTimer
    this.m_sharedNSync = that.m_sharedNSync
    this.m_shortcutPower = that.m_shortcutPower
    return this
  }

  static getFieldParse(): readonly FieldParse<SpecialPowerTemplate>[] { return SpecialPowerTemplate.m_specialPowerFieldParse }

  friend_setNameAndID(name: string, id: number): void {
    this.m_name = name
    this.m_id = id
  }

  getName(): string { return this.getFO().m_name }
  getID(): number { return this.getFO().m_id }
  getSpecialPowerType(): SpecialPowerType { return this.getFO().m_type }
  getReloadTime(): number { return this.getFO().m_reloadTime }
  getRequiredScience(): ScienceType { return this.getFO().m_requiredScience }
  getInitiateSound(): AudioEventRTS { return this.getFO().m_initiateSound }
  getInitiateAtTargetSound(): AudioEventRTS { return this.getFO().m_initiateAtLocationSound }
  hasPublicTimer(): boolean { return this.getFO().m_publicTimer }
  isSharedNSync(): boolean { return this.getFO().m_sharedNSync }
  getDetectionTime(): number { return this.getFO().m_detectionTime }
  getViewObjectDuration(): number { return this.getFO().m_viewObjectDuration }
  getViewObjectRange(): number { return this.getFO().m_viewObjectRange }
  getRadiusCursorRadius(): number { return this.getFO().m_radiusCursorRadius }
  isShortcutPower(): boolean { return this.getFO().m_shortcutPower }
  /** The only one that does not ask the override, as in the original. */
  getAcademyClassificationType(): AcademyClassificationType { return this.m_academyClassificationType }

  getFO(): SpecialPowerTemplate { return this.friend_getFinalOverride() as SpecialPowerTemplate }
}

export class SpecialPowerStore extends SubsystemInterface {
  /** the special power templates */
  m_specialPowerTemplates: SpecialPowerTemplate[] = []
  m_nextSpecialPowerID: number = 0

  override destroy(): void {
    // delete all templates
    for (const it of this.m_specialPowerTemplates) it.destroy()

    // erase the list
    this.m_specialPowerTemplates.length = 0

    // set our count to zero
    this.m_nextSpecialPowerID = 0

    super.destroy()
  }

  override init(): void {}
  override update(): void {}

  static parseSpecialPowerDefinition(ini: INI): void {
    const store = G.TheSpecialPowerStore!

    // read the name
    const name = ini.getNextToken()

    let specialPower = store.findSpecialPowerTemplatePrivate(name)

    if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
      if (specialPower) {
        const child = specialPower.friend_getFinalOverride() as SpecialPowerTemplate
        specialPower = new SpecialPowerTemplate()
        specialPower.set(child)
        child.setNextOverride(specialPower)
        specialPower.markAsOverride()
      } else {
        specialPower = new SpecialPowerTemplate()
        const defaultTemplate = store.findSpecialPowerTemplate('DefaultSpecialPower')
        if (defaultTemplate) specialPower.set(defaultTemplate)
        specialPower.friend_setNameAndID(name, ++store.m_nextSpecialPowerID)
        specialPower.markAsOverride()
        store.m_specialPowerTemplates.push(specialPower)
      }
    } else {
      if (specialPower) throw new Error(`INI_INVALID_DATA: duplicate special power ${name}`)
      else {
        specialPower = new SpecialPowerTemplate()
        const defaultTemplate = store.findSpecialPowerTemplate('DefaultSpecialPower')
        if (defaultTemplate) specialPower.set(defaultTemplate)
        specialPower.friend_setNameAndID(name, ++store.m_nextSpecialPowerID)
        store.m_specialPowerTemplates.push(specialPower)
      }
    }

    // parse the ini definition
    ini.initFromINI(specialPower, SpecialPowerTemplate.getFieldParse())
  }

  findSpecialPowerTemplate(name: string): SpecialPowerTemplate | null { return this.findSpecialPowerTemplatePrivate(name) }

  findSpecialPowerTemplatePrivate(name: string): SpecialPowerTemplate | null {
    // search the template list for matching name
    for (const it of this.m_specialPowerTemplates) if (it.getName() === name) return it

    return null // not found
  }

  /** Find a special power template given unique ID */
  findSpecialPowerTemplateByID(id: number): SpecialPowerTemplate | null {
    for (const it of this.m_specialPowerTemplates) if (it.getID() === id) return it

    return null // not found
  }

  /** Find a special power template given index (WB) */
  getSpecialPowerTemplateByIndex(index: number): SpecialPowerTemplate | null {
    if (index >= 0 && index < this.m_specialPowerTemplates.length) return this.m_specialPowerTemplates[index]!

    return null // not found
  }

  /** Return the size of the store (WB) */
  getNumSpecialPowers(): number { return this.m_specialPowerTemplates.length }

  /** does the object (and therefore the player) meet all the requirements to use this power */
  canUseSpecialPower(obj: Object | null, specialPowerTemplate: SpecialPowerTemplate | null): boolean {
    // sanity
    if (obj === null || specialPowerTemplate === null) return false

    // as a first sanity check, the object must have a module capable of executing the power
    if (obj.getSpecialPowerModule(specialPowerTemplate) === null) return false

    //
    // in order to execute the special powers we have attached special power modules to the objects
    // that can use them.  However, just because an object has a module that is capable of
    // doing the power, does not mean the object and the player can actually execute the
    // power because some powers require a specialized science that the player must select and
    // they cannot have all of them.
    //

    // check for requried science
    const requiredScience = specialPowerTemplate.getRequiredScience()
    if (requiredScience !== ScienceType.SCIENCE_INVALID) {
      const player = obj.getControllingPlayer()!

      if (player.hasScience(requiredScience) === false) return false
    }

    // all is well
    return true
  }

  override reset(): void {
    for (let it = 0; it < this.m_specialPowerTemplates.length; /*++it*/) {
      const si = this.m_specialPowerTemplates[it]!
      const temp = si.deleteOverrides()
      if (temp === null) this.m_specialPowerTemplates.splice(it, 1)
      else ++it
    }
  }
}
