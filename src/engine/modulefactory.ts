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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ModuleFactory.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, ModuleType, NameKeyType, Snapshot, SubsystemInterface, Thing, Xfer, untranslated } from './all.ts'

export class ModuleFactory extends SubsystemInterface implements Snapshot {
  m_moduleTemplateMap: Map<NameKeyType, ModuleFactory_ModuleTemplate> = new Map()
  m_moduleDataList: (ModuleData | null)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ModuleFactory::~ModuleFactory') }
  override init(): void { return untranslated('ModuleFactory::init') }
  override reset(): void { return untranslated('ModuleFactory::reset') }
  override update(): void { return untranslated('ModuleFactory::update') }
  newModule(thing: Thing | null, name: string, data: ModuleData | null, type: ModuleType): Module | null { return untranslated('ModuleFactory::newModule') }
  newModuleDataFromINI(ini: INI | null, name: string, type: ModuleType, moduleTag: string): ModuleData | null { return untranslated('ModuleFactory::newModuleDataFromINI') }
  findModuleInterfaceMask(name: string, type: ModuleType): number { return untranslated('ModuleFactory::findModuleInterfaceMask') }
  crc(xfer: Xfer | null): void { return untranslated('ModuleFactory::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('ModuleFactory::xfer') }
  loadPostProcess(): void { return untranslated('ModuleFactory::loadPostProcess') }
  findModuleTemplate(name: string, type: ModuleType): ModuleFactory_ModuleTemplate | null { return untranslated('ModuleFactory::findModuleTemplate') }
  addModuleInternal(proc: ((...args: any[]) => any) | null, dataproc: ((...args: any[]) => any) | null, type: ModuleType, name: string, whichIntf: number): void { return untranslated('ModuleFactory::addModuleInternal') }
  static makeDecoratedNameKey(name: string, type: ModuleType): NameKeyType { return untranslated('ModuleFactory::makeDecoratedNameKey') }
}

export class ModuleFactory_ModuleTemplate {
  m_createProc: ((...args: any[]) => any) | null = null
  m_createDataProc: ((...args: any[]) => any) | null = null
  m_whichInterfaces: number = 0
  constructor() {  }
}
