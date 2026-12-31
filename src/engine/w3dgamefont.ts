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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DGameFont.h. Take this line away when the file is translated.

import { FontLibrary, GameFont, untranslated } from './all.ts'

export class W3DFontLibrary extends FontLibrary {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof FontLibrary>));  }
  override destroy(): void { return untranslated('W3DFontLibrary::~W3DFontLibrary') }
  override loadFontData(font: GameFont | null): boolean { return untranslated('W3DFontLibrary::loadFontData') }
  override releaseFontData(font: GameFont | null): void { return untranslated('W3DFontLibrary::releaseFontData') }
}
