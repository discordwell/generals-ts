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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BridgeScaffoldBehavior.h. Take this line away when the file is translated.

import { Coord3D, Module, ModuleData, NameKeyType, Object, ScaffoldTargetMotion, Thing, UpdateModule, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class BridgeScaffoldBehaviorInterface {
  setPositions(createPos: Coord3D | null, riseToPos: Coord3D | null, buildPos: Coord3D | null): void { return untranslated('BridgeScaffoldBehaviorInterface::setPositions = 0') }
  setMotion(targetMotion: ScaffoldTargetMotion): void { return untranslated('BridgeScaffoldBehaviorInterface::setMotion = 0') }
  getCurrentMotion(): ScaffoldTargetMotion { return untranslated('BridgeScaffoldBehaviorInterface::getCurrentMotion = 0') }
  reverseMotion(): void { return untranslated('BridgeScaffoldBehaviorInterface::reverseMotion = 0') }
  setLateralSpeed(lateralSpeed: number): void { return untranslated('BridgeScaffoldBehaviorInterface::setLateralSpeed = 0') }
  setVerticalSpeed(verticalSpeed: number): void { return untranslated('BridgeScaffoldBehaviorInterface::setVerticalSpeed = 0') }
}

export class BridgeScaffoldBehavior extends UpdateModule implements BridgeScaffoldBehaviorInterface {
  m_targetMotion: ScaffoldTargetMotion = 0 as ScaffoldTargetMotion
  m_createPos: Coord3D = blank(() => new Coord3D())
  m_riseToPos: Coord3D = blank(() => new Coord3D())
  m_buildPos: Coord3D = blank(() => new Coord3D())
  m_lateralSpeed: number = 0
  m_verticalSpeed: number = 0
  m_targetPos: Coord3D = blank(() => new Coord3D())
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('BridgeScaffoldBehavior::BridgeScaffoldBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BridgeScaffoldBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BridgeScaffoldBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BridgeScaffoldBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BridgeScaffoldBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('BridgeScaffoldBehavior::loadPostProcess') }
  override destroy(): void { return untranslated('BridgeScaffoldBehavior::~BridgeScaffoldBehavior') }
  override getBridgeScaffoldBehaviorInterface(): BridgeScaffoldBehaviorInterface | null { return untranslated('BridgeScaffoldBehavior::getBridgeScaffoldBehaviorInterface') }
  override update(): UpdateSleepTime { return untranslated('BridgeScaffoldBehavior::update') }
  setPositions(createPos: Coord3D | null, riseToPos: Coord3D | null, buildPos: Coord3D | null): void { return untranslated('BridgeScaffoldBehavior::setPositions') }
  setMotion(targetMotion: ScaffoldTargetMotion): void { return untranslated('BridgeScaffoldBehavior::setMotion') }
  getCurrentMotion(): ScaffoldTargetMotion { return untranslated('BridgeScaffoldBehavior::getCurrentMotion') }
  reverseMotion(): void { return untranslated('BridgeScaffoldBehavior::reverseMotion') }
  setLateralSpeed(lateralSpeed: number): void { return untranslated('BridgeScaffoldBehavior::setLateralSpeed') }
  setVerticalSpeed(verticalSpeed: number): void { return untranslated('BridgeScaffoldBehavior::setVerticalSpeed') }
  static getBridgeScaffoldBehaviorInterfaceFromObject(obj: Object | null): BridgeScaffoldBehaviorInterface | null { return untranslated('BridgeScaffoldBehavior::getBridgeScaffoldBehaviorInterfaceFromObject') }
  doVerticalMotion(): void { return untranslated('BridgeScaffoldBehavior::doVerticalMotion') }
  doLateralmotion(): void { return untranslated('BridgeScaffoldBehavior::doLateralmotion') }
}
