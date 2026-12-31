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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/DamageFX.h. Take this line away when the file is translated.

import { DamageType, FXList, type FieldParse, INI, NameKeyType, Object, SubsystemInterface, blank, untranslated } from './all.ts'

export class DamageFX {
  m_dfx: ((DamageFX_DFX)[])[] = Array.from({ length: 38 }, () => Array.from({ length: 4 }, () => blank(() => new DamageFX_DFX())))
  constructor() {  }
  clear(): void { return untranslated('DamageFX::clear') }
  doDamageFX(t: DamageType, damageAmount: number, source: Object | null, victim: Object | null): void { return untranslated('DamageFX::doDamageFX') }
  getDamageFXThrottleTime(t: DamageType, source: Object | null): number { return untranslated('DamageFX::getDamageFXThrottleTime') }
  getFieldParse(): FieldParse | null { return untranslated('DamageFX::getFieldParse') }
  getDamageFXList(t: DamageType, damageAmount: number, source: Object | null): FXList | null { return untranslated('DamageFX::getDamageFXList') }
  static parseAmount(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('DamageFX::parseAmount') }
  static parseMajorFXList(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('DamageFX::parseMajorFXList') }
  static parseMinorFXList(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('DamageFX::parseMinorFXList') }
  static parseTime(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('DamageFX::parseTime') }
}

export class DamageFX_DFX {
  m_amountForMajorFX: number = 0
  m_majorDamageFXList: FXList | null = null
  m_minorDamageFXList: FXList | null = null
  m_damageFXThrottleTime: number = 0
  constructor() {  }
  clear(): void { return untranslated('DamageFX::DFX::clear') }
}

export class DamageFXStore extends SubsystemInterface {
  m_dfxmap: Map<NameKeyType, DamageFX> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('DamageFXStore::~DamageFXStore') }
  override init(): void { return untranslated('DamageFXStore::init') }
  override reset(): void { return untranslated('DamageFXStore::reset') }
  override update(): void { return untranslated('DamageFXStore::update') }
  findDamageFX(name: string): DamageFX | null { return untranslated('DamageFXStore::findDamageFX') }
  static parseDamageFXDefinition(ini: INI | null): void { return untranslated('DamageFXStore::parseDamageFXDefinition') }
}
