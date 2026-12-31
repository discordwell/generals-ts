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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ClientUpdateModule.h. Take this line away when the file is translated.

import { DrawableModule, ModuleData, ModuleType, Thing, untranslated } from './all.ts'

export class ClientUpdateModule extends DrawableModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DrawableModule>)); untranslated('ClientUpdateModule::ClientUpdateModule') }
  override destroy(): void { return untranslated('ClientUpdateModule::~ClientUpdateModule') }
  static getModuleType(): ModuleType { return untranslated('ClientUpdateModule::getModuleType') }
  static getInterfaceMask(): number { return untranslated('ClientUpdateModule::getInterfaceMask') }
  clientUpdate(): void { return untranslated('ClientUpdateModule::clientUpdate = 0') }
}
