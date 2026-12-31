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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DockUpdate.h. Take this line away when the file is translated.

import { Coord3D, DockUpdateInterface, INI, ModuleData, MultiIniFieldParse, Object, ObjectID, type Ref, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class DockUpdateModuleData extends UpdateModuleData {
  m_numberApproachPositionsData: number = 0
  m_isAllowPassthrough: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DockUpdateModuleData::buildFieldParse') }
}

export class DockUpdate extends UpdateModule implements DockUpdateInterface {
  m_enterPosition: Coord3D = blank(() => new Coord3D())
  m_dockPosition: Coord3D = blank(() => new Coord3D())
  m_exitPosition: Coord3D = blank(() => new Coord3D())
  m_numberApproachPositions: number = 0
  m_numberApproachPositionBones: number = 0
  m_positionsLoaded: boolean = false
  m_approachPositions: (Coord3D)[] = []
  m_approachPositionOwners: (ObjectID)[] = []
  m_approachPositionReached: (boolean)[] = []
  m_activeDocker: ObjectID = 0 as ObjectID
  m_dockerInside: boolean = false
  m_dockCrippled: boolean = false
  m_dockOpen: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('DockUpdate::DockUpdate') }
  override destroy(): void { return untranslated('DockUpdate::~DockUpdate') }
  override crc(xfer: Xfer | null): void { return untranslated('DockUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DockUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('DockUpdate::loadPostProcess') }
  getDockUpdateModuleData(): DockUpdateModuleData | null { return untranslated('DockUpdate::getDockUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DockUpdate::friend_newModuleData') }
  isClearToApproach(docker: Object | null): boolean { return untranslated('DockUpdate::isClearToApproach') }
  reserveApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean { return untranslated('DockUpdate::reserveApproachPosition') }
  advanceApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean { return untranslated('DockUpdate::advanceApproachPosition') }
  isClearToEnter(docker: Object | null): boolean { return untranslated('DockUpdate::isClearToEnter') }
  isClearToAdvance(docker: Object | null, dockerIndex: number): boolean { return untranslated('DockUpdate::isClearToAdvance') }
  getEnterPosition(docker: Object | null, position: Coord3D | null): void { return untranslated('DockUpdate::getEnterPosition') }
  getDockPosition(docker: Object | null, position: Coord3D | null): void { return untranslated('DockUpdate::getDockPosition') }
  getExitPosition(docker: Object | null, position: Coord3D | null): void { return untranslated('DockUpdate::getExitPosition') }
  onApproachReached(docker: Object | null): void { return untranslated('DockUpdate::onApproachReached') }
  onEnterReached(docker: Object | null): void { return untranslated('DockUpdate::onEnterReached') }
  onDockReached(docker: Object | null): void { return untranslated('DockUpdate::onDockReached') }
  onExitReached(docker: Object | null): void { return untranslated('DockUpdate::onExitReached') }
  cancelDock(docker: Object | null): void { return untranslated('DockUpdate::cancelDock') }
  isDockOpen(): boolean { return untranslated('DockUpdate::isDockOpen') }
  setDockOpen(open: boolean): void { return untranslated('DockUpdate::setDockOpen') }
  isAllowPassthroughType(): boolean { return untranslated('DockUpdate::isAllowPassthroughType') }
  isRallyPointAfterDockType(): boolean { return untranslated('DockUpdate::isRallyPointAfterDockType') }
  setDockCrippled(setting: boolean): void { return untranslated('DockUpdate::setDockCrippled') }
  override update(): UpdateSleepTime { return untranslated('DockUpdate::update') }
  loadDockPositions(): void { return untranslated('DockUpdate::loadDockPositions') }
  computeApproachPosition(positionIndex: number, forWhom: Object | null): Coord3D { return untranslated('DockUpdate::computeApproachPosition') }
  action(docker: Object | null, drone?: Object | null): boolean { return untranslated('DockUpdateInterface::action = 0') }
}
