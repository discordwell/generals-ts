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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Module/SwayClientUpdate.h. Take this line away when the file is translated.

import { ClientUpdateModule, Module, ModuleData, NameKeyType, Thing, Xfer, untranslated } from './all.ts'

export class SwayClientUpdate extends ClientUpdateModule {
  m_curValue: number = 0
  m_curAngle: number = 0
  m_curDelta: number = 0
  m_curAngleLimit: number = 0
  m_leanAngle: number = 0
  m_curVersion: number = 0
  m_swaying: boolean = false
  m_unused: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ClientUpdateModule>)); untranslated('SwayClientUpdate::SwayClientUpdate') }
  override destroy(): void { return untranslated('SwayClientUpdate::~SwayClientUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SwayClientUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SwayClientUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SwayClientUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SwayClientUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SwayClientUpdate::loadPostProcess') }
  override clientUpdate(): void { return untranslated('SwayClientUpdate::clientUpdate') }
  stopSway(): void { return untranslated('SwayClientUpdate::stopSway') }
  updateSway(): void { return untranslated('SwayClientUpdate::updateSway') }
}
