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

// Translated to TypeScript and changed: ThingTemplate.cpp and ThingTemplate.h. ArmorTemplateSet::parseArmorTemplateSet stands in armorset.ts.

import {
  AIUpdateModuleData, type ArmorSetFlags, ArmorTemplateSet, AudioEventRTS, BuildableStatus, BuildableStatusNames, BuildCompletionNames, BuildCompletionType, compareNoCase,
  DynamicAudioEventRTS, type EditorSortingType, EditorSortingNames, type FieldParse, type FXList, G, GeometryInfo, GeometryType, Handicap_HandicapType, type Image, INI,
  type INIFieldParseProc, INILoadType, KINDOFMASK_NONE, KindOfMaskType, KindOfType, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAX_UPGRADE_CAMEO_UPGRADES, type ModuleData,
  ModuleInterfaceType, ModuleParseMode, ModuleType, NameKeyGenerator, NameKeyType, Overridable, type Player, ProductionPrerequisite, RadarPriorityNames, RadarPriorityType, type Ref,
  ref, ShadowType, SparseMatchFinder, SparseMatchFinderFlags_NoCopy, stricmp, TheShadowNames, ThingTemplateAudioType, toInt, translate_AsciiString, VeterancyLevel,
  type WeaponSetFlags, WeaponTemplateSet, RTS,
} from './all.ts'

const fround = Math.fround

const { MODULEPARSE_NORMAL, MODULEPARSE_ADD_REMOVE_REPLACE, MODULEPARSE_INHERITABLE, MODULEPARSE_OVERRIDEABLE_BY_LIKE_KIND } = ModuleParseMode
const { TTAUDIO_COUNT } = ThingTemplateAudioType
const { LEVEL_COUNT } = VeterancyLevel

const USE_EXP_VALUE_FOR_SKILL_VALUE = -999

// Scratch objects of functions that run while the game does.
const theStatus: Ref<BuildableStatus> = ref(BuildableStatus.BSTATUS_YES)
const theTemplate: (ThingTemplate | null)[] = [null]
const theCount: number[] = [0]

/** The places behind TTAUDIO_COUNT for the sounds that only Generals has: there an object dies with a sound of its own, in Zero Hour with an effect. */
export const TTAUDIO_soundDie = TTAUDIO_COUNT, TTAUDIO_soundCrush = TTAUDIO_COUNT + 1, TTAUDIO_soundDieFire = TTAUDIO_COUNT + 2, TTAUDIO_soundDieToxin = TTAUDIO_COUNT + 3
const AUDIO_PLACES = TTAUDIO_COUNT + 4

export class AudioArray {
  m_audio: (DynamicAudioEventRTS | null)[] = Array.from({ length: AUDIO_PLACES }, () => null)

  destroy(): void {
    for (let i = 0; i < AUDIO_PLACES; ++i) this.m_audio[i]?.destroy()
  }

  clone(): AudioArray {
    return new AudioArray().set(this)
  }

  /** operator= */
  set(that: AudioArray): this {
    if (this !== that) {
      for (let i = 0; i < AUDIO_PLACES; ++i) {
        const theirs = that.m_audio[i]!
        if (theirs) {
          if (this.m_audio[i]) this.m_audio[i]!.m_event.set(theirs.m_event)
          else {
            const audio = new DynamicAudioEventRTS()
            audio.m_event = theirs.m_event.clone()
            this.m_audio[i] = audio
          }
        } else this.m_audio[i] = null
      }
    }
    return this
  }
}

const ImmuneToGPSScramblerMask = MAKE_KINDOF_MASK(
  KindOfType.KINDOF_AIRCRAFT, // NO PLANES or helicopters
  KindOfType.KINDOF_SHRUBBERY, // NO trees or bushes
  KindOfType.KINDOF_OPTIMIZED_TREE,
  KindOfType.KINDOF_STRUCTURE, // NO buildings
  KindOfType.KINDOF_DRAWABLE_ONLY,
  KindOfType.KINDOF_MOB_NEXUS,
  KindOfType.KINDOF_IGNORED_IN_GUI,
  KindOfType.KINDOF_CLEARED_BY_BUILD,
  KindOfType.KINDOF_DEFENSIVE_WALL,
  KindOfType.KINDOF_BALLISTIC_MISSILE,
  KindOfType.KINDOF_SUPPLY_SOURCE,
  KindOfType.KINDOF_BOAT,
  KindOfType.KINDOF_INERT,
  KindOfType.KINDOF_BRIDGE,
  KindOfType.KINDOF_LANDMARK_BRIDGE,
  KindOfType.KINDOF_BRIDGE_TOWER,
)
const CandidateForGPSScramblerMask = MAKE_KINDOF_MASK(KindOfType.KINDOF_SCORE, KindOfType.KINDOF_VEHICLE, KindOfType.KINDOF_INFANTRY, KindOfType.KINDOF_PORTABLE_STRUCTURE)

export class ModuleInfo {
  m_info: ModuleInfo_Nugget[] = []

  /** operator= */
  set(that: ModuleInfo): this {
    this.m_info = that.m_info.map(nugget => nugget.clone())
    return this
  }

  /** Add this module info to the thing template. That a tag is there only once is looked at in a debug build only. */
  addModuleInfo(thingTemplate: ThingTemplate, name: string, moduleTag: string, data: ModuleData, interfaceMask: number, inheritable: boolean, overrideableByLikeKind = false): void {
    this.m_info.push(new ModuleInfo_Nugget(name, moduleTag, data, interfaceMask, inheritable, overrideableByLikeKind))
  }

  /** See if the tag string is present in any of the module info entries here */
  getNuggetWithTag(tag: string): ModuleInfo_Nugget | null {
    for (const it of this.m_info) if (it.m_moduleTag === tag) return it

    // no match
    return null
  }

  getCount(): number { return this.m_info.length }
  getNthName(i: number): string { return i >= 0 && i < this.m_info.length ? this.m_info[i]!.first : '' }
  getNthTag(i: number): string { return i >= 0 && i < this.m_info.length ? this.m_info[i]!.m_moduleTag : '' }
  getNthData(i: number): ModuleData | null { return i >= 0 && i < this.m_info.length ? this.m_info[i]!.second : null }

  /** for use only by ThingTemplate::friend_getAIModuleInfo */
  friend_getNthData(i: number): ModuleData | null { return i >= 0 && i < this.m_info.length ? this.m_info[i]!.second : null }

  clear(): void { this.m_info.length = 0 }

  setCopiedFromDefault(v: boolean): void {
    for (const nugget of this.m_info) nugget.copiedFromDefault = v
  }

  /** Writes to clearedModuleNameOut only when it returns true. */
  clearModuleDataWithTag(tagToClear: string, clearedModuleNameOut: Ref<string>): boolean {
    let cleared = false
    for (let it = 0; it !== this.m_info.length; /* empty */) {
      if (this.m_info[it]!.m_moduleTag === tagToClear) {
        clearedModuleNameOut.value = this.m_info[it]!.first
        this.m_info.splice(it, 1)
        cleared = true
      } else {
        ++it
      }
    }
    return cleared
  }

  clearCopiedFromDefaultEntries(interfaceMask: number, newName: string, fullTemplate: ThingTemplate): boolean {
    const disallowed = fullTemplate.isAnyKindOf(ImmuneToGPSScramblerMask)
    const candidate = fullTemplate.isAnyKindOf(CandidateForGPSScramblerMask)

    let ret = false

    let it = 0
    while (it !== this.m_info.length) {
      const nugget = this.m_info[it]!
      if ((nugget.interfaceMask & interfaceMask) !== 0 && nugget.copiedFromDefault) {
        if (nugget.inheritable) {
          if (!RTS.GENERALS && nugget.m_moduleTag === 'ModuleTag_DefaultAutoHealBehavior' && !fullTemplate.isTrainable()) {
            // Don't inherit this module if it is entirely useless to us.
            this.m_info.splice(it, 1)
            ret = true
          } else {
            ++it // skip to the next nugget, 'cause we inherit this one
          }
        } else if (nugget.overrideableByLikeKind) {
          const oldName = nugget.first
          if (oldName === newName // we will dump this instance, since the INI author requested a specific one of the same class
            || disallowed // or, we just do not Add these special overrideables to these kinds of templates, so just dump it
            || !candidate) {
            this.m_info.splice(it, 1)
            ret = true
          } else ++it // no match, preserve the default instance of this Module for now
        } else { // just dump this instance of this Module, since one of the same interface mask has been added by caller
          this.m_info.splice(it, 1)
          ret = true
        }
      } else ++it
    }
    return ret
  }

  clearAiModuleInfo(): boolean {
    let ret = false

    let it = 0
    while (it !== this.m_info.length) {
      if (this.m_info[it]!.second.isAiModuleData()) {
        this.m_info.splice(it, 1)
        ret = true
      } else {
        ++it
      }
    }
    return ret
  }
}

export class ModuleInfo_Nugget {
  first: string
  m_moduleTag: string
  second: ModuleData
  interfaceMask: number
  copiedFromDefault = false
  inheritable: boolean
  overrideableByLikeKind: boolean

  constructor(n: string, moduleTag: string, d: ModuleData, i: number, inh: boolean, oblk: boolean) {
    this.first = n
    this.m_moduleTag = moduleTag
    this.second = d
    this.interfaceMask = i
    this.inheritable = inh
    this.overrideableByLikeKind = oblk
  }

  clone(): ModuleInfo_Nugget {
    const nugget = new ModuleInfo_Nugget(this.first, this.m_moduleTag, this.second, this.interfaceMask, this.inheritable, this.overrideableByLikeKind)
    nugget.copiedFromDefault = this.copiedFromDefault
    return nugget
  }
}

function parsePrerequisiteUnit(ini: INI, v: ProductionPrerequisite[]): void {
  const prereq = new ProductionPrerequisite()
  let orUnitWithPrevious = false
  for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
    prereq.addUnitPrereq(token, orUnitWithPrevious)
    orUnitWithPrevious = true
  }

  v.push(prereq)
}

function parsePrerequisiteScience(ini: INI, v: ProductionPrerequisite[]): void {
  const prereq = new ProductionPrerequisite()
  prereq.addSciencePrereq(INI.scanScience(ini.getNextToken()))

  v.push(prereq)
}

function parseArbitraryFXIntoMap(ini: INI, mapFX: Map<string, FXList | null>, store: unknown, name: string): void {
  const token = ini.getNextToken()
  const fxl = G.TheFXListStore!.findFXList(token) // could be null!
  // insert() of std::map leaves what is there.
  if (!mapFX.has(name)) mapFX.set(name, fxl)
}

function parseArbitrarySoundsIntoMap(ini: INI, mapSounds: Map<string, AudioEventRTS>, store: unknown, name: string): void {
  const token = ini.getNextToken()

  const a = new AudioEventRTS()
  a.setEventName(token)
  if (!mapSounds.has(name)) mapSounds.set(name, a)
}

/** The field is a Byte, which has a sign: 128 and more is negative. */
function parseUnsignedByte(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
  INI.parseUnsignedByte(ini, instance, store, userData)
  store.value = (store.value << 24) >> 24
}

/** AIUpdateModuleData is not there yet when the table is made. */
const parseLocomotorSet: INIFieldParseProc = (ini, instance, store, userData) => (AIUpdateModuleData.parseLocomotorSet as unknown as INIFieldParseProc)(ini, instance, store, userData)

const prerequisitesFieldParse: readonly FieldParse<ProductionPrerequisite[]>[] = [
  ['Object', parsePrerequisiteUnit, null, 0],
  ['Science', parsePrerequisiteScience, null, 0],
  [null, null, null, 0],
]
const perUnitFXFieldParse: readonly FieldParse<Map<string, FXList | null>>[] = [
  [null, parseArbitraryFXIntoMap, null, 0],
  [null, null, null, 0],
]
const perUnitSoundsFieldParse: readonly FieldParse<Map<string, AudioEventRTS>>[] = [
  [null, parseArbitrarySoundsIntoMap, null, 0],
  [null, null, null, 0],
]

/** Definition of a thing template to read from our game data framework */
export class ThingTemplate extends Overridable {
  // s_objectReskinFieldParseTable is for the "ObjectReskin" keyword, and only allows things that affect the appearance of a template.
  static readonly s_objectFieldParseTable: readonly FieldParse<ThingTemplate>[] = [
    ['DisplayName', INI.parseAndTranslateLabel, null, 'm_displayName'],
    ['RadarPriority', INI.parseByteSizedIndexList, RadarPriorityNames, 'm_radarPriority'],
    ['TransportSlotCount', parseUnsignedByte, null, 'm_transportSlotCount'],
    ['FenceWidth', INI.parseReal, null, 'm_fenceWidth'],
    ['FenceXOffset', INI.parseReal, null, 'm_fenceXOffset'],
    ['IsBridge', INI.parseBool, null, 'm_isBridge'],
    ['ArmorSet', ThingTemplate.parseArmorTemplateSet, null, 0],
    ['WeaponSet', ThingTemplate.parseWeaponTemplateSet, null, 0],
    ['VisionRange', INI.parseReal, null, 'm_visionRange'],
    ['ShroudClearingRange', INI.parseReal, null, 'm_shroudClearingRange'],
    ['ShroudRevealToAllRange', INI.parseReal, null, 'm_shroudRevealToAllRange'],
    ['PlacementViewAngle', INI.parseAngleReal, null, 'm_placementViewAngle'],
    ['FactoryExitWidth', INI.parseReal, null, 'm_factoryExitWidth'],
    ['FactoryExtraBibWidth', INI.parseReal, null, 'm_factoryExtraBibWidth'],
    ['SkillPointValue', ThingTemplate.parseIntList, VeterancyLevel.LEVEL_COUNT, 'm_skillPointValues'],
    ['ExperienceValue', ThingTemplate.parseIntList, VeterancyLevel.LEVEL_COUNT, 'm_experienceValues'],
    ['ExperienceRequired', ThingTemplate.parseIntList, VeterancyLevel.LEVEL_COUNT, 'm_experienceRequired'],
    ['IsTrainable', INI.parseBool, null, 'm_isTrainable'],
    ['EnterGuard', INI.parseBool, null, 'm_enterGuard'],
    ['HijackGuard', INI.parseBool, null, 'm_hijackGuard'],
    ['Side', INI.parseAsciiString, null, 'm_defaultOwningSide'],
    ['Prerequisites', ThingTemplate.parsePrerequisites, null, 0],
    ['Buildable', INI.parseByteSizedIndexList, BuildableStatusNames, 'm_buildable'],
    ['BuildCost', INI.parseUnsignedShort, null, 'm_buildCost'],
    ['BuildTime', INI.parseReal, null, 'm_buildTime'],
    ['RefundValue', INI.parseUnsignedShort, null, 'm_refundValue'],
    ['BuildCompletion', INI.parseByteSizedIndexList, BuildCompletionNames, 'm_buildCompletion'],
    ['EnergyProduction', INI.parseInt, null, 'm_energyProduction'],
    ['EnergyBonus', INI.parseInt, null, 'm_energyBonus'],
    ['IsForbidden', INI.parseBool, null, 'm_isForbidden'],
    ['IsPrerequisite', INI.parseBool, null, 'm_isPrerequisite'],
    ['DisplayColor', INI.parseColorInt, null, 'm_displayColor'],
    ['EditorSorting', INI.parseByteSizedIndexList, EditorSortingNames, 'm_editorSorting'],
    ['KindOf', KindOfMaskType.parseFromINI, null, 'm_kindof'],
    ['CommandSet', INI.parseAsciiString, null, 'm_commandSetString'],
    ['BuildVariations', INI.parseAsciiStringVector, null, 'm_buildVariations'],
    ['Behavior', ThingTemplate.parseModuleName, ModuleType.MODULETYPE_BEHAVIOR, 'm_behaviorModuleInfo'],
    ['Body', ThingTemplate.parseModuleName, 999, 'm_behaviorModuleInfo'],
    ['Draw', ThingTemplate.parseModuleName, ModuleType.MODULETYPE_DRAW, 'm_drawModuleInfo'],
    ['ClientUpdate', ThingTemplate.parseModuleName, ModuleType.MODULETYPE_CLIENT_UPDATE, 'm_clientUpdateModuleInfo'],
    ['SelectPortrait', INI.parseAsciiString, null, 'm_selectedPortraitImageName'],
    ['ButtonImage', INI.parseAsciiString, null, 'm_buttonImageName'],
    ['UpgradeCameo1', INI.parseAsciiString, null, 'm_upgradeCameoUpgradeNames.0'],
    ['UpgradeCameo2', INI.parseAsciiString, null, 'm_upgradeCameoUpgradeNames.1'],
    ['UpgradeCameo3', INI.parseAsciiString, null, 'm_upgradeCameoUpgradeNames.2'],
    ['UpgradeCameo4', INI.parseAsciiString, null, 'm_upgradeCameoUpgradeNames.3'],
    ['UpgradeCameo5', INI.parseAsciiString, null, 'm_upgradeCameoUpgradeNames.4'],
    ['VoiceSelect', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceSelect}`],
    ['VoiceGroupSelect', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceGroupSelect}`],
    ['VoiceMove', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceMove}`],
    ['VoiceAttack', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceAttack}`],
    ['VoiceEnter', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceEnter}`],
    ['VoiceFear', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceFear}`],
    ['VoiceSelectElite', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceSelectElite}`],
    ['VoiceCreated', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceCreated}`],
    ['VoiceTaskUnable', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceTaskUnable}`],
    ['VoiceTaskComplete', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceTaskComplete}`],
    ['VoiceMeetEnemy', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceMeetEnemy}`],
    ['VoiceGarrison', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceGarrison}`],
    ['VoiceDefect', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceDefect}`],
    ['VoiceAttackSpecial', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceAttackSpecial}`],
    ['VoiceAttackAir', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceAttackAir}`],
    ['VoiceGuard', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_voiceGuard}`],
    ['SoundMoveStart', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundMoveStart}`],
    ['SoundMoveStartDamaged', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundMoveStartDamaged}`],
    ['SoundMoveLoop', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundMoveLoop}`],
    ['SoundMoveLoopDamaged', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundMoveLoopDamaged}`],
    ['SoundDie', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${TTAUDIO_soundDie}`], // This one and the next three are in Generals only.
    ['SoundCrush', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${TTAUDIO_soundCrush}`],
    ['SoundDieFire', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${TTAUDIO_soundDieFire}`],
    ['SoundDieToxin', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${TTAUDIO_soundDieToxin}`],
    ['SoundAmbient', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundAmbient}`],
    ['SoundAmbientDamaged', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundAmbientDamaged}`],
    ['SoundAmbientReallyDamaged', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundAmbientReallyDamaged}`],
    ['SoundAmbientRubble', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundAmbientRubble}`],
    ['SoundStealthOn', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundStealthOn}`],
    ['SoundStealthOff', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundStealthOff}`],
    ['SoundCreated', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundCreated}`],
    ['SoundOnDamaged', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundOnDamaged}`],
    ['SoundOnReallyDamaged', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundOnReallyDamaged}`],
    ['SoundEnter', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundEnter}`],
    ['SoundExit', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundExit}`],
    ['SoundPromotedVeteran', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundPromotedVeteran}`],
    ['SoundPromotedElite', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundPromotedElite}`],
    ['SoundPromotedHero', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundPromotedHero}`],
    ['SoundFallingFromPlane', INI.parseDynamicAudioEventRTS, null, `m_audioarray.m_audio.${ThingTemplateAudioType.TTAUDIO_soundFalling}`],
    ['UnitSpecificSounds', ThingTemplate.parsePerUnitSounds, null, 'm_perUnitSounds'],
    ['UnitSpecificFX', ThingTemplate.parsePerUnitFX, null, 'm_perUnitFX'],
    ['Scale', INI.parseReal, null, 'm_assetScale'],
    ['Geometry', GeometryInfo.parseGeometryType, null, 'm_geometryInfo'],
    ['GeometryMajorRadius', GeometryInfo.parseGeometryMajorRadius, null, 'm_geometryInfo'],
    ['GeometryMinorRadius', GeometryInfo.parseGeometryMinorRadius, null, 'm_geometryInfo'],
    ['GeometryHeight', GeometryInfo.parseGeometryHeight, null, 'm_geometryInfo'],
    ['GeometryIsSmall', GeometryInfo.parseGeometryIsSmall, null, 'm_geometryInfo'],
    ['Shadow', INI.parseBitString8, TheShadowNames, 'm_shadowType'],
    ['ShadowSizeX', INI.parseReal, null, 'm_shadowSizeX'],
    ['ShadowSizeY', INI.parseReal, null, 'm_shadowSizeY'],
    ['ShadowOffsetX', INI.parseReal, null, 'm_shadowOffsetX'],
    ['ShadowOffsetY', INI.parseReal, null, 'm_shadowOffsetY'],
    ['ShadowTexture', INI.parseAsciiString, null, 'm_shadowTextureName'],
    ['OcclusionDelay', INI.parseDurationUnsignedInt, null, 'm_occlusionDelay'],
    ['AddModule', ThingTemplate.parseAddModule, null, 0],
    ['RemoveModule', ThingTemplate.parseRemoveModule, null, 0],
    ['ReplaceModule', ThingTemplate.parseReplaceModule, null, 0],
    ['InheritableModule', ThingTemplate.parseInheritableModule, null, 0],
    ['OverrideableByLikeKind', ThingTemplate.OverrideableByLikeKind, null, 0],
    ['Locomotor', parseLocomotorSet, null, 0],
    ['InstanceScaleFuzziness', INI.parseReal, null, 'm_instanceScaleFuzziness'],
    ['StructureRubbleHeight', parseUnsignedByte, null, 'm_structureRubbleHeight'],
    ['ThreatValue', INI.parseUnsignedShort, null, 'm_threatValue'],
    ['MaxSimultaneousOfType', ThingTemplate.parseMaxSimultaneous, null, 'm_maxSimultaneousOfType'],
    ['MaxSimultaneousLinkKey', NameKeyGenerator.parseStringAsNameKeyType, null, 'm_maxSimultaneousLinkKey'],
    ['CrusherLevel', INI.parseUnsignedByte, null, 'm_crusherLevel'],
    ['CrushableLevel', INI.parseUnsignedByte, null, 'm_crushableLevel'],
    [null, null, null, 0],
  ]
  static readonly s_objectReskinFieldParseTable: readonly FieldParse<ThingTemplate>[] = [
    ['Draw', ThingTemplate.parseModuleName, ModuleType.MODULETYPE_DRAW, 'm_drawModuleInfo'],
    ['Geometry', GeometryInfo.parseGeometryType, null, 'm_geometryInfo'],
    ['GeometryMajorRadius', GeometryInfo.parseGeometryMajorRadius, null, 'm_geometryInfo'],
    ['GeometryMinorRadius', GeometryInfo.parseGeometryMinorRadius, null, 'm_geometryInfo'],
    ['GeometryHeight', GeometryInfo.parseGeometryHeight, null, 'm_geometryInfo'],
    ['GeometryIsSmall', GeometryInfo.parseGeometryIsSmall, null, 'm_geometryInfo'],
    ['FenceWidth', INI.parseReal, null, 'm_fenceWidth'],
    ['FenceXOffset', INI.parseReal, null, 'm_fenceXOffset'],
    ['MaxSimultaneousOfType', ThingTemplate.parseMaxSimultaneous, null, 'm_maxSimultaneousOfType'],
    ['MaxSimultaneousLinkKey', NameKeyGenerator.parseStringAsNameKeyType, null, 'm_maxSimultaneousLinkKey'],
    [null, null, null, 0],
  ]
  static s_audioEventNoSound = new AudioEventRTS()

  // What the constructor of the C++ leaves out is zero, since the memory of its pools is.
  m_displayName = ''
  m_nameString = ''
  m_defaultOwningSide = ''
  m_commandSetString = ''
  m_selectedPortraitImageName = ''
  m_buttonImageName = ''
  m_upgradeCameoUpgradeNames: string[] = Array.from({ length: MAX_UPGRADE_CAMEO_UPGRADES }, () => '')
  m_shadowTextureName = ''
  /** used only during map.ini loading... name (not tag) of Module being replaced, or empty if not inside ReplaceModule block */
  m_moduleBeingReplacedName = ''
  /** used only during map.ini loading... tag (not name) of Module being replaced, or empty if not inside ReplaceModule block */
  m_moduleBeingReplacedTag = ''
  m_LTAName = ''
  m_geometryInfo = new GeometryInfo(GeometryType.GEOMETRY_SPHERE, false, 1, 1, 1)
  m_kindof = KINDOFMASK_NONE.clone()
  m_audioarray = new AudioArray()
  m_behaviorModuleInfo = new ModuleInfo()
  m_drawModuleInfo = new ModuleInfo()
  m_clientUpdateModuleInfo = new ModuleInfo()
  /** USE_EXP_VALUE_FOR_SKILL_VALUE means "same value as experienceValues for that level" */
  m_skillPointValues: number[] = Array.from({ length: LEVEL_COUNT }, () => USE_EXP_VALUE_FOR_SKILL_VALUE)
  m_experienceValues: number[] = Array.from({ length: LEVEL_COUNT }, () => 0)
  m_experienceRequired: number[] = Array.from({ length: LEVEL_COUNT }, () => 0)
  m_prereqInfo: ProductionPrerequisite[] = []
  m_buildVariations: string[] = []
  m_weaponTemplateSets: WeaponTemplateSet[] = []
  m_weaponTemplateSetFinder = new SparseMatchFinder<WeaponTemplateSet, WeaponSetFlags>(SparseMatchFinderFlags_NoCopy)
  m_armorTemplateSets: ArmorTemplateSet[] = []
  m_armorTemplateSetFinder = new SparseMatchFinder<ArmorTemplateSet, ArmorSetFlags>(SparseMatchFinderFlags_NoCopy)
  m_perUnitSounds = new Map<string, AudioEventRTS>()
  m_perUnitFX = new Map<string, FXList | null>()
  m_nextThingTemplate: ThingTemplate | null = null
  m_reskinnedFrom: ThingTemplate | null = null
  m_selectedPortraitImage: Image | null = null
  m_buttonImage: Image | null = null
  m_fenceWidth = 0
  m_fenceXOffset = 0
  m_visionRange = 0
  m_shroudClearingRange = -1
  m_shroudRevealToAllRange = -1
  m_placementViewAngle = 0
  m_factoryExitWidth = 0
  m_factoryExtraBibWidth = 0
  m_buildTime = 1
  m_assetScale = 0
  m_instanceScaleFuzziness = 0
  m_shadowSizeX = 0
  m_shadowSizeY = 0
  m_shadowOffsetX = 0
  m_shadowOffsetY = 0
  m_energyProduction = 0
  m_energyBonus = 0
  m_displayColor = 0
  m_occlusionDelay = G.TheWritableGlobalData!.m_defaultOcclusionDelay
  m_maxSimultaneousLinkKey: NameKeyType = NameKeyType.NAMEKEY_INVALID // Not linked
  m_templateID = 0
  m_buildCost = 0
  m_refundValue = 0
  m_threatValue = 0
  m_maxSimultaneousOfType = 0 // unlimited
  m_maxSimultaneousDeterminedBySuperweaponRestriction = false
  m_isPrerequisite = false
  m_isBridge = false
  m_isBuildFacility = false
  m_isTrainable = false
  m_enterGuard = false
  m_hijackGuard = false
  m_isForbidden = false
  m_armorCopiedFromDefault = false
  m_weaponsCopiedFromDefault = false
  m_radarPriority: number = RadarPriorityType.RADAR_PRIORITY_INVALID
  m_transportSlotCount = 0
  m_buildable: number = BuildableStatus.BSTATUS_YES
  m_buildCompletion: number = BuildCompletionType.BC_APPEARS_AT_RALLY_POINT
  m_editorSorting = 0
  m_structureRubbleHeight = 0
  m_shadowType: number = ShadowType.SHADOW_NONE
  m_moduleParsingMode: number = MODULEPARSE_NORMAL
  m_crusherLevel = 0 // Unspecified, this object is unable to crush anything!
  m_crushableLevel = 255 // Unspecified, this object is unable to be crushed by anything!

  /** note, we don't need to take any special action for Armor/WeaponSets... */
  override destroy(): void {
    this.m_audioarray.destroy()
    super.destroy()
  }

  /** operator=, which copies m_nextOverride and m_isOverride too, and each template has structs of its own afterwards */
  set(that: ThingTemplate): this {
    const {
      m_geometryInfo, m_kindof, m_audioarray, m_behaviorModuleInfo, m_drawModuleInfo, m_clientUpdateModuleInfo, m_weaponTemplateSetFinder, m_armorTemplateSetFinder, ...plain
    } = that
    Object.assign(this, plain)
    this.m_upgradeCameoUpgradeNames = [...that.m_upgradeCameoUpgradeNames]
    this.m_geometryInfo.assign(m_geometryInfo)
    this.m_kindof.assign(m_kindof)
    this.m_audioarray.set(m_audioarray)
    this.m_behaviorModuleInfo.set(m_behaviorModuleInfo)
    this.m_drawModuleInfo.set(m_drawModuleInfo)
    this.m_clientUpdateModuleInfo.set(m_clientUpdateModuleInfo)
    this.m_skillPointValues = [...that.m_skillPointValues]
    this.m_experienceValues = [...that.m_experienceValues]
    this.m_experienceRequired = [...that.m_experienceRequired]
    this.m_prereqInfo = that.m_prereqInfo.map(prereq => prereq.clone())
    this.m_buildVariations = [...that.m_buildVariations]
    this.m_weaponTemplateSets = that.m_weaponTemplateSets.map(ws => ws.clone())
    this.m_weaponTemplateSetFinder.set(m_weaponTemplateSetFinder)
    this.m_armorTemplateSets = that.m_armorTemplateSets.map(ws => ws.clone())
    this.m_armorTemplateSetFinder.set(m_armorTemplateSetFinder)
    this.m_perUnitSounds = new Map([...that.m_perUnitSounds].map(([name, sound]) => [name, sound.clone()]))
    this.m_perUnitFX = new Map(that.m_perUnitFX)
    return this
  }

  /** copy the guts of that into this, but preserve this' name, id, and list-links. */
  copyFrom(that: ThingTemplate | null): void {
    if (!that) return

    const next = this.m_nextThingTemplate
    const id = this.m_templateID
    const name = this.m_nameString

    this.set(that)

    this.m_nextThingTemplate = next
    this.m_templateID = id
    this.m_nameString = name
  }

  /** called by ThingFactory after all templates have been loaded. It runs again after a map.ini, so a name is looked up only where one is given. */
  resolveNames(): void {
    for (const prereq of this.m_prereqInfo) prereq.resolveNames()

    const MAX_BF = 32
    const tmpls: (ThingTemplate | null)[] = Array.from({ length: MAX_BF }, () => null)
    for (const prereq of this.m_prereqInfo) {
      const count = prereq.getAllPossibleBuildFacilityTemplates(tmpls, MAX_BF)
      for (let j = 0; j < count; j++) if (tmpls[j]) tmpls[j]!.m_isBuildFacility = true
    }

    if (this.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
      // Command centers are considered factories. jba.
      this.m_isBuildFacility = true
    }

    // keep a pointer to portrait and button image if present for speed later
    if (G.TheMappedImageCollection) {
      if (this.m_selectedPortraitImageName !== '') {
        this.m_selectedPortraitImage = G.TheMappedImageCollection.findImageByName(this.m_selectedPortraitImageName)
        this.m_selectedPortraitImageName = '' // we're done with this, so nuke it
      }
      if (this.m_buttonImageName !== '') {
        this.m_buttonImage = G.TheMappedImageCollection.findImageByName(this.m_buttonImageName)
        this.m_buttonImageName = '' // we're done with this, so nuke it
      }
    }
  }

  /** A template for a name that begins with ***TESTING. The reference has this in a debug build only, Electronic Arts' code always. */
  initForLTA(name: string): void {
    this.m_nameString = name

    const slash = name.indexOf('/')
    this.m_LTAName = slash < 0 ? '' : name.slice(slash + 1)

    this.m_behaviorModuleInfo.clear()
    this.m_drawModuleInfo.clear()
    this.m_clientUpdateModuleInfo.clear()

    const { MODULETYPE_BEHAVIOR, MODULETYPE_DRAW } = ModuleType
    const { MODULEINTERFACE_DIE, MODULEINTERFACE_BODY, MODULEINTERFACE_DRAW } = ModuleInterfaceType
    let moduleTag = `LTA_${this.m_LTAName}DestroyDie`
    this.m_behaviorModuleInfo.addModuleInfo(this, 'DestroyDie', moduleTag, G.TheModuleFactory!.newModuleDataFromINI(null, 'DestroyDie', MODULETYPE_BEHAVIOR, moduleTag)!, MODULEINTERFACE_DIE, false)

    moduleTag = `LTA_${this.m_LTAName}InactiveBody`
    this.m_behaviorModuleInfo.addModuleInfo(this, 'InactiveBody', moduleTag, G.TheModuleFactory!.newModuleDataFromINI(null, 'InactiveBody', MODULETYPE_BEHAVIOR, moduleTag)!, MODULEINTERFACE_BODY, false)

    moduleTag = `LTA_${this.m_LTAName}W3DDefaultDraw`
    this.m_drawModuleInfo.addModuleInfo(this, 'W3DDefaultDraw', moduleTag, G.TheModuleFactory!.newModuleDataFromINI(null, 'W3DDefaultDraw', MODULETYPE_DRAW, moduleTag)!, MODULEINTERFACE_DRAW, false)

    this.m_armorCopiedFromDefault = false
    this.m_weaponsCopiedFromDefault = false

    this.m_kindof.assign(KINDOFMASK_NONE)
    this.m_assetScale = 1
    this.m_instanceScaleFuzziness = 0 // tolerance to randomly vary scale per instance
    this.m_structureRubbleHeight = 0 // zero means "use global default"
    this.m_displayName = translate_AsciiString(name)
    this.m_shadowType = ShadowType.SHADOW_VOLUME

    this.m_geometryInfo.set(GeometryType.GEOMETRY_SPHERE, false, 10, 10, 10)
  }

  getLTAName(): string { return this.m_LTAName }
  /** The same for a template and its overrides, and 0 for none. To convert an id back to a ThingTemplate, use ThingFactory::findByID(). */
  getTemplateID(): number { return this.m_templateID }
  getName(): string { return this.m_nameString }
  getDisplayColor(): number { return this.m_displayColor }
  getEditorSorting(): EditorSortingType { return this.m_editorSorting as EditorSortingType }
  isKindOf(t: KindOfType): boolean { return this.m_kindof.test(t) }
  isKindOfMulti(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): boolean { return this.m_kindof.testSetAndClear(mustBeSet, mustBeClear) }
  isAnyKindOf(anyKindOf: KindOfMaskType): boolean { return this.m_kindof.anyIntersectionWith(anyKindOf) }
  getDisplayName(): string { return this.m_displayName }
  getDefaultRadarPriority(): RadarPriorityType { return this.m_radarPriority as RadarPriorityType }
  /** note, you should not call this directly; rather, call Object::getTransportSlotCount(). */
  getRawTransportSlotCount(): number { return this.m_transportSlotCount }
  getFenceWidth(): number { return this.m_fenceWidth }
  getFenceXOffset(): number { return this.m_fenceXOffset }
  isBridge(): boolean { return this.m_isBridge }
  /** Only Object can ask this. Everyone else should ask the Object. */
  friend_calcVisionRange(): number { return this.m_visionRange }
  friend_calcShroudClearingRange(): number { return this.m_shroudClearingRange }
  getShroudRevealToAllRange(): number { return this.m_shroudRevealToAllRange }

  /** This function is only for use by the AIUpdateModuleData::parseLocomotorSet function. */
  friend_getAIModuleInfo(): AIUpdateModuleData | null {
    const numModInfos = this.m_behaviorModuleInfo.getCount()
    for (let j = 0; j < numModInfos; ++j) {
      if (this.m_behaviorModuleInfo.getNthData(j)?.isAiModuleData()) return this.m_behaviorModuleInfo.friend_getNthData(j) as AIUpdateModuleData
    }

    return null
  }

  getShadowType(): ShadowType { return this.m_shadowType as ShadowType }
  getShadowSizeX(): number { return this.m_shadowSizeX }
  getShadowSizeY(): number { return this.m_shadowSizeY }
  getShadowOffsetX(): number { return this.m_shadowOffsetX }
  getShadowOffsetY(): number { return this.m_shadowOffsetY }
  getShadowTextureName(): string { return this.m_shadowTextureName }
  getOcclusionDelay(): number { return this.m_occlusionDelay }
  getBehaviorModuleInfo(): ModuleInfo { return this.m_behaviorModuleInfo }
  getDrawModuleInfo(): ModuleInfo { return this.m_drawModuleInfo }
  getClientUpdateModuleInfo(): ModuleInfo { return this.m_clientUpdateModuleInfo }
  getSelectedPortraitImage(): Image | null { return this.m_selectedPortraitImage }
  getButtonImage(): Image | null { return this.m_buttonImage }

  getSkillPointValue(level: number): number {
    let value = this.m_skillPointValues[level]!

    if (value === USE_EXP_VALUE_FOR_SKILL_VALUE) value = this.getExperienceValue(level)

    return value
  }

  getExperienceValue(level: number): number { return this.m_experienceValues[level]! }
  getExperienceRequired(level: number): number { return this.m_experienceRequired[level]! }
  isTrainable(): boolean { return this.m_isTrainable }
  isEnterGuard(): boolean { return this.m_enterGuard }
  isHijackGuard(): boolean { return this.m_hijackGuard }
  getVoiceSelect(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceSelect) }
  getVoiceGroupSelect(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceGroupSelect) }
  getVoiceMove(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceMove) }
  getVoiceAttack(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceAttack) }
  getVoiceEnter(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceEnter) }
  getVoiceFear(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceFear) }
  getVoiceSelectElite(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceSelectElite) }
  getVoiceCreated(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceCreated) }
  getVoiceNearEnemy(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceNearEnemy) }
  getVoiceTaskUnable(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceTaskUnable) }
  getVoiceTaskComplete(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceTaskComplete) }
  getVoiceMeetEnemy(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceMeetEnemy) }
  getVoiceGarrison(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceGarrison) }
  getVoiceDefect(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceDefect) }
  getVoiceAttackSpecial(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceAttackSpecial) }
  getVoiceAttackAir(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceAttackAir) }
  getVoiceGuard(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_voiceGuard) }
  getSoundMoveStart(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundMoveStart) }
  getSoundMoveStartDamaged(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundMoveStartDamaged) }
  getSoundMoveLoop(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundMoveLoop) }
  getSoundMoveLoopDamaged(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundMoveLoopDamaged) }
  getSoundAmbient(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundAmbient) }
  getSoundAmbientDamaged(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundAmbientDamaged) }
  getSoundAmbientReallyDamaged(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundAmbientReallyDamaged) }
  getSoundAmbientRubble(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundAmbientRubble) }
  getSoundStealthOn(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundStealthOn) }
  getSoundStealthOff(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundStealthOff) }
  getSoundCreated(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundCreated) }
  getSoundOnDamaged(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundOnDamaged) }
  getSoundOnReallyDamaged(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundOnReallyDamaged) }
  getSoundEnter(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundEnter) }
  getSoundExit(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundExit) }
  getSoundPromotedVeteran(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundPromotedVeteran) }
  getSoundPromotedElite(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundPromotedElite) }
  getSoundPromotedHero(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundPromotedHero) }
  getSoundFalling(): AudioEventRTS { return this.getAudio(ThingTemplateAudioType.TTAUDIO_soundFalling) }
  hasSoundAmbient(): boolean { return this.hasAudio(ThingTemplateAudioType.TTAUDIO_soundAmbient) }

  getPerUnitSound(soundName: string): AudioEventRTS {
    if (soundName === '') return ThingTemplate.s_audioEventNoSound

    return this.m_perUnitSounds.get(soundName) ?? ThingTemplate.s_audioEventNoSound
  }

  getPerUnitFX(fxName: string): FXList | null {
    if (fxName === '') return null

    return this.m_perUnitFX.get(fxName) ?? null
  }

  getThreatValue(): number { return this.m_threatValue }
  /** All templates with the same key here, unless it is NAMEKEY_INVALID, count as one for getMaxSimultaneousOfType(): a Scud Storm and the hole that it is rebuilt from, for instance. */
  getMaxSimultaneousLinkKey(): NameKeyType { return this.m_maxSimultaneousLinkKey }

  getMaxSimultaneousOfType(): number {
    if (this.m_maxSimultaneousDeterminedBySuperweaponRestriction && G.TheGameLogic) return G.TheGameLogic.getSuperweaponRestriction()

    return this.m_maxSimultaneousOfType
  }

  validate(): void {
    if (this.m_shadowTextureName === '') {
      // no texture given, pick a default
      switch (this.getTemplateGeometryInfo().getGeomType()) {
        case GeometryType.GEOMETRY_SPHERE:
        case GeometryType.GEOMETRY_CYLINDER:
          this.m_shadowTextureName = 'shadow'
          break
        case GeometryType.GEOMETRY_BOX:
          this.m_shadowTextureName = 'shadows'
          break
      }
    }

    this.validateAudio()
  }

  /** The version that does not take an Object argument is labeled friend for use by WorldBuilder. All game requests for CommandSet must use Object::getCommandSetString. */
  friend_getCommandSetString(): string { return this.m_commandSetString }
  getBuildVariations(): string[] { return this.m_buildVariations }
  getAssetScale(): number { return this.m_assetScale }
  getInstanceScaleFuzziness(): number { return this.m_instanceScaleFuzziness }
  getStructureRubbleHeight(): number { return this.m_structureRubbleHeight }
  /** NOTE: if you have a Thing, don't call this function; call Thing::getGeometryInfo instead, since geometry can now vary on a per-object basis. */
  getTemplateGeometryInfo(): GeometryInfo { return this.m_geometryInfo }
  friend_setTemplateName(name: string): void { this.m_nameString = name }
  friend_getNextTemplate(): ThingTemplate | null { return this.m_nextThingTemplate }
  friend_setNextTemplate(tmplate: ThingTemplate | null): void { this.m_nextThingTemplate = tmplate }
  friend_setTemplateID(id: number): void { this.m_templateID = id }
  getEnergyProduction(): number { return this.m_energyProduction }
  getEnergyBonus(): number { return this.m_energyBonus }
  getRefundValue(): number { return this.m_refundValue }
  getBuildCompletion(): BuildCompletionType { return this.m_buildCompletion as BuildCompletionType }

  getBuildable(): BuildableStatus {
    if (G.TheGameLogic && G.TheGameLogic.findBuildableStatusOverride(this, theStatus)) return theStatus.value

    return this.m_buildable as BuildableStatus
  }

  getPrereqCount(): number { return this.m_prereqInfo.length }
  getNthPrereq(i: number): ProductionPrerequisite { return this.m_prereqInfo[i]! }

  /** null if this template needs no build facility, or if the player has none in existence. */
  getBuildFacilityTemplate(player: Player | null): ThingTemplate | null {
    if (this.getPrereqCount() > 0) return this.m_prereqInfo[0]!.getExistingBuildFacilityTemplate(player) // might return null
    else return null
  }

  isBuildableItem(): boolean { return this.getBuildCost() !== 0 }

  /** calculate how long (in logic frames) it will take the given player to build this unit */
  calcTimeToBuild(player: Player | null): number {
    const globalData = G.TheWritableGlobalData!
    let buildTime = toInt(fround(this.getBuildTime() * LOGICFRAMES_PER_SECOND))
    buildTime = toInt(fround(fround(buildTime) * player!.getHandicap()!.getHandicap(Handicap_HandicapType.BUILDTIME, this)))

    const factionModifier = fround(1 + player!.getProductionTimeChangePercent(this.getName()))
    buildTime = toInt(fround(fround(buildTime) * factionModifier))

    // Adjust build time based on energy supply.

    let EnergyPercent = player!.getEnergy()!.getEnergySupplyRatio() // I'm at 80% Energy
    if (EnergyPercent > 1) EnergyPercent = 1 // getEnergySupplyRatio() returns a true ratio, but we don't care about excess.
    let EnergyShort = fround(1 - EnergyPercent) // so I am 20% short
    EnergyShort = fround(EnergyShort * globalData.m_LowEnergyPenaltyModifier) // which is a 40% penalty, or a 10% penalty
    let penaltyRate = fround(1 - EnergyShort)
    penaltyRate = Math.max(penaltyRate, globalData.m_MinLowEnergyProductionSpeed) // bind so 0% does not dead stop you

    // and make 99% look like 80% (eg) since most of the time you are down only a little
    if (EnergyPercent < 1) penaltyRate = Math.min(penaltyRate, globalData.m_MaxLowEnergyProductionSpeed)

    if (penaltyRate <= 0) penaltyRate = fround(0.01) // Design won't make the minimum 0, they promise

    buildTime = toInt(fround(fround(buildTime) / penaltyRate)) // and voila.  Makes sense, designers have control, all is happy.

    // Multiple build facilities can have an added production bonus.

    if (this.getBuildCompletion() === BuildCompletionType.BC_APPEARS_AT_RALLY_POINT) {
      const tmpl = this.getBuildFacilityTemplate(player) // could be null if none exist
      if (tmpl) {
        theTemplate[0] = tmpl
        theCount[0] = 0
        player!.countObjectsByThingTemplate(1, theTemplate, false, theCount)
        const count = theCount[0]
        const factoryMult = globalData.m_MultipleFactory
        if (factoryMult > 0) {
          for (let i = 0; i < count - 1; i++) buildTime = toInt(fround(fround(buildTime) * factoryMult))
        }
      }
    }

    return buildTime
  }

  /** calculate how much money it will take the given player to build this unit */
  calcCostToBuild(player: Player | null): number {
    if (!player) return 0

    // changePercent format is "-.2 equals 20% cheaper"
    let factionModifier = fround(1 + player.getProductionCostChangePercent(this.getName()))
    factionModifier = fround(factionModifier * player.getProductionCostChangeBasedOnKindOf(this.m_kindof))
    return toInt(fround(fround(this.getBuildCost() * factionModifier) * player.getHandicap()!.getHandicap(Handicap_HandicapType.BUILDCOST, this)))
  }

  /** Used only by Skirmish AI. Everyone else should call calcCostToBuild. */
  friend_getBuildCost(): number { return this.m_buildCost }
  getDefaultOwningSide(): string { return this.m_defaultOwningSide }
  getFieldParse(): readonly FieldParse<ThingTemplate>[] { return ThingTemplate.s_objectFieldParseTable }
  getReskinFieldParse(): readonly FieldParse<ThingTemplate>[] { return ThingTemplate.s_objectReskinFieldParseTable }
  isBuildFacility(): boolean { return this.m_isBuildFacility }
  getPlacementViewAngle(): number { return this.m_placementViewAngle }
  getFactoryExitWidth(): number { return this.m_factoryExitWidth }
  getFactoryExtraBibWidth(): number { return this.m_factoryExtraBibWidth }

  setCopiedFromDefault(): void {
    this.m_armorCopiedFromDefault = true
    this.m_weaponsCopiedFromDefault = true
    this.m_behaviorModuleInfo.setCopiedFromDefault(true)
    this.m_drawModuleInfo.setCopiedFromDefault(true)
    this.m_clientUpdateModuleInfo.setCopiedFromDefault(true)
  }

  setReskinnedFrom(tt: ThingTemplate | null): void { this.m_reskinnedFrom = tt }
  isPrerequisite(): boolean { return this.m_isPrerequisite }

  findWeaponTemplateSet(t: WeaponSetFlags): WeaponTemplateSet | null {
    return this.m_weaponTemplateSetFinder.findBestInfo(this.m_weaponTemplateSets, t)
  }

  findArmorTemplateSet(t: ArmorSetFlags): ArmorTemplateSet | null {
    return this.m_armorTemplateSetFinder.findBestInfo(this.m_armorTemplateSets, t)
  }

  /**
   * returns true iff we have at least one weaponset that contains a weapon.
   * returns false if we have no weaponsets, or they are all empty.
   */
  canPossiblyHaveAnyWeapon(): boolean {
    for (const it of this.m_weaponTemplateSets) if (it.hasAnyWeapons()) return true
    return false
  }

  isEquivalentTo(tt: ThingTemplate | null): boolean {
    // sanity
    if (!tt) return false

    // sanity
    if (this === tt) return true

    if (this.getFinalOverride() === tt.getFinalOverride()) return true

    // This reskinned from that?
    if (this.m_reskinnedFrom === tt) return true

    // That reskinned from this?
    if (this === tt.m_reskinnedFrom) return true

    // This reskinned from that reskinned from?
    // Kris: added case (chassis 2 compared to chassis 3 -- NULL possible if not reskinned)
    if (this.m_reskinnedFrom && this.m_reskinnedFrom === tt.m_reskinnedFrom) return true

    // Is this thing a build variation of that thing or vice versa
    let numVariations = this.m_buildVariations.length
    for (let i = 0; i < numVariations; ++i) if (compareNoCase(this.m_buildVariations[i]!, tt.getName()) === 0) return true

    numVariations = tt.m_buildVariations.length
    for (let i = 0; i < numVariations; ++i) if (compareNoCase(tt.m_buildVariations[i]!, this.getName()) === 0) return true

    // Guess we're not equivalent.
    return false
  }

  getCrushableLevel(): number { return this.m_crushableLevel }
  getCrusherLevel(): number { return this.m_crusherLevel }
  getUpgradeCameoName(n: number): string { return this.m_upgradeCameoUpgradeNames[n]! }
  getWeaponTemplateSets(): WeaponTemplateSet[] { return this.m_weaponTemplateSets }
  getBuildCost(): number { return this.m_buildCost }
  getBuildTime(): number { return this.m_buildTime }
  getAllPerUnitSounds(): Map<string, AudioEventRTS> { return this.m_perUnitSounds }
  /** Only a debug build looks at the names of the sounds. */
  validateAudio(): void {}
  getAudio(t: number): AudioEventRTS { return this.m_audioarray.m_audio[t]?.m_event ?? ThingTemplate.s_audioEventNoSound }
  hasAudio(t: ThingTemplateAudioType): boolean { return this.m_audioarray.m_audio[t] !== null }

  static parseArmorTemplateSet(ini: INI, self: ThingTemplate): void {
    if (self.m_armorCopiedFromDefault) {
      self.m_armorCopiedFromDefault = false
      self.m_armorTemplateSets.length = 0
    }

    const ws = new ArmorTemplateSet()
    ws.parseArmorTemplateSet(ini)
    self.m_armorTemplateSets.push(ws)
    self.m_armorTemplateSetFinder.clear()
  }

  static parseWeaponTemplateSet(ini: INI, self: ThingTemplate): void {
    if (self.m_weaponsCopiedFromDefault) {
      self.m_weaponsCopiedFromDefault = false
      self.m_weaponTemplateSets.length = 0
    }

    const ws = new WeaponTemplateSet()
    ws.parseWeaponTemplateSet(ini, self)
    self.m_weaponTemplateSets.push(ws)
    self.m_weaponTemplateSetFinder.clear()
  }

  static parsePrerequisites(ini: INI, self: ThingTemplate): void {
    if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) self.m_prereqInfo.length = 0

    ini.initFromINI(self.m_prereqInfo, prerequisitesFieldParse)
  }

  static parseModuleName(ini: INI, self: ThingTemplate, store: Ref<ModuleInfo>, userData: number): void {
    const mi = store.value
    let type = userData
    const tokenStr = ini.getNextToken()

    // get the tag string (it is now required)
    const moduleTagStr = ini.getNextToken()

    let interfaceMask: number

    // ugh -- special case for "Body".
    if (type === 999) {
      type = ModuleType.MODULETYPE_BEHAVIOR
      // what interface(s) does this module support?
      interfaceMask = G.TheModuleFactory!.findModuleInterfaceMask(tokenStr, type as ModuleType)
      if ((interfaceMask & ModuleInterfaceType.MODULEINTERFACE_BODY) === 0) throw new Error('INI_INVALID_DATA: Only Body allowed here')
    } else {
      interfaceMask = G.TheModuleFactory!.findModuleInterfaceMask(tokenStr, type as ModuleType)
      if ((interfaceMask & ModuleInterfaceType.MODULEINTERFACE_BODY) !== 0) throw new Error('INI_INVALID_DATA: No Body allowed here')
    }

    // if we're overriding, we can totally skip over this block
    if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
      if (self.m_moduleParsingMode === MODULEPARSE_ADD_REMOVE_REPLACE) {
        // do nothing, just fall thru
      } else throw new Error('INI_INVALID_DATA: You must use AddModule to add modules in override INI files.')
    } else {
      self.m_behaviorModuleInfo.clearCopiedFromDefaultEntries(interfaceMask, tokenStr, self)
      self.m_drawModuleInfo.clearCopiedFromDefaultEntries(interfaceMask, tokenStr, self)
      self.m_clientUpdateModuleInfo.clearCopiedFromDefaultEntries(interfaceMask, tokenStr, self)
    }

    if (self.m_moduleParsingMode === MODULEPARSE_ADD_REMOVE_REPLACE && self.m_moduleBeingReplacedName !== '' && self.m_moduleBeingReplacedName !== tokenStr) {
      throw new Error(`INI_INVALID_DATA: ReplaceModule must replace modules with another module of the same type, but you are attempting to replace a ${self.m_moduleBeingReplacedName} with a ${tokenStr} for Object ${self.getName()}.`)
    }

    if (self.m_moduleParsingMode === MODULEPARSE_ADD_REMOVE_REPLACE && self.m_moduleBeingReplacedTag !== '' && self.m_moduleBeingReplacedTag === moduleTagStr) {
      throw new Error(`INI_INVALID_DATA: ReplaceModule must specify a new, unique tag for the replaced module, but you are not doing so for ${moduleTagStr} (${self.m_moduleBeingReplacedName}) for Object ${self.getName()}.`)
    }

    const data = G.TheModuleFactory!.newModuleDataFromINI(ini, tokenStr, type as ModuleType, moduleTagStr)!

    if (data.isAiModuleData()) mi.clearAiModuleInfo()

    const inheritable = self.m_moduleParsingMode === MODULEPARSE_INHERITABLE
    const overrideableByLikeKind = self.m_moduleParsingMode === MODULEPARSE_OVERRIDEABLE_BY_LIKE_KIND
    mi.addModuleInfo(self, tokenStr, moduleTagStr, data, interfaceMask, inheritable, overrideableByLikeKind)
  }

  static parseIntList(ini: INI, instance: unknown, store: Ref<number[]>, numberEntries: number): void {
    const intList = store.value

    for (let intIndex = 0; intIndex < numberEntries; intIndex++) {
      const token = ini.getNextToken()
      intList[intIndex] = INI.scanInt(token)
    }
  }

  /** Parse Additional per unit sounds such as TankTurretMove and TankTurretMoveLoop. */
  static parsePerUnitSounds(ini: INI, instance: unknown, store: Ref<Map<string, AudioEventRTS>>): void {
    const mapSounds = store.value
    mapSounds.clear()

    ini.initFromINI(mapSounds, perUnitSoundsFieldParse)
  }

  static parsePerUnitFX(ini: INI, instance: unknown, store: Ref<Map<string, FXList | null>>): void {
    const fxmap = store.value

    fxmap.clear()

    ini.initFromINI(fxmap, perUnitFXFieldParse)
  }

  /** Parse modules to add to the existing set of modules. */
  static parseAddModule(ini: INI, self: ThingTemplate): void {
    const oldMode = self.m_moduleParsingMode
    if (oldMode !== MODULEPARSE_NORMAL) throw new Error('INI_INVALID_DATA')

    self.m_moduleParsingMode = MODULEPARSE_ADD_REMOVE_REPLACE

    ini.initFromINI(self, self.getFieldParse())

    self.m_moduleParsingMode = oldMode
  }

  /** Parse modules to remove from the existing set of modules. */
  static parseRemoveModule(ini: INI, self: ThingTemplate): void {
    const oldMode = self.m_moduleParsingMode
    if (oldMode !== MODULEPARSE_NORMAL) throw new Error('INI_INVALID_DATA')

    self.m_moduleParsingMode = MODULEPARSE_ADD_REMOVE_REPLACE

    const modToRemove = ini.getNextToken()
    const removedModuleName = ref('')
    const removed = self.removeModuleInfo(modToRemove, removedModuleName)
    if (!removed) throw new Error(`INI_INVALID_DATA: RemoveModule ${modToRemove} was not found for ${self.getName()}.`)

    self.m_moduleParsingMode = oldMode
  }

  /** Replace the existing tagged modules with the new modules. */
  static parseReplaceModule(ini: INI, self: ThingTemplate): void {
    const oldMode = self.m_moduleParsingMode
    if (oldMode !== MODULEPARSE_NORMAL) throw new Error('INI_INVALID_DATA')

    self.m_moduleParsingMode = MODULEPARSE_ADD_REMOVE_REPLACE

    const modToRemove = ini.getNextToken()
    const removedModuleName = ref('')
    const removed = self.removeModuleInfo(modToRemove, removedModuleName)
    if (!removed) throw new Error(`INI_INVALID_DATA: ReplaceModule ${modToRemove} was not found for ${self.getName()}; cannot continue.`)

    self.m_moduleBeingReplacedName = removedModuleName.value
    self.m_moduleBeingReplacedTag = modToRemove
    ini.initFromINI(self, self.getFieldParse())
    self.m_moduleBeingReplacedName = ''
    self.m_moduleBeingReplacedTag = ''

    self.m_moduleParsingMode = oldMode
  }

  /** mark the module(s) as being "Inheritable". */
  static parseInheritableModule(ini: INI, self: ThingTemplate): void {
    const oldMode = self.m_moduleParsingMode
    if (oldMode !== MODULEPARSE_NORMAL) throw new Error('INI_INVALID_DATA')

    self.m_moduleParsingMode = MODULEPARSE_INHERITABLE

    ini.initFromINI(self, self.getFieldParse())

    self.m_moduleParsingMode = oldMode
  }

  /** mark the module(s) as being "OverrideableByLikeKind". default module will be replaced by any of the exact same class */
  static OverrideableByLikeKind(ini: INI, self: ThingTemplate): void {
    const oldMode = self.m_moduleParsingMode
    if (oldMode !== MODULEPARSE_NORMAL) throw new Error('INI_INVALID_DATA')

    self.m_moduleParsingMode = MODULEPARSE_OVERRIDEABLE_BY_LIKE_KIND

    ini.initFromINI(self, self.getFieldParse())

    self.m_moduleParsingMode = oldMode
  }

  /** Parse the "maxSimultaneousOfType" keyword */
  static parseMaxSimultaneous(ini: INI, myTemplate: ThingTemplate, store: Ref<number>): void {
    // Most of the time, this is an UnsignedShort, but sometimes this is the keyword
    // "DeterminedBySuperweaponRestriction"
    const DETERMINED_BY_SUPERWEAPON_KEYWORD = 'DeterminedBySuperweaponRestriction'

    const token = ini.getNextToken()
    if (stricmp(token, DETERMINED_BY_SUPERWEAPON_KEYWORD) === 0) {
      myTemplate.m_maxSimultaneousDeterminedBySuperweaponRestriction = true
      store.value = 0
    } else {
      // Copied from parseUnsignedShort
      const value = INI.scanInt(token)
      if (value < 0 || value > 65535) throw new Error('ERROR_BUG: Bad value parseMaxSimultaneous')
      store.value = value
      myTemplate.m_maxSimultaneousDeterminedBySuperweaponRestriction = false
    }
  }

  /** Remove the module whose tag matches moduleToRemove. Writes to clearedModuleNameOut only when it returns true. */
  removeModuleInfo(moduleToRemove: string, clearedModuleNameOut: Ref<string>): boolean {
    let removed = false

    if (this.m_behaviorModuleInfo.clearModuleDataWithTag(moduleToRemove, clearedModuleNameOut)) removed = true
    if (this.m_drawModuleInfo.clearModuleDataWithTag(moduleToRemove, clearedModuleNameOut)) removed = true
    if (this.m_clientUpdateModuleInfo.clearModuleDataWithTag(moduleToRemove, clearedModuleNameOut)) removed = true

    return removed
  }
}
