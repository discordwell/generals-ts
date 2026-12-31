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

// Skeleton written by hand from GameEngine/Include/GameNetwork/WOLBrowser/WebBrowser.h, without what belongs to COM. Take this line away when the file is translated.

import { type FieldParse, GameWindow, SubsystemInterface, untranslated } from './all.ts'

export class WebBrowserURL {
  m_tag: string = ''
  m_url: string = ''
  m_next: WebBrowserURL | null = null
  static m_URLFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  destroy(): void { return untranslated('WebBrowserURL::~WebBrowserURL') }
  getFieldParse(): readonly FieldParse<WebBrowserURL>[] { return untranslated('WebBrowserURL::getFieldParse') }
}

export class WebBrowser extends SubsystemInterface {
  m_urlList: WebBrowserURL | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('WebBrowser::~WebBrowser') }
  override init(): void { return untranslated('WebBrowser::init') }
  override reset(): void { return untranslated('WebBrowser::reset') }
  override update(): void { return untranslated('WebBrowser::update') }
  createBrowserWindow(tag: string | null, win: GameWindow | null): boolean { return untranslated('WebBrowser::createBrowserWindow = 0') }
  closeBrowserWindow(win: GameWindow | null): void { return untranslated('WebBrowser::closeBrowserWindow = 0') }
  makeNewURL(tag: string): WebBrowserURL { return untranslated('WebBrowser::makeNewURL') }
  findURL(tag: string): WebBrowserURL | null { return untranslated('WebBrowser::findURL') }
}
