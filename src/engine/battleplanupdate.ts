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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BattlePlanUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, BattlePlanStatus, CommandButton, CommandOption, Coord3D, INI, KindOfMaskType, MaxHealthChangeType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerUpdateInterface, SpecialPowerUpdateModule, Thing, TransitionStatus, UpdateSleepTime, Waypoint, Xfer, untranslated } from './all.ts'

export class BattlePlanUpdateModuleData extends ModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_bombardmentPlanAnimationFrames: number = 0
  m_holdTheLinePlanAnimationFrames: number = 0
  m_searchAndDestroyPlanAnimationFrames: number = 0
  m_transitionIdleFrames: number = 0
  m_bombardmentUnpackName: string = ''
  m_bombardmentPackName: string = ''
  m_bombardmentMessageLabel: string = ''
  m_bombardmentAnnouncementName: string = ''
  m_searchAndDestroyUnpackName: string = ''
  m_searchAndDestroyIdleName: string = ''
  m_searchAndDestroyPackName: string = ''
  m_searchAndDestroyMessageLabel: string = ''
  m_searchAndDestroyAnnouncementName: string = ''
  m_holdTheLineUnpackName: string = ''
  m_holdTheLinePackName: string = ''
  m_holdTheLineMessageLabel: string = ''
  m_holdTheLineAnnouncementName: string = ''
  m_battlePlanParalyzeFrames: number = 0
  m_validMemberKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_invalidMemberKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_holdTheLineArmorDamageScalar: number = 0
  m_searchAndDestroySightRangeScalar: number = 0
  m_strategyCenterSearchAndDestroySightRangeScalar: number = 0
  m_strategyCenterSearchAndDestroyDetectsStealth: boolean = false
  m_strategyCenterHoldTheLineMaxHealthScalar: number = 0
  m_strategyCenterHoldTheLineMaxHealthChangeType: MaxHealthChangeType = 0 as MaxHealthChangeType
  m_visionObjectName: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BattlePlanUpdateModuleData::buildFieldParse') }
}

export class BattlePlanBonuses {
  m_armorScalar: number = 0
  m_bombardment: number = 0
  m_searchAndDestroy: number = 0
  m_holdTheLine: number = 0
  m_sightRangeScalar: number = 0
  m_validKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_invalidKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  destroy(): void { return untranslated('BattlePlanBonuses::~BattlePlanBonuses') }
}

export class BattlePlanUpdate extends SpecialPowerUpdateModule {
  m_currentPlan: BattlePlanStatus = 0 as BattlePlanStatus
  m_desiredPlan: BattlePlanStatus = 0 as BattlePlanStatus
  m_planAffectingArmy: BattlePlanStatus = 0 as BattlePlanStatus
  m_status: TransitionStatus = 0 as TransitionStatus
  m_nextReadyFrame: number = 0
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_invalidSettings: boolean = false
  m_centeringTurret: boolean = false
  m_bonuses: BattlePlanBonuses | null = null
  m_bombardmentUnpack: AudioEventRTS = null as unknown as AudioEventRTS
  m_bombardmentPack: AudioEventRTS = null as unknown as AudioEventRTS
  m_bombardmentAnnouncement: AudioEventRTS = null as unknown as AudioEventRTS
  m_searchAndDestroyUnpack: AudioEventRTS = null as unknown as AudioEventRTS
  m_searchAndDestroyIdle: AudioEventRTS = null as unknown as AudioEventRTS
  m_searchAndDestroyPack: AudioEventRTS = null as unknown as AudioEventRTS
  m_searchAndDestroyAnnouncement: AudioEventRTS = null as unknown as AudioEventRTS
  m_holdTheLineUnpack: AudioEventRTS = null as unknown as AudioEventRTS
  m_holdTheLinePack: AudioEventRTS = null as unknown as AudioEventRTS
  m_holdTheLineAnnouncement: AudioEventRTS = null as unknown as AudioEventRTS
  m_visionObjectID: ObjectID = 0 as ObjectID
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerUpdateModule>)); untranslated('BattlePlanUpdate::BattlePlanUpdate') }
  override destroy(): void { return untranslated('BattlePlanUpdate::~BattlePlanUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BattlePlanUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BattlePlanUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BattlePlanUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BattlePlanUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('BattlePlanUpdate::loadPostProcess') }
  getBattlePlanUpdateModuleData(): BattlePlanUpdateModuleData | null { return untranslated('BattlePlanUpdate::getBattlePlanUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('BattlePlanUpdate::friend_newModuleData') }
  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('BattlePlanUpdate::initiateIntentToDoSpecialPower') }
  override isSpecialAbility(): boolean { return untranslated('BattlePlanUpdate::isSpecialAbility') }
  override isSpecialPower(): boolean { return untranslated('BattlePlanUpdate::isSpecialPower') }
  override isActive(): boolean { return untranslated('BattlePlanUpdate::isActive') }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('BattlePlanUpdate::getSpecialPowerUpdateInterface') }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('BattlePlanUpdate::doesSpecialPowerHaveOverridableDestinationActive') }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('BattlePlanUpdate::doesSpecialPowerHaveOverridableDestination') }
  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('BattlePlanUpdate::setSpecialPowerOverridableDestination') }
  override isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('BattlePlanUpdate::isPowerCurrentlyInUse') }
  getActiveBattlePlan(): BattlePlanStatus { return untranslated('BattlePlanUpdate::getActiveBattlePlan') }
  override onObjectCreated(): void { return untranslated('BattlePlanUpdate::onObjectCreated') }
  override onDelete(): void { return untranslated('BattlePlanUpdate::onDelete') }
  override update(): UpdateSleepTime { return untranslated('BattlePlanUpdate::update') }
  override getCommandOption(): CommandOption { return untranslated('BattlePlanUpdate::getCommandOption') }
  setStatus(status: TransitionStatus): void { return untranslated('BattlePlanUpdate::setStatus') }
  enableTurret(enable: boolean): void { return untranslated('BattlePlanUpdate::enableTurret') }
  recenterTurret(): void { return untranslated('BattlePlanUpdate::recenterTurret') }
  isTurretInNaturalPosition(): boolean { return untranslated('BattlePlanUpdate::isTurretInNaturalPosition') }
  setBattlePlan(plan: BattlePlanStatus): void { return untranslated('BattlePlanUpdate::setBattlePlan') }
  createVisionObject(): void { return untranslated('BattlePlanUpdate::createVisionObject') }
}
