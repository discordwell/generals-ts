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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/FXList.h. Take this line away when the file is translated.

import { Coord3D, INI, Matrix3D, NameKeyType, Object, type Real, SubsystemInterface, untranslated } from './all.ts'

export class FXNugget {
  constructor() {  }
  destroy(): void { return untranslated('FXNugget::~FXNugget') }
  doFXPos(primary: Coord3D | null, primaryMtx?: Matrix3D | null, primarySpeed?: number, secondary?: Coord3D | null, overrideRadius?: number): void { return untranslated('FXNugget::doFXPos = 0') }
  doFXObj(primary: Object | null, secondary?: Object | null): void { return untranslated('FXNugget::doFXObj') }
}

export class FXList {
  m_nuggets: (FXNugget | null)[] = []
  constructor() {  }
  destroy(): void { return untranslated('FXList::~FXList') }
  clear(): void { return untranslated('FXList::clear') }
  addFXNugget(fxn: FXNugget | null): void { return untranslated('FXList::addFXNugget') }
  static doFXPos(fx: FXList | null, primary: Coord3D | null, primaryMtx?: Matrix3D | null, primarySpeed?: number, secondary?: Coord3D | null, overrideRadius?: number): void { return untranslated('FXList::doFXPos') }
  static doFXObj(fx: FXList | null, primary: Object | null, secondary?: Object | null): void { return untranslated('FXList::doFXObj') }
  doFXPos_Coord3D_Matrix3D_Real_Coord3D_Real(primary: Coord3D | null, primaryMtx?: Matrix3D | null, primarySpeed?: number, secondary?: Coord3D | null, overrideRadius?: number): void { return untranslated('FXList::doFXPos(const Coord3D *, const Matrix3D *, const Real, const Coord3D *, const Real)') }
  doFXObj_Object_Object(primary: Object | null, secondary?: Object | null): void { return untranslated('FXList::doFXObj(const Object *, const Object *)') }
}

export class FXListStore extends SubsystemInterface {
  m_fxmap: Map<NameKeyType, FXList> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('FXListStore::~FXListStore') }
  override init(): void { return untranslated('FXListStore::init') }
  override reset(): void { return untranslated('FXListStore::reset') }
  override update(): void { return untranslated('FXListStore::update') }
  findFXList(name: string | null): FXList | null { return untranslated('FXListStore::findFXList') }
  static parseFXListDefinition(ini: INI | null): void { return untranslated('FXListStore::parseFXListDefinition') }
}
