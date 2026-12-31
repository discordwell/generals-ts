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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/DrawGroupInfo.h. Take this line away when the file is translated.

import { type FieldParse, untranslated } from './all.ts'

export class DrawGroupInfo {
  m_fontName: string = ''
  m_fontSize: number = 0
  m_fontIsBold: boolean = false
  m_usePlayerColor: boolean = false
  m_colorForText: number = 0
  m_colorForTextDropShadow: number = 0
  m_dropShadowOffsetX: number = 0
  m_dropShadowOffsetY: number = 0
  m_usingPixelOffsetX: boolean = false
  m_usingPixelOffsetY: boolean = false
  static s_fieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  getFieldParse(): FieldParse | null { return untranslated('DrawGroupInfo::getFieldParse') }
}
