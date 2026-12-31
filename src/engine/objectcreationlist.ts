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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ObjectCreationList.h. Take this line away when the file is translated.

import { type Bool, Coord3D, INI, NameKeyType, Object, type Real, SubsystemInterface, type UnsignedInt, untranslated } from './all.ts'

export class ObjectCreationNugget {
  constructor() {  }
  destroy(): void { return untranslated('ObjectCreationNugget::~ObjectCreationNugget') }
  create(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: number, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationNugget::create = 0') }
  create_Object_Object_UnsignedInt(primary: Object | null, secondary: Object | null, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationNugget::create(const Object *, const Object *, UnsignedInt)') }
  create_Object_Coord3D_Coord3D_Bool_UnsignedInt(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, createOwner: boolean, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationNugget::create(const Object *, const Coord3D *, const Coord3D *, Bool, UnsignedInt)') }
}

export class ObjectCreationList {
  m_nuggets: (ObjectCreationNugget | null)[] = []
  clear(): void { return untranslated('ObjectCreationList::clear') }
  addObjectCreationNugget(nugget: ObjectCreationNugget | null): void { return untranslated('ObjectCreationList::addObjectCreationNugget') }
  static create(ocl: ObjectCreationList | null, primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, createOwner: boolean, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationList::create') }
  static create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(ocl: ObjectCreationList | null, primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: number, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationList::create(const ObjectCreationList *, const Object *, const Coord3D *, const Coord3D *, Real, UnsignedInt)') }
  static create_ObjectCreationList_Object_Object_UnsignedInt(ocl: ObjectCreationList | null, primary: Object | null, secondary: Object | null, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationList::create(const ObjectCreationList *, const Object *, const Object *, UnsignedInt)') }
  createInternal(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, createOwner: boolean, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationList::createInternal') }
  createInternal_Object_Coord3D_Coord3D_Real_UnsignedInt(primaryObj: Object | null, primary: Coord3D | null, secondary: Coord3D | null, angle: number, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationList::createInternal(const Object *, const Coord3D *, const Coord3D *, Real, UnsignedInt)') }
  createInternal_Object_Object_UnsignedInt(primary: Object | null, secondary: Object | null, lifetimeFrames?: number): Object | null { return untranslated('ObjectCreationList::createInternal(const Object *, const Object *, UnsignedInt)') }
}

export class ObjectCreationListStore extends SubsystemInterface {
  m_ocls: Map<NameKeyType, ObjectCreationList> = new Map()
  m_nuggets: (ObjectCreationNugget | null)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ObjectCreationListStore::~ObjectCreationListStore') }
  override init(): void { return untranslated('ObjectCreationListStore::init') }
  override reset(): void { return untranslated('ObjectCreationListStore::reset') }
  override update(): void { return untranslated('ObjectCreationListStore::update') }
  findObjectCreationList(name: string | null): ObjectCreationList | null { return untranslated('ObjectCreationListStore::findObjectCreationList') }
  static parseObjectCreationListDefinition(ini: INI | null): void { return untranslated('ObjectCreationListStore::parseObjectCreationListDefinition') }
  addObjectCreationNugget(nugget: ObjectCreationNugget | null): void { return untranslated('ObjectCreationListStore::addObjectCreationNugget') }
}
