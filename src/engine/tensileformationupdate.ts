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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/TensileFormationUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectID, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class TensileFormationUpdateModuleData extends UpdateModuleData {
  m_enabled: boolean = false
  m_crackSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('TensileFormationUpdateModuleData::buildFieldParse') }
}

export class TensileFormationUpdate extends UpdateModule {
  m_links: (TensileFormationUpdate_TensileLink)[] = Array.from({ length: 4 }, () => blank(() => new TensileFormationUpdate_TensileLink()))
  m_inertia: Coord3D = blank(() => new Coord3D())
  m_enabled: boolean = false
  m_linksInited: boolean = false
  m_motionlessCounter: number = 0
  m_life: number = 0
  m_lowestSlideElevation: number = 0
  m_crackSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('TensileFormationUpdate::TensileFormationUpdate') }
  override destroy(): void { return untranslated('TensileFormationUpdate::~TensileFormationUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('TensileFormationUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('TensileFormationUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('TensileFormationUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TensileFormationUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('TensileFormationUpdate::loadPostProcess') }
  getTensileFormationUpdateModuleData(): TensileFormationUpdateModuleData | null { return untranslated('TensileFormationUpdate::getTensileFormationUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('TensileFormationUpdate::friend_newModuleData') }
  setEnabled(enabled: boolean): void { return untranslated('TensileFormationUpdate::setEnabled') }
  override update(): UpdateSleepTime { return untranslated('TensileFormationUpdate::update') }
  propagateDislodgement(enabled: boolean): void { return untranslated('TensileFormationUpdate::propagateDislodgement') }
  initLinks(): void { return untranslated('TensileFormationUpdate::initLinks') }
}

export class TensileFormationUpdate_TensileLink {
  id: ObjectID = 0 as ObjectID
  tensor: Coord3D = blank(() => new Coord3D())
}
