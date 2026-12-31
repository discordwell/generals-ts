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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DeliverPayloadAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AIFreeToExitType, AIStateMachine, AIUpdateInterface, AIUpdateModuleData, Coord3D, DeliverPayloadAIUpdate_DiveState, FXList, type FieldParse, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, RadiusDecal, RadiusDecalTemplate, type Ref, State, StateExitType, StateMachine, StateReturnType, Thing, ThingTemplate, UpdateSleepTime, WeaponSlotType, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class DeliverPayloadStateMachine extends StateMachine {
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('DeliverPayloadStateMachine::DeliverPayloadStateMachine') }
  override destroy(): void { return untranslated('DeliverPayloadStateMachine::~DeliverPayloadStateMachine') }
  static isOffMap(thisState: State | null, userData: void | null): boolean { return untranslated('DeliverPayloadStateMachine::isOffMap') }
  override crc(xfer: Xfer | null): void { return untranslated('DeliverPayloadStateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DeliverPayloadStateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('DeliverPayloadStateMachine::loadPostProcess') }
}

export class ApproachState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('ApproachState::ApproachState') }
  override destroy(): void { return untranslated('ApproachState::~ApproachState') }
  override update(): StateReturnType { return untranslated('ApproachState::update') }
  override onEnter(): StateReturnType { return untranslated('ApproachState::onEnter') }
  override crc(xfer: Xfer | null): void { return untranslated('ApproachState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ApproachState::xfer') }
  override loadPostProcess(): void { return untranslated('ApproachState::loadPostProcess') }
}

export class DeliveringState extends State {
  m_dropDelayLeft: number = 0
  m_didOpen: boolean = false
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('DeliveringState::DeliveringState') }
  override destroy(): void { return untranslated('DeliveringState::~DeliveringState') }
  override update(): StateReturnType { return untranslated('DeliveringState::update') }
  override onEnter(): StateReturnType { return untranslated('DeliveringState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('DeliveringState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('DeliveringState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DeliveringState::xfer') }
  override loadPostProcess(): void { return untranslated('DeliveringState::loadPostProcess') }
}

export class ConsiderNewApproachState extends State {
  m_numberEntriesToState: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('ConsiderNewApproachState::ConsiderNewApproachState') }
  override destroy(): void { return untranslated('ConsiderNewApproachState::~ConsiderNewApproachState') }
  override update(): StateReturnType { return untranslated('ConsiderNewApproachState::update') }
  override onEnter(): StateReturnType { return untranslated('ConsiderNewApproachState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('ConsiderNewApproachState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('ConsiderNewApproachState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ConsiderNewApproachState::xfer') }
  override loadPostProcess(): void { return untranslated('ConsiderNewApproachState::loadPostProcess') }
}

export class RecoverFromOffMapState extends State {
  m_reEntryFrame: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('RecoverFromOffMapState::RecoverFromOffMapState') }
  override destroy(): void { return untranslated('RecoverFromOffMapState::~RecoverFromOffMapState') }
  override update(): StateReturnType { return untranslated('RecoverFromOffMapState::update') }
  override onEnter(): StateReturnType { return untranslated('RecoverFromOffMapState::onEnter') }
  override crc(xfer: Xfer | null): void { return untranslated('RecoverFromOffMapState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RecoverFromOffMapState::xfer') }
  override loadPostProcess(): void { return untranslated('RecoverFromOffMapState::loadPostProcess') }
}

export class HeadOffMapState extends State {
  facingDirectionUponDelivery: Coord3D = blank(() => new Coord3D())
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('HeadOffMapState::HeadOffMapState') }
  override destroy(): void { return untranslated('HeadOffMapState::~HeadOffMapState') }
  override update(): StateReturnType { return untranslated('HeadOffMapState::update') }
  override onEnter(): StateReturnType { return untranslated('HeadOffMapState::onEnter') }
  override crc(xfer: Xfer | null): void { return untranslated('HeadOffMapState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HeadOffMapState::xfer') }
  override loadPostProcess(): void { return untranslated('HeadOffMapState::loadPostProcess') }
}

export class CleanUpState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('CleanUpState::CleanUpState') }
  override destroy(): void { return untranslated('CleanUpState::~CleanUpState') }
  override update(): StateReturnType { return untranslated('CleanUpState::update') }
  override onEnter(): StateReturnType { return untranslated('CleanUpState::onEnter') }
  override crc(xfer: Xfer | null): void { return untranslated('CleanUpState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CleanUpState::xfer') }
  override loadPostProcess(): void { return untranslated('CleanUpState::loadPostProcess') }
}

export class DeliverPayloadAIUpdateModuleData extends AIUpdateModuleData {
  m_doorDelay: number = 0
  m_maxDistanceToTarget: number = 0
  m_maxNumberAttempts: number = 0
  m_dropDelay: number = 0
  m_dropOffset: Coord3D = blank(() => new Coord3D())
  m_dropVariance: Coord3D = blank(() => new Coord3D())
  m_putInContainerName: string = ''
  m_deliveryDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  m_deliveryDecalRadius: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DeliverPayloadAIUpdateModuleData::buildFieldParse') }
}

export class DeliverPayloadData {
  m_visibleDropBoneName: string = ''
  m_visibleSubObjectName: string = ''
  m_visiblePayloadTemplateName: string = ''
  m_distToTarget: number = 0
  m_preOpenDistance: number = 0
  m_maxAttempts: number = 0
  m_dropOffset: Coord3D = blank(() => new Coord3D())
  m_dropVariance: Coord3D = blank(() => new Coord3D())
  m_dropDelay: number = 0
  m_fireWeapon: boolean = false
  m_selfDestructObject: boolean = false
  m_visibleNumBones: number = 0
  m_diveStartDistance: number = 0
  m_diveEndDistance: number = 0
  m_strafingWeaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_visibleItemsDroppedPerInterval: number = 0
  m_inheritTransportVelocity: boolean = false
  m_isParachuteDirectly: boolean = false
  m_exitPitchRate: number = 0
  m_strafeFX: FXList | null = null
  m_strafeLength: number = 0
  m_visiblePayloadWeaponTemplate: WeaponTemplate | null = null
  m_deliveryDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  m_deliveryDecalRadius: number = 0
  constructor() {  }
  /** The compiler of the C++ writes these two. */
  set(that: DeliverPayloadData): this {
    this.m_visibleDropBoneName = that.m_visibleDropBoneName
    this.m_visibleSubObjectName = that.m_visibleSubObjectName
    this.m_visiblePayloadTemplateName = that.m_visiblePayloadTemplateName
    this.m_distToTarget = that.m_distToTarget
    this.m_preOpenDistance = that.m_preOpenDistance
    this.m_maxAttempts = that.m_maxAttempts
    this.m_dropOffset.set(that.m_dropOffset)
    this.m_dropVariance.set(that.m_dropVariance)
    this.m_dropDelay = that.m_dropDelay
    this.m_fireWeapon = that.m_fireWeapon
    this.m_selfDestructObject = that.m_selfDestructObject
    this.m_visibleNumBones = that.m_visibleNumBones
    this.m_diveStartDistance = that.m_diveStartDistance
    this.m_diveEndDistance = that.m_diveEndDistance
    this.m_strafingWeaponSlot = that.m_strafingWeaponSlot
    this.m_visibleItemsDroppedPerInterval = that.m_visibleItemsDroppedPerInterval
    this.m_inheritTransportVelocity = that.m_inheritTransportVelocity
    this.m_isParachuteDirectly = that.m_isParachuteDirectly
    this.m_exitPitchRate = that.m_exitPitchRate
    this.m_strafeFX = that.m_strafeFX
    this.m_strafeLength = that.m_strafeLength
    this.m_visiblePayloadWeaponTemplate = that.m_visiblePayloadWeaponTemplate
    this.m_deliveryDecalTemplate.set(that.m_deliveryDecalTemplate)
    this.m_deliveryDecalRadius = that.m_deliveryDecalRadius
    return this
  }
  clone(): DeliverPayloadData { return new DeliverPayloadData().set(this) }
  static getFieldParse(): readonly FieldParse<DeliverPayloadData>[] { return untranslated('DeliverPayloadData::getFieldParse') }
}

export class DeliverPayloadAIUpdate extends AIUpdateInterface {
  m_deliverPayloadStateMachine: DeliverPayloadStateMachine | null = null
  m_targetPos: Coord3D = blank(() => new Coord3D())
  m_moveToPos: Coord3D = blank(() => new Coord3D())
  m_data: DeliverPayloadData = blank(() => new DeliverPayloadData())
  m_visibleItemsDelivered: number = 0
  m_deliveryDecal: RadiusDecal = blank(() => new RadiusDecal())
  m_previousDistanceSqr: number = 0
  m_freeToExit: boolean = false
  m_acceptingCommands: boolean = false
  m_diveState: DeliverPayloadAIUpdate_DiveState = 0 as DeliverPayloadAIUpdate_DiveState
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('DeliverPayloadAIUpdate::DeliverPayloadAIUpdate') }
  override destroy(): void { return untranslated('DeliverPayloadAIUpdate::~DeliverPayloadAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('DeliverPayloadAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('DeliverPayloadAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('DeliverPayloadAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DeliverPayloadAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('DeliverPayloadAIUpdate::loadPostProcess') }
  getDeliverPayloadAIUpdateModuleData(): DeliverPayloadAIUpdateModuleData | null { return untranslated('DeliverPayloadAIUpdate::getDeliverPayloadAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DeliverPayloadAIUpdate::friend_newModuleData') }
  override getAiFreeToExit(exiter: Object | null): AIFreeToExitType { return untranslated('DeliverPayloadAIUpdate::getAiFreeToExit') }
  getTargetPos(): Coord3D | null { return untranslated('DeliverPayloadAIUpdate::getTargetPos') }
  getMoveToPos(): Coord3D | null { return untranslated('DeliverPayloadAIUpdate::getMoveToPos') }
  getDoorDelay(): number { return untranslated('DeliverPayloadAIUpdate::getDoorDelay') }
  isDeliveringPayload(): boolean { return untranslated('DeliverPayloadAIUpdate::isDeliveringPayload') }
  getPutInContainerTemplateViaModuleData(): ThingTemplate | null { return untranslated('DeliverPayloadAIUpdate::getPutInContainerTemplateViaModuleData') }
  getAllowedDistanceToTarget(): number { return untranslated('DeliverPayloadAIUpdate::getAllowedDistanceToTarget') }
  getPreOpenDistance(): number { return untranslated('DeliverPayloadAIUpdate::getPreOpenDistance') }
  getMaxNumberAttempts(): number { return untranslated('DeliverPayloadAIUpdate::getMaxNumberAttempts') }
  getDropDelay(): number { return untranslated('DeliverPayloadAIUpdate::getDropDelay') }
  getDropOffset(): Coord3D { return untranslated('DeliverPayloadAIUpdate::getDropOffset') }
  getDropVariance(): Coord3D { return untranslated('DeliverPayloadAIUpdate::getDropVariance') }
  isFireWeapon(): boolean { return untranslated('DeliverPayloadAIUpdate::isFireWeapon') }
  getVisibleItemsDelivered(): number { return untranslated('DeliverPayloadAIUpdate::getVisibleItemsDelivered') }
  setVisibleItemsDelivered(num: number): void { return untranslated('DeliverPayloadAIUpdate::setVisibleItemsDelivered') }
  isCloseEnoughToTarget(): boolean { return untranslated('DeliverPayloadAIUpdate::isCloseEnoughToTarget') }
  isOffMap(): boolean { return untranslated('DeliverPayloadAIUpdate::isOffMap') }
  calcMinTurnRadius(timeToTravelThatDist: Ref<number> | null): number { return untranslated('DeliverPayloadAIUpdate::calcMinTurnRadius') }
  deliverPayload(moveToPos: Coord3D | null, targetPos: Coord3D | null, data: DeliverPayloadData | null): void { return untranslated('DeliverPayloadAIUpdate::deliverPayload') }
  deliverPayloadViaModuleData(moveToPos: Coord3D | null): void { return untranslated('DeliverPayloadAIUpdate::deliverPayloadViaModuleData') }
  getData(): DeliverPayloadData | null { return untranslated('DeliverPayloadAIUpdate::getData') }
  override update(): UpdateSleepTime { return untranslated('DeliverPayloadAIUpdate::update') }
  killDeliveryDecal(): void { return untranslated('DeliverPayloadAIUpdate::killDeliveryDecal') }
  friend_setFreeToExit(f: boolean): void { return untranslated('DeliverPayloadAIUpdate::friend_setFreeToExit') }
  friend_setAcceptingCommands(f: boolean): void { return untranslated('DeliverPayloadAIUpdate::friend_setAcceptingCommands') }
  override makeStateMachine(): AIStateMachine | null { return untranslated('DeliverPayloadAIUpdate::makeStateMachine') }
  override isAllowedToRespondToAiCommands(parms: AICommandParms | null): boolean { return untranslated('DeliverPayloadAIUpdate::isAllowedToRespondToAiCommands') }
}
