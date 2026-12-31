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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/TurretAI.h. Take this line away when the file is translated.

import { type AudioEventRTS, Coord3D, INI, MultiIniFieldParse, NotifyWeaponFiredInterface, Object, type Ref, Snapshot, State, StateExitType, StateMachine, StateReturnType, Team, TurretTargetType, UpdateSleepTime, WeaponSlotType, WhichTurretType, Xfer, untranslated } from './all.ts'

export class TurretStateMachine extends StateMachine {
  m_turretAI: TurretAI | null = null
  constructor(tai: TurretAI | null, owner: Object | null, name: string) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('TurretStateMachine::TurretStateMachine') }
  override destroy(): void { return untranslated('TurretStateMachine::~TurretStateMachine') }
  getTurretAI(): TurretAI | null { return untranslated('TurretStateMachine::getTurretAI') }
  override clear(): void { return untranslated('TurretStateMachine::clear') }
  override resetToDefaultState(): StateReturnType { return untranslated('TurretStateMachine::resetToDefaultState') }
  override setState(newStateID: number): StateReturnType { return untranslated('TurretStateMachine::setState') }
  override crc(xfer: Xfer | null): void { return untranslated('TurretStateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TurretStateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('TurretStateMachine::loadPostProcess') }
}

export class TurretState extends State {
  constructor(machine: TurretStateMachine | null, name: string) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('TurretState::TurretState') }
  override destroy(): void { return untranslated('TurretState::~TurretState') }
  getTurretAI(): TurretAI | null { return untranslated('TurretState::getTurretAI') }
}

export class TurretAIIdleState extends TurretState {
  m_nextIdleScan: number = 0
  constructor(machine: TurretStateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof TurretState>)); untranslated('TurretAIIdleState::TurretAIIdleState') }
  override destroy(): void { return untranslated('TurretAIIdleState::~TurretAIIdleState') }
  override onEnter(): StateReturnType { return untranslated('TurretAIIdleState::onEnter') }
  override update(): StateReturnType { return untranslated('TurretAIIdleState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('TurretAIIdleState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TurretAIIdleState::xfer') }
  override loadPostProcess(): void { return untranslated('TurretAIIdleState::loadPostProcess') }
  resetIdleScan(): void { return untranslated('TurretAIIdleState::resetIdleScan') }
}

export class TurretAIIdleScanState extends TurretState {
  m_desiredAngle: number = 0
  constructor(machine: TurretStateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof TurretState>)); untranslated('TurretAIIdleScanState::TurretAIIdleScanState') }
  override destroy(): void { return untranslated('TurretAIIdleScanState::~TurretAIIdleScanState') }
  override onEnter(): StateReturnType { return untranslated('TurretAIIdleScanState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('TurretAIIdleScanState::onExit') }
  override update(): StateReturnType { return untranslated('TurretAIIdleScanState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('TurretAIIdleScanState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TurretAIIdleScanState::xfer') }
  override loadPostProcess(): void { return untranslated('TurretAIIdleScanState::loadPostProcess') }
}

export class TurretAIAimTurretState extends TurretState {
  constructor(machine: TurretStateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof TurretState>)); untranslated('TurretAIAimTurretState::TurretAIAimTurretState') }
  override destroy(): void { return untranslated('TurretAIAimTurretState::~TurretAIAimTurretState') }
  override onEnter(): StateReturnType { return untranslated('TurretAIAimTurretState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('TurretAIAimTurretState::onExit') }
  override update(): StateReturnType { return untranslated('TurretAIAimTurretState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('TurretAIAimTurretState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TurretAIAimTurretState::xfer') }
  override loadPostProcess(): void { return untranslated('TurretAIAimTurretState::loadPostProcess') }
}

export class TurretAIRecenterTurretState extends TurretState {
  constructor(machine: TurretStateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof TurretState>)); untranslated('TurretAIRecenterTurretState::TurretAIRecenterTurretState') }
  override destroy(): void { return untranslated('TurretAIRecenterTurretState::~TurretAIRecenterTurretState') }
  override onEnter(): StateReturnType { return untranslated('TurretAIRecenterTurretState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('TurretAIRecenterTurretState::onExit') }
  override update(): StateReturnType { return untranslated('TurretAIRecenterTurretState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('TurretAIRecenterTurretState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TurretAIRecenterTurretState::xfer') }
  override loadPostProcess(): void { return untranslated('TurretAIRecenterTurretState::loadPostProcess') }
}

export class TurretAIHoldTurretState extends TurretState {
  m_timestamp: number = 0
  constructor(machine: TurretStateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof TurretState>)); untranslated('TurretAIHoldTurretState::TurretAIHoldTurretState') }
  override destroy(): void { return untranslated('TurretAIHoldTurretState::~TurretAIHoldTurretState') }
  override onEnter(): StateReturnType { return untranslated('TurretAIHoldTurretState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('TurretAIHoldTurretState::onExit') }
  override update(): StateReturnType { return untranslated('TurretAIHoldTurretState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('TurretAIHoldTurretState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TurretAIHoldTurretState::xfer') }
  override loadPostProcess(): void { return untranslated('TurretAIHoldTurretState::loadPostProcess') }
}

export class TurretAIData {
  m_turnRate: number = 0
  m_pitchRate: number = 0
  m_naturalTurretAngle: number = 0
  m_naturalTurretPitch: number = 0
  m_turretFireAngleSweep: (number)[] = Array.from({ length: 3 }, () => 0)
  m_turretSweepSpeedModifier: (number)[] = Array.from({ length: 3 }, () => 0)
  m_firePitch: number = 0
  m_minPitch: number = 0
  m_groundUnitPitch: number = 0
  m_turretWeaponSlots: number = 0
  m_minIdleScanAngle: number = 0
  m_maxIdleScanAngle: number = 0
  m_minIdleScanInterval: number = 0
  m_maxIdleScanInterval: number = 0
  m_recenterTime: number = 0
  m_initiallyDisabled: boolean = false
  m_firesWhileTurning: boolean = false
  m_isAllowsPitch: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('TurretAIData::~TurretAIData') }
  static buildFieldParse(p: MultiIniFieldParse): void { return untranslated('TurretAIData::buildFieldParse') }
  static parseTurretSweep(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('TurretAIData::parseTurretSweep') }
  static parseTurretSweepSpeed(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('TurretAIData::parseTurretSweepSpeed') }
}

export class TurretAI extends Snapshot implements NotifyWeaponFiredInterface {
  m_data: TurretAIData | null = null
  m_whichTurret: WhichTurretType = 0 as WhichTurretType
  m_owner: Object | null = null
  m_turretStateMachine: TurretStateMachine | null = null
  m_angle: number = 0
  m_pitch: number = 0
  m_turretRotOrPitchSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_enableSweepUntil: number = 0
  m_victimInitialTeam: Team | null = null
  m_target: TurretTargetType = 0 as TurretTargetType
  m_continuousFireExpirationFrame: number = 0
  m_sleepUntil: number = 0
  m_playRotSound: boolean = false
  m_playPitchSound: boolean = false
  m_positiveSweep: boolean = false
  m_didFire: boolean = false
  m_enabled: boolean = false
  m_firesWhileTurning: boolean = false
  m_isForceAttacking: boolean = false
  m_targetWasSetByIdleMood: boolean = false
  constructor(owner: Object | null, data: TurretAIData | null, tur: WhichTurretType) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('TurretAI::TurretAI') }
  override destroy(): void { return untranslated('TurretAI::~TurretAI') }
  getTurretAngle(): number { return untranslated('TurretAI::getTurretAngle') }
  getTurretPitch(): number { return untranslated('TurretAI::getTurretPitch') }
  getMinPitch(): number { return untranslated('TurretAI::getMinPitch') }
  isAllowsPitch(): boolean { return untranslated('TurretAI::isAllowsPitch') }
  getTurnRate(): number { return untranslated('TurretAI::getTurnRate') }
  getNaturalTurretAngle(): number { return untranslated('TurretAI::getNaturalTurretAngle') }
  getPitchRate(): number { return untranslated('TurretAI::getPitchRate') }
  getFirePitch(): number { return untranslated('TurretAI::getFirePitch') }
  getGroundUnitPitch(): number { return untranslated('TurretAI::getGroundUnitPitch') }
  getNaturalTurretPitch(): number { return untranslated('TurretAI::getNaturalTurretPitch') }
  getTurretFireAngleSweepForWeaponSlot(slot: WeaponSlotType): number { return untranslated('TurretAI::getTurretFireAngleSweepForWeaponSlot') }
  getTurretSweepSpeedModifierForWeaponSlot(slot: WeaponSlotType): number { return untranslated('TurretAI::getTurretSweepSpeedModifierForWeaponSlot') }
  getMinIdleScanAngle(): number { return untranslated('TurretAI::getMinIdleScanAngle') }
  getMaxIdleScanAngle(): number { return untranslated('TurretAI::getMaxIdleScanAngle') }
  getMinIdleScanInterval(): number { return untranslated('TurretAI::getMinIdleScanInterval') }
  getMaxIdleScanInterval(): number { return untranslated('TurretAI::getMaxIdleScanInterval') }
  getRecenterTime(): number { return untranslated('TurretAI::getRecenterTime') }
  getOwner(): Object | null { return untranslated('TurretAI::getOwner') }
  isOwnersCurWeaponOnTurret(): boolean { return untranslated('TurretAI::isOwnersCurWeaponOnTurret') }
  isWeaponSlotOnTurret(wslot: WeaponSlotType): boolean { return untranslated('TurretAI::isWeaponSlotOnTurret') }
  isAttackingObject(): boolean { return untranslated('TurretAI::isAttackingObject') }
  isForceAttacking(): boolean { return untranslated('TurretAI::isForceAttacking') }
  setTurretTargetObject(o: Object | null, forceAttacking: boolean): void { return untranslated('TurretAI::setTurretTargetObject') }
  setTurretTargetPosition(pos: Coord3D | null): void { return untranslated('TurretAI::setTurretTargetPosition') }
  recenterTurret(): void { return untranslated('TurretAI::recenterTurret') }
  isTurretInNaturalPosition(): boolean { return untranslated('TurretAI::isTurretInNaturalPosition') }
  setTurretEnabled(enabled: boolean): void { return untranslated('TurretAI::setTurretEnabled') }
  isTurretEnabled(): boolean { return untranslated('TurretAI::isTurretEnabled') }
  isTryingToAimAtTarget(victim: Object | null): boolean { return untranslated('TurretAI::isTryingToAimAtTarget') }
  updateTurretAI(): UpdateSleepTime { return untranslated('TurretAI::updateTurretAI') }
  notifyFired(): void { return untranslated('TurretAI::notifyFired') }
  notifyNewVictimChosen(victim: Object | null): void { return untranslated('TurretAI::notifyNewVictimChosen') }
  getOriginalVictimPos(): Coord3D | null { return untranslated('TurretAI::getOriginalVictimPos') }
  isWeaponSlotOkToFire(wslot: WeaponSlotType): boolean { return untranslated('TurretAI::isWeaponSlotOkToFire') }
  friend_turnTowardsAngle(desiredAngle: number, rateModifier: number, relThresh: number): boolean { return untranslated('TurretAI::friend_turnTowardsAngle') }
  friend_turnTowardsPitch(pitch: number, rateModifier: number): boolean { return untranslated('TurretAI::friend_turnTowardsPitch') }
  friend_getPositiveSweep(): boolean { return untranslated('TurretAI::friend_getPositiveSweep') }
  friend_setPositiveSweep(b: boolean): void { return untranslated('TurretAI::friend_setPositiveSweep') }
  friend_isSweepEnabled(): boolean { return untranslated('TurretAI::friend_isSweepEnabled') }
  friend_getWhichTurret(): WhichTurretType { return untranslated('TurretAI::friend_getWhichTurret') }
  friend_isAnyWeaponInRangeOf(o: Object | null): boolean { return untranslated('TurretAI::friend_isAnyWeaponInRangeOf') }
  friend_getTurretTarget(obj: Ref<Object | null>, pos: Coord3D, clearDeadTargets?: boolean): TurretTargetType { return untranslated('TurretAI::friend_getTurretTarget') }
  friend_getTargetWasSetByIdleMood(): boolean { return untranslated('TurretAI::friend_getTargetWasSetByIdleMood') }
  friend_getVictimInitialTeam(): Team | null { return untranslated('TurretAI::friend_getVictimInitialTeam') }
  friend_checkForIdleMoodTarget(): void { return untranslated('TurretAI::friend_checkForIdleMoodTarget') }
  friend_getNextIdleMoodTargetFrame(): number { return untranslated('TurretAI::friend_getNextIdleMoodTargetFrame') }
  friend_notifyStateMachineChanged(): void { return untranslated('TurretAI::friend_notifyStateMachineChanged') }
  override crc(xfer: Xfer | null): void { return untranslated('TurretAI::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TurretAI::xfer') }
  override loadPostProcess(): void { return untranslated('TurretAI::loadPostProcess') }
  startRotOrPitchSound(): void { return untranslated('TurretAI::startRotOrPitchSound') }
  stopRotOrPitchSound(): void { return untranslated('TurretAI::stopRotOrPitchSound') }
  removeSelfAsTargeter(): void { return untranslated('TurretAI::removeSelfAsTargeter') }
}
