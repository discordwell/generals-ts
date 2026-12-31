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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/WindowLayout.h. Take this line away when the file is translated.

import { GameWindow, untranslated } from './all.ts'

export class WindowLayout {
  m_filenameString: string = ''
  m_windowList: GameWindow | null = null
  m_windowTail: GameWindow | null = null
  m_windowCount: number = 0
  m_hidden: boolean = false
  m_init: ((...args: any[]) => any) | null = null
  m_update: ((...args: any[]) => any) | null = null
  m_shutdown: ((...args: any[]) => any) | null = null
  constructor() {  }
  destroy(): void { return untranslated('WindowLayout::~WindowLayout') }
  getFilename(): string { return untranslated('WindowLayout::getFilename') }
  load(filename: string): boolean { return untranslated('WindowLayout::load') }
  hide(hide: boolean): void { return untranslated('WindowLayout::hide') }
  isHidden(): boolean { return untranslated('WindowLayout::isHidden') }
  bringForward(): void { return untranslated('WindowLayout::bringForward') }
  addWindow(window: GameWindow | null): void { return untranslated('WindowLayout::addWindow') }
  removeWindow(window: GameWindow | null): void { return untranslated('WindowLayout::removeWindow') }
  destroyWindows(): void { return untranslated('WindowLayout::destroyWindows') }
  getFirstWindow(): GameWindow | null { return untranslated('WindowLayout::getFirstWindow') }
  runInit(userData?: void | null): void { return untranslated('WindowLayout::runInit') }
  runUpdate(userData?: void | null): void { return untranslated('WindowLayout::runUpdate') }
  runShutdown(userData?: void | null): void { return untranslated('WindowLayout::runShutdown') }
  setInit(init: ((...args: any[]) => any) | null): void { return untranslated('WindowLayout::setInit') }
  setUpdate(update: ((...args: any[]) => any) | null): void { return untranslated('WindowLayout::setUpdate') }
  setShutdown(shutdown: ((...args: any[]) => any) | null): void { return untranslated('WindowLayout::setShutdown') }
  findWindow(window: GameWindow | null): GameWindow | null { return untranslated('WindowLayout::findWindow') }
}
