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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ToppleUpdate.h. Take this line away when the file is translated.

import { CollideModuleInterface, Coord3D, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, ToppleUpdate_ToppleState, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class ToppleUpdateModuleData extends UpdateModuleData {
  m_toppleFX: FXList | null = null
  m_bounceFX: FXList | null = null
  m_stumpName: string = ''
  m_initialVelocityPercent: number = 0
  m_initialAccelPercent: number = 0
  m_bounceVelocityPercent: number = 0
  m_killWhenToppled: boolean = false
  m_killWhenStartToppled: boolean = false
  m_killStumpWhenToppled: boolean = false
  m_toppleLeftOrRightOnly: boolean = false
  m_reorientToppledRubble: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ToppleUpdateModuleData::buildFieldParse') }
}

export class ToppleUpdate extends UpdateModule implements CollideModuleInterface {
  m_angularVelocity: number = 0
  m_angularAcceleration: number = 0
  m_toppleDirection: Coord3D = blank(() => new Coord3D())
  m_toppleState: ToppleUpdate_ToppleState = 0 as ToppleUpdate_ToppleState
  m_angularAccumulation: number = 0
  m_angleDeltaX: number = 0
  m_numAngleDeltaX: number = 0
  m_doBounceFX: boolean = false
  m_options: number = 0
  m_stumpID: ObjectID = 0 as ObjectID
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('ToppleUpdate::ToppleUpdate') }
  override destroy(): void { return untranslated('ToppleUpdate::~ToppleUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ToppleUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ToppleUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ToppleUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ToppleUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('ToppleUpdate::loadPostProcess') }
  getToppleUpdateModuleData(): ToppleUpdateModuleData | null { return untranslated('ToppleUpdate::getToppleUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ToppleUpdate::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('ToppleUpdate::getInterfaceMask') }
  override getCollide(): CollideModuleInterface | null { return untranslated('ToppleUpdate::getCollide') }
  applyTopplingForce(toppleDirection: Coord3D | null, toppleSpeed: number, options: number): void { return untranslated('ToppleUpdate::applyTopplingForce') }
  isAbleToBeToppled(): boolean { return untranslated('ToppleUpdate::isAbleToBeToppled') }
  override update(): UpdateSleepTime { return untranslated('ToppleUpdate::update') }
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('ToppleUpdate::onCollide') }
  wouldLikeToCollideWith(other: Object | null): boolean { return untranslated('ToppleUpdate::wouldLikeToCollideWith') }
  isHijackedVehicleCrateCollide(): boolean { return untranslated('ToppleUpdate::isHijackedVehicleCrateCollide') }
  isCarBombCrateCollide(): boolean { return untranslated('ToppleUpdate::isCarBombCrateCollide') }
  isRailroad(): boolean { return untranslated('ToppleUpdate::isRailroad') }
  isSalvageCrateCollide(): boolean { return untranslated('ToppleUpdate::isSalvageCrateCollide') }
  isSabotageBuildingCrateCollide(): boolean { return untranslated('ToppleUpdate::isSabotageBuildingCrateCollide') }
}
