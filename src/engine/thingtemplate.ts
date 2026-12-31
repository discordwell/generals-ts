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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ThingTemplate.h. Take this line away when the file is translated.

import { AIUpdateModuleData, ArmorSetFlags, ArmorTemplateSet, type AudioEventRTS, BuildCompletionType, BuildableStatus, type DynamicAudioEventRTS, EditorSortingType, FXList, type FieldParse, GeometryInfo, INI, Image, KindOfMaskType, KindOfType, ModuleData, NameKeyType, Overridable, Player, ProductionPrerequisite, RadarPriorityType, type Ref, ShadowType, ThingTemplateAudioType, WeaponSetFlags, WeaponTemplateSet, blank, untranslated } from './all.ts'

export class AudioArray {
  m_audio: (DynamicAudioEventRTS | null)[] = Array.from({ length: 36 }, () => null)
  /** The C++ has others: (const AudioArray &) */
  constructor() {  }
  destroy(): void { return untranslated('AudioArray::~AudioArray') }
  set(that: AudioArray): AudioArray { return untranslated('AudioArray::operator=') }
}

export class ModuleInfo {
  m_info: (ModuleInfo_Nugget)[] = []
  constructor() {  }
  addModuleInfo(thingTemplate: ThingTemplate | null, name: string, moduleTag: string, data: ModuleData | null, interfaceMask: number, inheritable: boolean, overrideableByLikeKind?: boolean): void { return untranslated('ModuleInfo::addModuleInfo') }
  getNuggetWithTag(tag: string): ModuleInfo_Nugget | null { return untranslated('ModuleInfo::getNuggetWithTag') }
  getCount(): number { return untranslated('ModuleInfo::getCount') }
  getNthName(i: number): string { return untranslated('ModuleInfo::getNthName') }
  getNthTag(i: number): string { return untranslated('ModuleInfo::getNthTag') }
  getNthData(i: number): ModuleData | null { return untranslated('ModuleInfo::getNthData') }
  friend_getNthData(i: number): ModuleData | null { return untranslated('ModuleInfo::friend_getNthData') }
  clear(): void { return untranslated('ModuleInfo::clear') }
  setCopiedFromDefault(v: boolean): void { return untranslated('ModuleInfo::setCopiedFromDefault') }
  clearModuleDataWithTag(tagToClear: string, clearedModuleNameOut: Ref<string>): boolean { return untranslated('ModuleInfo::clearModuleDataWithTag') }
  clearCopiedFromDefaultEntries(interfaceMask: number, name: string, fullTemplate: ThingTemplate | null): boolean { return untranslated('ModuleInfo::clearCopiedFromDefaultEntries') }
  clearAiModuleInfo(): boolean { return untranslated('ModuleInfo::clearAiModuleInfo') }
}

export class ModuleInfo_Nugget {
  first: string = ''
  m_moduleTag: string = ''
  second: ModuleData | null = null
  interfaceMask: number = 0
  copiedFromDefault: boolean = false
  inheritable: boolean = false
  overrideableByLikeKind: boolean = false
  constructor(n: string, moduleTag: string, d: ModuleData | null, i: number, inh: boolean, oblk: boolean) { untranslated('ModuleInfo::Nugget::ModuleInfo::Nugget') }
}

export class ThingTemplate extends Overridable {
  static s_objectFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  static s_objectReskinFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  static s_audioEventNoSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_displayName: string = ''
  m_nameString: string = ''
  m_defaultOwningSide: string = ''
  m_commandSetString: string = ''
  m_selectedPortraitImageName: string = ''
  m_buttonImageName: string = ''
  m_upgradeCameoUpgradeNames: (string)[] = Array.from({ length: 5 }, () => '')
  m_shadowTextureName: string = ''
  m_moduleBeingReplacedName: string = ''
  m_moduleBeingReplacedTag: string = ''
  m_LTAName: string = ''
  m_geometryInfo: GeometryInfo = null as unknown as GeometryInfo
  m_kindof: KindOfMaskType = null as unknown as KindOfMaskType
  m_audioarray: AudioArray = blank(() => new AudioArray())
  m_behaviorModuleInfo: ModuleInfo = blank(() => new ModuleInfo())
  m_drawModuleInfo: ModuleInfo = blank(() => new ModuleInfo())
  m_clientUpdateModuleInfo: ModuleInfo = blank(() => new ModuleInfo())
  m_skillPointValues: (number)[] = Array.from({ length: 4 }, () => 0)
  m_experienceValues: (number)[] = Array.from({ length: 4 }, () => 0)
  m_experienceRequired: (number)[] = Array.from({ length: 4 }, () => 0)
  m_prereqInfo: (ProductionPrerequisite)[] = []
  m_buildVariations: (string)[] = []
  m_weaponTemplateSets: (WeaponTemplateSet)[] = []
  m_weaponTemplateSetFinder: unknown = null
  m_armorTemplateSets: (ArmorTemplateSet)[] = []
  m_armorTemplateSetFinder: unknown = null
  m_perUnitSounds: Map<string, AudioEventRTS> = new Map()
  m_perUnitFX: Map<string, FXList | null> = new Map()
  m_nextThingTemplate: ThingTemplate | null = null
  m_reskinnedFrom: ThingTemplate | null = null
  m_selectedPortraitImage: Image | null = null
  m_buttonImage: Image | null = null
  m_fenceWidth: number = 0
  m_fenceXOffset: number = 0
  m_visionRange: number = 0
  m_shroudClearingRange: number = 0
  m_shroudRevealToAllRange: number = 0
  m_placementViewAngle: number = 0
  m_factoryExitWidth: number = 0
  m_factoryExtraBibWidth: number = 0
  m_buildTime: number = 0
  m_assetScale: number = 0
  m_instanceScaleFuzziness: number = 0
  m_shadowSizeX: number = 0
  m_shadowSizeY: number = 0
  m_shadowOffsetX: number = 0
  m_shadowOffsetY: number = 0
  m_energyProduction: number = 0
  m_energyBonus: number = 0
  m_displayColor: number = 0
  m_occlusionDelay: number = 0
  m_maxSimultaneousLinkKey: NameKeyType = 0 as NameKeyType
  m_templateID: number = 0
  m_buildCost: number = 0
  m_refundValue: number = 0
  m_threatValue: number = 0
  m_maxSimultaneousOfType: number = 0
  m_maxSimultaneousDeterminedBySuperweaponRestriction: boolean = false
  m_isPrerequisite: boolean = false
  m_isBridge: boolean = false
  m_isBuildFacility: boolean = false
  m_isTrainable: boolean = false
  m_enterGuard: boolean = false
  m_hijackGuard: boolean = false
  m_isForbidden: boolean = false
  m_armorCopiedFromDefault: boolean = false
  m_weaponsCopiedFromDefault: boolean = false
  m_radarPriority: number = 0
  m_transportSlotCount: number = 0
  m_buildable: number = 0
  m_buildCompletion: number = 0
  m_editorSorting: number = 0
  m_structureRubbleHeight: number = 0
  m_shadowType: number = 0
  m_moduleParsingMode: number = 0
  m_crusherLevel: number = 0
  m_crushableLevel: number = 0
  /** The C++ has others: () */
  constructor(that: ThingTemplate) { super(...([] as unknown as ConstructorParameters<typeof Overridable>)); untranslated('ThingTemplate::ThingTemplate') }
  override destroy(): void { return untranslated('ThingTemplate::~ThingTemplate') }
  copyFrom(that: ThingTemplate | null): void { return untranslated('ThingTemplate::copyFrom') }
  resolveNames(): void { return untranslated('ThingTemplate::resolveNames') }
  initForLTA(name: string): void { return untranslated('ThingTemplate::initForLTA') }
  getLTAName(): string { return untranslated('ThingTemplate::getLTAName') }
  getTemplateID(): number { return untranslated('ThingTemplate::getTemplateID') }
  getName(): string { return untranslated('ThingTemplate::getName') }
  getDisplayColor(): number { return untranslated('ThingTemplate::getDisplayColor') }
  getEditorSorting(): EditorSortingType { return untranslated('ThingTemplate::getEditorSorting') }
  isKindOf(t: KindOfType): boolean { return untranslated('ThingTemplate::isKindOf') }
  isKindOfMulti(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): boolean { return untranslated('ThingTemplate::isKindOfMulti') }
  isAnyKindOf(anyKindOf: KindOfMaskType): boolean { return untranslated('ThingTemplate::isAnyKindOf') }
  getDisplayName(): string { return untranslated('ThingTemplate::getDisplayName') }
  getDefaultRadarPriority(): RadarPriorityType { return untranslated('ThingTemplate::getDefaultRadarPriority') }
  getRawTransportSlotCount(): number { return untranslated('ThingTemplate::getRawTransportSlotCount') }
  getFenceWidth(): number { return untranslated('ThingTemplate::getFenceWidth') }
  getFenceXOffset(): number { return untranslated('ThingTemplate::getFenceXOffset') }
  isBridge(): boolean { return untranslated('ThingTemplate::isBridge') }
  friend_calcVisionRange(): number { return untranslated('ThingTemplate::friend_calcVisionRange') }
  friend_calcShroudClearingRange(): number { return untranslated('ThingTemplate::friend_calcShroudClearingRange') }
  getShroudRevealToAllRange(): number { return untranslated('ThingTemplate::getShroudRevealToAllRange') }
  friend_getAIModuleInfo(): AIUpdateModuleData | null { return untranslated('ThingTemplate::friend_getAIModuleInfo') }
  getShadowType(): ShadowType { return untranslated('ThingTemplate::getShadowType') }
  getShadowSizeX(): number { return untranslated('ThingTemplate::getShadowSizeX') }
  getShadowSizeY(): number { return untranslated('ThingTemplate::getShadowSizeY') }
  getShadowOffsetX(): number { return untranslated('ThingTemplate::getShadowOffsetX') }
  getShadowOffsetY(): number { return untranslated('ThingTemplate::getShadowOffsetY') }
  getShadowTextureName(): string { return untranslated('ThingTemplate::getShadowTextureName') }
  getOcclusionDelay(): number { return untranslated('ThingTemplate::getOcclusionDelay') }
  getBehaviorModuleInfo(): ModuleInfo { return untranslated('ThingTemplate::getBehaviorModuleInfo') }
  getDrawModuleInfo(): ModuleInfo { return untranslated('ThingTemplate::getDrawModuleInfo') }
  getClientUpdateModuleInfo(): ModuleInfo { return untranslated('ThingTemplate::getClientUpdateModuleInfo') }
  getSelectedPortraitImage(): Image | null { return untranslated('ThingTemplate::getSelectedPortraitImage') }
  getButtonImage(): Image | null { return untranslated('ThingTemplate::getButtonImage') }
  getSkillPointValue(level: number): number { return untranslated('ThingTemplate::getSkillPointValue') }
  getExperienceValue(level: number): number { return untranslated('ThingTemplate::getExperienceValue') }
  getExperienceRequired(level: number): number { return untranslated('ThingTemplate::getExperienceRequired') }
  isTrainable(): boolean { return untranslated('ThingTemplate::isTrainable') }
  isEnterGuard(): boolean { return untranslated('ThingTemplate::isEnterGuard') }
  isHijackGuard(): boolean { return untranslated('ThingTemplate::isHijackGuard') }
  getVoiceSelect(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceSelect') }
  getVoiceGroupSelect(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceGroupSelect') }
  getVoiceMove(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceMove') }
  getVoiceAttack(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceAttack') }
  getVoiceEnter(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceEnter') }
  getVoiceFear(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceFear') }
  getVoiceSelectElite(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceSelectElite') }
  getVoiceCreated(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceCreated') }
  getVoiceNearEnemy(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceNearEnemy') }
  getVoiceTaskUnable(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceTaskUnable') }
  getVoiceTaskComplete(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceTaskComplete') }
  getVoiceMeetEnemy(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceMeetEnemy') }
  getVoiceGarrison(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceGarrison') }
  getVoiceDefect(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceDefect') }
  getVoiceAttackSpecial(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceAttackSpecial') }
  getVoiceAttackAir(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceAttackAir') }
  getVoiceGuard(): AudioEventRTS | null { return untranslated('ThingTemplate::getVoiceGuard') }
  getSoundMoveStart(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundMoveStart') }
  getSoundMoveStartDamaged(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundMoveStartDamaged') }
  getSoundMoveLoop(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundMoveLoop') }
  getSoundMoveLoopDamaged(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundMoveLoopDamaged') }
  getSoundAmbient(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundAmbient') }
  getSoundAmbientDamaged(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundAmbientDamaged') }
  getSoundAmbientReallyDamaged(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundAmbientReallyDamaged') }
  getSoundAmbientRubble(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundAmbientRubble') }
  getSoundStealthOn(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundStealthOn') }
  getSoundStealthOff(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundStealthOff') }
  getSoundCreated(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundCreated') }
  getSoundOnDamaged(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundOnDamaged') }
  getSoundOnReallyDamaged(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundOnReallyDamaged') }
  getSoundEnter(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundEnter') }
  getSoundExit(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundExit') }
  getSoundPromotedVeteran(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundPromotedVeteran') }
  getSoundPromotedElite(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundPromotedElite') }
  getSoundPromotedHero(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundPromotedHero') }
  getSoundFalling(): AudioEventRTS | null { return untranslated('ThingTemplate::getSoundFalling') }
  hasSoundAmbient(): boolean { return untranslated('ThingTemplate::hasSoundAmbient') }
  getPerUnitSound(soundName: string): AudioEventRTS | null { return untranslated('ThingTemplate::getPerUnitSound') }
  getPerUnitFX(fxName: string): FXList | null { return untranslated('ThingTemplate::getPerUnitFX') }
  getThreatValue(): number { return untranslated('ThingTemplate::getThreatValue') }
  getMaxSimultaneousLinkKey(): NameKeyType { return untranslated('ThingTemplate::getMaxSimultaneousLinkKey') }
  getMaxSimultaneousOfType(): number { return untranslated('ThingTemplate::getMaxSimultaneousOfType') }
  validate(): void { return untranslated('ThingTemplate::validate') }
  friend_getCommandSetString(): string { return untranslated('ThingTemplate::friend_getCommandSetString') }
  getBuildVariations(): (string)[] { return untranslated('ThingTemplate::getBuildVariations') }
  getAssetScale(): number { return untranslated('ThingTemplate::getAssetScale') }
  getInstanceScaleFuzziness(): number { return untranslated('ThingTemplate::getInstanceScaleFuzziness') }
  getStructureRubbleHeight(): number { return untranslated('ThingTemplate::getStructureRubbleHeight') }
  getTemplateGeometryInfo(): GeometryInfo { return untranslated('ThingTemplate::getTemplateGeometryInfo') }
  friend_setTemplateName(name: string): void { return untranslated('ThingTemplate::friend_setTemplateName') }
  friend_getNextTemplate(): ThingTemplate | null { return untranslated('ThingTemplate::friend_getNextTemplate') }
  friend_setNextTemplate(tmplate: ThingTemplate | null): void { return untranslated('ThingTemplate::friend_setNextTemplate') }
  friend_setTemplateID(id: number): void { return untranslated('ThingTemplate::friend_setTemplateID') }
  getEnergyProduction(): number { return untranslated('ThingTemplate::getEnergyProduction') }
  getEnergyBonus(): number { return untranslated('ThingTemplate::getEnergyBonus') }
  getRefundValue(): number { return untranslated('ThingTemplate::getRefundValue') }
  getBuildCompletion(): BuildCompletionType { return untranslated('ThingTemplate::getBuildCompletion') }
  getBuildable(): BuildableStatus { return untranslated('ThingTemplate::getBuildable') }
  getPrereqCount(): number { return untranslated('ThingTemplate::getPrereqCount') }
  getNthPrereq(i: number): ProductionPrerequisite | null { return untranslated('ThingTemplate::getNthPrereq') }
  getBuildFacilityTemplate(player: Player | null): ThingTemplate | null { return untranslated('ThingTemplate::getBuildFacilityTemplate') }
  isBuildableItem(): boolean { return untranslated('ThingTemplate::isBuildableItem') }
  calcTimeToBuild(player: Player | null): number { return untranslated('ThingTemplate::calcTimeToBuild') }
  calcCostToBuild(player: Player | null): number { return untranslated('ThingTemplate::calcCostToBuild') }
  friend_getBuildCost(): number { return untranslated('ThingTemplate::friend_getBuildCost') }
  getDefaultOwningSide(): string { return untranslated('ThingTemplate::getDefaultOwningSide') }
  getFieldParse(): FieldParse | null { return untranslated('ThingTemplate::getFieldParse') }
  getReskinFieldParse(): FieldParse | null { return untranslated('ThingTemplate::getReskinFieldParse') }
  isBuildFacility(): boolean { return untranslated('ThingTemplate::isBuildFacility') }
  getPlacementViewAngle(): number { return untranslated('ThingTemplate::getPlacementViewAngle') }
  getFactoryExitWidth(): number { return untranslated('ThingTemplate::getFactoryExitWidth') }
  getFactoryExtraBibWidth(): number { return untranslated('ThingTemplate::getFactoryExtraBibWidth') }
  setCopiedFromDefault(): void { return untranslated('ThingTemplate::setCopiedFromDefault') }
  setReskinnedFrom(tt: ThingTemplate | null): void { return untranslated('ThingTemplate::setReskinnedFrom') }
  isPrerequisite(): boolean { return untranslated('ThingTemplate::isPrerequisite') }
  findWeaponTemplateSet(t: WeaponSetFlags): WeaponTemplateSet | null { return untranslated('ThingTemplate::findWeaponTemplateSet') }
  findArmorTemplateSet(t: ArmorSetFlags): ArmorTemplateSet | null { return untranslated('ThingTemplate::findArmorTemplateSet') }
  canPossiblyHaveAnyWeapon(): boolean { return untranslated('ThingTemplate::canPossiblyHaveAnyWeapon') }
  isEquivalentTo(tt: ThingTemplate | null): boolean { return untranslated('ThingTemplate::isEquivalentTo') }
  getCrushableLevel(): number { return untranslated('ThingTemplate::getCrushableLevel') }
  getCrusherLevel(): number { return untranslated('ThingTemplate::getCrusherLevel') }
  getUpgradeCameoName(n: number): string { return untranslated('ThingTemplate::getUpgradeCameoName') }
  getWeaponTemplateSets(): (WeaponTemplateSet)[] { return untranslated('ThingTemplate::getWeaponTemplateSets') }
  getBuildCost(): number { return untranslated('ThingTemplate::getBuildCost') }
  getBuildTime(): number { return untranslated('ThingTemplate::getBuildTime') }
  getAllPerUnitSounds(): Map<string, AudioEventRTS> | null { return untranslated('ThingTemplate::getAllPerUnitSounds') }
  validateAudio(): void { return untranslated('ThingTemplate::validateAudio') }
  getAudio(t: ThingTemplateAudioType): AudioEventRTS | null { return untranslated('ThingTemplate::getAudio') }
  hasAudio(t: ThingTemplateAudioType): boolean { return untranslated('ThingTemplate::hasAudio') }
  static parseArmorTemplateSet(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('ThingTemplate::parseArmorTemplateSet') }
  static parseWeaponTemplateSet(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('ThingTemplate::parseWeaponTemplateSet') }
  static parsePrerequisites(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('ThingTemplate::parsePrerequisites') }
  static parseModuleName(ini: INI | null, instance: void | null, arg2: void | null, userData: void | null): void { return untranslated('ThingTemplate::parseModuleName') }
  static parseIntList(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parseIntList') }
  static parsePerUnitSounds(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parsePerUnitSounds') }
  static parsePerUnitFX(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parsePerUnitFX') }
  static parseAddModule(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parseAddModule') }
  static parseRemoveModule(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parseRemoveModule') }
  static parseReplaceModule(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parseReplaceModule') }
  static parseInheritableModule(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parseInheritableModule') }
  static OverrideableByLikeKind(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::OverrideableByLikeKind') }
  static parseMaxSimultaneous(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ThingTemplate::parseMaxSimultaneous') }
  removeModuleInfo(moduleToRemove: string, clearedModuleNameOut: Ref<string>): boolean { return untranslated('ThingTemplate::removeModuleInfo') }
}
