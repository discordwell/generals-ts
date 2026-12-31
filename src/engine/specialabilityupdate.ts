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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpecialAbilityUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, CommandButton, CommandOption, Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParticleSystemTemplate, SpecialAbilityUpdate_PackingState, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerType, SpecialPowerUpdateInterface, SpecialPowerUpdateModule, Thing, UpdateModuleData, UpdateSleepTime, Waypoint, Xfer, blank, untranslated } from './all.ts'

export class SpecialAbilityUpdateModuleData extends UpdateModuleData {
  m_specialObjectName: string = ''
  m_specialObjectAttachToBoneName: string = ''
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_startAbilityRange: number = 0
  m_abilityAbortRange: number = 0
  m_packUnpackVariationFactor: number = 0
  m_fleeRangeAfterCompletion: number = 0
  m_effectValue: number = 0
  m_awardXPForTriggering: number = 0
  m_skillPointsForTriggering: number = 0
  m_preparationFrames: number = 0
  m_persistentPrepFrames: number = 0
  m_effectDuration: number = 0
  m_maxSpecialObjects: number = 0
  m_packTime: number = 0
  m_unpackTime: number = 0
  m_preTriggerUnstealthFrames: number = 0
  m_skipPackingWithNoTarget: boolean = false
  m_specialObjectsPersistent: boolean = false
  m_uniqueSpecialObjectTargets: boolean = false
  m_specialObjectsPersistWhenOwnerDies: boolean = false
  m_flipObjectAfterPacking: boolean = false
  m_flipObjectAfterUnpacking: boolean = false
  m_alwaysValidateSpecialObjects: boolean = false
  m_doCaptureFX: boolean = false
  m_loseStealthOnTrigger: boolean = false
  m_approachRequiresLOS: boolean = false
  m_needToFaceTarget: boolean = false
  m_persistenceRequiresRecharge: boolean = false
  m_disableFXParticleSystem: ParticleSystemTemplate | null = null
  m_packSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_unpackSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_prepSoundLoop: AudioEventRTS = null as unknown as AudioEventRTS
  m_triggerSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpecialAbilityUpdateModuleData::buildFieldParse') }
}

export class SpecialAbilityUpdate extends SpecialPowerUpdateModule {
  m_prepSoundLoop: AudioEventRTS = null as unknown as AudioEventRTS
  m_prepFrames: number = 0
  m_animFrames: number = 0
  m_targetID: ObjectID = 0 as ObjectID
  m_targetPos: Coord3D = blank(() => new Coord3D())
  m_locationCount: number = 0
  m_specialObjectIDList: (ObjectID)[] = []
  m_specialObjectEntries: number = 0
  m_captureFlashPhase: number = 0
  m_packingState: SpecialAbilityUpdate_PackingState = 0 as SpecialAbilityUpdate_PackingState
  m_active: boolean = false
  m_noTargetCommand: boolean = false
  m_facingInitiated: boolean = false
  m_facingComplete: boolean = false
  m_withinStartAbilityRange: boolean = false
  m_doDisableFXParticles: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerUpdateModule>)); untranslated('SpecialAbilityUpdate::SpecialAbilityUpdate') }
  override destroy(): void { return untranslated('SpecialAbilityUpdate::~SpecialAbilityUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpecialAbilityUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpecialAbilityUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpecialAbilityUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpecialAbilityUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SpecialAbilityUpdate::loadPostProcess') }
  getSpecialAbilityUpdateModuleData(): SpecialAbilityUpdateModuleData | null { return untranslated('SpecialAbilityUpdate::getSpecialAbilityUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpecialAbilityUpdate::friend_newModuleData') }
  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('SpecialAbilityUpdate::initiateIntentToDoSpecialPower') }
  override isSpecialAbility(): boolean { return untranslated('SpecialAbilityUpdate::isSpecialAbility') }
  override isSpecialPower(): boolean { return untranslated('SpecialAbilityUpdate::isSpecialPower') }
  override isActive(): boolean { return untranslated('SpecialAbilityUpdate::isActive') }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('SpecialAbilityUpdate::doesSpecialPowerHaveOverridableDestinationActive') }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('SpecialAbilityUpdate::doesSpecialPowerHaveOverridableDestination') }
  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('SpecialAbilityUpdate::setSpecialPowerOverridableDestination') }
  override isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('SpecialAbilityUpdate::isPowerCurrentlyInUse') }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('SpecialAbilityUpdate::getSpecialPowerUpdateInterface') }
  override getCommandOption(): CommandOption { return untranslated('SpecialAbilityUpdate::getCommandOption') }
  override update(): UpdateSleepTime { return untranslated('SpecialAbilityUpdate::update') }
  getSpecialObjectCount(): number { return untranslated('SpecialAbilityUpdate::getSpecialObjectCount') }
  getSpecialObjectMax(): number { return untranslated('SpecialAbilityUpdate::getSpecialObjectMax') }
  findSpecialObjectWithProducerID(target: Object | null): Object | null { return untranslated('SpecialAbilityUpdate::findSpecialObjectWithProducerID') }
  getSpecialPowerType(): SpecialPowerType { return untranslated('SpecialAbilityUpdate::getSpecialPowerType') }
  onExit(cleanup: boolean): void { return untranslated('SpecialAbilityUpdate::onExit') }
  getTemplate(): SpecialPowerTemplate | null { return untranslated('SpecialAbilityUpdate::getTemplate') }
  getMySPM(): SpecialPowerModuleInterface | null { return untranslated('SpecialAbilityUpdate::getMySPM') }
  isWithinStartAbilityRange(): boolean { return untranslated('SpecialAbilityUpdate::isWithinStartAbilityRange') }
  isWithinAbilityAbortRange(): boolean { return untranslated('SpecialAbilityUpdate::isWithinAbilityAbortRange') }
  initLaser(specialObject: Object | null, target: Object | null): boolean { return untranslated('SpecialAbilityUpdate::initLaser') }
  approachTarget(): boolean { return untranslated('SpecialAbilityUpdate::approachTarget') }
  startPreparation(): void { return untranslated('SpecialAbilityUpdate::startPreparation') }
  continuePreparation(): boolean { return untranslated('SpecialAbilityUpdate::continuePreparation') }
  triggerAbilityEffect(): void { return untranslated('SpecialAbilityUpdate::triggerAbilityEffect') }
  finishAbility(): void { return untranslated('SpecialAbilityUpdate::finishAbility') }
  validateSpecialObjects(): void { return untranslated('SpecialAbilityUpdate::validateSpecialObjects') }
  createSpecialObject(): Object | null { return untranslated('SpecialAbilityUpdate::createSpecialObject') }
  killSpecialObjects(): void { return untranslated('SpecialAbilityUpdate::killSpecialObjects') }
  handlePackingProcessing(): boolean { return untranslated('SpecialAbilityUpdate::handlePackingProcessing') }
  startPacking(success: boolean): void { return untranslated('SpecialAbilityUpdate::startPacking') }
  startUnpacking(): void { return untranslated('SpecialAbilityUpdate::startUnpacking') }
  needToPack(): boolean { return untranslated('SpecialAbilityUpdate::needToPack') }
  needToUnpack(): boolean { return untranslated('SpecialAbilityUpdate::needToUnpack') }
  isPreparationComplete(): boolean { return untranslated('SpecialAbilityUpdate::isPreparationComplete') }
  endPreparation(): void { return untranslated('SpecialAbilityUpdate::endPreparation') }
  isPersistentAbility(): boolean { return untranslated('SpecialAbilityUpdate::isPersistentAbility') }
  resetPreparation(): void { return untranslated('SpecialAbilityUpdate::resetPreparation') }
  isFacing(): boolean { return untranslated('SpecialAbilityUpdate::isFacing') }
  needToFace(): boolean { return untranslated('SpecialAbilityUpdate::needToFace') }
  startFacing(): void { return untranslated('SpecialAbilityUpdate::startFacing') }
  getDoesPersistenceRequireRecharge(): boolean { return untranslated('SpecialAbilityUpdate::getDoesPersistenceRequireRecharge') }
  calcSleepTime(): UpdateSleepTime { return untranslated('SpecialAbilityUpdate::calcSleepTime') }
}
