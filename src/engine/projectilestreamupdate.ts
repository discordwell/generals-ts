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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ProjectileStreamUpdate.h. Take this line away when the file is translated.

import { Coord3D, Module, ModuleData, NameKeyType, ObjectID, type Ref, Thing, UpdateModule, UpdateSleepTime, Vector3, Xfer, blank, untranslated } from './all.ts'

export class ProjectileStreamUpdate extends UpdateModule {
  m_projectileIDs: (ObjectID)[] = Array.from({ length: 20 }, () => 0 as ObjectID)
  m_nextFreeIndex: number = 0
  m_firstValidIndex: number = 0
  m_owningObject: ObjectID = 0 as ObjectID
  m_targetObject: ObjectID = 0 as ObjectID
  m_targetPosition: Coord3D = blank(() => new Coord3D())
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('ProjectileStreamUpdate::ProjectileStreamUpdate') }
  override destroy(): void { return untranslated('ProjectileStreamUpdate::~ProjectileStreamUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ProjectileStreamUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ProjectileStreamUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ProjectileStreamUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ProjectileStreamUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('ProjectileStreamUpdate::loadPostProcess') }
  addProjectile(sourceID: ObjectID, newID: ObjectID, victimID: ObjectID, victimPos: Coord3D | null): void { return untranslated('ProjectileStreamUpdate::addProjectile') }
  getAllPoints(points: Vector3 | null, count: Ref<number> | null): void { return untranslated('ProjectileStreamUpdate::getAllPoints') }
  setPosition(newPosition: Coord3D | null): void { return untranslated('ProjectileStreamUpdate::setPosition') }
  override update(): UpdateSleepTime { return untranslated('ProjectileStreamUpdate::update') }
  cullFrontOfList(): void { return untranslated('ProjectileStreamUpdate::cullFrontOfList') }
  considerDying(): boolean { return untranslated('ProjectileStreamUpdate::considerDying') }
}
