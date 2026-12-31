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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ObjectTypes.h. Take this line away when the file is translated.

import { Player, Snapshot, ThingTemplate, Xfer, untranslated } from './all.ts'

export class ObjectTypes extends Snapshot {
  m_listName: string = ''
  m_objectTypes: (string)[] = []
  /** The C++ has two: () and (const AsciiString &) */
  constructor(listName: string = '') { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); this.m_listName = listName }
  override destroy(): void { return untranslated('ObjectTypes::~ObjectTypes') }
  override crc(xfer: Xfer | null): void { return untranslated('ObjectTypes::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ObjectTypes::xfer') }
  override loadPostProcess(): void { return untranslated('ObjectTypes::loadPostProcess') }
  addObjectType(objectType: string): void { return untranslated('ObjectTypes::addObjectType') }
  removeObjectType(objectType: string): void { return untranslated('ObjectTypes::removeObjectType') }
  getListName(): string { return untranslated('ObjectTypes::getListName') }
  setListName(listName: string): void { return untranslated('ObjectTypes::setListName') }
  isInSet(objectType: string): boolean { return untranslated('ObjectTypes::isInSet') }
  isInSet_ThingTemplate(objectType: ThingTemplate | null): boolean { return untranslated('ObjectTypes::isInSet(const ThingTemplate *)') }
  getListSize(): number { return untranslated('ObjectTypes::getListSize') }
  getNthInList(index: number): string { return untranslated('ObjectTypes::getNthInList') }
  prepForPlayerCounting(templates: (ThingTemplate | null)[], counts: (number)[]): number { return untranslated('ObjectTypes::prepForPlayerCounting') }
  canBuildAny(player: Player | null): boolean { return untranslated('ObjectTypes::canBuildAny') }
}
