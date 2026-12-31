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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FireWeaponCollide.h. Take this line away when the file is translated.

import { CollideModule, CollideModuleData, Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectStatusMaskType, Thing, Weapon, WeaponTemplate, Xfer, untranslated } from './all.ts'

export class FireWeaponCollideModuleData extends CollideModuleData {
  m_collideWeaponTemplate: WeaponTemplate | null = null
  m_requiredStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_forbiddenStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_fireOnce: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CollideModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FireWeaponCollideModuleData::buildFieldParse') }
}

export class FireWeaponCollide extends CollideModule {
  m_collideWeapon: Weapon | null = null
  m_everFired: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CollideModule>)); untranslated('FireWeaponCollide::FireWeaponCollide') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FireWeaponCollide::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FireWeaponCollide::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FireWeaponCollide::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FireWeaponCollide::xfer') }
  override loadPostProcess(): void { return untranslated('FireWeaponCollide::loadPostProcess') }
  getFireWeaponCollideModuleData(): FireWeaponCollideModuleData | null { return untranslated('FireWeaponCollide::getFireWeaponCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FireWeaponCollide::friend_newModuleData') }
  override destroy(): void { return untranslated('FireWeaponCollide::~FireWeaponCollide') }
  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('FireWeaponCollide::onCollide') }
  shouldFireWeapon(): boolean { return untranslated('FireWeaponCollide::shouldFireWeapon') }
}
