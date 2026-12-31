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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/CDManager.h. Take this line away when the file is translated.

import { CD_Disk, LList, LListNode, SubsystemInterface, blank, untranslated } from './all.ts'

export class CDDriveInterface {
  destroy(): void { return untranslated('CDDriveInterface::~CDDriveInterface') }
  refreshInfo(): void { return untranslated('CDDriveInterface::refreshInfo = 0') }
  getDiskName(): string { return untranslated('CDDriveInterface::getDiskName = 0') }
  getPath(): string { return untranslated('CDDriveInterface::getPath = 0') }
  getDisk(): CD_Disk { return untranslated('CDDriveInterface::getDisk = 0') }
}

export class CDDrive extends CDDriveInterface {
  m_node: LListNode = blank(() => new LListNode())
  m_diskName: string = ''
  m_drivePath: string = ''
  m_disk: CD_Disk = 0 as CD_Disk
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CDDriveInterface>));  }
  override destroy(): void { return untranslated('CDDrive::~CDDrive') }
  override getPath(): string { return untranslated('CDDrive::getPath') }
  override getDiskName(): string { return untranslated('CDDrive::getDiskName') }
  override getDisk(): CD_Disk { return untranslated('CDDrive::getDisk') }
  override refreshInfo(): void { return untranslated('CDDrive::refreshInfo') }
  setPath(path: string | null): void { return untranslated('CDDrive::setPath') }
}

export abstract class CDManagerInterface extends SubsystemInterface {
  override destroy(): void { return untranslated('CDManagerInterface::~CDManagerInterface') }
  driveCount(): number { return untranslated('CDManagerInterface::driveCount = 0') }
  getDrive(index: number): CDDriveInterface | null { return untranslated('CDManagerInterface::getDrive = 0') }
  newDrive(path: string | null): CDDriveInterface | null { return untranslated('CDManagerInterface::newDrive = 0') }
  refreshDrives(): void { return untranslated('CDManagerInterface::refreshDrives = 0') }
  destroyAllDrives(): void { return untranslated('CDManagerInterface::destroyAllDrives = 0') }
  createDrive(): CDDriveInterface | null { return untranslated('CDManagerInterface::createDrive = 0') }
}

export class CDManager extends CDManagerInterface {
  m_drives: LList = blank(() => new LList())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CDManagerInterface>));  }
  override destroy(): void { return untranslated('CDManager::~CDManager') }
  override init(): void { return untranslated('CDManager::init') }
  override update(): void { return untranslated('CDManager::update') }
  override reset(): void { return untranslated('CDManager::reset') }
  override driveCount(): number { return untranslated('CDManager::driveCount') }
  override getDrive(index: number): CDDriveInterface | null { return untranslated('CDManager::getDrive') }
  override newDrive(path: string | null): CDDriveInterface | null { return untranslated('CDManager::newDrive') }
  override refreshDrives(): void { return untranslated('CDManager::refreshDrives') }
  override destroyAllDrives(): void { return untranslated('CDManager::destroyAllDrives') }
}

export function CreateCDManager(): CDManagerInterface | null { return untranslated('CreateCDManager') }
