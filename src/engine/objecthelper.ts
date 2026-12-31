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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ObjectHelper.h. Take this line away when the file is translated.

import { ModuleData, Thing, UpdateModule, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class ObjectHelper extends UpdateModule {
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('ObjectHelper::ObjectHelper') }
  override destroy(): void { return untranslated('ObjectHelper::~ObjectHelper') }
  override crc(xfer: Xfer | null): void { return untranslated('ObjectHelper::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ObjectHelper::xfer') }
  override loadPostProcess(): void { return untranslated('ObjectHelper::loadPostProcess') }
  override update(): UpdateSleepTime { return untranslated('ObjectHelper::update = 0') }
  sleepUntil(when: number): void { return untranslated('ObjectHelper::sleepUntil') }
}
