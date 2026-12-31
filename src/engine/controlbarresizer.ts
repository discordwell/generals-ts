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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ControlBarResizer.h. Take this line away when the file is translated.

import { type FieldParse, ICoord2D, blank, untranslated } from './all.ts'

export class ResizerWindow {
  m_name: string = ''
  m_defaultSize: ICoord2D = blank(() => new ICoord2D())
  m_defaultPos: ICoord2D = blank(() => new ICoord2D())
  m_altSize: ICoord2D = blank(() => new ICoord2D())
  m_altPos: ICoord2D = blank(() => new ICoord2D())
  constructor() {  }
}

export class ControlBarResizer {
  static m_controlBarResizerParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_resizerWindowsList: (ResizerWindow | null)[] = []
  constructor() {  }
  destroy(): void { return untranslated('ControlBarResizer::~ControlBarResizer') }
  init(): void { return untranslated('ControlBarResizer::init') }
  getFieldParse(): FieldParse | null { return untranslated('ControlBarResizer::getFieldParse') }
  findResizerWindow(name: string): ResizerWindow | null { return untranslated('ControlBarResizer::findResizerWindow') }
  newResizerWindow(name: string): ResizerWindow | null { return untranslated('ControlBarResizer::newResizerWindow') }
  sizeWindowsDefault(): void { return untranslated('ControlBarResizer::sizeWindowsDefault') }
  sizeWindowsAlt(): void { return untranslated('ControlBarResizer::sizeWindowsAlt') }
}
