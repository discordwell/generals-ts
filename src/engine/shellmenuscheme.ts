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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ShellMenuScheme.h. Take this line away when the file is translated.

import { type FieldParse, ICoord2D, INI, Image, blank, untranslated } from './all.ts'

export class ShellMenuSchemeLine {
  m_startPos: ICoord2D = blank(() => new ICoord2D())
  m_endPos: ICoord2D = blank(() => new ICoord2D())
  m_width: number = 0
  m_color: number = 0
  constructor() {  }
  destroy(): void { return untranslated('ShellMenuSchemeLine::~ShellMenuSchemeLine') }
}

export class ShellMenuSchemeImage {
  m_name: string = ''
  m_position: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_image: Image | null = null
  constructor() {  }
  destroy(): void { return untranslated('ShellMenuSchemeImage::~ShellMenuSchemeImage') }
}

export class ShellMenuScheme {
  m_name: string = ''
  m_imageList: (ShellMenuSchemeImage | null)[] = []
  m_lineList: (ShellMenuSchemeLine | null)[] = []
  constructor() {  }
  destroy(): void { return untranslated('ShellMenuScheme::~ShellMenuScheme') }
  draw(): void { return untranslated('ShellMenuScheme::draw') }
  addImage(schemeImage: ShellMenuSchemeImage | null): void { return untranslated('ShellMenuScheme::addImage') }
  addLine(schemeLine: ShellMenuSchemeLine | null): void { return untranslated('ShellMenuScheme::addLine') }
}

export class ShellMenuSchemeManager {
  static m_shellMenuSchemeFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_schemeList: (ShellMenuScheme | null)[] = []
  m_currentScheme: ShellMenuScheme | null = null
  constructor() {  }
  destroy(): void { return untranslated('ShellMenuSchemeManager::~ShellMenuSchemeManager') }
  init(): void { return untranslated('ShellMenuSchemeManager::init') }
  update(): void { return untranslated('ShellMenuSchemeManager::update') }
  setShellMenuScheme(name: string): void { return untranslated('ShellMenuSchemeManager::setShellMenuScheme') }
  draw(): void { return untranslated('ShellMenuSchemeManager::draw') }
  getFieldParse(): FieldParse | null { return untranslated('ShellMenuSchemeManager::getFieldParse') }
  static parseImagePart(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ShellMenuSchemeManager::parseImagePart') }
  static parseLinePart(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ShellMenuSchemeManager::parseLinePart') }
  newShellMenuScheme(name: string): ShellMenuScheme | null { return untranslated('ShellMenuSchemeManager::newShellMenuScheme') }
}
