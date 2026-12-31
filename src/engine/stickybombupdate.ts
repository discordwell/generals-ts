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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StickyBombUpdate.h. Take this line away when the file is translated.

import { Coord3D, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponTemplate, Xfer, untranslated } from './all.ts'

export class StickyBombUpdateModuleData extends UpdateModuleData {
  m_attachToBone: string = ''
  m_offsetZ: number = 0
  m_geometryBasedDamageWeaponTemplate: WeaponTemplate | null = null
  m_geometryBasedDamageFX: FXList | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('StickyBombUpdateModuleData::buildFieldParse') }
}

export class StickyBombUpdate extends UpdateModule {
  m_targetID: ObjectID = 0 as ObjectID
  m_dieFrame: number = 0
  m_nextPingFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('StickyBombUpdate::StickyBombUpdate') }
  override destroy(): void { return untranslated('StickyBombUpdate::~StickyBombUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StickyBombUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StickyBombUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StickyBombUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StickyBombUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('StickyBombUpdate::loadPostProcess') }
  getStickyBombUpdateModuleData(): StickyBombUpdateModuleData | null { return untranslated('StickyBombUpdate::getStickyBombUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StickyBombUpdate::friend_newModuleData') }
  override onObjectCreated(): void { return untranslated('StickyBombUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('StickyBombUpdate::update') }
  initStickyBomb(object: Object | null, bomber: Object | null, specificPos?: Coord3D | null): void { return untranslated('StickyBombUpdate::initStickyBomb') }
  detonate(): void { return untranslated('StickyBombUpdate::detonate') }
  isTimedBomb(): boolean { return untranslated('StickyBombUpdate::isTimedBomb') }
  getDetonationFrame(): number { return untranslated('StickyBombUpdate::getDetonationFrame') }
  getTargetObject(): Object | null { return untranslated('StickyBombUpdate::getTargetObject') }
  setTargetObject(obj: Object | null): void { return untranslated('StickyBombUpdate::setTargetObject') }
}
