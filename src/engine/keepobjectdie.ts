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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/KeepObjectDie.h. Take this line away when the file is translated.

import { DamageInfo, DieModule, Module, ModuleData, NameKeyType, Thing, Xfer, untranslated } from './all.ts'

export class KeepObjectDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DieModule>)); untranslated('KeepObjectDie::KeepObjectDie') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('KeepObjectDie::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('KeepObjectDie::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('KeepObjectDie::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('KeepObjectDie::xfer') }
  override loadPostProcess(): void { return untranslated('KeepObjectDie::loadPostProcess') }
  override destroy(): void { return untranslated('KeepObjectDie::~KeepObjectDie') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('KeepObjectDie::onDie') }
}
