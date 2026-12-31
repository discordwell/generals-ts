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

// Translated to TypeScript and changed: ClientUpdateModule.h.

import { DrawableModule, type ModuleData, ModuleInterfaceType, ModuleType, type Thing } from './all.ts'

/** DRAWABLE CLIENT UPDATE MODULE base class. Its data is a plain ModuleData, which the C++ also calls ClientUpdateModuleData. */
export abstract class ClientUpdateModule extends DrawableModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }
  static getModuleType(): ModuleType { return ModuleType.MODULETYPE_CLIENT_UPDATE }
  static getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_CLIENT_UPDATE }
  abstract clientUpdate(): void
}
