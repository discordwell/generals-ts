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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/FunctionLexicon.h. Take this line away when the file is translated.

import { FunctionLexicon_TableIndex, NameKeyType, SubsystemInterface, untranslated } from './all.ts'

export class FunctionLexicon extends SubsystemInterface {
  m_tables: (FunctionLexicon_TableEntry | null)[] = Array.from({ length: 9 }, () => null)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('FunctionLexicon::~FunctionLexicon') }
  override init(): void { return untranslated('FunctionLexicon::init') }
  override reset(): void { return untranslated('FunctionLexicon::reset') }
  override update(): void { return untranslated('FunctionLexicon::update') }
  validate(): boolean { return untranslated('FunctionLexicon::validate') }
  getTable(index: FunctionLexicon_TableIndex): FunctionLexicon_TableEntry | null { return untranslated('FunctionLexicon::getTable') }
  gameWinSystemFunc(key: NameKeyType, arg1?: FunctionLexicon_TableIndex): ((...args: any[]) => any) | null { return untranslated('FunctionLexicon::gameWinSystemFunc') }
  gameWinInputFunc(key: NameKeyType, arg1?: FunctionLexicon_TableIndex): ((...args: any[]) => any) | null { return untranslated('FunctionLexicon::gameWinInputFunc') }
  gameWinTooltipFunc(key: NameKeyType, arg1?: FunctionLexicon_TableIndex): ((...args: any[]) => any) | null { return untranslated('FunctionLexicon::gameWinTooltipFunc') }
  gameWinDrawFunc(key: NameKeyType, arg1?: FunctionLexicon_TableIndex): ((...args: any[]) => any) | null { return untranslated('FunctionLexicon::gameWinDrawFunc') }
  winLayoutInitFunc(key: NameKeyType, arg1?: FunctionLexicon_TableIndex): ((...args: any[]) => any) | null { return untranslated('FunctionLexicon::winLayoutInitFunc') }
  winLayoutUpdateFunc(key: NameKeyType, arg1?: FunctionLexicon_TableIndex): ((...args: any[]) => any) | null { return untranslated('FunctionLexicon::winLayoutUpdateFunc') }
  winLayoutShutdownFunc(key: NameKeyType, arg1?: FunctionLexicon_TableIndex): ((...args: any[]) => any) | null { return untranslated('FunctionLexicon::winLayoutShutdownFunc') }
  loadTable(table: FunctionLexicon_TableEntry | null, tableIndex: FunctionLexicon_TableIndex): void { return untranslated('FunctionLexicon::loadTable') }
  findFunction(key: NameKeyType, index: FunctionLexicon_TableIndex): void | null { return untranslated('FunctionLexicon::findFunction') }
  keyToFunc(key: NameKeyType, table: FunctionLexicon_TableEntry | null): void | null { return untranslated('FunctionLexicon::keyToFunc') }
}

export class FunctionLexicon_TableEntry {
  key: NameKeyType = 0 as NameKeyType
  name: string | null = null
  func: void | null = null
}
