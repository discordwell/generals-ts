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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PreorderCreate.h. Take this line away when the file is translated.

import { CreateModule, Module, ModuleData, NameKeyType, Thing, Xfer, untranslated } from './all.ts'

export class PreorderCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CreateModule>)); untranslated('PreorderCreate::PreorderCreate') }
  override destroy(): void { return untranslated('PreorderCreate::~PreorderCreate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PreorderCreate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PreorderCreate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PreorderCreate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PreorderCreate::xfer') }
  override loadPostProcess(): void { return untranslated('PreorderCreate::loadPostProcess') }
  override onCreate(): void { return untranslated('PreorderCreate::onCreate') }
  override onBuildComplete(): void { return untranslated('PreorderCreate::onBuildComplete') }
}
