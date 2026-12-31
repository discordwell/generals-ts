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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpecialPowerModule.h. Take this line away when the file is translated.

import { type AudioEventRTS, BehaviorModule, BehaviorModuleData, Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ScienceType, SpecialPowerTemplate, Thing, ThingTemplate, Waypoint, Xfer, untranslated } from './all.ts'

export class SpecialPowerModuleInterface {
  isModuleForPower(specialPowerTemplate: SpecialPowerTemplate | null): boolean { return untranslated('SpecialPowerModuleInterface::isModuleForPower = 0') }
  isReady(): boolean { return untranslated('SpecialPowerModuleInterface::isReady = 0') }
  getPercentReady(): number { return untranslated('SpecialPowerModuleInterface::getPercentReady = 0') }
  getReadyFrame(): number { return untranslated('SpecialPowerModuleInterface::getReadyFrame = 0') }
  getPowerName(): string { return untranslated('SpecialPowerModuleInterface::getPowerName = 0') }
  getSpecialPowerTemplate(): SpecialPowerTemplate | null { return untranslated('SpecialPowerModuleInterface::getSpecialPowerTemplate = 0') }
  getRequiredScience(): ScienceType { return untranslated('SpecialPowerModuleInterface::getRequiredScience = 0') }
  onSpecialPowerCreation(): void { return untranslated('SpecialPowerModuleInterface::onSpecialPowerCreation = 0') }
  setReadyFrame(frame: number): void { return untranslated('SpecialPowerModuleInterface::setReadyFrame = 0') }
  pauseCountdown(pause: boolean): void { return untranslated('SpecialPowerModuleInterface::pauseCountdown = 0') }
  doSpecialPower(commandOptions: number): void { return untranslated('SpecialPowerModuleInterface::doSpecialPower = 0') }
  doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void { return untranslated('SpecialPowerModuleInterface::doSpecialPowerAtObject = 0') }
  doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void { return untranslated('SpecialPowerModuleInterface::doSpecialPowerAtLocation = 0') }
  doSpecialPowerUsingWaypoints(way: Waypoint | null, commandOptions: number): void { return untranslated('SpecialPowerModuleInterface::doSpecialPowerUsingWaypoints = 0') }
  markSpecialPowerTriggered(location: Coord3D | null): void { return untranslated('SpecialPowerModuleInterface::markSpecialPowerTriggered = 0') }
  startPowerRecharge(): void { return untranslated('SpecialPowerModuleInterface::startPowerRecharge = 0') }
  getInitiateSound(): AudioEventRTS { return untranslated('SpecialPowerModuleInterface::getInitiateSound = 0') }
  isScriptOnly(): boolean { return untranslated('SpecialPowerModuleInterface::isScriptOnly = 0') }
  getReferenceThingTemplate(): ThingTemplate | null { return untranslated('SpecialPowerModuleInterface::getReferenceThingTemplate = 0') }
}

export class SpecialPowerModuleData extends BehaviorModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_initiateSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_updateModuleStartsAttack: boolean = false
  m_startsPaused: boolean = false
  m_scriptedSpecialPowerOnly: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpecialPowerModuleData::buildFieldParse') }
}

export class SpecialPowerModule extends BehaviorModule implements SpecialPowerModuleInterface {
  m_availableOnFrame: number = 0
  m_pausedCount: number = 0
  m_pausedOnFrame: number = 0
  m_pausedPercent: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('SpecialPowerModule::SpecialPowerModule') }
  override destroy(): void { return untranslated('SpecialPowerModule::~SpecialPowerModule') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpecialPowerModule::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpecialPowerModule::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpecialPowerModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpecialPowerModule::xfer') }
  override loadPostProcess(): void { return untranslated('SpecialPowerModule::loadPostProcess') }
  getSpecialPowerModuleData(): SpecialPowerModuleData | null { return untranslated('SpecialPowerModule::getSpecialPowerModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpecialPowerModule::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('SpecialPowerModule::getInterfaceMask') }
  override getSpecialPower(): SpecialPowerModuleInterface | null { return untranslated('SpecialPowerModule::getSpecialPower') }
  isModuleForPower(specialPowerTemplate: SpecialPowerTemplate | null): boolean { return untranslated('SpecialPowerModule::isModuleForPower') }
  isReady(): boolean { return untranslated('SpecialPowerModule::isReady') }
  getPercentReady(): number { return untranslated('SpecialPowerModule::getPercentReady') }
  getReadyFrame(): number { return untranslated('SpecialPowerModule::getReadyFrame') }
  getPowerName(): string { return untranslated('SpecialPowerModule::getPowerName') }
  syncReadyFrameToStatusQuo(): void { return untranslated('SpecialPowerModule::syncReadyFrameToStatusQuo') }
  getSpecialPowerTemplate(): SpecialPowerTemplate | null { return untranslated('SpecialPowerModule::getSpecialPowerTemplate') }
  getRequiredScience(): ScienceType { return untranslated('SpecialPowerModule::getRequiredScience') }
  onSpecialPowerCreation(): void { return untranslated('SpecialPowerModule::onSpecialPowerCreation') }
  setReadyFrame(frame: number): void { return untranslated('SpecialPowerModule::setReadyFrame') }
  pauseCountdown(pause: boolean): void { return untranslated('SpecialPowerModule::pauseCountdown') }
  doSpecialPower(commandOptions: number): void { return untranslated('SpecialPowerModule::doSpecialPower') }
  doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void { return untranslated('SpecialPowerModule::doSpecialPowerAtObject') }
  doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void { return untranslated('SpecialPowerModule::doSpecialPowerAtLocation') }
  doSpecialPowerUsingWaypoints(way: Waypoint | null, commandOptions: number): void { return untranslated('SpecialPowerModule::doSpecialPowerUsingWaypoints') }
  markSpecialPowerTriggered(location: Coord3D | null): void { return untranslated('SpecialPowerModule::markSpecialPowerTriggered') }
  startPowerRecharge(): void { return untranslated('SpecialPowerModule::startPowerRecharge') }
  getInitiateSound(): AudioEventRTS { return untranslated('SpecialPowerModule::getInitiateSound') }
  isScriptOnly(): boolean { return untranslated('SpecialPowerModule::isScriptOnly') }
  getReferenceThingTemplate(): ThingTemplate | null { return untranslated('SpecialPowerModule::getReferenceThingTemplate') }
  initiateIntentToDoSpecialPower(targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('SpecialPowerModule::initiateIntentToDoSpecialPower') }
  triggerSpecialPower(location: Coord3D | null): void { return untranslated('SpecialPowerModule::triggerSpecialPower') }
  createViewObject(location: Coord3D | null): void { return untranslated('SpecialPowerModule::createViewObject') }
  resolveSpecialPower(): void { return untranslated('SpecialPowerModule::resolveSpecialPower') }
  aboutToDoSpecialPower(location: Coord3D | null): void { return untranslated('SpecialPowerModule::aboutToDoSpecialPower') }
}
