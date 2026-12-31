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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StealthUpdate.h. Take this line away when the file is translated.

import { DisabledMaskType, EvaMessage, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectStatusMaskType, Player, StealthLookType, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponSetType, Xfer, untranslated } from './all.ts'

export class StealthUpdateModuleData extends UpdateModuleData {
  m_hintDetectableStates: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_requiredStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_forbiddenStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_disguiseRevealFX: FXList | null = null
  m_disguiseFX: FXList | null = null
  m_stealthSpeed: number = 0
  m_friendlyOpacityMin: number = 0
  m_friendlyOpacityMax: number = 0
  m_revealDistanceFromTarget: number = 0
  m_disguiseTransitionFrames: number = 0
  m_disguiseRevealTransitionFrames: number = 0
  m_pulseFrames: number = 0
  m_stealthDelay: number = 0
  m_stealthLevel: number = 0
  m_blackMarketCheckFrames: number = 0
  m_enemyDetectionEvaEvent: EvaMessage = 0 as EvaMessage
  m_ownDetectionEvaEvent: EvaMessage = 0 as EvaMessage
  m_innateStealth: boolean = false
  m_orderIdleEnemiesToAttackMeUponReveal: boolean = false
  m_teamDisguised: boolean = false
  m_useRiderStealth: boolean = false
  m_grantedBySpecialPower: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('StealthUpdateModuleData::buildFieldParse') }
}

export class StealthUpdate extends UpdateModule {
  m_stealthAllowedFrame: number = 0
  m_detectionExpiresFrame: number = 0
  m_nextBlackMarketCheckFrame: number = 0
  m_enabled: boolean = false
  m_pulsePhaseRate: number = 0
  m_pulsePhase: number = 0
  m_disguiseAsPlayerIndex: number = 0
  m_disguiseAsTemplate: ThingTemplate | null = null
  m_disguiseTransitionFrames: number = 0
  m_disguiseHalfpointReached: boolean = false
  m_transitioningToDisguise: boolean = false
  m_disguised: boolean = false
  m_framesGranted: number = 0
  m_xferRestoreDisguise: boolean = false
  m_requiresWeaponSetType: WeaponSetType = 0 as WeaponSetType
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('StealthUpdate::StealthUpdate') }
  override destroy(): void { return untranslated('StealthUpdate::~StealthUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StealthUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StealthUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StealthUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StealthUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('StealthUpdate::loadPostProcess') }
  getStealthUpdateModuleData(): StealthUpdateModuleData | null { return untranslated('StealthUpdate::getStealthUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StealthUpdate::friend_newModuleData') }
  override getStealth(): StealthUpdate | null { return untranslated('StealthUpdate::getStealth') }
  override update(): UpdateSleepTime { return untranslated('StealthUpdate::update') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('StealthUpdate::getDisabledTypesToProcess') }
  isDisguised(): boolean { return untranslated('StealthUpdate::isDisguised') }
  getDisguisedPlayerIndex(): number { return untranslated('StealthUpdate::getDisguisedPlayerIndex') }
  getDisguisedTemplate(): ThingTemplate | null { return untranslated('StealthUpdate::getDisguisedTemplate') }
  markAsDetected(numFrames?: number): void { return untranslated('StealthUpdate::markAsDetected') }
  disguiseAsObject(target: Object | null): void { return untranslated('StealthUpdate::disguiseAsObject') }
  getFriendlyOpacity(): number { return untranslated('StealthUpdate::getFriendlyOpacity') }
  getStealthDelay(): number { return untranslated('StealthUpdate::getStealthDelay') }
  getStealthLevel(): number { return untranslated('StealthUpdate::getStealthLevel') }
  getEnemyDetectionEvaEvent(): EvaMessage { return untranslated('StealthUpdate::getEnemyDetectionEvaEvent') }
  getOwnDetectionEvaEvent(): EvaMessage { return untranslated('StealthUpdate::getOwnDetectionEvaEvent') }
  getOrderIdleEnemiesToAttackMeUponReveal(): boolean { return untranslated('StealthUpdate::getOrderIdleEnemiesToAttackMeUponReveal') }
  calcStealthOwner(): Object | null { return untranslated('StealthUpdate::calcStealthOwner') }
  allowedToStealth(stealthOwner: Object | null): boolean { return untranslated('StealthUpdate::allowedToStealth') }
  receiveGrant(active?: boolean, frames?: number): void { return untranslated('StealthUpdate::receiveGrant') }
  isGrantedBySpecialPower(): boolean { return untranslated('StealthUpdate::isGrantedBySpecialPower') }
  isTemporaryGrant(): boolean { return untranslated('StealthUpdate::isTemporaryGrant') }
  calcStealthedStatusForPlayer(obj: Object | null, player: Player | null): StealthLookType { return untranslated('StealthUpdate::calcStealthedStatusForPlayer') }
  canDisguise(): boolean { return untranslated('StealthUpdate::canDisguise') }
  getRevealDistanceFromTarget(): number { return untranslated('StealthUpdate::getRevealDistanceFromTarget') }
  hintDetectableWhileUnstealthed(): void { return untranslated('StealthUpdate::hintDetectableWhileUnstealthed') }
  changeVisualDisguise(): void { return untranslated('StealthUpdate::changeVisualDisguise') }
  calcSleepTime(): UpdateSleepTime { return untranslated('StealthUpdate::calcSleepTime') }
}
