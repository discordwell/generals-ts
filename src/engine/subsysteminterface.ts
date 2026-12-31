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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/SubsystemInterface.h. Take this line away when the file is translated.

import { Xfer, untranslated } from './all.ts'

export class SubsystemInterface {
  m_name: string = ''
  constructor() {  }
  destroy(): void { return untranslated('SubsystemInterface::~SubsystemInterface') }
  init(): void { return untranslated('SubsystemInterface::init = 0') }
  postProcessLoad(): void { return untranslated('SubsystemInterface::postProcessLoad') }
  reset(): void { return untranslated('SubsystemInterface::reset = 0') }
  update(): void { return untranslated('SubsystemInterface::update = 0') }
  draw(): void { return untranslated('SubsystemInterface::draw') }
  UPDATE(): void { return untranslated('SubsystemInterface::UPDATE') }
  DRAW(): void { return untranslated('SubsystemInterface::DRAW') }
  getName(): string { return untranslated('SubsystemInterface::getName') }
  setName(name: string): void { return untranslated('SubsystemInterface::setName') }
}

export class SubsystemInterfaceList {
  m_subsystems: (SubsystemInterface | null)[] = []
  m_allSubsystems: (SubsystemInterface | null)[] = []
  constructor() {  }
  destroy(): void { return untranslated('SubsystemInterfaceList::~SubsystemInterfaceList') }
  initSubsystem(sys: SubsystemInterface | null, path1: string | null, path2: string | null, dirpath: string | null, pXfer: Xfer | null, name?: string): void { return untranslated('SubsystemInterfaceList::initSubsystem') }
  addSubsystem(sys: SubsystemInterface | null): void { return untranslated('SubsystemInterfaceList::addSubsystem') }
  removeSubsystem(sys: SubsystemInterface | null): void { return untranslated('SubsystemInterfaceList::removeSubsystem') }
  postProcessLoadAll(): void { return untranslated('SubsystemInterfaceList::postProcessLoadAll') }
  resetAll(): void { return untranslated('SubsystemInterfaceList::resetAll') }
  shutdownAll(): void { return untranslated('SubsystemInterfaceList::shutdownAll') }
}
