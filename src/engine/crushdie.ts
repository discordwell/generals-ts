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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CrushDie.h. Take this line away when the file is translated.

import { type AudioEventRTS, DamageInfo, DieModule, DieModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, Xfer, untranslated } from './all.ts'

export class CrushDieModuleData extends DieModuleData {
  m_crushSounds: (AudioEventRTS)[] = Array.from({ length: 4 }, () => null as unknown as AudioEventRTS)
  m_crushSoundPercent: (number)[] = Array.from({ length: 4 }, () => 0)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DieModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CrushDieModuleData::buildFieldParse') }
}

export class CrushDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DieModule>)); untranslated('CrushDie::CrushDie') }
  override destroy(): void { return untranslated('CrushDie::~CrushDie') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CrushDie::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CrushDie::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CrushDie::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CrushDie::xfer') }
  override loadPostProcess(): void { return untranslated('CrushDie::loadPostProcess') }
  getCrushDieModuleData(): CrushDieModuleData | null { return untranslated('CrushDie::getCrushDieModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CrushDie::friend_newModuleData') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('CrushDie::onDie') }
}
