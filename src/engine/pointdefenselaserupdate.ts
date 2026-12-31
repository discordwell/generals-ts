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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PointDefenseLaserUpdate.h. Take this line away when the file is translated.

import { INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateModule, UpdateSleepTime, WeaponTemplate, Xfer, untranslated } from './all.ts'

export class PointDefenseLaserUpdateModuleData extends ModuleData {
  m_weaponTemplate: WeaponTemplate | null = null
  m_primaryTargetKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_secondaryTargetKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_scanFrames: number = 0
  m_scanRange: number = 0
  m_velocityFactor: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('PointDefenseLaserUpdateModuleData::buildFieldParse') }
}

export class PointDefenseLaserUpdate extends UpdateModule {
  m_bestTargetID: ObjectID = 0 as ObjectID
  m_inRange: boolean = false
  m_nextScanFrames: number = 0
  m_nextShotAvailableInFrames: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('PointDefenseLaserUpdate::PointDefenseLaserUpdate') }
  override destroy(): void { return untranslated('PointDefenseLaserUpdate::~PointDefenseLaserUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PointDefenseLaserUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PointDefenseLaserUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PointDefenseLaserUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PointDefenseLaserUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('PointDefenseLaserUpdate::loadPostProcess') }
  getPointDefenseLaserUpdateModuleData(): PointDefenseLaserUpdateModuleData | null { return untranslated('PointDefenseLaserUpdate::getPointDefenseLaserUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('PointDefenseLaserUpdate::friend_newModuleData') }
  override onObjectCreated(): void { return untranslated('PointDefenseLaserUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('PointDefenseLaserUpdate::update') }
  scanClosestTarget(): Object | null { return untranslated('PointDefenseLaserUpdate::scanClosestTarget') }
  fireWhenReady(): void { return untranslated('PointDefenseLaserUpdate::fireWhenReady') }
}
